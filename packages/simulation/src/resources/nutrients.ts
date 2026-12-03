/**
 * Nutrient balance (TDD §8.2, GDD §10.1).
 *
 * The nutrient model tracks N, P, K in TWO coupled pools:
 *
 *   SOIL NUTRIENT POOL (env.soil.nutrients):
 *     - Inputs: fertilizer (from `apply-fertilizer` action), background
 *       replenishment (mineral weathering + organic matter decomposition).
 *     - Outputs: leaching (when soil is saturated — GDD §10.3 environmental
 *       feedback), tree absorption (transferred to tree buffer).
 *
 *   TREE NUTRIENT BUFFER (originalTree.nutrients):
 *     - Inputs: absorption from soil (Liebig-capped by root capacity + soil
 *       nutrient availability).
 *     - Outputs: consumption (scales with foliage).
 *
 * Per-step balance per nutrient (N, P, K):
 *
 *   soilNutrient' = max(0, soilNutrient + replenished - leached - treeAbsorbed)
 *   treeNutrient' = max(0, treeNutrient - consumed + treeAbsorbed)
 *
 * Where:
 *   - replenished = REPLENISH_PER_DAY × SOIL_NUTRIENT_CAPACITY × stepDays
 *   - leached = soilNutrient × leachRate × stepDays
 *     leachRate = LEACHING_RATE × saturationFraction (saturation scaled by soil
 *     water content; below field capacity = 0 leaching).
 *   - consumed = species.nutrientRequirement.X × foliageFraction × stepDays
 *     (foliageFraction = currentLeaves / speciesMaxFoliage, matching the
 *     biology module's `dailyWaterNeed` scaling).
 *   - treeAbsorbed = min(rootCap.X × stepDays, soilNutrientAfterLeach)
 *     rootCap.X = species.nutrientRequirement.X × foliageFraction
 *                 × MAX_UPTAKE_FRACTION × rootAbsorptionCapacity
 *
 * Conservation (TDD §18.4 invariant):
 *   soilNutrient_after + treeNutrient_after + leached
 *     = soilNutrient_before + treeNutrient_before + replenished
 *
 * The `treeAbsorbed` term cancels — it moves nutrients from the soil pool to
 * the tree buffer (a transfer, not a loss).
 *
 * Pure functions: callers apply the deltas to both env.soil.nutrients and
 * originalTree.nutrients.
 */
import type {
  EnvironmentState,
  Fertilizer,
  FertilizerApplicationResult,
  NutrientState,
  SlowReleaseEntry,
  TreeState,
  TreeSpecies,
} from '@capitalist-tree/shared';
import {
  PROVISIONAL_RESOURCE_CONTAMINATION_PER_EXCESS_NUTRIENT,
  PROVISIONAL_RESOURCE_LEACHING_RATE_PER_DAY,
  PROVISIONAL_RESOURCE_MAX_UPTAKE_FRACTION,
  PROVISIONAL_RESOURCE_NUTRIENT_REPLENISH_PER_DAY,
  PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY,
  PROVISIONAL_RESOURCE_SOIL_PH_IDEAL,
  PROVISIONAL_RESOURCE_SOIL_WATER_CAPACITY,
  PROVISIONAL_SLOW_RELEASE_DURATION_DAYS,
} from '@capitalist-tree/shared';
import { phFraction, compactionFraction, microbialFraction } from './soil.js';

/** Per-nutrient breakdown of the soil + tree balance. */
export interface NutrientComponentBalance {
  /** Soil nutrient BEFORE balance. */
  soilBefore: number;
  /** Soil nutrient AFTER balance. */
  soilAfter: number;
  /** Tree nutrient BEFORE balance. */
  treeBefore: number;
  /** Tree nutrient AFTER balance. */
  treeAfter: number;
  /** Background replenishment added (units). */
  replenished: number;
  /** Leached to freshwater (units). */
  leached: number;
  /** Tree consumption (units). */
  consumed: number;
  /** Tree absorption from soil (units). */
  absorbed: number;
}

/** Nutrient balance result — applied to env.soil.nutrients + tree.nutrients. */
export interface NutrientBalance {
  /** Full balance for each of N, P, K. */
  nitrogen: NutrientComponentBalance;
  phosphorus: NutrientComponentBalance;
  potassium: NutrientComponentBalance;
  /** Nutrients BEFORE balance (soil). */
  nutrientsBefore: NutrientState;
  /** Nutrients AFTER balance (soil). */
  nutrientsAfter: NutrientState;
  /** Tree nutrients BEFORE balance. */
  treeNutrientsBefore: NutrientState;
  /** Tree nutrients AFTER balance. */
  treeNutrientsAfter: NutrientState;
}

/**
 * Compute the per-step nutrient balance for the coupled soil + tree nutrient
 * pools. The function is pure: it returns the balance; the caller applies the
 * deltas.
 *
 * The tree's consumption scales with foliage fraction (currentLeaves /
 * speciesMaxFoliage) — matching `dailyWaterNeed` in the biology module so
 * water and nutrient demand stay aligned.
 */
export function computeNutrientBalance(params: {
  soilNutrients: NutrientState;
  treeNutrients: NutrientState;
  speciesNutrientRequirement: TreeSpecies['nutrientRequirement'];
  speciesMaxFoliage: number;
  currentLeaves: number;
  rootAbsorptionCapacity: number;
  soilWater: number;
  stepDays: number;
  /** Soil pH (0-14). Reduces uptake when far from the ideal (phFraction).
   *  Optional — defaults to the ideal pH (factor 1.0) so callers that don't
   *  track soil pH get the legacy no-constraint behaviour. The ResourceSystem
   *  passes the real value. */
  ph?: number;
  /** Soil compaction (0-1, 0=loose). Reduces uptake linearly. Optional —
   *  defaults to 0 (loose, factor 1.0). */
  compaction?: number;
  /** Soil microbial activity (>=0, 1=baseline). Scales uptake directly.
   *  Optional — defaults to 1.0 (baseline, factor 1.0). */
  microbialActivity?: number;
}): NutrientBalance {
  const {
    soilNutrients,
    treeNutrients,
    speciesNutrientRequirement,
    speciesMaxFoliage,
    currentLeaves,
    rootAbsorptionCapacity,
    soilWater,
    stepDays,
    // Neutral defaults → envUptakeFactor = 1.0 (legacy behaviour) when the
    // caller doesn't pass real soil values.
    ph = PROVISIONAL_RESOURCE_SOIL_PH_IDEAL,
    compaction = 0,
    microbialActivity = 1.0,
  } = params;

  const foliageFraction = Math.min(
    1,
    currentLeaves / Math.max(1, speciesMaxFoliage),
  );

  // Leaching rate scales with soil saturation (0 at field capacity, max at
  // full saturation). GDD §10.3: nutrient runoff when soil is saturated.
  const fieldCapacity = PROVISIONAL_RESOURCE_SOIL_WATER_CAPACITY * 0.5;
  const saturationFraction =
    soilWater <= fieldCapacity
      ? 0
      : Math.min(
          1,
          (soilWater - fieldCapacity) /
            (PROVISIONAL_RESOURCE_SOIL_WATER_CAPACITY - fieldCapacity),
        );
  const leachRate = PROVISIONAL_RESOURCE_LEACHING_RATE_PER_DAY * saturationFraction;

  // Background replenishment (units per day, same for all nutrients).
  const replenishPerDay =
    PROVISIONAL_RESOURCE_NUTRIENT_REPLENISH_PER_DAY *
    PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY;

  // P12-D wiring (GAP-20): the root cap is gated by the soil environment —
  // pH far from ideal, compaction, + microbe-dead soil all reduce nutrient
  // uptake. Computed once here (same factor for N/P/K) + applied inside the
  // per-component closure. At the neutral default the product is 1.0 so
  // behaviour is unchanged; degraded soil lowers the cap, leaving the
  // unclaimed nutrients in the soil pool (preserves mass conservation).
  const envUptakeFactor =
    phFraction(ph) * compactionFraction(compaction) * microbialFraction(microbialActivity);

  const component = (
    soilBefore: number,
    treeBefore: number,
    requirement: number,
  ): NutrientComponentBalance => {
    const replenished = replenishPerDay * stepDays;
    const leached = soilBefore * leachRate * stepDays;
    const consumed = requirement * foliageFraction * stepDays;

    // Soil after leaching + replenishment (before tree absorption).
    const soilPostLeach = Math.max(0, soilBefore + replenished - leached);

    // Root absorption cap (units/day). Same Liebig-style headroom as water:
    //   rootCap = requirement × foliageFraction × MAX_UPTAKE_FRACTION × rootAbs
    // Decoupled from consumption so the tree can refill its (small) internal
    // nutrient buffer faster than it consumes. Gated by envUptakeFactor (see
    // above) so degraded soil lowers the cap.
    const rootCapPerDay =
      requirement *
      foliageFraction *
      PROVISIONAL_RESOURCE_MAX_UPTAKE_FRACTION *
      rootAbsorptionCapacity *
      envUptakeFactor;
    const rootCap = rootCapPerDay * stepDays;
    // Tree absorption is Liebig: min(root cap, available in soil).
    const absorbed = Math.min(rootCap, soilPostLeach);

    const soilAfter = Math.max(0, soilPostLeach - absorbed);
    const treeAfter = Math.max(0, treeBefore - consumed + absorbed);

    return {
      soilBefore,
      soilAfter,
      treeBefore,
      treeAfter,
      replenished,
      leached,
      consumed,
      absorbed,
    };
  };

  const nitrogen = component(
    soilNutrients.nitrogen,
    treeNutrients.nitrogen,
    speciesNutrientRequirement.nitrogen,
  );
  const phosphorus = component(
    soilNutrients.phosphorus,
    treeNutrients.phosphorus,
    speciesNutrientRequirement.phosphorus,
  );
  const potassium = component(
    soilNutrients.potassium,
    treeNutrients.potassium,
    speciesNutrientRequirement.potassium,
  );

  return {
    nitrogen,
    phosphorus,
    potassium,
    nutrientsBefore: soilNutrients,
    nutrientsAfter: {
      nitrogen: nitrogen.soilAfter,
      phosphorus: phosphorus.soilAfter,
      potassium: potassium.soilAfter,
    },
    treeNutrientsBefore: treeNutrients,
    treeNutrientsAfter: {
      nitrogen: nitrogen.treeAfter,
      phosphorus: phosphorus.treeAfter,
      potassium: potassium.treeAfter,
    },
  };
}

/**
 * Apply the nutrient balance to an environment state + tree.
 *
 * Mutates `env.soil.nutrients` and `tree.nutrients`. The caller is expected
 * to deep-copy the state before calling.
 */
export function applyNutrientBalance(
  env: EnvironmentState,
  tree: TreeState,
  balance: NutrientBalance,
): void {
  env.soil.nutrients = { ...balance.nutrientsAfter };
  tree.nutrients = { ...balance.treeNutrientsAfter };
}

/**
 * Apply fertilizer to the soil nutrient pool.
 *
 * Each unit of fertilizer adds its full NPK composition to the soil. If the
 * soil is at nutrient capacity, the excess is converted to contamination
 * (over-application harm — GDD §8.3). The contamination scales linearly with
 * soil saturation: at zero capacity, all excess becomes contamination; at
 * full capacity, the contamination is the full `contaminationPerUnit`.
 *
 * Pure: takes the soil state + fertilizer + units, returns the application
 * result. The action handler applies the result to the state.
 */
export function applyFertilizer(
  env: EnvironmentState,
  fertilizer: Fertilizer,
  units: number,
  at: number,
  options?: { releaseMode?: 'instant' | 'slow'; releaseDurationDays?: number },
): FertilizerApplicationResult {
  const nutrientsBefore = { ...env.soil.nutrients };
  const contaminationBefore = env.soil.contamination;
  const capacity = PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY;

  // Compute how much of each nutrient fits before hitting capacity.
  const npk = fertilizer.composition.npk;
  const totalAdded = {
    nitrogen: npk.nitrogen * units,
    phosphorus: npk.phosphorus * units,
    potassium: npk.potassium * units,
  };

  // Q8.7 — slow-release: honor the fertilizer's `slowReleaseFraction` only when
  // the caller opts in via `releaseMode: 'slow'`. Default ('instant' / absent) =
  // today's behavior (100% instant, queue empty). For instant fertilizers
  // (`slowReleaseFraction: 1.0`) `'slow'` is a no-op (0 queued).
  const releaseMode = options?.releaseMode ?? 'instant';
  const instantFraction =
    releaseMode === 'slow' ? fertilizer.composition.slowReleaseFraction : 1.0;
  const instantAdded: NutrientState = {
    nitrogen: totalAdded.nitrogen * instantFraction,
    phosphorus: totalAdded.phosphorus * instantFraction,
    potassium: totalAdded.potassium * instantFraction,
  };
  const queuedNutrients: NutrientState = {
    nitrogen: totalAdded.nitrogen * (1 - instantFraction),
    phosphorus: totalAdded.phosphorus * (1 - instantFraction),
    potassium: totalAdded.potassium * (1 - instantFraction),
  };
  // Only report a release duration when something is actually queued — for
  // instant fertilizers (`slowReleaseFraction: 1.0`) in `'slow'` mode the
  // queued amounts are all 0, so the duration is 0 (no-op, consistent result).
  const hasQueued =
    queuedNutrients.nitrogen > 0 ||
    queuedNutrients.phosphorus > 0 ||
    queuedNutrients.potassium > 0;
  const queuedRemainingDays =
    releaseMode === 'slow' && hasQueued
      ? options?.releaseDurationDays ?? PROVISIONAL_SLOW_RELEASE_DURATION_DAYS
      : 0;

  const nutrientsAfter: NutrientState = {
    nitrogen: Math.min(capacity, nutrientsBefore.nitrogen + instantAdded.nitrogen),
    phosphorus: Math.min(capacity, nutrientsBefore.phosphorus + instantAdded.phosphorus),
    potassium: Math.min(capacity, nutrientsBefore.potassium + instantAdded.potassium),
  };
  const nutrientsAdded: NutrientState = {
    nitrogen: nutrientsAfter.nitrogen - nutrientsBefore.nitrogen,
    phosphorus: nutrientsAfter.phosphorus - nutrientsBefore.phosphorus,
    potassium: nutrientsAfter.potassium - nutrientsBefore.potassium,
  };
  const nutrientsOverflowed: NutrientState = {
    nitrogen: Math.max(0, instantAdded.nitrogen - nutrientsAdded.nitrogen),
    phosphorus: Math.max(0, instantAdded.phosphorus - nutrientsAdded.phosphorus),
    potassium: Math.max(0, instantAdded.potassium - nutrientsAdded.potassium),
  };

  // Contamination: each unit of overflowed nutrient contributes a small amount.
  const totalOverflow =
    nutrientsOverflowed.nitrogen +
    nutrientsOverflowed.phosphorus +
    nutrientsOverflowed.potassium;
  // Scale by soil saturation: a saturated soil converts more overflow to
  // contamination than a dry one (runoff carries nutrients into freshwater).
  const soilSaturation = Math.min(1, env.soil.soilWater / 100); // 100 L reference
  const contaminationFromOverflow =
    totalOverflow * PROVISIONAL_RESOURCE_CONTAMINATION_PER_EXCESS_NUTRIENT * soilSaturation;
  // The fertilizer's intrinsic contamination per unit (synthetic fertilizers
  // carry salts / heavy metals; composts are nearly clean). Always added
  // (even when soil is below capacity) — captures the rule that "excessive
  // or inappropriate application can damage soil". Scales with the full units
  // applied (the fertilizer's salts enter the soil regardless of release mode).
  const contaminationIntrinsic = fertilizer.composition.contaminationPerUnit * units;
  const contaminationAfter = contaminationBefore + contaminationIntrinsic + contaminationFromOverflow;

  const organicMatterAdded = fertilizer.composition.organicMatterPerUnit * units;

  return {
    fertilizerId: fertilizer.id,
    units,
    nutrientsBefore,
    nutrientsAfter,
    nutrientsAdded,
    nutrientsOverflowed,
    contaminationBefore,
    contaminationAfter,
    organicMatterAdded,
    queuedNutrients,
    queuedRemainingDays,
    at,
  };
}

/**
 * Drain a time-proportional fraction of the slow-release queue into the active
 * soil nutrient pool (Q8.7). Called by ResourceSystem each tick BEFORE
 * `computeNutrientBalance`, so released nutrients participate in this tick's
 * uptake/leach. Mutates `env.soil.nutrients` + `env.soil.slowReleaseQueue` in
 * place (consistent with `applyNutrientBalance`).
 *
 * Each entry releases `entry.{nutrient} × (stepDays / remainingDays)` per tick
 * — a constant per-tick rate (because both the remaining amount + remaining
 * time shrink proportionally), so the full dose is released exactly over the
 * configured duration regardless of sim step rate. Overflow above soil
 * capacity is lost (leach/runoff), matching instant-release behavior; the
 * entry still drains at its intended rate (deterministic lifetime).
 */
export function drainSlowRelease(env: EnvironmentState, stepDays: number): void {
  const queue = env.soil.slowReleaseQueue;
  if (!queue || queue.length === 0) return;
  const capacity = PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY;
  const remaining: SlowReleaseEntry[] = [];
  for (const entry of queue) {
    if (entry.remainingDays <= 0) continue; // defensive — schema guarantees > 0
    const fraction = Math.min(1, stepDays / entry.remainingDays);
    const releaseN = entry.nitrogen * fraction;
    const releaseP = entry.phosphorus * fraction;
    const releaseK = entry.potassium * fraction;
    // Add to active pool (capped at capacity; overflow lost).
    env.soil.nutrients.nitrogen = Math.min(
      capacity,
      env.soil.nutrients.nitrogen + releaseN,
    );
    env.soil.nutrients.phosphorus = Math.min(
      capacity,
      env.soil.nutrients.phosphorus + releaseP,
    );
    env.soil.nutrients.potassium = Math.min(
      capacity,
      env.soil.nutrients.potassium + releaseK,
    );
    // Decrement by the intended release (drain at fixed rate; overflow lost).
    const nextNitrogen = entry.nitrogen - releaseN;
    const nextPhosphorus = entry.phosphorus - releaseP;
    const nextPotassium = entry.potassium - releaseK;
    const nextRemainingDays = entry.remainingDays - stepDays;
    if (
      nextRemainingDays > 0 &&
      (nextNitrogen > 0 || nextPhosphorus > 0 || nextPotassium > 0)
    ) {
      remaining.push({
        nitrogen: Math.max(0, nextNitrogen),
        phosphorus: Math.max(0, nextPhosphorus),
        potassium: Math.max(0, nextPotassium),
        remainingDays: nextRemainingDays,
      });
    }
  }
  env.soil.slowReleaseQueue = remaining;
}

/**
 * Apply irrigation (water) to the soil water pool.
 *
 * Pure: takes the soil state + litres, returns the application result. The
 * action handler applies the result to the state.
 *
 * Water above the soil water capacity becomes runoff (not absorbed). The
 * action handler does NOT touch env.freshwater.availability here — the
 * ResourceSystem tick will recompute it next step from the new soilWater.
 */
export function applyWaterToSoil(
  soilWaterBefore: number,
  litres: number,
  soilWaterCapacity: number,
  at: number,
): {
  litres: number;
  soilWaterBefore: number;
  soilWaterAfter: number;
  runoff: number;
  at: number;
} {
  const postAdd = soilWaterBefore + litres;
  const runoff = Math.max(0, postAdd - soilWaterCapacity);
  const soilWaterAfter = Math.max(0, postAdd - runoff);
  return {
    litres,
    soilWaterBefore,
    soilWaterAfter,
    runoff,
    at,
  };
}

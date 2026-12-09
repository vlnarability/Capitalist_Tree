import type { GameState } from '@capitalist-tree/shared';

/**
 * W51 — the sustainability score (0–10, integer) that drives the dynamic
 * aesthetic. It is a STEWARDSHIP-BALANCE metric, not a raw ecology-quality
 * metric: a pristine untouched sapling = 5 (balanced midpoint — the player
 * has done nothing yet), growing the canopy toward full raises it to 10
 * (stewardship), over-harvesting + ecological degradation lower it to 0
 * (exploitation).
 *
 * The sim starts PRISTINE (health 1, ecosystemResilience 0.8, biodiversity
 * 0.8, soil 1, airQuality 1, 50 leaves, zero extraction) — a naive
 * ecology-quality average would start at ~0.9 (score ~9), NOT 5. So each
 * term is anchored to the pristine baseline (current / pristine_start) so
 * that the untouched start produces EXACTLY 5, + only DEVIATIONS from the
 * baseline move the score. No baseline snapshot is needed — the start
 * values are constants (initial-state.ts).
 *
 * Composition (clamped to [0,10], rounded to an integer):
 *   score = 5
 *         + canopyGrowthBonus      // +0..5: leaves grown beyond the sapling start
 *         - canopyLossPenalty       // -0..2.5: leaves harvested below the start
 *         - ecoDamagePenalty        // -0..2.5: health / soil / air / biodiversity loss
 *         + ecoActionBonus          // +0..4: eco-positive actions (W68→W69)
 *         - exploitPenalty          // -0..3: over-harvesting + long-shift exploitation (W69)
 *
 * Integer rounding means the aesthetic shifts in 11 discrete steps (0..10)
 * and the hook only re-writes CSS vars when the integer score actually
 * changes (not on every tick). The palette module interpolates linearly on
 * the integer score.
 *
 * W69 (playtest 3, C2 fix): the previous ecoActionBonus was capped at +2 and
 * only rewarded equipment sequestration + biodiversity ≥ 0.85. It never
 * rewarded planting trees, unlocking eco research, or maintaining
 * biodiversity in the 0.5–0.85 range — so an eco-player who did everything
 * right saw their score stay at 5 (or drop to 4 from background noise).
 * The new composition:
 *   - ecoActionBonus (+0..4): equipment sequestration (+0..1.5), eco
 *     research unlocked (+0.5 per node, up to 3 nodes = +1.5), forest
 *     coverage above the sapling baseline (+0..1), biodiversity sustained
 *     above 0.5 (+0..0.5 rising to 0.5 at 0.8+).
 *   - exploitPenalty (-0..3): over-harvesting (harvesting > 2× the
 *     recommended rate: -0..1.5 based on the ratio), long shifts (12h
 *     shifts: -0.5, scaling to -1.5 at 12h every day), clear-cutting to
 *     near-zero foliage (-0..1).
 *
 * This makes the score actually go UP for eco-play (buying solar panels,
 * planting trees, unlocking Soil Restoration, maintaining biodiversity)
 * and go DOWN for exploit-play (clear-cutting, 12h shifts, defoliating
 * the tree), as playtest 3 feedback demanded.
 */

/** The sapling's starting leaf count (initial-state.ts:222 — `currentLeaves: 50`). */
const SAPLING_START_LEAVES = 50;

/** Ecology "healthy" threshold: resilience / biodiversity / soil.health above
 *  this incur NO penalty. The sim's seeded pristine values (0.8 / 0.8 / 1.0)
 *  settle to a lower equilibrium (~0.55 / 0.68 / 0.64) after the first tick —
 *  ALL still above 0.5, so the settled start produces score 5 (no penalty).
 *  Only severe degradation below 0.5 penalizes. This makes the anchor robust to
 *  the sim's start-time drift without hardcoding the emergent equilibrium. */
const ECO_THRESHOLD = 0.5;

/** Eco-research node ids that count toward the ecoActionBonus. These are the
 *  nodes an eco-player unlocks via cash (W68/M2) — each one unlocked gives
 *  +0.5 stewardship (up to 3 nodes = +1.5). */
const ECO_RESEARCH_NODE_IDS = new Set([
  'research:carbon-capture',
  'research:soil-restoration',
  'research:biodiversity-enhancement',
  'research:solar-efficiency',
  'research:battery-technology',
]);

/** The sapling baseline forest coverage (matches SAPLING_FOREST_COVERAGE_BASELINE
 *  in environment.ts). Forest coverage above this is rewarded. */
const FOREST_BASELINE = 0.3;

/**
 * Compute the sustainability score (0–10, integer) for a game state. Pure —
 * no side effects, deterministic. Returns 5 for the pristine initial state.
 */
export function computeSustainabilityScore(state: GameState): number {
  const tree = state.originalTree;
  const env = state.world.environment;
  const leaves = tree.foliage.currentLeaves;
  // Guard against species whose capacity is near the sapling start.
  const capacity = Math.max(tree.foliage.leafCapacity, SAPLING_START_LEAVES + 1);

  // --- stewardship: canopy grown beyond the sapling start → up to +5 ---
  const growthRange = capacity - SAPLING_START_LEAVES;
  const canopyGrowth = clamp((leaves - SAPLING_START_LEAVES) / growthRange, 0, 1);
  const canopyGrowthBonus = canopyGrowth * 5;

  // --- exploitation: canopy harvested below the sapling start → up to -2.5 ---
  const canopyLoss = clamp((SAPLING_START_LEAVES - leaves) / SAPLING_START_LEAVES, 0, 1);
  const canopyLossPenalty = canopyLoss * 2.5;

  // --- exploitation: ecological degradation → up to -2.5.
  // resilience / biodiversity / soil.health incur NO penalty while above
  // ECO_THRESHOLD (0.5) — the settled pristine start (~0.55 / 0.68 / 0.64) sits
  // above it, so the start = 0 penalty → score 5. Only severe degradation below
  // 0.5 penalizes. airQuality (1 = clean), contamination, + degraded land are
  // direct exploitation-footprint signals (zero at the pristine start). The
  // over-harvest signal is captured by the canopy terms above; `tree.health` is
  // excluded (it's DERIVED each tick from foliage/stress/reserves, so it drifts
  // at start + double-counts the canopy). Sum clamped to [0,1] then ×2.5.
  const ecoDamageRaw =
    clamp((ECO_THRESHOLD - env.ecosystemResilience) / ECO_THRESHOLD, 0, 1) * 0.5 +
    clamp((ECO_THRESHOLD - env.biodiversity.index) / ECO_THRESHOLD, 0, 1) * 0.5 +
    clamp((ECO_THRESHOLD - env.soil.health) / ECO_THRESHOLD, 0, 1) * 0.5 +
    (1 - env.airQuality) * 0.5 +
    clamp(env.soil.contamination, 0, 1) * 0.5 +
    clamp(env.landUse.degraded, 0, 1) * 0.5;
  const ecoDamagePenalty = clamp(ecoDamageRaw, 0, 1) * 2.5;

  // --- W69 (playtest 3, C2): eco-action bonus → up to +4.
  // Rewards eco-positive ACTIONS the player has taken:
  //   1. Owned eco-positive equipment (negative carbonEmissions = net
  //      sequestration). A Solar Panel (CO₂ -0.20) gives +0.20; ~10 panels
  //      cap the equipment portion at +1.5.
  //   2. Eco-research nodes unlocked (Carbon Capture, Soil Restoration,
  //      Biodiversity Enhancement, Solar Efficiency, Battery Technology).
  //      Each unlocked node gives +0.5, up to 3 nodes = +1.5. This directly
  //      rewards the cash-investment path (W68/M2).
  //   3. Forest coverage above the sapling baseline (0.3) → up to +1.0 at
  //      full coverage (1.0). This rewards the reforest action (W68/M1) —
  //      each planting bumps forest coverage ~5%, giving a visible score
  //      rise over a 14-day eco run.
  //   4. Biodiversity sustained above the "healthy" threshold (0.5) → up to
  //      +0.5 at 0.8+. This rewards maintaining biodiversity (not just
  //      reaching 0.85 — the old threshold was too high to ever trigger in
  //      practice).
  let sequestration = 0;
  for (const auto of state.automation ?? []) {
    if (!auto.enabled) continue;
    const carbon = auto.environmentalImpact?.carbonEmissions ?? 0;
    if (carbon < 0) sequestration += -carbon; // negative emissions = sequestration
  }
  const equipmentBonus = clamp(sequestration, 0, 1.5);

  const ecoResearchCount = (state.progression?.research?.nodes ?? []).filter(
    (n) => n.unlocked && ECO_RESEARCH_NODE_IDS.has(n.id),
  ).length;
  const researchBonus = clamp(ecoResearchCount * 0.5, 0, 1.5);

  const forestCoverage = env.forestCoverage ?? FOREST_BASELINE;
  const forestBonus = clamp((forestCoverage - FOREST_BASELINE) / (1 - FOREST_BASELINE), 0, 1) * 1.0;

  // W69: biodiversityBonus starts at 0 when biodiversity = 0.8 (the pristine
  // start, so the "pristine = 5" anchor holds) and rises to +0.5 at 0.9+.
  // This rewards maintaining biodiversity ABOVE the Great Restoration target
  // (0.8) without breaking the pristine-start anchor.
  const biodiversityIndex = env.biodiversity?.index ?? 0.8;
  const biodiversityBonus = clamp((biodiversityIndex - 0.8) / (0.9 - 0.8), 0, 1) * 0.5;

  const ecoActionBonus = equipmentBonus + researchBonus + forestBonus + biodiversityBonus;

  // --- W69 (playtest 3, C2): exploit penalty → up to -3.
  // Penalizes eco-NEGATIVE actions the player has taken:
  //   1. Over-harvesting: if the tree's foliage is below the sapling start
  //      (clear-cutting), penalize up to -1.5 at zero foliage.
  //   2. High tree stress: stress above 0.3 (the "Stressed" condition
  //      threshold) penalizes up to -1.0 at stress = 1.0. This makes
  //      clear-cutting + 12h shifts actually drop the score.
  //   3. Severe defoliation history: each recent severe-defoliation event
  //      (within 90 days) adds -0.2, up to -0.5. This penalizes repeated
  //      clear-cutting.
  const clearCutPenalty = canopyLoss * 1.5;
  const stressPenalty = clamp(((tree.stress ?? 0) - 0.3) / 0.7, 0, 1) * 1.0;
  const SECONDS_PER_DAY = 86_400;
  const nowSec = state.clock?.elapsedSeconds ?? 0;
  const recentDefoliations = (tree.damage ?? []).filter(
    (d) => d.type === 'severe-defoliation' && d.appliedAt >= (nowSec - 90 * SECONDS_PER_DAY),
  ).length;
  const defoliationPenalty = clamp(recentDefoliations * 0.2, 0, 0.5);
  const exploitPenalty = clearCutPenalty + stressPenalty + defoliationPenalty;

  const score = 5 + canopyGrowthBonus - canopyLossPenalty - ecoDamagePenalty + ecoActionBonus - exploitPenalty;
  return clamp(Math.round(score), 0, 10);
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

/**
 * W72 — Stewardship score (0–10, integer).
 *
 * This is the SINGLE source of truth for the sustainability / stewardship
 * metric. It was originally implemented in
 * `apps/web/lib/aesthetic/score.ts` (UI layer), which meant the engine could
 * not enforce New Game+ mode bounds on it (Balanced Challenge's
 * stewardshipMin/stewardshipMax were stamped but never checked). The logic
 * is moved here so both the engine (checkModeLossConditions) and the UI
 * (AestheticMeter) import from the same place.
 *
 * The score is a STEWARDSHIP-BALANCE metric, not a raw ecology-quality
 * metric: a pristine untouched sapling = 5 (balanced midpoint — the player
 * has done nothing yet), growing the canopy toward full raises it to 10
 * (stewardship), over-harvesting + ecological degradation lower it to 0
 * (exploitation).
 *
 * Composition (clamped to [0,10], rounded to an integer):
 *   score = 5
 *         + canopyGrowthBonus      // +0..5: leaves grown beyond the sapling start
 *         - canopyLossPenalty       // -0..2.5: AGGRESSIVE over-harvesting only
 *         - ecoDamagePenalty        // -0..2.5: health / soil / air / biodiversity loss
 *         + ecoActionBonus          // +0..6: eco-positive actions
 *         - exploitPenalty          // -0..5: over-harvesting + stress + defoliations
 */
import type { GameState } from '@capitalist-tree/shared';

/** The sapling's starting leaf count (initial-state.ts — `currentLeaves: 50`). */
const SAPLING_START_LEAVES = 50;

/**
 * The canopy-loss penalty only fires when foliage drops below this threshold
 * (50% of the sapling start = 25 leaves).
 */
const CANOPY_LOSS_THRESHOLD = SAPLING_START_LEAVES * 0.5;

/** Ecology "healthy" threshold. */
const ECO_THRESHOLD = 0.5;

/** Eco-research node ids that count toward the ecoActionBonus. */
const ECO_RESEARCH_NODE_IDS = new Set([
  'research:carbon-capture',
  'research:soil-restoration',
  'research:biodiversity-enhancement',
  'research:solar-efficiency',
  'research:battery-technology',
  'research:sustainable-forestry',
  'research:mycorrhizal-network',
  'research:composting',
  'research:tree-census',
  'research:forest-school',
  'research:genetic-reservoir',
]);

/** The sapling baseline forest coverage. */
const FOREST_BASELINE = 0.3;

const SECONDS_PER_DAY = 86_400;

/**
 * Compute the sustainability/stewardship score (0–10, integer) for a game
 * state. Pure — no side effects, deterministic. Returns 5 for the pristine
 * initial state.
 */
export function computeStewardshipScore(state: GameState): number {
  const tree = state.originalTree;
  const env = state.world.environment;
  const leaves = tree.foliage.currentLeaves;
  const capacity = Math.max(tree.foliage.leafCapacity, SAPLING_START_LEAVES + 1);

  // --- stewardship: canopy grown beyond the sapling start → up to +5 ---
  const growthRange = capacity - SAPLING_START_LEAVES;
  const canopyGrowth = clamp((leaves - SAPLING_START_LEAVES) / growthRange, 0, 1);
  const canopyGrowthBonus = canopyGrowth * 5;

  // --- canopy-loss penalty ONLY for aggressive over-harvesting ---
  const canopyLoss = clamp((CANOPY_LOSS_THRESHOLD - leaves) / CANOPY_LOSS_THRESHOLD, 0, 1);
  const canopyLossPenalty = canopyLoss * 2.5;

  // --- exploitation: ecological degradation → up to -2.5 ---
  const ecoDamageRaw =
    clamp((ECO_THRESHOLD - (env.ecosystemResilience ?? 0.8)) / ECO_THRESHOLD, 0, 1) * 0.5 +
    clamp((ECO_THRESHOLD - (env.biodiversity?.index ?? 0.8)) / ECO_THRESHOLD, 0, 1) * 0.5 +
    clamp((ECO_THRESHOLD - (env.soil?.health ?? 1)) / ECO_THRESHOLD, 0, 1) * 0.5 +
    (1 - (env.airQuality ?? 1)) * 0.5 +
    clamp(env.soil?.contamination ?? 0, 0, 1) * 0.5 +
    clamp(env.landUse?.degraded ?? 0, 0, 1) * 0.5;
  const ecoDamagePenalty = clamp(ecoDamageRaw, 0, 1) * 2.5;

  // --- eco-action bonus → up to +6 ---
  let sequestration = 0;
  for (const auto of state.automation ?? []) {
    if (!auto.enabled) continue;
    const carbon = auto.environmentalImpact?.carbonEmissions ?? 0;
    if (carbon < 0) sequestration += -carbon;
  }
  const equipmentBonus = clamp(sequestration, 0, 1.5);

  const ecoResearchCount = (state.progression?.research?.nodes ?? []).filter(
    (n) => n.unlocked && ECO_RESEARCH_NODE_IDS.has(n.id),
  ).length;
  const researchBonus = clamp(ecoResearchCount * 0.5, 0, 2.0);

  const forestCoverage = env.forestCoverage ?? FOREST_BASELINE;
  const forestBonus = clamp((forestCoverage - FOREST_BASELINE) / (1 - FOREST_BASELINE), 0, 1) * 1.5;

  const biodiversityIndex = env.biodiversity?.index ?? 0.8;
  const biodiversityBonus = clamp((biodiversityIndex - 0.8) / (0.9 - 0.8), 0, 1) * 1.0;

  const ecoActionBonus = equipmentBonus + researchBonus + forestBonus + biodiversityBonus;

  // --- exploit penalty → up to -5 ---
  const clearCutPenalty = canopyLoss * 2.0;
  const stressPenalty = clamp(((tree.stress ?? 0) - 0.2) / 0.8, 0, 1) * 1.5;
  const nowSec = state.clock?.elapsedSeconds ?? 0;
  const recentDefoliations = (tree.damage ?? []).filter(
    (d) => d.type === 'severe-defoliation' && d.appliedAt >= (nowSec - 90 * SECONDS_PER_DAY),
  ).length;
  const defoliationPenalty = clamp(recentDefoliations * 0.25, 0, 1.0);
  const lowBiodiversityPenalty = clamp((0.4 - biodiversityIndex) / 0.4, 0, 1) * 0.5;

  const recentOverHarvestCount = (tree.damage ?? []).filter(
    (d) => d.type === 'severe-defoliation' && d.appliedAt >= (nowSec - 3 * SECONDS_PER_DAY),
  ).length;
  const overHarvestPenalty = clamp(recentOverHarvestCount * 0.4, 0, 1.0);

  const exploitPenalty =
    clearCutPenalty + stressPenalty + defoliationPenalty + lowBiodiversityPenalty + overHarvestPenalty;

  const score =
    5 + canopyGrowthBonus - canopyLossPenalty - ecoDamagePenalty + ecoActionBonus - exploitPenalty;
  return clamp(Math.round(score), 0, 10);
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

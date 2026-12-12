import type { GameState } from '@capitalist-tree/shared';

/**
 * W51 — the sustainability score (0–10, integer) that drives the dynamic
 * aesthetic. It is a STEWARDSHIP-BALANCE metric, not a raw ecology-quality
 * metric: a pristine untouched sapling = 5 (balanced midpoint — the player
 * has done nothing yet), growing the canopy toward full raises it to 10
 * (stewardship), over-harvesting + ecological degradation lower it to 0
 * (exploitation).
 *
 * Composition (clamped to [0,10], rounded to an integer):
 *   score = 5
 *         + canopyGrowthBonus      // +0..5: leaves grown beyond the sapling start
 *         - canopyLossPenalty       // -0..2.5: AGGRESSIVE over-harvesting only (W70)
 *         - ecoDamagePenalty        // -0..2.5: health / soil / air / biodiversity loss
 *         + ecoActionBonus          // +0..6: eco-positive actions (W70)
 *         - exploitPenalty          // -0..5: over-harvesting + stress + defoliations (W70)
 *
 * W70 (playtest 4): complete rewrite of the penalty/bonus balance to fix:
 *   1. Canopy-loss penalty firing on sustainable harvest (score dropped 5→4
 *      in first 2 days of eco-play because effective leaves dipped below 50).
 *      Now the penalty ONLY fires when foliage drops below 25 (50% of sapling
 *      start) — sustainable harvesting at the recommended rate never triggers
 *      it.
 *   2. Score fluctuating between 5-6 instead of steadily climbing. Eco-action
 *      bonus cap raised from +4 to +6 (equipment +1.5, research +2.0, forest
 *      +1.5, biodiversity +1.0) so the margin over the canopy-loss penalty is
 *      wider and eco-play reliably hits 6-7+.
 *   3. Exploit penalty plateauing at 3. Cap raised from -3 to -5 (clearCut
 *      -2.0, stress -1.5, defoliations -1.0, sustained low-biodiversity -0.5)
 *      so sustained clear-cutting drives the score toward 0-1.
 *   4. Slow stewardship recovery after eco pivot. Active eco-action bonuses
 *      (reforest plantings, equipment owned) are larger and fire immediately,
 *      so a player who pivots from exploit to eco sees the score recover
 *      within 1-2 days, not 5+.
 */

/** The sapling's starting leaf count (initial-state.ts:222 — `currentLeaves: 50`). */
const SAPLING_START_LEAVES = 50;

/**
 * W70: the canopy-loss penalty only fires when foliage drops below this
 * threshold (50% of the sapling start = 25 leaves). Pre-fix it fired whenever
 * foliage was below 50, which happened during every sustainable harvest cycle
 * (the tree regrows between harvests but dips to ~26-30 effective leaves).
 * At 25 leaves the player is clearly over-harvesting (harvesting > 50% of
 * foliage in one action, or harvesting faster than regrowth).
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
  // W71: sustainable forestry is an eco-bridge research (reduces clear-cut
  // biodiversity impact by 50%), so it counts toward the eco-research bonus.
  'research:sustainable-forestry',
  // W71 (Phase 2B): eco research nodes.
  'research:mycorrhizal-network',
  'research:composting',
  'research:tree-census',
  'research:forest-school',
  'research:genetic-reservoir',
]);

/** The sapling baseline forest coverage. */
const FOREST_BASELINE = 0.3;

/**
 * Compute the sustainability score (0–10, integer) for a game state. Pure —
 * no side effects, deterministic. Returns 5 for the pristine initial state.
 */
export function computeSustainabilityScore(state: GameState): number {
  const tree = state.originalTree;
  const env = state.world.environment;
  const leaves = tree.foliage.currentLeaves;
  const capacity = Math.max(tree.foliage.leafCapacity, SAPLING_START_LEAVES + 1);

  // --- stewardship: canopy grown beyond the sapling start → up to +5 ---
  const growthRange = capacity - SAPLING_START_LEAVES;
  const canopyGrowth = clamp((leaves - SAPLING_START_LEAVES) / growthRange, 0, 1);
  const canopyGrowthBonus = canopyGrowth * 5;

  // --- W70 (playtest 4): canopy-loss penalty ONLY for aggressive over-harvesting.
  // Pre-fix this fired whenever leaves < 50 (the sapling start), which happened
  // during every sustainable harvest cycle (the tree dips to ~26-30 effective
  // leaves after a harvest, then regrows). Now the penalty only fires when
  // foliage drops below CANOPY_LOSS_THRESHOLD (25 leaves = 50% of start),
  // which only happens from aggressive clear-cutting, not sustainable harvests.
  const canopyLoss = clamp((CANOPY_LOSS_THRESHOLD - leaves) / CANOPY_LOSS_THRESHOLD, 0, 1);
  const canopyLossPenalty = canopyLoss * 2.5;

  // --- exploitation: ecological degradation → up to -2.5. ---
  const ecoDamageRaw =
    clamp((ECO_THRESHOLD - (env.ecosystemResilience ?? 0.8)) / ECO_THRESHOLD, 0, 1) * 0.5 +
    clamp((ECO_THRESHOLD - (env.biodiversity?.index ?? 0.8)) / ECO_THRESHOLD, 0, 1) * 0.5 +
    clamp((ECO_THRESHOLD - (env.soil?.health ?? 1)) / ECO_THRESHOLD, 0, 1) * 0.5 +
    (1 - (env.airQuality ?? 1)) * 0.5 +
    clamp(env.soil?.contamination ?? 0, 0, 1) * 0.5 +
    clamp(env.landUse?.degraded ?? 0, 0, 1) * 0.5;
  const ecoDamagePenalty = clamp(ecoDamageRaw, 0, 1) * 2.5;

  // --- W70 (playtest 4): eco-action bonus → up to +6.
  // Raised from +4 to +6 so eco-play reliably hits 6-7+ (pre-fix it fluctuated
  // between 5-6 because the bonuses barely exceeded the canopy-loss penalty).
  //   1. Equipment sequestration: +0..1.5 (unchanged).
  //   2. Eco-research: +0.5 per node, up to 4 nodes = +2.0 (was cap 1.5).
  //   3. Forest coverage above baseline: +0..1.5 (was +0..1.0). Each reforest
  //      planting bumps forest coverage ~5%; at 100% coverage the bonus is
  //      full +1.5, giving a clear rising reward.
  //   4. Biodiversity above 0.7: +0..1.0 (was +0..0.5 at 0.8+). Lowered the
  //      start threshold from 0.8 to 0.7 so the bonus kicks in earlier (the
  //      eco-player typically sustains 0.72-0.76 biodiversity).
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

  // W70: biodiversityBonus starts at 0 when biodiversity = 0.8 (the pristine
  // start, so the "pristine = 5" anchor holds) and rises to +1.0 at 0.9+.
  // The threshold is 0.8 (not 0.7) so the pristine-start fixture doesn't trip
  // the bonus. An eco-player who sustains biodiversity above 0.8 gets the
  // reward; one who lets it drop below 0.8 gets nothing.
  const biodiversityIndex = env.biodiversity?.index ?? 0.8;
  const biodiversityBonus = clamp((biodiversityIndex - 0.8) / (0.9 - 0.8), 0, 1) * 1.0;

  const ecoActionBonus = equipmentBonus + researchBonus + forestBonus + biodiversityBonus;

  // --- W70→W71 (playtest 4→5): exploit penalty → up to -5.
  // Raised from -3 to -5 so sustained clear-cutting drives the score toward
  // 0-1 (pre-fix it plateaued at 3). Added a sustained-low-biodiversity
  // penalty so the "Last Tree Standing" path has escalating consequences.
  //   1. Clear-cut: foliage below 25 leaves → -0..2.0 (was -0..1.5).
  //   2. Stress above 0.2 → -0..1.5 (W71: lowered from 0.3 to 0.2 so the
  //      penalty fires earlier — pre-fix the exploit-player saw no score
  //      consequence for 8 days because stress took that long to cross 30%).
  //   3. Recent severe defoliations → -0..1.0 (was -0..0.5).
  //   4. Sustained low biodiversity (< 0.4) → -0..0.5 (new).
  //   5. W71: Recent over-harvest penalty — fires when the player has
  //      harvested more than 2× the recommended rate in the last 3 sim-days.
  //      This gives immediate feedback for greedy starts (2 days of max
  //      harvesting now drops the score from 5 to 4 without waiting for
  //      stress to accumulate). -0..1.0 based on the over-harvest ratio.
  const clearCutPenalty = canopyLoss * 2.0;
  const stressPenalty = clamp(((tree.stress ?? 0) - 0.2) / 0.8, 0, 1) * 1.5;
  const SECONDS_PER_DAY = 86_400;
  const nowSec = state.clock?.elapsedSeconds ?? 0;
  const recentDefoliations = (tree.damage ?? []).filter(
    (d) => d.type === 'severe-defoliation' && d.appliedAt >= (nowSec - 90 * SECONDS_PER_DAY),
  ).length;
  const defoliationPenalty = clamp(recentDefoliations * 0.25, 0, 1.0);
  const lowBiodiversityPenalty = clamp((0.4 - biodiversityIndex) / 0.4, 0, 1) * 0.5;

  // W71: recent over-harvest penalty. Counts severe-defoliation events in
  // the last 3 sim-days (not 90) — a single max harvest (50% of foliage)
  // records a severe-defoliation, so 2-3 greedy days in a row triggers this.
  const recentOverHarvestCount = (tree.damage ?? []).filter(
    (d) => d.type === 'severe-defoliation' && d.appliedAt >= (nowSec - 3 * SECONDS_PER_DAY),
  ).length;
  const overHarvestPenalty = clamp(recentOverHarvestCount * 0.4, 0, 1.0);

  const exploitPenalty = clearCutPenalty + stressPenalty + defoliationPenalty + lowBiodiversityPenalty + overHarvestPenalty;

  const score = 5 + canopyGrowthBonus - canopyLossPenalty - ecoDamagePenalty + ecoActionBonus - exploitPenalty;
  return clamp(Math.round(score), 0, 10);
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

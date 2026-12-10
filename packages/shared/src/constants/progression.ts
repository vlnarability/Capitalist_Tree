/**
 * Progression provisional constants (P9a — TDD §5.7 / §11, GDD §11 Progression
 * and Generations, §12 Player Objectives).
 *
 * Every value in this file is a provisional tuning decision for the
 * ProgressionSystem (P9b — research unlocking, trait application, achievement
 * evaluation, prestige reset). They live here, in a single file, so they can
 * be tuned in one place during playtesting rather than scattered as magic
 * numbers across the system (matching the convention in
 * `packages/shared/src/constants/provisional.ts`).
 *
 * CONVENTION (GDD §17): each constant carries a `// PROVISIONAL (GDD §17:
 * <item>)` comment pointing at the GDD entry it resolves. When a value is
 * promoted from "provisional" to "decided" via playtesting, move it to a new
 * `decided.ts` sibling and remove the `PROVISIONAL_` prefix.
 */

// PROVISIONAL (GDD §17: Prestige and Generational Progression — §11.3)
//
// Base genetic-legacy points earned per completed generation, BEFORE trait
// bonuses and the prestige multiplier. The ProgressionSystem (P9b) credits
// `base + activeTraits * PROVISIONAL_PRESTIGE_LEGACY_MULTIPLIER_PER_TRAIT`,
// scaled by `prestige.prestigeMultiplier`, when a `prestige-reset` action
// finalises a generation. Tunable — the starting balance of the prestige
// economy.
export const PROVISIONAL_PRESTIGE_BASE_LEGACY_POINTS_PER_GENERATION = 10;

// PROVISIONAL (GDD §17: Prestige and Generational Progression — §11.2 / §11.3)
//
// Bonus genetic-legacy points earned per active (expressed) trait the lineage
// carries into the prestige reset. Rewards the player for building a rich
// genetic legacy (GDD §11.2). Stacks linearly with the active-trait count.
export const PROVISIONAL_PRESTIGE_LEGACY_MULTIPLIER_PER_TRAIT = 2;

// PROVISIONAL (GDD §17: Prestige and Generational Progression — §11.3)
//
// Minimum simulation days the current generation must have run before a
// `prestige-reset` is allowed. Prevents instant-reset farming. The
// ProgressionSystem (P9b) rejects the action with `GenerationTooEarlyError`
// if `clock.day - generationHistory[current].startDate / SECONDS_PER_DAY`
// is below this threshold.
export const PROVISIONAL_PRESTIGE_GENERATION_MIN_DURATION_DAYS = 120;

// PROVISIONAL (GDD §17: Prestige and Generational Progression — §11.2 Genetic
// Legacy / GAP-19 reproduction-seeding)
//
// Genetic-legacy points granted per seed planted via the `plant-seed` action
// (GAP-19 / GDD §11.2 — the seed production → planting loop). The BiologySystem
// produces seeds (`seed-dispersed`, fed by `alloc.reproduction`); `plant-seed`
// consumes one + credits this many points to `prestige.geneticLegacyPoints` — a
// mid-generation earning mechanism that supplements the generation-end bonus
// (`PROVISIONAL_PRESTIGE_BASE_LEGACY_POINTS_PER_GENERATION` = 10 + 2/trait). A
// mature tree produces ~2-3 seeds/sim-year, so seeds add a modest supplement to
// the generation bonus (the generation-end reset remains the main earner). The
// points fund `unlock-research` (GDD §11.2 — genetic legacy unlocks research).
// Tunable — the per-seed reward rate.
export const PROVISIONAL_PROGRESSION_LEGACY_POINTS_PER_SEED = 1;

// PROVISIONAL (GDD §17: Prestige and Generational Progression — §11.3)
//
// Fraction (0–1) of unlocked research that is PRESERVED across a prestige
// reset. The remainder is reset (the player re-earns it in the new
// generation). Genetic-legacy points, acquired traits, the original-tree
// lineage id, and the full generation history are ALWAYS preserved (GDD §11.2
// / §11.3) — this constant only governs how much research survives. 0.5 means
// half the unlocked research nodes carry over.
export const PROVISIONAL_PRESTIGE_PRESERVED_RESOURCES = 0.5;

// PROVISIONAL (GDD §17: Prestige and Generational Progression — §11.2)
//
// Cost scaling multiplier per research-node tier. The ProgressionSystem (P9b)
// applies research-node costs as defined in content (genetic-legacy points),
// but this factor scales the effective cost upward for higher-tier nodes
// (those with longer prerequisite chains) to keep deep research expensive.
// Applied as `effectiveCost = definition.cost * (1 + tier * multiplier)`
// where `tier` = the node's prerequisite depth.
export const PROVISIONAL_RESEARCH_COST_MULTIPLIER = 0.25;

// W68 (playtest M2): the cash cost (minor units) per genetic-legacy-point of
// an environment-category research node unlocked via the `unlock-eco-research`
// action (the early-game cash path). $7 (700 minor) per GL point → Carbon
// Capture (22 pts) = $154, Soil Restoration (16 pts) = $112, Biodiversity
// Enhancement (24 pts) = $168.
// W71 (playtest 5): reduced from $10 → $7 per GL point. Pre-fix the three
// eco-research nodes cost $680 total, cash-starving the eco-player by Day 6.
// At $7/point the total is $434, leaving ~$250 for reforest + expenses.
export const PROVISIONAL_ECO_RESEARCH_CASH_PER_GL_POINT: bigint = 700n;

// PROVISIONAL (GDD §17: Prestige and Generational Progression — §11.2)
//
// Default magnitude (0–1) at which a genetic trait is expressed when the
// `activate-trait` action is dispatched without an explicit `magnitude`. The
// ProgressionSystem (P9b) clamps any provided magnitude to [0, 1] and applies
// this default when the payload omits it.
export const PROVISIONAL_TRAIT_MAGNITUDE_DEFAULT = 0.75;

// PROVISIONAL (GDD §17: Prestige and Generational Progression — §12)
//
// How often (in simulation ticks) the ProgressionSystem (P9b) re-evaluates
// achievement completion. Achievements are checked on a slower cadence than
// per-tick state advances (the evaluation reads across many systems — cash,
// biodiversity, generation count — so running it every tick is wasteful).
// 60 ticks = 60 simulation minutes = 1 real minute at 1x speed.
// PROMOTED to ./decided.ts as ACHIEVEMENT_CHECK_INTERVAL_TICKS (DR-14 Q7.5,
// 2026-12-01). Re-exported here under the PROVISIONAL_ name for backward compat;
// new code should import the unprefixed name from @capitalist-tree/shared.
export { ACHIEVEMENT_CHECK_INTERVAL_TICKS as PROVISIONAL_ACHIEVEMENT_CHECK_INTERVAL_TICKS } from './decided.js';

// PROMOTED to ./decided.ts as PRESTIGE_MULTIPLIER_PER_GENERATION (DR-14 Q7.6,
// 2026-12-01 — W85 staged). Was a LOCAL const in
// simulation/src/progression/prestige.ts; promoted across the package boundary
// so the originating file imports it from @capitalist-tree/shared. Re-exported
// here under the PROVISIONAL_ name for backward compat; prestige.ts imports the
// PROVISIONAL_ alias (keeps its usage sites unchanged). No value change.
export { PRESTIGE_MULTIPLIER_PER_GENERATION as PROVISIONAL_PRESTIGE_MULTIPLIER_PER_GENERATION } from './decided.js';

// ---------------------------------------------------------------------------
// P11 (W18 / RV4-F-M6): shared achievement + objective thresholds. Pre-fix,
// the achievement (achievements.ts) + objective (objectives.ts) evaluators
// each declared their OWN local threshold constants — they drifted: the
// achievement's DESTRUCTION_FOREST_MAX was 0.1 while the objective's
// DESTRUCTION_THRESHOLD (used for both biodiversity + forest) was 0.2. These
// shared constants ensure both evaluators read identical thresholds so the
// "great-restoration" achievement + objective + the "last-tree" pair measure
// the same bar.
// ---------------------------------------------------------------------------

/** Restoration threshold (GDD §12 The Great Restoration): indicators ≥ this. */
export const PROVISIONAL_RESTORATION_THRESHOLD = 0.8;
/** Destruction threshold (GDD §12 The Last Tree): indicators ≤ this. */
export const PROVISIONAL_DESTRUCTION_THRESHOLD = 0.2;

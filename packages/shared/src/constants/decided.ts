/**
 * Decided constants — values promoted from `./provisional.ts` after validation.
 *
 * Per the convention in `./provisional.ts`: when a provisional value is
 * confirmed via playtesting/validation, it moves here, drops the `PROVISIONAL_`
 * prefix, + is no longer considered subject to the tuning loop. Each entry
 * below carries the validation that promoted it.
 *
 * Promotion criteria (W73, 2026-11-25): only STRUCTURAL / FOUNDATIONAL
 * constants are promoted here — timing, the fixed-timestep, the speed-control
 * surface, + the calendar. These are load-bearing across the engine
 * architecture + are exercised by the DR-1 design-promise bot
 * (`packages/simulation/test/dr1-long-run.test.ts`, 5yr) + the 25yr/100yr
 * long-horizon runners (`_w77-long-horizon.test.ts` /
 * `_w57-long-horizon-100yr.test.ts`) without surfacing any need to retune.
 *
 * Balance/economy tuning values (starting cash, inflation/interest rates,
 * default species/currency) REMAIN in `provisional.ts` — they are GDD §17
 * items whose final values depend on the long-horizon balance validation the
 * 100yr runner provides, + W58 will wire the inflation/issuance cadence.
 * Premature promotion would freeze unvalidated balance.
 *
 * Backward compat: `provisional.ts` re-exports each promoted constant under its
 * old `PROVISIONAL_` name so existing imports keep working; new code should
 * import the unprefixed names from here (or `@capitalist-tree/shared`).
 */

// DECIDED (promoted from PROVISIONAL_REAL_TO_SIM_SECONDS — GDD §17: exact
// real-time-to-simulation-time relationship).
//
// At 1x speed (factor 60 — 1 real second = 60 simulation seconds):
//   1 real second  = 1 simulation minute (= 60 sim seconds)
//   1 real minute  = 1 simulation hour (3_600 sim sec)
//   1 real hour    = 2.5 simulation days (216_000 sim sec)
//   1 real day     = 2 simulation months (60 sim days = 5_184_000 sim sec)
//
// Note: an earlier draft of the provisional comment read "1 real hour = 1
// simulation day" and "1 real day = 1 simulation month", which corresponds to
// factor 24, not factor 60. The VALUE below (60) was always correct; only the
// comment math was wrong. See packages/shared/src/constants/offline.ts for the
// chunk-count consequences (30 real days = 1_800 chunks at factor 60).
//
// This is the relationship between wall-clock time and in-game time when the
// speed multiplier is 1. The TimeSystem does NOT use this directly; the
// consumer (apps/web) converts wall-clock elapsed real seconds to elapsed
// simulation seconds via `simSeconds = realSeconds * REAL_TO_SIM_SECONDS * speed`.
//
// Promoted 2026-11-25 (W73): the entire time architecture (offline chunking,
// the rAF accumulator in `use-engine-game.ts`, the DR-1 bot, the 25yr/100yr
// runners) is built on factor 60 + no validation surfaced a need to retune.
// The GDD §17 item is de facto resolved.
export const REAL_TO_SIM_SECONDS = 60;

// DECIDED (promoted from PROVISIONAL_SIMULATION_STEP_SECONDS — TDD §6.2: fixed
// timestep "one simulation update per in-game minute").
//
// One simulation step = 60 simulation seconds = 1 in-game minute.
//
// Promoted 2026-11-25 (W73): the fixed-timestep granularity is load-bearing
// across the engine (the `advance` splittability contract, the rAF
// accumulator, the perf-gate) + has been benchmarked via the DR-1 bot + the
// long-horizon runners. TDD §6.2's "benchmark it" caveat is discharged.
export const SIMULATION_STEP_SECONDS = 60;

// DECIDED (promoted from PROVISIONAL_SPEED_* — GDD §4.1: simulation speeds).
//
// The speed multipliers exposed by the speed control.
//
// Promoted 2026-11-25 (W73): the speed-control options (0/1/5/15/60x) are a
// settled UI/UX surface, not balance tuning — the player-facing speed ladder
// is fixed for launch.
export const SPEED_PAUSED = 0;
export const SPEED_1X = 1;
export const SPEED_5X = 5;
export const SPEED_15X = 15;
export const SPEED_60X = 60;

// Canonical ordered list of speed multipliers exposed by the UI.
export const SPEED_MULTIPLIERS: readonly number[] = [
  SPEED_PAUSED,
  SPEED_1X,
  SPEED_5X,
  SPEED_15X,
  SPEED_60X,
] as const;

// DECIDED (promoted from PROVISIONAL_DAYS_PER_SEASON / _DAYS_PER_YEAR —
// GDD §4.4: seasons).
//
// Number of in-game days per season. 30 days/season × 4 seasons = 120 days/year.
//
// Promoted 2026-11-25 (W73): the 120-day calendar is load-bearing — the 25yr
// (3000d) + 100yr (12000d) long-horizon runners, every season/age computation,
// + the DR-1 bot all depend on it. It is structural (calendar length), not a
// balance rate; the balance rates that depend on it stay provisional.
export const DAYS_PER_SEASON = 30;
export const DAYS_PER_YEAR = DAYS_PER_SEASON * 4; // 120

// ---------------------------------------------------------------------------
// DR-14 (2026-12-01) — expanded promotion scope: tested tuning constants.
//
// The W73 scope above (structural/foundational only) is extended by DR-14 to
// include tuning constants whose values are exercised by the DR-1 bot + the
// long-horizon runners + are no longer subject to the tuning loop. Balance/
// economy rates (starting cash, inflation, interest, moneySupplyGrowth cap)
// REMAIN provisional — gated on the W82 100yr run (DR-14 qualification 2).
// Each promoted constant below is re-exported from its original constants file
// under the old PROVISIONAL_ name for backward compat; new code should import
// the unprefixed names. Retune after playtest.
// ---------------------------------------------------------------------------

// DECIDED (promoted from PROVISIONAL_ACHIEVEMENT_CHECK_INTERVAL_TICKS —
// DR-14 Q7.5, 2026-12-01). The ProgressionSystem achievement-evaluation
// throttle: re-evaluate every 60 ticks (60 sim-minutes = 1 real minute at 1x).
// A settled cadence (the evaluation reads across many systems — cash,
// biodiversity, generation count — so per-tick is wasteful); exercised by the
// DR-1 bot + achievement tests. Re-exported from progression.ts under the
// PROVISIONAL_ name for backward compat.
export const ACHIEVEMENT_CHECK_INTERVAL_TICKS = 60;

// DECIDED (promoted from PROVISIONAL_REGIONAL_AGGREGATION_WEIGHTS — DR-14
// Q14.1, 2026-12-01). Regional indicators aggregate population-weighted (a
// populous region's collapsing ecosystem weighs heavily on the global average —
// GDD §10.2 "A healthy global average must not conceal a collapsing local
// ecosystem"); `'area'` is the alternative. Population-weighting is the standard
// + settled choice; exercised by the EventSystem + regional tests. Re-exported
// from events.ts under the PROVISIONAL_ name for backward compat.
export const REGIONAL_AGGREGATION_WEIGHTS = 'population' as 'population' | 'area';

// ---------------------------------------------------------------------------
// W85 staged promotion (2026-12-01) — local @provisional constants promoted
// across the package boundary. Each was a LOCAL const in a simulation source
// file (NOT in packages/shared), per the "R-P*-N: local @provisional" carry-
// forward convention. W85 promotes them to decided.ts (the canonical home for
// resolved constants) + re-exports each from provisional.ts under the old name
// so the originating file imports it from `@capitalist-tree/shared` instead of
// declaring it locally. No value change; no consumer rewrite (the import sites
// keep the same name). These are tuning constants exercised by the DR-1 bot +
// the long-horizon runners + are no longer on the tuning loop. Retune after
// playtest.
// ---------------------------------------------------------------------------

// DECIDED (promoted from the local PROVISIONAL_PRESTIGE_MULTIPLIER_PER_GENERATION
// in simulation/src/progression/prestige.ts — DR-14 Q7.6, 2026-12-01). The
// per-generation prestige-multiplier growth constant: `prestigeMultiplier = 1 +
// PRESTIGE_MULTIPLIER_PER_GENERATION * totalGenerations` (GDD §11.3 — prestige
// is generational progress, not a numerical reset-for-multiplier). 0.1 ≈ each
// completed generation grows the multiplier by 10%. Exercised by the
// applyPrestigeReset path + prestige tests. Re-exported from provisional.ts
// under the PROVISIONAL_ name for backward compat; prestige.ts imports it from
// @capitalist-tree/shared.
export const PRESTIGE_MULTIPLIER_PER_GENERATION = 0.1;

// DECIDED (promoted from the local PROVISIONAL_POLICY_ADJUSTMENT_RATE in
// simulation/src/events/global.ts — DR-14 Q14.2, 2026-12-01). The fraction by
// which the government tightens environmental regulations / raises the carbon
// tax per unit of degradation, per policy-decision cycle (GDD §148-152 —
// influence over governments + regulations). 0.05 ≈ the government moves 5% of
// the way toward maximum stringency per cycle when degradation is total.
// Exercised by updateGovernmentPolicy + the event-policy tests. Re-exported
// from provisional.ts under the PROVISIONAL_ name for backward compat; global.ts
// imports it from @capitalist-tree/shared (the POLICY_CONSTANTS export object
// references the imported value unchanged).
export const POLICY_ADJUSTMENT_RATE = 0.05;

// DECIDED (promoted from the local BUSINESS_VALUATION_INTERVAL_SECONDS in
// simulation/src/business/valuation.ts — DR-14 Q9.5, 2026-12-01). The cadence
// on which the BusinessSystem recomputes a business's valuation, in simulation
// seconds. One sim day (86400 s) — valuation refreshes once per in-game day,
// not every tick, so it does not flicker with per-tick wage/input payments
// (TDD §11 — valuation ≠ liquidity). Exercised by the BusinessSystem valuation
// recompute + business tests. Re-exported from provisional.ts under the SAME
// name (no PROVISIONAL_ prefix — the original local const never carried one)
// for backward compat; valuation.ts imports it from @capitalist-tree/shared.
export const BUSINESS_VALUATION_INTERVAL_SECONDS = 24 * 60 * 60;

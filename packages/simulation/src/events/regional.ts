/**
 * Regional environment evolution + global aggregation (P10b — TDD §6.4 Event
 * Scheduling, TDD line 200 EventSystem; GDD §10.2 Regional Environments,
 * §10.1 Global Indicators, §10.3 Environmental Feedback).
 *
 * Pure helpers used by the EventSystem (slot #12,
 * `packages/simulation/src/systems/events.ts`):
 *
 *   - `seedDefaultRegions(state)` — populate `eventState.global.regions`
 *     with a small @provisional set of representative biomes on the first
 *     EventSystem tick (the v13 migration leaves `regions` empty; the
 *     EventSystem seeds it — `packages/simulation/src/initial-state.ts`
 *     documents this). Idempotent — a non-empty `regions` list is preserved.
 *   - `evolveRegions(state, dtSeconds)` — each region's indicators drift
 *     over time: pollution accumulates from `industrialActivity` and decays
 *     naturally; `soilHealth` / `waterAvailability` / `biodiversity` /
 *     `forestCoverage` recover toward baseline at
 *     `PROVISIONAL_EVENT_RECOVERY_RATE` minus pollution-driven stress
 *     (GDD §10.3 — recovery is possible but costly). Regions whose
 *     biodiversity drops below `PROVISIONAL_SPECIES_EXTINCTION_THRESHOLD`
 *     lose biodiversity irreversibly and ratchet the global
 *     `speciesExtinctionRate` up permanently (GDD §10.3 — species extinction
 *     is irreversible). Emits `regional-condition-shifted` when an indicator
 *     crosses a threshold (GDD §10.2 — a collapsing local ecosystem must be
 *     visible).
 *   - `aggregateGlobalIndicators(state)` — compute the global
 *     `aggregatedIndicators` averages from regional conditions, weighted by
 *     `PROVISIONAL_REGIONAL_AGGREGATION_WEIGHTS` (`'population'` weights each
 *     region by its `population`; `'area'` falls back to equal weighting —
 *     RegionState has no `area` field). Tracks the MIN regional values
 *     alongside the averages so a healthy global average cannot conceal a
 *     collapsing local ecosystem (GDD §10.2). Preserves
 *     `atmosphericCarbon` / `globalTemperature` (P7 EnvironmentSystem /
 *     P10c climate-feedback domain) and `speciesExtinctionRate` (irreversible
 *     accumulator updated by `evolveRegions`).
 *
 * All helpers are pure: they return a new state (and events) without mutating
 * the input (TDD §4.1, §18.4). Deterministic given (state, params) (TDD
 * §18.3) — no RNG (the EventSystem RNG fork is DEFERRED as R-P10-N).
 */
import type {
  GameState,
  SimulationEvent,
  RegionState,
  GlobalAggregatedIndicators,
} from '@capitalist-tree/shared';
import {
  PROVISIONAL_EVENT_RECOVERY_RATE,
  PROVISIONAL_REGIONAL_AGGREGATION_WEIGHTS,
  PROVISIONAL_SPECIES_EXTINCTION_THRESHOLD,
  PROVISIONAL_EVENT_SPECIES_EXTINCTION_RATE_CAP,
} from '@capitalist-tree/shared';
import { deriveEcosystemResilience } from '../systems/environment.js';
import { aggregateResearchEffects } from '../progression/research-effects.js';

const SECONDS_PER_DAY = 24 * 60 * 60;

// ---------------------------------------------------------------------------
// Local @provisional tuning constants (GDD §17 — regional granularity +
// environmental recovery timescales) — R-P10-1
// ---------------------------------------------------------------------------
// These resolve GDD §17 design decisions for the regional drift model. P10a
// stamped the cadence / threshold / recovery constants in
// `packages/shared/src/constants/events.ts`; the drift *rates* below are
// @provisional tuning values local to the simulation package (rule 10). They
// are pure data — promote them to packages/shared once playtesting settles.

// PROVISIONAL (GDD §17: Regional simulation granularity)
// Pollution load accumulated per unit of `industrialActivity` per sim day,
// split across air (full), water (half), soil (third). A region with
// industrialActivity 0.5 accumulates ~5 air-pollution load per sim day.
// PROVISIONAL — final rate depends on playtesting how fast pollution builds.
const PROVISIONAL_EVENT_POLLUTION_RATE = 10;

// PROVISIONAL (GDD §17: Environmental recovery timescales)
// Fraction of each pollution medium that decays naturally per sim day (the
// environment's own assimilation capacity). 0.05 ≈ 5% per day, so pollution
// reaches equilibrium when accumulation equals decay. PROVISIONAL.
const PROVISIONAL_EVENT_POLLUTION_DECAY_RATE = 0.05;

// W62 (2026-11-24): passive industrialActivity decay rate per sim day.
// Pre-W62, industrialActivity had NO passive decay — it only decreased via the
// soil-gated climate feedback (climate.ts: soilDeficit × 0.001 × days), which is
// far too slow + only fires once soil is already degraded. So each harvest's IA
// delta (+0.012 for 12 leaves, +0.025 for 25 leaves — handlers.ts:308-310)
// accumulated forever (a ratchet, clamped at 1.0). Conservative harvesting
// (12 leaves/28d) piled IA onto the home region faster than the climate feedback
// could remove it, collapsing the env even under sustainable play (the W59 bot
// found forestCoverage 0.300→0.110 + biodiversity 0.800→0.241 by day 95). The
// decay means a harvest's IA delta mostly decays before the next, so conservative
// harvesting reaches a low equilibrium IA rather than ratcheting toward the 0.4
// destruction threshold. The climate feedback (soil-degradation-driven IA
// reduction) still runs on top of this passive decay for the acute-collapse case.
//
// W69 (2026-11-24): raised 2%/day → 5%/day. The W67 fix (bot reads the REGIONAL
// aggregated indicators instead of the tree-derived env.forestCoverage) revealed
// that the W62 2%/day decay was too slow: the sustainable equilibrium IA
// (~0.021 at 2% decay) generated pollutionStress (~0.038/day) that EXCEEDED the
// biodiversity recovery term (0.009/day at b=0.7), so the home region's
// biodiversity collapsed + the regional env crashed (sustainable 0.79→0.24 by
// day 120, extractive collapsed day 66, recovery stuck at ~0.25). The W62 "env
// stable at 0.300" was an artifact of the tree-derived forestCoverage being
// floored at the 0.3 sapling baseline (W62 part 2). At 5%/day, the sustainable
// equilibrium IA drops to ~0.0086 → pollutionStress ~0.0155/day < biodiversity
// recovery 0.009/day... net positive, so the home region's biodiversity recovers
// + the regional env stays stable under conservative harvesting. Extractive play
// (max harvests, tree dies ~day 44) adds little IA before death; the 5%/day decay
// clears it within ~60d, so the env recovers after exploitation stops (~1yr with
// the W65 slow biodiversity recovery).
const PROVISIONAL_EVENT_IA_DECAY_RATE = 0.05;

// W65: recovery factor for biodiversity BELOW the extinction threshold (0.2).
// Pre-W65, biodiversity below 0.2 could ONLY degrade (the else branch in
// evolveRegions subtracted pollutionStress but never added recovery) — so any
// brief dip below 0.2 permanently floored the region's biodiversity. The home
// region (50% of the population-weighted average) would cross 0.2 during ~25-30
// days of aggressive harvesting + never recover, pinning avgBiodiversity at
// ~0.25 forever — making the DR-1 "recovery ≥1yr" target unverifiable. Below
// 0.2, recovery now runs at this fraction of the normal rate
// (0.03 × 1/6 = 0.005/day): slow enough that recovering from near-0 to >0.5
// takes ~150d (~1.25yr), preserving the "collapse is very hard to reverse"
// intent while making recovery possible. The speciesExtinctionRate ratchet
// (climate.ts:326) still fires below 0.2, so the collapse remains costly.
const PROVISIONAL_EVENT_EXTINCTION_RECOVERY_FACTOR = 1 / 6;

// PROVISIONAL (GDD §17: Environmental recovery timescales)
// Total pollution load (air + water + soil) at which ecosystem stress ≈ 1 per
// sim day (i.e. a region with this much pollution loses ~1 full point of
// soilHealth per day absent recovery). Scales the pollution→stress mapping.
// PROVISIONAL.
const PROVISIONAL_EVENT_POLLUTION_STRESS_SCALE = 200;

// PROVISIONAL (GDD §17: Environmental recovery timescales)
// Species-extinction-rate increment per sim day a region spends below
// `PROVISIONAL_SPECIES_EXTINCTION_THRESHOLD` (GDD §10.3 — irreversible). 0.01
// ≈ one full unit of extinction rate per 100 sim days in collapse.
// PROVISIONAL.
const PROVISIONAL_EVENT_EXTINCTION_RATE = 0.01;

// ---------------------------------------------------------------------------
// Thresholds for `regional-condition-shifted` emission (GDD §10.2)
// ---------------------------------------------------------------------------
// A regional indicator crossing one of these values emits a
// `regional-condition-shifted` event so the UI / audit layer can surface a
// collapsing local ecosystem even when the global average is healthy. The
// biodiversity list also includes the extinction threshold. @provisional.
const REGIONAL_THRESHOLDS: ReadonlyArray<number> = [0.2, 0.3, 0.5, 0.7];

/** Clamp a number into [0, 1]. */
function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** True if `before` and `after` are on opposite sides of `threshold`. */
function crossedThreshold(before: number, after: number, threshold: number): boolean {
  return (before - threshold) * (after - threshold) < 0 || after === threshold;
}

/**
 * The indicator fields tracked for threshold crossings (the 0-1 regional
 * fields — `industrialActivity` is also 0-1 but its crossings are policy
 * signals, surfaced by `updateGovernmentPolicy` instead).
 */
type ThresholdField =
  | 'soilHealth'
  | 'waterAvailability'
  | 'biodiversity'
  | 'forestCoverage';

/**
 * Build `regional-condition-shifted` events for every threshold a region's
 * indicators crossed between `before` and `after`. Biodiversity additionally
 * checks the `PROVISIONAL_SPECIES_EXTINCTION_THRESHOLD`. Emits at `now`.
 */
function thresholdCrossingEvents(
  regionId: string,
  before: RegionState,
  after: RegionState,
  now: number,
): SimulationEvent[] {
  const events: SimulationEvent[] = [];
  const fields: ThresholdField[] = [
    'soilHealth',
    'waterAvailability',
    'biodiversity',
    'forestCoverage',
  ];
  for (const field of fields) {
    const b = before[field];
    const a = after[field];
    const thresholds =
      field === 'biodiversity'
        ? [...REGIONAL_THRESHOLDS, PROVISIONAL_SPECIES_EXTINCTION_THRESHOLD]
        : REGIONAL_THRESHOLDS;
    for (const t of thresholds) {
      if (crossedThreshold(b, a, t)) {
        events.push({
          type: 'regional-condition-shifted',
          at: now,
          payload: {
            regionId,
            field,
            previousValue: b,
            currentValue: a,
            region: after,
          },
        });
      }
    }
  }
  return events;
}

// ---------------------------------------------------------------------------
// Default regional seeding (first EventSystem tick)
// ---------------------------------------------------------------------------

/**
 * @provisional default regions seeded on the first EventSystem tick when
 * `eventState.global.regions` is empty (GDD §10.2 — regions have their own
 * climate / soil / water / biodiversity / forest / industry / pollution /
 * vulnerabilities). Four representative biomes spanning the climate + industry
 * + vulnerability space so the regional drift + aggregation have meaningful
 * input from tick one. P10c may replace this with a content registry of
 * regions (mirroring the businesses / fertilizers / weather content pattern);
 * until then these @provisional defaults live here (rule 10).
 *
 * Populations size the `'population'` aggregation weighting
 * (`PROVISIONAL_REGIONAL_AGGREGATION_WEIGHTS`).
 */
// W43 (biodiversity-collapse fix): the default regions' `industrialActivity`
// was lowered from 0.2-0.5 to a pre-industrial baseline (0.01-0.02) so the
// world does NOT auto-collapse biodiversity via background NPC pollution.
// Pre-W43, the auto-seeded IA drove pollution stress ~20× stronger than the
// 0.01 recovery term, collapsing biodiversity 0.80→0.00 in 21 sim days with
// no player action (the destruction objective became trivially reachable +
// restoration impossible). Starting pollution is set to the per-region
// steady-state for the new IA (IA × 200 / 100 / 60 for air / water / soil)
// so regions begin at equilibrium (no initial transient). The player drives
// IA up via `applyPlayerEnvironmentalImpact` (businesses / automation) to
// pursue the destruction path. See biodiversity-rebalance.test.ts.
const DEFAULT_REGIONS: readonly RegionState[] = [
  // W71 (Phase 1B): 3×3 grid — (0,0) top-left through (2,2) bottom-right.
  // The home region (center, 1,1) is owned by the player at start.
  {
    id: 'region:temperate-lowlands',
    name: 'Temperate Lowlands',
    climate: { temperatureBaseline: 12, precipitationBaseline: 0.6, humidityBaseline: 0.6 },
    soilHealth: 0.7,
    waterAvailability: 0.7,
    biodiversity: 0.7,
    forestCoverage: 0.4,
    industrialActivity: 0.02,
    pollution: { air: 4, water: 2, soil: 1 },
    vulnerabilities: [],
    population: 10_000_000,
    // W71: home region — center of the grid, owned at start.
    gridX: 1,
    gridY: 1,
    ownedByPlayer: true,
  },
  {
    id: 'region:tropical-rainforest',
    name: 'Tropical Rainforest',
    climate: { temperatureBaseline: 26, precipitationBaseline: 0.9, humidityBaseline: 0.8 },
    soilHealth: 0.6,
    waterAvailability: 0.8,
    biodiversity: 0.9,
    forestCoverage: 0.8,
    industrialActivity: 0.015,
    pollution: { air: 3, water: 1.5, soil: 1 },
    vulnerabilities: ['biodiversity-fragile', 'flood-risk'],
    population: 5_000_000,
    gridX: 2,
    gridY: 0,
    ownedByPlayer: false,
  },
  {
    id: 'region:arid-highlands',
    name: 'Arid Highlands',
    climate: { temperatureBaseline: 18, precipitationBaseline: 0.2, humidityBaseline: 0.3 },
    soilHealth: 0.4,
    waterAvailability: 0.3,
    biodiversity: 0.3,
    forestCoverage: 0.1,
    industrialActivity: 0.015,
    pollution: { air: 3, water: 1.5, soil: 1 },
    vulnerabilities: ['drought-prone'],
    population: 3_000_000,
    gridX: 0,
    gridY: 0,
    ownedByPlayer: false,
  },
  {
    id: 'region:boreal-taiga',
    name: 'Boreal Taiga',
    climate: { temperatureBaseline: 2, precipitationBaseline: 0.4, humidityBaseline: 0.5 },
    soilHealth: 0.5,
    waterAvailability: 0.5,
    biodiversity: 0.6,
    forestCoverage: 0.7,
    industrialActivity: 0.01,
    pollution: { air: 2, water: 1, soil: 0.5 },
    vulnerabilities: ['biodiversity-fragile'],
    population: 2_000_000,
    gridX: 0,
    gridY: 2,
    ownedByPlayer: false,
  },
  // W71: 5 new regions to fill the 3×3 grid.
  {
    id: 'region:coastal-wetlands',
    name: 'Coastal Wetlands',
    climate: { temperatureBaseline: 16, precipitationBaseline: 0.8, humidityBaseline: 0.9 },
    soilHealth: 0.65,
    waterAvailability: 0.9,
    biodiversity: 0.75,
    forestCoverage: 0.3,
    industrialActivity: 0.01,
    pollution: { air: 2, water: 1, soil: 0.5 },
    vulnerabilities: ['flood-risk'],
    population: 4_000_000,
    gridX: 1,
    gridY: 0,
    ownedByPlayer: false,
  },
  {
    id: 'region:mountain-pass',
    name: 'Mountain Pass',
    climate: { temperatureBaseline: 8, precipitationBaseline: 0.5, humidityBaseline: 0.4 },
    soilHealth: 0.5,
    waterAvailability: 0.5,
    biodiversity: 0.5,
    forestCoverage: 0.4,
    industrialActivity: 0.01,
    pollution: { air: 2, water: 1, soil: 0.5 },
    vulnerabilities: ['drought-prone'],
    population: 1_000_000,
    gridX: 2,
    gridY: 1,
    ownedByPlayer: false,
  },
  {
    id: 'region:grassland-plains',
    name: 'Grassland Plains',
    climate: { temperatureBaseline: 14, precipitationBaseline: 0.4, humidityBaseline: 0.5 },
    soilHealth: 0.6,
    waterAvailability: 0.5,
    biodiversity: 0.55,
    forestCoverage: 0.15,
    industrialActivity: 0.02,
    pollution: { air: 3, water: 1.5, soil: 1 },
    vulnerabilities: [],
    population: 6_000_000,
    gridX: 0,
    gridY: 1,
    ownedByPlayer: false,
  },
  {
    id: 'region:river-delta',
    name: 'River Delta',
    climate: { temperatureBaseline: 20, precipitationBaseline: 0.7, humidityBaseline: 0.7 },
    soilHealth: 0.7,
    waterAvailability: 0.85,
    biodiversity: 0.8,
    forestCoverage: 0.5,
    industrialActivity: 0.015,
    pollution: { air: 3, water: 2, soil: 1 },
    vulnerabilities: ['flood-risk'],
    population: 8_000_000,
    gridX: 1,
    gridY: 2,
    ownedByPlayer: false,
  },
  {
    id: 'region:desert-basin',
    name: 'Desert Basin',
    climate: { temperatureBaseline: 25, precipitationBaseline: 0.1, humidityBaseline: 0.2 },
    soilHealth: 0.3,
    waterAvailability: 0.15,
    biodiversity: 0.2,
    forestCoverage: 0.05,
    industrialActivity: 0.01,
    pollution: { air: 2, water: 0.5, soil: 0.5 },
    vulnerabilities: ['drought-prone'],
    population: 500_000,
    gridX: 2,
    gridY: 2,
    ownedByPlayer: false,
  },
];

/**
 * Seed `eventState.global.regions` with the @provisional default biomes when
 * empty (first EventSystem tick). Idempotent — a non-empty `regions` list is
 * preserved verbatim. Pure: returns a new state.
 *
 * W72 (mode-persistence fix): apply the active New Game+ mode's
 * `startingBiodiversity` / `startingForestCoverage` overrides to ALL regions
 * when seeding. Pre-fix, the overrides were only applied to the global
 * `env.biodiversity.index` / `env.forestCoverage` in `initializeState`, but
 * `aggregateGlobalIndicators` overwrites those every tick with the
 * population-weighted average of all 9 regions — which were seeded from
 * DEFAULT_REGIONS with hardcoded values. So Eco (start 0) and Exploit (start
 * 0.9) both converged to the same ~0.6-0.7 average as Normal within ~30 days.
 * Applying the overrides to all regions makes the global average start at the
 * mode value, so the mode's starting condition actually persists until the
 * player's actions (or passive recovery) shift it.
 */
export function seedDefaultRegions(state: GameState): GameState {
  if (state.eventState.global.regions.length > 0) {
    return state;
  }
  // W72: read mode overrides for startingBiodiversity / startingForestCoverage.
  const mods = state.world.modeModifiers;
  const modeBio = mods.startingBiodiversity as number | undefined;
  const modeForest = mods.startingForestCoverage as number | undefined;

  const regions = DEFAULT_REGIONS.map((r) => {
    const copy = { ...r, climate: { ...r.climate }, pollution: { ...r.pollution } };
    if (modeBio !== undefined) {
      copy.biodiversity = Math.max(0, Math.min(1, modeBio));
    }
    if (modeForest !== undefined) {
      copy.forestCoverage = Math.max(0, Math.min(1, modeForest));
    }
    return copy;
  });

  return {
    ...state,
    eventState: {
      ...state.eventState,
      global: {
        ...state.eventState.global,
        regions,
        // W72: sync aggregatedIndicators to the mode overrides so the first
        // tick's display matches before aggregateGlobalIndicators runs.
        aggregatedIndicators: {
          ...state.eventState.global.aggregatedIndicators,
          avgBiodiversity: modeBio !== undefined ? Math.max(0, Math.min(1, modeBio)) : state.eventState.global.aggregatedIndicators.avgBiodiversity,
          avgForestCoverage: modeForest !== undefined ? Math.max(0, Math.min(1, modeForest)) : state.eventState.global.aggregatedIndicators.avgForestCoverage,
        },
      },
    },
  };
}

// ---------------------------------------------------------------------------
// evolveRegions — per-tick regional drift (GDD §10.3)
// ---------------------------------------------------------------------------

/**
 * Evolve each region's environmental indicators over `dtSeconds` (GDD §10.3 —
 * environmental damage creates secondary consequences; recovery is costly;
 * species extinction is irreversible). Pure: returns a new state +
 * `regional-condition-shifted` events for threshold crossings.
 *
 * Drift model (@provisional — GDD §17):
 *   - Pollution accumulates from `industrialActivity` (`PROVISIONAL_EVENT_
 *     POLLUTION_RATE` per day, split air/water/soil) and decays naturally
 *     (`PROVISIONAL_EVENT_POLLUTION_DECAY_RATE` per day — the environment's
 *     assimilation capacity).
 *   - `soilHealth` / `waterAvailability` / `forestCoverage` recover toward
 *     baseline at `PROVISIONAL_EVENT_RECOVERY_RATE` per day, minus
 *     pollution-driven stress (total pollution / `PROVISIONAL_EVENT_
 *     POLLUTION_STRESS_SCALE`).
 *   - `biodiversity` recovers the same way ABOVE
 *     `PROVISIONAL_SPECIES_EXTINCTION_THRESHOLD`; BELOW the threshold it does
 *     NOT recover (irreversible collapse — GDD §10.3) and the global
 *     `speciesExtinctionRate` ratchets up by `PROVISIONAL_EVENT_EXTINCTION_
 *     RATE` per day.
 *
 * A no-op when `dtSeconds <= 0` or `regions` is empty. Deterministic given
 * (state, dtSeconds) — no RNG (R-P10-N).
 */
export function evolveRegions(
  state: GameState,
  dtSeconds: number,
): { state: GameState; events: SimulationEvent[] } {
  if (dtSeconds <= 0) {
    return { state, events: [] };
  }
  const regions = state.eventState.global.regions;
  if (regions.length === 0) {
    return { state, events: [] };
  }

  const days = dtSeconds / SECONDS_PER_DAY;
  const events: SimulationEvent[] = [];
  let speciesExtinctionRate = state.eventState.global.aggregatedIndicators.speciesExtinctionRate;
  // W43: typed research bonuses (biodiversity-enhancement / soil-restoration
  // nodes) — added to the per-day recovery terms below. Computed once per
  // evolveRegions call (cheap — loops the save's research-node records).
  const researchBonuses = aggregateResearchEffects(state);

  const evolvedRegions = regions.map((region) => {
    const before = region;

    // Pollution accumulation + natural decay.
    const accumulation = region.industrialActivity * PROVISIONAL_EVENT_POLLUTION_RATE * days;
    const decayFactor = Math.pow(1 - PROVISIONAL_EVENT_POLLUTION_DECAY_RATE, days);
    const pollution = {
      air: Math.max(0, region.pollution.air * decayFactor + accumulation),
      water: Math.max(0, region.pollution.water * decayFactor + accumulation * 0.5),
      soil: Math.max(0, region.pollution.soil * decayFactor + accumulation * 0.3),
    };

    // Ecosystem stress from the total pollution load.
    const totalPollution = pollution.air + pollution.water + pollution.soil;
    const pollutionStress = (totalPollution / PROVISIONAL_EVENT_POLLUTION_STRESS_SCALE) * days;

    // W62: passive industrialActivity decay. Pre-W62, IA never decayed here
    // (only via the soil-gated climate feedback in climate.ts, which is too
    // slow), so each harvest's IA delta accumulated forever. The decay applies
    // AFTER the pollution accumulation (which uses the current IA) so the
    // pollution reflects this step's activity, then the IA relaxes for the next.
    const industrialActivity = clamp01(
      region.industrialActivity * Math.pow(1 - PROVISIONAL_EVENT_IA_DECAY_RATE, days),
    );

    // Recovery toward baseline (GDD §10.3 — recovery is possible but costly).
    // W43: biodiversity + soilHealth recovery terms include the typed research
    // bonuses (biodiversity-enhancement / soil-restoration nodes) — pre-W43
    // these nodes were description-only no-ops. waterAvailability +
    // forestCoverage use the base rate (no research bonus wired yet).
    const recovery = PROVISIONAL_EVENT_RECOVERY_RATE * days;
    const biodiversityRecovery =
      (PROVISIONAL_EVENT_RECOVERY_RATE + researchBonuses.biodiversityRecoveryBonus) * days;
    const soilHealthRecovery =
      (PROVISIONAL_EVENT_RECOVERY_RATE + researchBonuses.soilHealthRecoveryBonus) * days;

    const soilHealth = clamp01(
      region.soilHealth + soilHealthRecovery * (1 - region.soilHealth) - pollutionStress,
    );
    const waterAvailability = clamp01(
      region.waterAvailability + recovery * (1 - region.waterAvailability) - pollutionStress * 0.5,
    );
    const forestCoverage = clamp01(
      // W68 (playtest C1): reduced the passive forestCoverage decline from
      // 0.3 → 0.2 so eco-play (solar panels, sustainable harvesting) can keep
      // forest coverage net-positive. The destruction path still works — it's
      // driven by player industrialActivity (businesses, clear-cutting), not
      // background decline.
      region.forestCoverage + recovery * (1 - region.forestCoverage) - pollutionStress * 0.2,
    );

    // Biodiversity — collapse below the extinction threshold is very hard to
    // reverse (GDD §10.3). Above the threshold it recovers like the other
    // indicators; below it, recovery is throttled to a small fraction of the
    // normal rate (W65) + the global speciesExtinctionRate ratchets up.
    //
    // W71 (playtest 5): added a deforestation-acceleration term. When forest
    // coverage is also declining (the exploit path), biodiversity declines
    // FASTER — habitat loss compounds species loss. The acceleration is
    // proportional to how far forest coverage is below the region's biodiversity
    // (a forest-below-biodiversity gap means the habitat can't support the
    // current species count). This makes the "Last Tree Standing" ending
    // reachable in ~25-30 days of sustained clear-cutting instead of 60+.
    let biodiversity: number;
    // W71: deforestation acceleration — when forestCoverage < biodiversity,
    // the habitat loss drives additional biodiversity decline.
    const deforestationStress = clamp01(
      (region.biodiversity - region.forestCoverage) * 0.5,
    ) * days;
    if (region.biodiversity >= PROVISIONAL_SPECIES_EXTINCTION_THRESHOLD) {
      biodiversity = clamp01(
        region.biodiversity + biodiversityRecovery * (1 - region.biodiversity) - pollutionStress * 0.15 - deforestationStress * 0.3,
      );
    } else {
      // W65: below the extinction threshold, recovery is NOT strictly
      // irreversible — it runs at a throttled rate (1/6 of normal = 0.005/day)
      // so recovering from near-0 to >0.5 takes ~150d (~1.25yr). Pre-W65 this
      // branch only degraded, permanently flooring any region that dipped below
      // 0.2. The speciesExtinctionRate ratchet below still fires, so the
      // collapse remains costly.
      const slowRecovery = biodiversityRecovery * PROVISIONAL_EVENT_EXTINCTION_RECOVERY_FACTOR;
      biodiversity = clamp01(
        region.biodiversity + slowRecovery * (1 - region.biodiversity) - pollutionStress * 0.15 - deforestationStress * 0.3,
      );
    }
    if (biodiversity < PROVISIONAL_SPECIES_EXTINCTION_THRESHOLD) {
      // P11 (W16 / RV4-F-M9): cap at the saturation value — extinction is
      // already total at 1.0; pre-fix this accumulated without bound.
      speciesExtinctionRate = Math.min(
        PROVISIONAL_EVENT_SPECIES_EXTINCTION_RATE_CAP,
        speciesExtinctionRate + PROVISIONAL_EVENT_EXTINCTION_RATE * days,
      );
    }

    const after: RegionState = {
      ...region,
      industrialActivity,
      pollution,
      soilHealth,
      waterAvailability,
      forestCoverage,
      biodiversity,
    };

    // Surface threshold crossings (GDD §10.2 — a collapsing local ecosystem
    // must be visible even when the global average is healthy).
    events.push(...thresholdCrossingEvents(region.id, before, after, state.clock.elapsedSeconds));

    return after;
  });

  // Targeted clone (P10c perf — avoids a full structuredClone per tick). Only
  // the eventState.global path being modified is cloned (regions + the
  // irreversible speciesExtinctionRate accumulator on aggregatedIndicators);
  // the rest of the state is shared by reference. Pure: the frozen input is
  // never touched (new objects at every modified level).
  const next: GameState = {
    ...state,
    eventState: {
      ...state.eventState,
      global: {
        ...state.eventState.global,
        regions: evolvedRegions,
        aggregatedIndicators: {
          ...state.eventState.global.aggregatedIndicators,
          speciesExtinctionRate,
        },
      },
    },
  };

  return { state: next, events };
}

// ---------------------------------------------------------------------------
// aggregateGlobalIndicators — global averages from regional conditions
// (GDD §10.1 / §10.2)
// ---------------------------------------------------------------------------

/** The min regional values tracked alongside the global averages. */
export interface RegionalMinima {
  readonly soilHealth: number;
  readonly waterAvailability: number;
  readonly biodiversity: number;
  readonly forestCoverage: number;
}

/**
 * Compute the min regional indicator values across all regions (GDD §10.2 —
 * "A healthy global average must not conceal a collapsing local ecosystem").
 * Returns `null` when there are no regions. Pure.
 */
export function minRegionalIndicators(state: GameState): RegionalMinima | null {
  const regions = state.eventState.global.regions;
  if (regions.length === 0) {
    return null;
  }
  let minSoil = Infinity;
  let minWater = Infinity;
  let minBiodiversity = Infinity;
  let minForest = Infinity;
  for (const r of regions) {
    minSoil = Math.min(minSoil, r.soilHealth);
    minWater = Math.min(minWater, r.waterAvailability);
    minBiodiversity = Math.min(minBiodiversity, r.biodiversity);
    minForest = Math.min(minForest, r.forestCoverage);
  }
  return {
    soilHealth: minSoil,
    waterAvailability: minWater,
    biodiversity: minBiodiversity,
    forestCoverage: minForest,
  };
}

/**
 * Recompute the global `aggregatedIndicators` averages from regional
 * conditions (GDD §10.1 — global indicators derived from regional; §10.2 — a
 * healthy global average must not conceal a collapsing local ecosystem).
 * Pure: returns a new state + the min regional values alongside the averages.
 *
 * Weighting (`PROVISIONAL_REGIONAL_AGGREGATION_WEIGHTS`):
 *   - `'population'` — each region weighted by its `population` (a populous
 *     region's collapsing ecosystem weighs heavily on the global average).
 *   - `'area'` — RegionState has no `area` field, so this falls back to equal
 *     weighting (one region, one vote).
 *
 * Recomputes `avgSoilHealth` / `avgBiodiversity` / `avgForestCoverage` /
 * `ecosystemResilience` (a @provisional composite: 0.5*biodiversity +
 * 0.3*forestCoverage + 0.2*soilHealth). Preserves `atmosphericCarbon` +
 * `globalTemperature` (P7 EnvironmentSystem / P10c climate-feedback domain)
 * and `speciesExtinctionRate` (irreversible accumulator updated by
 * `evolveRegions`).
 *
 * A no-op when `regions` is empty. Deterministic given `state` — no RNG.
 */
export function aggregateGlobalIndicators(
  state: GameState,
): { state: GameState; events: SimulationEvent[]; minIndicators: RegionalMinima | null } {
  const regions = state.eventState.global.regions;
  if (regions.length === 0) {
    return { state, events: [], minIndicators: null };
  }

  // Compute weights.
  let weights: number[];
  if (PROVISIONAL_REGIONAL_AGGREGATION_WEIGHTS === 'population') {
    weights = regions.map((r) => r.population);
  } else {
    // 'area' — RegionState has no area field; fall back to equal weighting.
    weights = regions.map(() => 1);
  }
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  if (totalWeight <= 0) {
    // All-zero populations (or area fallback) — equal weighting.
    weights = regions.map(() => 1);
  }
  const norm = weights.reduce((a, b) => a + b, 0);

  const avg = (sel: (r: RegionState) => number): number => {
    let acc = 0;
    for (let i = 0; i < regions.length; i++) {
      acc += sel(regions[i]!) * weights[i]!;
    }
    return acc / norm;
  };

  const avgSoilHealth = clamp01(avg((r) => r.soilHealth));
  const avgBiodiversity = clamp01(avg((r) => r.biodiversity));
  const avgForestCoverage = clamp01(avg((r) => r.forestCoverage));
  // @provisional composite (GDD §17 — ecosystem resilience derivation).
  // W43: add the typed ecosystem-resilience research bonus (biodiversity-
  // enhancement node) — pre-W43 this bonus was a description-only no-op.
  const resilienceBonuses = aggregateResearchEffects(state);
  const ecosystemResilience = clamp01(
    0.5 * avgBiodiversity + 0.3 * avgForestCoverage + 0.2 * avgSoilHealth +
      resilienceBonuses.ecosystemResilienceBonus,
  );

  const minIndicators = minRegionalIndicators(state);

  const next: GameState = {
    ...state,
    eventState: {
      ...state.eventState,
      global: {
        ...state.eventState.global,
        aggregatedIndicators: {
          ...state.eventState.global.aggregatedIndicators,
          avgSoilHealth,
          avgBiodiversity,
          avgForestCoverage,
          ecosystemResilience,
        },
      },
    },
    world: {
      ...state.world,
      environment: {
        ...state.world.environment,
        // W37 (RV4-F-H4 first clause): `env.biodiversity.index` is now a DERIVED
        // rollup of the per-region average — the single canonical producer is
        // `evolveRegions` (above). This keeps the 4 P7 side-readers
        // (deriveEcosystemResilience, environment-biodiversity notifications,
        // the offline catch-up snapshot, + applyEnvironmentalImpact's transient
        // write) aligned with the P10 slice achievements/objectives read.
        // `speciesPopulations` is left untouched (no consumer reads it post-W7).
        biodiversity: {
          ...state.world.environment.biodiversity,
          index: avgBiodiversity,
        },
        // Re-derive resilience from the new index so it is consistent at
        // end-of-tick (the EnvironmentSystem step #10 derivation ran BEFORE
        // this rollup + would otherwise be one-tick stale).
        ecosystemResilience: deriveEcosystemResilience({
          ...state.world.environment,
          biodiversity: {
            ...state.world.environment.biodiversity,
            index: avgBiodiversity,
          },
        }),
      },
    },
  };

  return { state: next, events: [], minIndicators };
}

/**
 * Read-only access to the @provisional drift constants for tests + future
 * tuning promotion. Exposed so tests can assert the drift model without
 * hard-coding magic numbers.
 */
export const REGIONAL_DRIFT_CONSTANTS = {
  PROVISIONAL_EVENT_POLLUTION_RATE,
  PROVISIONAL_EVENT_POLLUTION_DECAY_RATE,
  PROVISIONAL_EVENT_POLLUTION_STRESS_SCALE,
  PROVISIONAL_EVENT_EXTINCTION_RATE,
  REGIONAL_THRESHOLDS,
} as const;

/**
 * Read-only access to the @provisional default regions seeded on the first
 * EventSystem tick (tests assert the seeding without re-deriving the list).
 */
export const DEFAULT_REGION_IDS: readonly string[] = DEFAULT_REGIONS.map((r) => r.id);

/**
 * Composite-ecosystem-resilience weights (@provisional — GDD §17). Exposed so
 * tests can assert the resilience formula without hard-coding.
 */
export const ECOSYSTEM_RESILIENCE_WEIGHTS = { biodiversity: 0.5, forestCoverage: 0.3, soilHealth: 0.2 } as const;

// Reference the imported GlobalAggregatedIndicators type so the import is
// preserved for downstream type narrowing (the aggregation builds a partial
// of this type).
export type { GlobalAggregatedIndicators };

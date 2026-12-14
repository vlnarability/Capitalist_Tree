import { z } from 'zod';
import { nutrientStateSchema } from './tree.js';
import { weatherStateSchema } from './weather.js';
import { PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT } from '../constants/environment.js';
import { PROVISIONAL_WEATHER_DEFAULT_CLIMATE_ID } from '../constants/resources.js';

export const speciesPopulationSchema = z.object({
  speciesId: z.string(),
  population: z.number().nonnegative(),
});
export type SpeciesPopulation = z.infer<typeof speciesPopulationSchema>;

/**
 * A queued slow-release fertilizer dose (Q8.7). NPK amounts still waiting to
 * release into the active soil pool + the remaining release duration (sim-
 * days). The ResourceSystem drains a time-proportional fraction each tick
 * (`drainSlowRelease` in `resources/nutrients.ts`). Populated only by
 * `apply-fertilizer` with `releaseMode: 'slow'`.
 */
export const slowReleaseEntrySchema = z.object({
  nitrogen: z.number().nonnegative(),
  phosphorus: z.number().nonnegative(),
  potassium: z.number().nonnegative(),
  remainingDays: z.number().positive(),
});
export type SlowReleaseEntry = z.infer<typeof slowReleaseEntrySchema>;

/**
 * Global environmental state (TDD §5.5, §8.3, §9.2; GDD §10, §170).
 *
 * Regional environments will eventually reuse this shape (TDD §5.5 note).
 * All fields are physical quantities; P0 leaves them at neutral defaults.
 *
 * P2 additions to `soil`:
 *   - `soilWater: number` — soil water content (L) for the water-balance
 *     model. Inputs (rainfall, irrigation), outputs (evaporation, drainage,
 *     tree uptake, runoff). Lives on `environment.soil` (not on `freshwater`)
 *     because it's the per-plot soil moisture the ResourceSystem owns.
 *   - `ph`, `compaction`, `microbialActivity: number` — soil-health inputs
 *     (TDD §8.3 "Potential variables"). Q8.8 verification (2026-12-02):
 *     `microbialActivity` is genuinely modeled (mutated each tick by
 *     `stepSoil` toward `microbialTarget(organicMatter)`, which itself is
 *     replenished by the ResourceSystem — a live, player-influenced driver);
 *     `compaction` is half-modeled (decays toward 0 each tick via `stepSoil`,
 *     but nothing ever INCREASES it, so it is inert in a fresh game starting at
 *     0 — equipment/business `soilDegradation` routes to `soil.health`, not to
 *     compaction); `ph` is a pure stub (read as a static input by
 *     `computeSoilHealth` + water/nutrient uptake, but never mutated post-init
 *     — stays at 6.5 for the life of every save). P12-D (GAP-20) wired all
 *     three into the READ path; the WRITE path is complete only for
 *     `microbialActivity`. The per-field comments below carry the per-field
 *     verdict. Wiring `compaction`-increase (from equipment traffic) or `ph`
 *     dynamics (acid rain / liming) is a balance-affecting modeling addition
 *     (shifts soil-health trajectories → determinism-test re-baselining) +
 *     is deferred.
 *
 * P7a additions (TDD §13 Environment System, §9.2 Climate Model; GDD §10,
 * §28, §59–67, §170; resolves R-P6-3 / R-P6-4 from
 * docs/offline-automation.md §6.3 / §6.4):
 *   - `atmosphere.methaneConcentration`, `atmosphere.nitrousOxideConcentration`,
 *     `atmosphere.aerosols` — the other major GHGs + aerosols for a richer
 *     climate model (GDD §170). Methane (CH4) and nitrous oxide (N2O) are
 *     potent GHGs; aerosols are net-cooling (negative = cooling, positive =
 *     warming). The EnvironmentSystem (P7b) folds these into
 *     `climateForcing`. Defaults to real-world-ish baselines (1.9 / 0.33 / 0).
 *   - `climateForcing: number` — net radiative forcing in W/m^2, derived from
 *     the GHG concentrations (CO2 + CH4 + N2O) minus aerosol cooling. The
 *     EnvironmentSystem computes it each tick; it drives `globalTemperature`.
 *   - `seaLevelRise: number` — mm above baseline, the long-term consequence
 *     of sustained warming (GDD §170). Advances each sim year with warming.
 *   - `energy: { stored, capacity, generationRate, consumptionRate }` — the
 *     energy pool P6 lacked (R-P6-3). The `solar-panel` equipment (P6b1)
 *     generates into `stored`; the `battery` raises `capacity`; automation
 *     `energyConsumption` debits `stored` (wired in P7c). Until then energy
 *     consumption is reported-but-unenforced, but the pool now exists so the
 *     data path is in place.
 *   - `landUse: { developed, degraded, protected }` — the land-use
 *     accumulators P6b2's `landDisturbance` had no target for (R-P6-4). Each
 *     is a fraction in [0, 1]. `landDisturbance` now increments `degraded`
 *     (wired in P7c); the schema field exists now so the migration can seed
 *     it and the EnvironmentSystem (P7b) can read it.
 *
 * All P7a fields have Zod `.default(...)` so v8 saves parse cleanly under v9
 * even without re-running the migration, and the v8 -> v9 migration backfills
 * them explicitly so consumers can rely on their presence (matching the
 * v3 -> v4 / v5 -> v6 / v6 -> v7 convention).
 */
export const environmentStateSchema = z.object({
  atmosphere: z.object({
    co2Concentration: z.number().nonnegative(),
    emissions: z.number(),
    sequestration: z.number(),
    /**
     * Atmospheric methane (CH4) concentration in ppm (TDD §9.2, GDD §170).
     * Potent GHG — ~28× CO2's warming potential per molecule. The
     * EnvironmentSystem (P7b) folds it into `climateForcing`. Default 1.9
     * (real-world-ish baseline). Backfilled by the v8 -> v9 migration.
     */
    methaneConcentration: z.number().nonnegative().default(1.9),
    /**
     * Atmospheric nitrous oxide (N2O) concentration in ppm (TDD §9.2, GDD
     * §170). Potent long-lived GHG — ~265× CO2's warming potential. Default
     * 0.33 (real-world-ish baseline). Backfilled by the v8 -> v9 migration.
     */
    nitrousOxideConcentration: z.number().nonnegative().default(0.33),
    /**
     * Net aerosol forcing contribution (TDD §9.2, GDD §170). Aerosols are
     * net-cooling (sulphate, dust) or net-warming (black carbon); the sign
     * convention is negative = cooling, positive = warming. The
     * EnvironmentSystem adds this directly to `climateForcing`. Default 0
     * (no aerosol perturbation). Backfilled by the v8 -> v9 migration.
     */
    aerosols: z.number().default(0),
  }),
  soil: z.object({
    health: z.number().min(0).max(1),
    organicMatter: z.number().nonnegative(),
    contamination: z.number().nonnegative(),
    nutrients: nutrientStateSchema,
    /**
     * Slow-release nutrient queue (Q8.7). Each entry is a dose of NPK + a
     * remaining release duration (sim-days). The ResourceSystem drains a
     * time-proportional fraction into `nutrients` each tick (capped at
     * capacity; overflow lost to leach/runoff). Populated only by
     * `apply-fertilizer` with `releaseMode: 'slow'` (default 'instant' =
     * today's behavior, queue stays empty). Default [] (backward-compatible
     * with pre-Q8.7 saves — they deserialize cleanly via safeParse, no
     * schema-version bump, mirroring the `nutrientRunoff` / `airQuality`
     * precedent among the reproduction fields).
     */
    slowReleaseQueue: z.array(slowReleaseEntrySchema).default([]),
    /**
     * Soil water content (L) — P2 addition. Owned and updated each tick by
     * the ResourceSystem. Read by BiologySystem's placeholder via the
     * `freshwater.availability` field which ResourceSystem keeps in sync.
     * Default 0 (backfilled by v3 -> v4 migration for older saves).
     */
    soilWater: z.number().nonnegative().default(0),
    /**
     * Soil pH (0-14 scale, neutral = 7). Q8.8 verdict (2026-12-02): READ as a
     * static input by `computeSoilHealth` (phFraction) + water/nutrient uptake
     * — degraded pH reduces uptake — but NEVER mutated post-init (0 write sites
     * anywhere in the repo); stays at 6.5 for the life of every save. The
     * SOIL_RESTORATION research node's "balances pH" text is description-only
     * (no pH-bonus field exists). Wiring pH dynamics (acid rain from
     * carbonEmissions, liming) is a balance-affecting modeling addition +
     * deferred. Default 6.5 (slightly acidic, ideal for most trees).
     */
    ph: z.number().min(0).max(14).default(6.5),
    /**
     * Soil compaction in [0, 1] (0 = loose, 1 = fully compacted). Q8.8 verdict
     * (2026-12-02): PARTIALLY modeled — DECAYS toward 0 each tick via `stepSoil`
     * (`PROVISIONAL_ENV_COMPACTION_DECAY_RATE`), but nothing ever INCREASES it.
     * Equipment/business `soilDegradation` routes to `soil.health`, NOT to
     * compaction (the inline `soilDegradation` comments saying "compaction from
     * equipment traffic" are misleading — see `environment/impact.ts`). So for a
     * fresh game starting at 0, compaction is inert (`0 − 0*rate = 0`, stays 0
     * forever); it only evolves if a save started compaction > 0. Read by
     * `computeSoilHealth` (compactionFraction) + uptake. Wiring a
     * compaction-increase source (equipment traffic) is a balance-affecting
     * modeling addition + deferred.
     */
    compaction: z.number().min(0).max(1).default(0),
    /**
     * Microbial activity in [0, 1+] (1.0 = baseline). Q8.8 verdict
     * (2026-12-02): GENUINELY modeled — mutated each tick by `stepSoil` toward
     * `microbialTarget(organicMatter)` (`PROVISIONAL_ENV_MICROBIAL_RESPONSE_RATE`),
     * and `organicMatter` is itself replenished each tick by the ResourceSystem
     * (`resource-system.ts`) + is player-influenced. So `microbialActivity`
     * evolves organically in response to a live driver (the only one of the
     * three soil-extension fields with a complete write path). Read by
     * `computeSoilHealth` (microbialFraction) + uptake. Change-over-time test
     * at `environment.test.ts:499`. Above 1.0 means more active than baseline.
     */
    microbialActivity: z.number().min(0).default(1.0),
  }),
  freshwater: z.object({
    availability: z.number().nonnegative(),
    groundwater: z.number().nonnegative(),
    contamination: z.number().nonnegative(),
  }),
  biodiversity: z.object({
    index: z.number().min(0).max(1),
    speciesPopulations: z.array(speciesPopulationSchema),
  }),
  forestCoverage: z.number().min(0).max(1),
  ecosystemResilience: z.number().min(0).max(1),
  globalTemperature: z.number(),
  /**
   * Net radiative forcing in W/m^2 (TDD §9.2, GDD §170). Derived by the
   * EnvironmentSystem (P7b) from the GHG concentrations (CO2 + CH4 + N2O
   * forcing) minus aerosol cooling. Drives `globalTemperature` via
   * `PROVISIONAL_ENV_TEMP_SENSITIVITY_PER_W_M2`. Sign: positive = net warming.
   * Default 0 (no perturbation at baseline). Backfilled by v8 -> v9 migration.
   */
  climateForcing: z.number().default(0),
  /**
   * Sea level rise in mm above baseline (TDD §9.2, GDD §170). Long-term
   * consequence of sustained warming — advanced each sim year by
   * `max(0, globalTemperature - baselineTemp) ×
   * PROVISIONAL_ENV_SEA_LEVEL_RISE_RATE`. Slow on purpose: only visible across
   * many sim years of warming. Default 0. Backfilled by v8 -> v9 migration.
   */
  seaLevelRise: z.number().nonnegative().default(0),
  /**
   * Energy pool (TDD §13 Environment System, GDD §9.1 — resolves R-P6-3).
   * P6b1 defined the `energy` equipment category (`solar-panel`, `battery`)
   * and `AutomationState.energyConsumption`, but P6 had no pool to debit
   * (docs/offline-automation.md §6.3). P7a adds this; P7c wires
   * `energyConsumption` to debit `stored`.
   *   - `stored` — current energy in the pool (energy-units, ≥ 0).
   *   - `capacity` — max the pool can hold (raised when a battery is bought).
   *   - `generationRate` — energy added per sim day (e.g. solar output).
   *   - `consumptionRate` — energy drawn per sim day (automation + baseline).
   * The EnvironmentSystem (P7b) reconciles `stored` from the two rates each
   * tick. Default capacity is `PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT`
   * so a freshly-migrated save can bank surplus once a panel is installed;
   * `stored` defaults to 0 (no legacy save starts with free energy).
   */
  energy: z
    .object({
      stored: z.number().nonnegative(),
      capacity: z.number().nonnegative(),
      generationRate: z.number(),
      consumptionRate: z.number(),
    })
    .default(() => ({
      stored: 0,
      capacity: PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT,
      generationRate: 0,
      consumptionRate: 0,
    })),
  /**
   * Land-use accumulators (TDD §5.5, GDD §10 — resolves R-P6-4). Each is a
   * fraction in [0, 1]. P6b2's `applyEnvironmentalImpact` had no target for
   * `landDisturbance` (docs/offline-automation.md §6.4); P7c routes it to
   * `degraded`. The schema field exists now so the migration seeds it and the
   * EnvironmentSystem (P7b) can read it.
   *   - `developed` — share of the plot built out for industry / automation.
   *   - `degraded` — share damaged by disturbance / contamination / erosion.
   *   - `protected` — share set aside as conserved / restored habitat.
   */
  landUse: z
    .object({
      developed: z.number().min(0).max(1),
      degraded: z.number().min(0).max(1),
      protected: z.number().min(0).max(1),
    })
    .default(() => ({ developed: 0, degraded: 0, protected: 0 })),
  /**
   * P13-A / GAP-21 (GDD §10.1) — the four indicators P3b/P7 deferred. Each is
   * stepped by the EnvironmentSystem (see `packages/simulation/src/environment/
   * indicators.ts`) + defaults to a pristine value so legacy saves deserialize
   * cleanly via safeParse (no schema-version bump required, mirroring the
   * reproduction fields).
   *
   * Air quality in [0, 1] — 1 = clean, 0 = hazardous. Relaxes toward a target
   * set by `atmosphere.emissions` (high emissions → poor air). Recover slow,
   * degrade fast.
   */
  airQuality: z.number().min(0).max(1).default(1),
  /**
   * Ocean health in [0, 1] — 1 = thriving, 0 = dead (GDD §10.1). Relaxes
   * toward a target set by the global-temperature anomaly (warming → bleaching)
   * + excess CO2 (acidification). A long-horizon indicator — only visibly
   * degrades across many sim years of warming.
   */
  oceanHealth: z.number().min(0).max(1).default(1),
  /**
   * Wetland coverage in [0, 1] — share of the plot that's wetland (GDD §10.1).
   * Relaxes toward a target set by `landUse.protected` (restoration) minus
   * `landUse.developed` (drainage). A future wetland-restoration action will
   * push `protected` up; for now it tracks land-use decisions.
   */
  wetlandCoverage: z.number().min(0).max(1).default(0),
  /**
   * Accumulated nutrient runoff (≥ 0, units of nutrients — GDD §10.1). A stock,
   * not a rate: rises when soil nutrients exceed the holding capacity (surplus
   * leaches to waterways) + decays exponentially (biological uptake). Tracks
   * over-fertilization pressure; a future water-quality indicator will consume
   * it.
   */
  nutrientRunoff: z.number().nonnegative().default(0),
  /**
   * W71 (Phase 1A): Aquatic biodiversity in [0, 1] — 1 = thriving, 0 = dead.
   * Driven by overfishing (exploit), wetlands + riparian buffers (eco).
   * Factored into the global biodiversity rollup. Defaults to 0.8 (matches
   * the terrestrial biodiversity pristine start).
   */
  aquaticBiodiversity: z.number().min(0).max(1).default(0.8),
  /**
   * W71 (Phase 1A): Environmental awareness in [0, 1] — raised by the
   * Forest School educational program. Reduces the severity of all pollution
   * events by `awareness × 50%` + increases the effectiveness of eco
   * research by 10%. Defaults to 0 (no awareness at start).
   */
  environmentalAwareness: z.number().min(0).max(1).default(0),
});
export type EnvironmentState = z.infer<typeof environmentStateSchema>;

/**
 * World state — wraps global environment, current weather, plus a stub for
 * regional data. P0 has a single region (the player's land). P2 adds the
 * `weather` field for the WeatherSystem's output.
 */
export const worldStateSchema = z.object({
  environment: environmentStateSchema,
  /**
   * Current weather (P2). Updated once per step by WeatherSystem (slot #2).
   * Read by ResourceSystem (slot #4), BiologySystem (slot #3, via
   * `environment.globalTemperature` until refactored — see R-P2-1), and
   * P4's renderer.
   */
  weather: weatherStateSchema.default(() => ({
    condition: 'sunny' as const,
    temperature: 18,
    intensity: 0.5,
    prevCondition: null,
    daysInCondition: 0,
  })),
  // PROVISIONAL: regional granularity is unresolved (GDD §17). P0 has one
  // implicit region. P6/P9 will expand this into a region map.
  regionId: z.string().min(1),
  /**
   * GAP-17 (DR-11) Phase 3: the active Köppen climate zone id
   * (e.g. `climate:temperate`, `climate:bwh`). Stamped at initialize from
   * `config.climateId`; the WeatherSystem reads it to pick the transition
   * matrix (per-zone weather-event weighting) + the zone's `seasonalBaseTemp`
   * feeds the temperature→growth curve. Defaults to the warm-Dfb temperate
   * zone for back-compat with pre-GAP-17 saves (which have no climateId).
   */
  climateId: z.string().min(1).default(PROVISIONAL_WEATHER_DEFAULT_CLIMATE_ID),
  /**
   * GAP-17 (DR-11) Phase 4: highland elevation (m). Stamped at initialize from
   * `config.elevationM`; the WeatherSystem applies the lapse rate
   * (`applyHighlandModifier`) to the climate's `seasonalBaseTemp` when > 0.
   * Defaults to 0 for back-compat.
   */
  elevationM: z.number().nonnegative().max(4000).default(0),
  /**
   * W71 (Phase 4C): the active New Game+ mode id (e.g. 'ngp:normal',
   * 'ngp:hardcore'). Stamped at initialize from `config.gameMode`. Defaults
   * to 'ngp:normal' for back-compat with pre-W71 saves.
   */
  gameMode: z.string().min(1).default('ngp:normal'),
  /**
   * W71 (Phase 4C): the resolved mode modifiers (the content's
   * `NewGamePlusMode.modifications` object, copied at initialize). Storing
   * the resolved values on state means engine systems can read them without
   * a content lookup each tick. Defaults to an empty record (normal mode).
   */
  modeModifiers: z.record(z.string(), z.unknown()).default({}),
});
export type WorldState = z.infer<typeof worldStateSchema>;

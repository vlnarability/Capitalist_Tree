/**
 * Default GameConfig and GameState factory.
 *
 * `initialize(config)` produces a fresh GameState: a sapling (the original
 * tree) seeded from the species' `initial` block, modest starting cash, day 0 =
 * first day of spring, an empty scheduler, and the RNG seeded from
 * `config.seed`.
 *
 * P1: the sapling's starting biology (height, trunk, leaf capacity, reserves,
 * water, nutrients) is taken from `species.initial`. Different species can
 * start as very different saplings without engine changes (rule 5).
 */
import {
  type GameConfig,
  type GameState,
  type MarketState,
  PROVISIONAL_DEFAULT_CURRENCY_ID,
  PROVISIONAL_DAYS_PER_YEAR,
  PROVISIONAL_INITIAL_INFLATION_RATE,
  PROVISIONAL_INITIAL_INTEREST_RATE,
  PROVISIONAL_SPEED_1X,
  PROVISIONAL_RESOURCE_INITIAL_FRESHWATER_AVAILABILITY,
  PROVISIONAL_RESOURCE_INITIAL_GROUNDWATER,
  PROVISIONAL_RESOURCE_INITIAL_SOIL_WATER,
  PROVISIONAL_RESOURCE_INITIAL_SOIL_NUTRIENTS,
  PROVISIONAL_RESOURCE_INITIAL_ORGANIC_MATTER,
  PROVISIONAL_WEATHER_INITIAL_CONDITION,
  PROVISIONAL_WEATHER_INITIAL_INTENSITY,
  PROVISIONAL_WEATHER_DEFAULT_CLIMATE_ID,
  PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_ID,
  PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_ID,
  PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_LABEL,
  PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_LABEL,
  PROVISIONAL_ECONOMY_MARKET_ACCOUNT_PREFIX,
  PROVISIONAL_ECONOMY_MARKET_INITIAL_SUPPLY,
  PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT,
  PROVISIONAL_PERSONAL_EXPENSE_FOOD_MINOR,
  PROVISIONAL_PERSONAL_EXPENSE_HOUSING_MINOR,
  PROVISIONAL_PERSONAL_EXPENSE_UTILITIES_MINOR,
  PROVISIONAL_PERSONAL_EXPENSE_HEALTHCARE_MINOR,
  PROVISIONAL_PERSONAL_EXPENSE_TRANSPORTATION_MINOR,
} from '@capitalist-tree/shared';
import { findSpeciesById, findClimateById, ALL_MARKETS, getNewGamePlusMode } from '@capitalist-tree/content';
import { seasonFromDay, SECONDS_PER_DAY } from './systems/time-system.js';
import { Rng } from './rng.js';

export const DEFAULT_GAME_CONFIG: GameConfig = {
  seed: 42,
  saveId: 'save-default',
  startingDay: 0,
  startingPersonalCash: '50000', // $500.00 in minor units
  speciesId: 'species:white-oak',
  // GAP-17 (DR-11) Phase 3: default to the warm-Dfb temperate zone (the
  // existing default starting experience — back-compat).
  climateId: PROVISIONAL_WEATHER_DEFAULT_CLIMATE_ID,
  // GAP-17 (DR-11) Phase 4: default sea-level (no highland modifier).
  elevationM: 0,
  currencyId: PROVISIONAL_DEFAULT_CURRENCY_ID,
  // W71 (Phase 4C): default to Normal mode (no modifiers).
  gameMode: 'ngp:normal',
};

/**
 * Build a fresh GameState from a GameConfig.
 *
 * Pure and deterministic: same config -> same state (modulo the `createdAt`
 * timestamp, which is only set if provided in config).
 *
 * Throws if `config.speciesId` is not registered in the content package.
 */
export function initializeState(config: GameConfig): GameState {
  const rng = Rng.fromSeed(config.seed);
  const day = config.startingDay;
  // elapsedSeconds must be consistent with `day` so the TimeSystem's
  // recomputation `day = floor(elapsedSeconds / SECONDS_PER_DAY)` is stable
  // across the first step.
  const startElapsedSeconds = day * SECONDS_PER_DAY;
  // Resolve the climate up front: the initial season (below) + the environment
  // setup (later) both need it. GAP-17 follow-up (b): the season follows the
  // climate's seasonality (wet-dry / polar / four-season day-count profiles —
  // see time-system.ts `seasonFromDay`).
  const climate = findClimateById(config.climateId);
  if (!climate) {
    throw new Error(
      `initializeState: unknown climate id "${config.climateId}". ` +
        `Register the climate in packages/content/src/weather/climate-baselines.ts.`,
    );
  }
  const season = seasonFromDay(day, climate.seasonality);
  const createdAt = config.createdAt ?? 0;

  const species = findSpeciesById(config.speciesId);
  if (!species) {
    throw new Error(
      `initializeState: unknown species id "${config.speciesId}". ` +
        `Register the species in packages/content/src/species/index.ts.`,
    );
  }
  const initialBio = species.initial;

  // W71 (Phase 4C): resolve the New Game+ mode. Falls back to 'ngp:normal'
  // if the id is unknown (graceful degradation rather than throwing — a
  // stale save with a removed mode id should still load). The mode's
  // `modifications` drive starting-condition overrides + runtime multipliers.
  const mode = getNewGamePlusMode(config.gameMode) ?? getNewGamePlusMode('ngp:normal')!;
  const mods = mode.modifications;
  // Starting cash: the mode override (string minor units) takes precedence
  // over config.startingPersonalCash when present.
  const startingPersonalCash = mods.startingCash ?? config.startingPersonalCash;
  // Starting biodiversity / forest / soil overrides (clamped to [0, 1]).
  const startingBiodiversity =
    mods.startingBiodiversity !== undefined
      ? Math.max(0, Math.min(1, mods.startingBiodiversity))
      : 0.8;
  const startingForestCoverage =
    mods.startingForestCoverage !== undefined
      ? Math.max(0, Math.min(1, mods.startingForestCoverage))
      : 0.3;
  const startingSoilHealth =
    mods.startingSoilHealth !== undefined
      ? Math.max(0, Math.min(1, mods.startingSoilHealth))
      : 1;

  // GAP-17 (DR-11) Phase 3: validate + resolve the selected climate zone. The
  // WeatherSystem reads `state.world.climateId` to pick the per-zone transition
  // matrix (per-zone weather-event weighting); the zone's `seasonalBaseTemp`
  // feeds the temperature→growth curve. Defaults to climate:temperate. (The
  // climate was resolved above, before the initial season.)

  // Fork a child RNG for the WeatherSystem at game start. Persisted on
  // `state.rngStreams.weather` so the Markov sequence survives save/load
  // (TDD §18.3 — see docs/simulation.md §6 note).
  const weatherRng = rng.fork('WeatherSystem');

  // PROVISIONAL: starting plot is in a temperate zone. P2 keeps the original
  // P1 default of 18°C so the sapling's first-step photosynthesis matches the
  // P1 baseline; WeatherSystem will overwrite this each tick with the
  // local-temperature derivation.
  const startTempC = 18;

  // P3b: seed the 5 commodity markets from content definitions
  // (water, fertilizer, seeds, food, energy — GDD §8.5). Each market starts
  // with `price = basePrice` (so the inflation index = 1.0 at game start),
  // `supply = PROVISIONAL_ECONOMY_MARKET_INITIAL_SUPPLY`, and
  // `demand = 0`. The EconomySystem recomputes prices each tick based on
  // supply/demand + monetary conditions.
  const markets: MarketState[] = ALL_MARKETS.map((def) => ({
    id: def.id,
    commodityId: def.commodityId,
    price: def.basePrice,
    supply: PROVISIONAL_ECONOMY_MARKET_INITIAL_SUPPLY,
    demand: 0,
    lastPriceUpdate: 0,
    demandInjectedThisTick: '0',
  }));

  // P3b: per-market external accounts. Each market has a dedicated
  // `market:<id>` account that holds the revenue from purchases — the
  // player's cash transfers from `player:personal` to the market's account.
  // P3c+ may drain these to the authority (supplier taxes) or route to
  // player-owned business accounts (TDD §10.5).
  const marketAccounts = ALL_MARKETS.map((def) => ({
    id: `${PROVISIONAL_ECONOMY_MARKET_ACCOUNT_PREFIX}${def.id.replace(/^market:/, '')}`,
    type: 'external' as const,
    label: `Market — ${def.id.replace(/^market:/, '')}`,
    balance: '0',
  }));

  const state: GameState = {
    metadata: {
      saveId: config.saveId,
      version: 1,
      createdAt,
      lastSavedAt: createdAt,
      lastSimulatedAt: createdAt,
      randomSeed: config.seed,
      simulationVersion: 1,
    },
    clock: {
      elapsedSeconds: startElapsedSeconds,
      day,
      season,
      timeOfDay: 0,
      speedMultiplier: PROVISIONAL_SPEED_1X,
      paused: false,
    },
    player: {
      personalCash: startingPersonalCash,
      assets: '0',
      liabilities: '0',
      health: 1,
      happiness: 0.7,
      financialSecurity: 0.5,
      // P3c: cumulative unpaid living-expense days. Starts at 0 — no bills
      // have come due yet. PersonalSystem increments this when a bill fires
      // and the player cannot pay.
      unpaidDays: 0,
      // P12-D follow-up: labor-exhaustion accumulator for the `perform-labor`
      // action. Starts at 0 — the player is rested. PersonalSystem decays it
      // each tick (rest).
      laborExhaustion: 0,
      // W71 (Phase 1A): well-being + guilt sub-indicators.
      wellBeing: 1,
      guilt: 0,
      // W46 (inert-expenses fix): seed `livingExpenses` with the real default
      // amounts (not '0'). Pre-W46 all five categories were seeded to '0' —
      // `getExpenseAmount` masked this at billing time by falling back to the
      // defaults, but the ExpensesSummary UI reads `player.livingExpenses`
      // directly, so the dashboard showed "$0.00 monthly expenses" for the
      // first 30 days even though the system would bill the real $240 on day
      // 30. Seeding the defaults makes the configured amounts visible from
      // tick 0; `getExpenseAmount`'s fallback stays as a safety net for old
      // saves migrated before this fix.
      livingExpenses: {
        food: PROVISIONAL_PERSONAL_EXPENSE_FOOD_MINOR,
        housing: PROVISIONAL_PERSONAL_EXPENSE_HOUSING_MINOR,
        utilities: PROVISIONAL_PERSONAL_EXPENSE_UTILITIES_MINOR,
        healthcare: PROVISIONAL_PERSONAL_EXPENSE_HEALTHCARE_MINOR,
        transportation: PROVISIONAL_PERSONAL_EXPENSE_TRANSPORTATION_MINOR,
      },
      // W46 (inert-expenses fix): sim second of the most recent fired bill.
      // 0 = no bill has fired yet. Used by `ensureNextBillScheduled` to detect
      // "first bill ever" (so it schedules at FIRST_BILL_DELAY = day 1, not the
      // full 30-day cycle boundary). Updated by `processFiredBill` when a bill
      // is processed. Defaults to 0 for fresh saves + backfilled to 0 by the
      // migration for pre-W46 saves.
      lastBillAt: 0,
    },
    originalTree: {
      id: 'original',
      speciesId: config.speciesId,
      isOriginal: true,
      ageDays: 0,
      alive: true,
      structure: {
        height: initialBio.height,
        trunkDiameter: initialBio.trunkDiameter,
        branchDevelopment: initialBio.branchDevelopment,
        structuralIntegrity: 1,
      },
      foliage: {
        // Saplings from a nursery come with starter leaves already budded —
        // enough to bootstrap photosynthesis on day 0 without depleting
        // reserves. 50 leaves ≈ a typical nursery oak sapling's flush.
        // Fewer leaves would not photosynthesize enough to outpace the
        // night maintenance draw on reserves (see docs/biology.md
        // §"Sapling bootstrap").
        // PROVISIONAL: tuned against the species' photosynthesis/maintenance
        // balance.
        currentLeaves: 50,
        leafCapacity: initialBio.leafCapacity,
        activeLeafArea: 0,
        // Start at the spring budding target so the sapling isn't winter-dormant
        // on day 0 (the game starts in spring per DEFAULT_GAME_CONFIG).
        seasonalCondition: 0.5,
        // Accumulator for fractional leaf growth (see growth.ts).
        leafGrowthProgress: 0,
      },
      roots: {
        development: initialBio.rootDevelopment,
        absorptionCapacity: initialBio.absorptionCapacity,
      },
      energy: {
        reserves: initialBio.energyReserves,
        production: 0,
        consumption: 0,
      },
      water: {
        stored: initialBio.waterStored,
        capacity: initialBio.waterCapacity,
      },
      nutrients: { ...initialBio.nutrients },
      health: 1, // placeholder; BiologySystem recomputes this each tick (GDD §5.1)
      stress: 0,
      damage: [],
      wear: 0, // P12-C redesign: cumulative non-weather damage severity (chronic-neglect mortality)
      seedGrowthProgress: 0, // GAP-19: reproduction accumulator (filled by alloc.reproduction)
      seeds: 0, // GAP-19: total seeds dispersed (consumed by a future plant-seed action)
      pendingIssuances: [], // P1: queue of CurrencyIssuanceRequests for P3's EconomySystem
    },
    world: {
      environment: {
        atmosphere: {
          co2Concentration: 410, // ppm
          emissions: 0,
          sequestration: 0,
          // P7a (v9) — the other major GHGs + aerosols for the climate model
          // (TDD §9.2, GDD §170). Real-world-ish baselines; the
          // EnvironmentSystem (P7b) folds these into `climateForcing`.
          methaneConcentration: 1.9, // ppm (CH4)
          nitrousOxideConcentration: 0.33, // ppm (N2O)
          aerosols: 0, // net-neutral at start
        },
        soil: {
          health: startingSoilHealth,
          organicMatter: PROVISIONAL_RESOURCE_INITIAL_ORGANIC_MATTER,
          contamination: 0,
          nutrients: { ...PROVISIONAL_RESOURCE_INITIAL_SOIL_NUTRIENTS },
          slowReleaseQueue: [],
          soilWater: PROVISIONAL_RESOURCE_INITIAL_SOIL_WATER,
          ph: 6.5,
          compaction: 0,
          microbialActivity: 1.0,
        },
        freshwater: {
          availability: PROVISIONAL_RESOURCE_INITIAL_FRESHWATER_AVAILABILITY,
          groundwater: PROVISIONAL_RESOURCE_INITIAL_GROUNDWATER,
          contamination: 0,
        },
        biodiversity: {
          index: startingBiodiversity,
          speciesPopulations: [],
        },
        forestCoverage: startingForestCoverage,
        ecosystemResilience: 0.8,
        // PROVISIONAL: 18°C temperate-region average for the starting plot.
        // The global average (~14°C) would leave a spring oak sapling
        // photosynthesizing at ~50% of optimum, which is too cold to bootstrap.
        // The starting plot is in a temperate zone — P6 (EnvironmentSystem)
        // will introduce regional temperature variation. Below the species'
        // minimum (5°C) photosynthesis is zero; at optimum (22°C) it peaks.
        // P2's WeatherSystem overwrites this each tick with the local
        // temperature (climate baseline + per-condition delta). The starting
        // value here is the day-0 baseline before WeatherSystem's first tick.
        globalTemperature: startTempC,
        // P7a (v9) — derived climate + long-term consequence fields. Both
        // start neutral; the EnvironmentSystem (P7b) computes `climateForcing`
        // from the GHG concentrations each tick and advances `seaLevelRise`
        // each sim year with warming (GDD §170).
        climateForcing: 0, // W/m^2 — no perturbation at baseline
        seaLevelRise: 0, // mm above baseline
        // P7a (v9) — energy pool (resolves R-P6-3). Empty at start: stored 0
        // (no free energy), capacity set to the battery default so surplus
        // can be banked once a solar panel is installed, rates 0 (the
        // EnvironmentSystem + AutomationSystem populate them in P7b/P7c).
        energy: {
          stored: 0,
          capacity: PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT,
          generationRate: 0,
          consumptionRate: 0,
        },
        // P7a (v9) — land-use accumulators (resolves R-P6-4). All zero at
        // start: the starting plot is undeveloped, undegraded, unprotected.
        // `landDisturbance` from automation increments `degraded` (P7c).
        landUse: { developed: 0, degraded: 0, protected: 0 },
        // P13-A / GAP-21: additional indicators (pristine defaults — clean air,
        // thriving ocean, no wetlands yet, no runoff).
        airQuality: 1,
        oceanHealth: 1,
        wetlandCoverage: 0,
        nutrientRunoff: 0,
        // W71 (Phase 1A): aquatic biodiversity + environmental awareness.
        aquaticBiodiversity: 0.8,
        environmentalAwareness: 0,
      },
      weather: {
        condition: PROVISIONAL_WEATHER_INITIAL_CONDITION,
        temperature: startTempC,
        intensity: PROVISIONAL_WEATHER_INITIAL_INTENSITY,
        prevCondition: null,
        daysInCondition: 0,
      },
      regionId: 'region:starting-plot',
      // GAP-17 (DR-11) Phase 3: the selected Köppen zone — WeatherSystem reads
      // this instead of the hardwired default.
      climateId: config.climateId,
      // GAP-17 (DR-11) Phase 4: highland elevation (m) — WeatherSystem applies
      // the lapse rate when > 0.
      elevationM: config.elevationM,
      // W71 (Phase 4C): the active New Game+ mode + its resolved modifiers.
      // Engine systems read `modeModifiers` for runtime tuning (event
      // frequency, market volatility, time limit, one-life, stewardship
      // bounds). Stored on state so systems don't need a content lookup.
      gameMode: mode.id,
      modeModifiers: mods as Record<string, unknown>,
    },
    economy: {
      monetarySupply: startingPersonalCash,
      inflationRate: PROVISIONAL_INITIAL_INFLATION_RATE,
      // P3b: starts at 1.0 (all markets priced at base). The EconomySystem
      // recomputes this each tick from the basket of market prices.
      inflationIndex: 1.0,
      interestRate: PROVISIONAL_INITIAL_INTEREST_RATE,
      monetaryAuthority: {
        monetarySupply: startingPersonalCash,
        interestRate: PROVISIONAL_INITIAL_INTEREST_RATE,
        inflationTarget: 0.02,
      },
      markets,
      transactions: [],
      // P3a: explicit account ledger. The central monetary authority is
      // virtual (the "mint"); `accounts` holds only real holders. Seeded at
      // game start with:
      //   - `player:personal` carrying the starting cash.
      //   - `external:default` placeholder (kept for backward-compat with
      //     P3a tests that transfer money there).
      //   - `market:water` / `market:fertilizer` / `market:seeds` /
      //     `market:food` / `market:energy` — one per commodity market
      //     (P3b). Each market holds the revenue from purchases until
      //     drained (P3c+ supplier taxes / business routing).
      accounts: [
        {
          id: PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_ID,
          type: 'player',
          label: PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_LABEL,
          balance: startingPersonalCash,
        },
        {
          id: PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_ID,
          type: 'external',
          label: PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_LABEL,
          balance: '0',
        },
        ...marketAccounts,
      ],
      // P3a: idempotency set — every fulfilled or rejected CurrencyIssuanceRequest
      // has its requestId recorded here so a re-processed request never
      // double-issues money, even across save/load.
      processedRequestIds: [],
      // P3a: cumulative currency ever issued by the authority. Starts at 0 —
      // the player's starting cash is treated as pre-existing money (the
      // conservation invariant treats it as `initialSupply`, not `totalIssued`).
      totalIssued: '0',
      // P3a: cumulative currency removed from circulation via explicit
      // monetary operations (taxes, fees, central-bank interventions).
      totalSinks: '0',
      // W89 (2026-12-01): real cumulative-extraction ledger — the monetary
      // value of resources extracted by extraction-level businesses
      // (incremented in operateBusiness). Replaces the totalSinks proxy the
      // Last Tree achievement used in P9b. Starts at 0.
      cumulativeExtraction: '0',
      // P11 (W14 / RV3-3): the starting money supply, persisted so
      // `conservationDiscrepancy()` is computable on a loaded save (without
      // the original config) and non-default starts compute correct
      // monetary-conditions. Equals `config.startingPersonalCash` at init —
      // the conservation invariant treats the starting cash as `initialSupply`,
      // NOT as `totalIssued` (the player's starting money is pre-existing, not
      // authority-issued).
      initialSupply: startingPersonalCash,
    },
    // P8a (v10): businesses starts empty — the BusinessSystem + purchase-business
    // action handler land in P8b. When a business entry IS instantiated (P8b's
    // purchase-business flow), the handler populates the v10 operational fields
    // (status / lastOperatedAt / supplyChainLevel / upstreamSupplierIds /
    // downstreamCustomerIds / environmentalImpact / wageRate /
    // marketParticipation / lastValuationTick) from the BusinessTypeDefinition
    // so the deep-equal round-trip (serialize -> deserialize -> toEqual) holds.
    // With an empty array at init time there are no per-entry fields to
    // populate, so the round-trip passes as `[] === []`.
    businesses: [],
    inventory: {
      items: [],
    },
    automation: [],
    // P9a (v12): full ProgressionState shape (GDD §11 Progression and
    // Generations, §12 Player Objectives). The P0 stub `{research:[],
    // achievements:[], geneticLegacy:0}` was replaced by the nested-object
    // shape. Every field is populated explicitly so the deep-equal round-trip
    // (serialize -> deserialize -> toEqual) holds — Zod's `.default(...)`
    // pipeline would otherwise re-add fields on deserialize and the
    // post-deserialize state would not match the pre-serialize state.
    // `genetics.originalLineageId` is set to `'original'` (matching
    // `originalTree.id`) and NEVER changes across prestige resets (GDD §11.2).
    // The ProgressionSystem (P9b) will populate research nodes / traits /
    // achievements / generation history as the player progresses; at game
    // start everything is empty.
    progression: {
      research: { nodes: [], totalSpent: '0' },
      genetics: {
        activeTraits: [],
        availableTraits: [],
        originalLineageId: 'original',
      },
      achievements: { tracked: [] },
      prestige: {
        geneticLegacyPoints: '0',
        totalGenerations: 0,
        currentGeneration: 1,
        prestigeMultiplier: 1.0,
        historicalRecords: [],
        // W71 (Phase 1C): Legacy Points — start at 0 (earned from achievements).
        legacyPoints: 0,
        legacyPointsSpent: 0,
      },
      generationHistory: [],
    },
    history: {
      snapshots: [],
      archive: [],
    },
    rngState: rng.getState(),
    // DR-6: new sims initialize at fork version 2 (non-root-consuming forks).
    // The v2 fork + the per-tick root nonce (simulation.ts) advance the root
    // one draw per tick independent of fork count, so adding a fork cannot
    // shift other systems' RNG-driven outcomes (mortality, weather, etc.).
    // Legacy saves migrate in at v1 (their RNG sequence is preserved exactly).
    // See DECISIONS.md DR-6 for the switchover rationale + the probe-artifact
    // false-alarm that briefly deferred it.
    rngVersion: 2,
    rngStreams: {
      // WeatherSystem's persisted RNG sub-stream. Initialized at game start by
      // forking from the root RNG; advanced each tick by WeatherSystem.
      weather: weatherRng.getState(),
      // W88(a) foundation (DR-14 qualification 1 / DR-6): persisted RNG
      // sub-stream slots for the Progression / Environment / Business /
      // Automation systems. UNUSED in W88(a) — no system reads or writes them
      // yet. Initialized to the zero state `[0,0,0,0]` (signals "uninitialized
      // — fork from root to seed it", mirroring WeatherSystem's zero-check at
      // weather-system.ts:90). W88(b) will wire a forking system to populate
      // + persist its slot; until then these stay zero. Populated explicitly
      // here so the deep-equal round-trip (serialize -> deserialize -> toEqual)
      // holds — otherwise Zod's `.default(...)` pipeline would re-add them on
      // deserialize and the post-deserialize state would not match the
      // pre-serialize state (same pattern as the other explicit fields above).
      progression: [0, 0, 0, 0],
      environment: [0, 0, 0, 0],
      business: [0, 0, 0, 0],
      automation: [0, 0, 0, 0],
    },
    scheduler: {
      events: [],
    },
    // P10a (v13): EventSystem state (slot #12 — TDD line 200; GDD §10, §148-152,
    // §404-408; TDD §6.4 Event Scheduling). The full v13 shape is populated
    // explicitly so the deep-equal round-trip (serialize -> deserialize ->
    // toEqual) holds — otherwise Zod's `.default(...)` pipeline would re-add
    // fields on deserialize and the post-deserialize state would not match the
    // pre-serialize state (same pattern as P7a/P8a/P9a explicit field
    // population). aggregatedIndicators are seeded from the environment values
    // above (co2 410, globalTemperature startTempC, soil health 1,
    // biodiversity 0.8, forest 0.3, resilience 0.8) so the global block starts
    // consistent with the P7 EnvironmentState. regions is empty — the
    // EventSystem (P10b) will seed the regional breakdown on its first tick;
    // the stub in systems/stubs.ts stays a no-op until P10b. government /
    // monetary policy are at their schema defaults (the EventSystem updates
    // them on the PROVISIONAL_*_POLICY_INTERVAL_DAYS cadence in P10b).
    eventState: {
      scheduler: {
        scheduled: [],
        active: [],
        history: [],
        nextEventId: 0,
      },
      global: {
        regions: [],
        aggregatedIndicators: {
          atmosphericCarbon: 410,
          globalTemperature: startTempC,
          avgSoilHealth: startingSoilHealth,
          avgBiodiversity: startingBiodiversity,
          avgForestCoverage: startingForestCoverage,
          ecosystemResilience: 0.8,
          speciesExtinctionRate: 0,
        },
        governmentPolicy: {
          environmentalRegulations: 0.3,
          carbonTaxRate: 0,
          tariffRate: 0,
          subsidies: [],
        },
        monetaryPolicy: {
          interestRate: 0.05,
          inflationTarget: 0.02,
          moneySupplyGrowth: 0.03,
        },
        globalMarketIndices: {},
        // W90: yearly stability snapshots (Natural Balance sliding-window check).
        stabilityHistory: [],
      },
      // P11 (W8 / RV4-F-H5): persisted objective completion. Starts empty —
      // objectives are evaluated fresh each tick by the EventSystem; the
      // first time an objective is achieved it's recorded here permanently.
      objectives: {
        completed: [],
        details: {},
      },
      // P11 (W15 follow-up / RV4-F-M8): persisted last soil-health band. Starts
      // at 0 (healthy) — the EnvironmentSystem updates it each tick so the
      // crossing-throttle can detect previous-tick → this-tick escalations
      // for soil.health (a cross-system field set by ResourceSystem before
      // the EnvironmentSystem runs). Populated explicitly here so the
      // serialize → deserialize round-trip holds (otherwise Zod's .default()
      // would re-add it on deserialize + the round-trip would not be equal).
      environment: {
        lastSoilHealthBand: 0,
      },
      // W71 (Phase 1A): factions + echoes default to empty records.
      factions: {},
      echoes: {},
    },
    // W71 (Phase 1A): forestry license — false at start.
    forestryLicense: false,
  };

  // Sanity: PROVISIONAL_DAYS_PER_YEAR is referenced here only to ensure the
  // import is used in case future code computes season boundaries from it.
  void PROVISIONAL_DAYS_PER_YEAR;

  return state;
}

import type { GameState } from '../src/index.js';

/**
 * Minimal valid GameState fixture for shared-package tests that need a
 * state without depending on @capitalist-tree/simulation (which itself
 * depends on shared — we avoid the cycle).
 */
export function baseState(overrides: Partial<GameState> = {}): GameState {
  const base: GameState = {
    metadata: {
      saveId: 'save-test',
      version: 1,
      createdAt: 0,
      lastSavedAt: 0,
      lastSimulatedAt: 0,
      randomSeed: 1,
      simulationVersion: 1,
    },
    clock: {
      elapsedSeconds: 0,
      day: 0,
      season: 'spring',
      timeOfDay: 0,
      speedMultiplier: 1,
      paused: false,
    },
    player: {
      personalCash: '50000',
      assets: '0',
      liabilities: '0',
      health: 1,
      happiness: 0.7,
      financialSecurity: 0.5,
      livingExpenses: {
        food: '0',
        housing: '0',
        utilities: '0',
        healthcare: '0',
        transportation: '0',
      },
    },
    originalTree: {
      id: 'original',
      speciesId: 'species:proto-oak',
      isOriginal: true,
      ageDays: 0,
      alive: true,
      structure: {
        height: 0.1,
        trunkDiameter: 0.01,
        branchDevelopment: 0,
        structuralIntegrity: 1,
      },
      foliage: {
        currentLeaves: 0,
        leafCapacity: 100,
        activeLeafArea: 0,
        seasonalCondition: 1,
        leafGrowthProgress: 0,
      },
      roots: { development: 0.1, absorptionCapacity: 0.1 },
      energy: { reserves: 50, production: 0, consumption: 0 },
      water: { stored: 10, capacity: 50 },
      nutrients: { nitrogen: 10, phosphorus: 10, potassium: 10 },
      health: 1,
      stress: 0,
      damage: [],
      pendingIssuances: [],
    },
    world: {
      environment: {
        atmosphere: {
          co2Concentration: 410,
          emissions: 0,
          sequestration: 0,
          // P7a (v9) climate-model fields.
          methaneConcentration: 1.9,
          nitrousOxideConcentration: 0.33,
          aerosols: 0,
        },
        soil: {
          health: 1,
          organicMatter: 50,
          contamination: 0,
          nutrients: { nitrogen: 50, phosphorus: 50, potassium: 50 },
          soilWater: 100,
          ph: 6.5,
          compaction: 0,
          microbialActivity: 1.0,
        },
        freshwater: { availability: 1000, groundwater: 500, contamination: 0 },
        biodiversity: { index: 0.8, speciesPopulations: [] },
        forestCoverage: 0.3,
        ecosystemResilience: 0.8,
        globalTemperature: 14,
        // P7a (v9) — resolves R-P6-3 (energy pool) + R-P6-4 (landUse target).
        climateForcing: 0,
        seaLevelRise: 0,
        energy: { stored: 0, capacity: 100, generationRate: 0, consumptionRate: 0 },
        landUse: { developed: 0, degraded: 0, protected: 0 },
      },
      weather: {
        condition: 'sunny',
        temperature: 18,
        intensity: 0.5,
        prevCondition: null,
        daysInCondition: 0,
      },
      regionId: 'region:starting-plot',
    },
    economy: {
      monetarySupply: '50000',
      inflationRate: 0,
      inflationIndex: 1.0,
      interestRate: 0,
      monetaryAuthority: {
        monetarySupply: '50000',
        interestRate: 0,
        inflationTarget: 0.02,
      },
      markets: [
        {
          id: 'market:default',
          commodityId: 'currency:leaf-dollar',
          price: '1',
          supply: 0,
          demand: 0,
          lastPriceUpdate: 0,
          demandInjectedThisTick: '0',
        },
      ],
      transactions: [],
      // P3a: account ledger + idempotency set + cumulative counters.
      accounts: [
        {
          id: 'player:personal',
          type: 'player',
          label: 'Player Personal',
          balance: '50000',
        },
        {
          id: 'external:default',
          type: 'external',
          label: 'External Participants',
          balance: '0',
        },
      ],
      processedRequestIds: [],
      totalIssued: '0',
      totalSinks: '0',
      // W89: real cumulative-extraction ledger (mirrors initialState).
      cumulativeExtraction: '0',
    },
    // P8a (v10): businesses starts empty — the BusinessSystem + purchase-business
    // action land in P8b. When a business entry IS present (e.g. in migration
    // tests that hand-construct one), the v10 operational fields
    // (status / lastOperatedAt / supplyChainLevel / upstreamSupplierIds /
    // downstreamCustomerIds / environmentalImpact / wageRate /
    // marketParticipation / lastValuationTick) MUST be populated explicitly so
    // the deep-equal round-trip (serialize -> deserialize -> toEqual) holds —
    // otherwise Zod's `.default(...)` pipeline would add them on deserialize
    // and the post-deserialize state would not match the pre-serialize state.
    // With an empty array there are no per-entry fields to populate, so the
    // round-trip passes as `[] === []` (same pattern as P7a's empty
    // automation list).
    businesses: [],
    inventory: { items: [] },
    automation: [],
    // P9a (v12): progression is the full ProgressionState shape (GDD §11/§12).
    // The v11 P0 stub `{research:[], achievements:[], geneticLegacy:0}` was
    // replaced by the nested-object shape. Every field is populated explicitly
    // here so the deep-equal round-trip (serialize -> deserialize -> toEqual)
    // holds — otherwise Zod's `.default(...)` pipeline would re-add fields on
    // deserialize and the post-deserialize state would not match the
    // pre-serialize state (same pattern as P7a/P8a explicit field population).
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
      },
      generationHistory: [],
    },
    history: { snapshots: [], archive: [] },
    rngState: [0, 0, 0, 0],
    // DR-6: new sims + the fixture initialize at v2 (non-root-consuming fork).
    // The fixture mirrors the current GameState shape so idempotency tests
    // see the rngVersion field.
    rngVersion: 2,
    // W88(a): the progression/environment/business/automation sub-stream slots
    // are part of rngStreams (foundation for W88(b); UNUSED — zero state =
    // "uninitialized, fork from root to seed"). Populated explicitly here so the
    // deep-equal round-trip + the migration idempotency tests hold (mirrors
    // initialState).
    rngStreams: {
      weather: [0, 0, 0, 0],
      progression: [0, 0, 0, 0],
      environment: [0, 0, 0, 0],
      business: [0, 0, 0, 0],
      automation: [0, 0, 0, 0],
    },
    scheduler: { events: [] },
    // P10a (v13): EventSystem state (slot #12). The full v13 shape is
    // populated explicitly so the deep-equal round-trip
    // (serialize -> deserialize -> toEqual) holds — otherwise Zod's
    // `.default(...)` pipeline would re-add fields on deserialize and the
    // post-deserialize state would not match the pre-serialize state (same
    // pattern as P7a/P8a/P9a explicit field population). aggregatedIndicators
    // are seeded from the environment defaults above (co2 410, temp 14, soil
    // health 1, biodiversity 0.8, forest 0.3, resilience 0.8) so the global
    // block starts consistent with the P7 EnvironmentState. regions is empty
    // (the EventSystem (P10b) will seed the regional breakdown); government /
    // monetary policy are at their schema defaults.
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
          globalTemperature: 14,
          avgSoilHealth: 1,
          avgBiodiversity: 0.8,
          avgForestCoverage: 0.3,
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
        // W90: yearly stability snapshots (mirrors initialState).
        stabilityHistory: [],
      },
      // P11 (W8): persisted objective completion (v15+).
      objectives: {
        completed: [],
        details: {},
      },
      // P11 (W15 follow-up): persisted last soil-health band (v16+). Populated
      // explicitly so the deep-equal round-trip holds (same pattern as the
      // other eventState fields) — otherwise the v15→v16 migration would add
      // it on a migrated save + the idempotency tests (migrate vN→CURRENT,
      // expect no field changes) would fail.
      environment: {
        lastSoilHealthBand: 0,
      },
    },
  };
  return { ...base, ...overrides };
}

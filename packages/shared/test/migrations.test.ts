import { describe, it, expect } from 'vitest';
import {
  MigrationRegistry,
  UnknownSchemaVersionError,
  migrations,
  CURRENT_SCHEMA_VERSION,
  deserialize,
  PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT,
  PROVISIONAL_ECONOMY_MAX_TRANSACTIONS,
  PROVISIONAL_ECONOMY_MAX_PROCESSED_REQUEST_IDS,
  type GameState,
  type SaveEnvelope,
} from '../src/index.js';
import { baseState } from './_helpers.js';

function freshState(): GameState {
  return baseState();
}

describe('MigrationRegistry', () => {
  it('runs a no-op migration when from === target', () => {
    const reg = new MigrationRegistry();
    const s = freshState();
    const out = reg.migrate(s, 1, 1);
    expect(out).toBe(s); // identity — no copy
  });

  it('runs a sample v0 -> v1 migration correctly', () => {
    // Use the default registry which has v0 -> v1 registered (defaults.ts).
    const s = freshState();
    // Hypothetical v0 save: pretend the scheduler was missing.
    const v0State = { ...s, scheduler: undefined } as unknown as GameState;
    const out = migrations.migrate(v0State, 0, CURRENT_SCHEMA_VERSION);
    expect(out.scheduler).toBeDefined();
    expect(out.scheduler.events).toEqual([]);
  });

  it('v1 -> v2 migration backfills originalTree.pendingIssuances (P1)', () => {
    // A v1 save predates the pendingIssuances field (P1 addition).
    const v1State = freshState();
    const withoutIssuances = {
      ...v1State,
      originalTree: { ...v1State.originalTree, pendingIssuances: undefined },
    } as unknown as GameState;
    const out = migrations.migrate(withoutIssuances, 1, CURRENT_SCHEMA_VERSION);
    expect(Array.isArray(out.originalTree.pendingIssuances)).toBe(true);
    expect(out.originalTree.pendingIssuances).toEqual([]);
  });

  it('v2 -> v3 migration backfills foliage.leafGrowthProgress (P1)', () => {
    // A v2 save predates the leafGrowthProgress field (P1 addition).
    const v2State = freshState();
    const withoutProgress = {
      ...v2State,
      originalTree: {
        ...v2State.originalTree,
        foliage: { ...v2State.originalTree.foliage, leafGrowthProgress: undefined },
      },
    } as unknown as GameState;
    const out = migrations.migrate(withoutProgress, 2, CURRENT_SCHEMA_VERSION);
    expect(out.originalTree.foliage.leafGrowthProgress).toBe(0);
  });

  it('v3 -> v4 migration backfills world.weather, rngStreams.weather, soil.soilWater/ph/compaction/microbialActivity (P2)', () => {
    // A v3 save predates the P2 weather + resource additions.
    const v3State = freshState();
    const { weather: _w, ...worldWithoutWeather } = v3State.world as typeof v3State.world & {
      weather?: unknown;
    };
    const { soilWater: _sw, ph: _ph, compaction: _c, microbialActivity: _ma, ...soilWithoutP2 } =
      v3State.world.environment.soil as typeof v3State.world.environment.soil & {
        soilWater?: unknown;
        ph?: unknown;
        compaction?: unknown;
        microbialActivity?: unknown;
      };
    void _w;
    void _sw;
    void _ph;
    void _c;
    void _ma;
    const withoutP2 = {
      ...v3State,
      world: {
        ...worldWithoutWeather,
        environment: {
          ...v3State.world.environment,
          soil: soilWithoutP2,
        },
      },
      rngStreams: undefined,
    } as unknown as GameState;
    const out = migrations.migrate(withoutP2, 3, CURRENT_SCHEMA_VERSION);
    // World weather backfilled with neutral default.
    expect(out.world.weather).toBeDefined();
    expect(out.world.weather.condition).toBe('sunny');
    expect(out.world.weather.temperature).toBe(18);
    expect(out.world.weather.intensity).toBe(0.5);
    // rngStreams.weather backfilled (zero state — WeatherSystem initializes on first tick).
    expect(Array.isArray(out.rngStreams.weather)).toBe(true);
    expect(out.rngStreams.weather.length).toBe(4);
    // Soil water + pH/compaction/microbialActivity backfilled with neutral defaults.
    expect(out.world.environment.soil.soilWater).toBeGreaterThan(0);
    expect(out.world.environment.soil.ph).toBeCloseTo(6.5, 5);
    expect(out.world.environment.soil.compaction).toBe(0);
    expect(out.world.environment.soil.microbialActivity).toBeCloseTo(1.0, 5);
  });

  it('v3 -> v4 migration is idempotent on a v4 save (no field changes)', () => {
    // A v4 save already has all P2 fields — migration should leave them alone.
    const v4State = freshState();
    const out = migrations.migrate(v4State, 4, CURRENT_SCHEMA_VERSION);
    expect(out.world.weather).toEqual(v4State.world.weather);
    expect(out.rngStreams.weather).toEqual(v4State.rngStreams.weather);
    expect(out.world.environment.soil.soilWater).toBe(v4State.world.environment.soil.soilWater);
    expect(out.world.environment.soil.ph).toBe(v4State.world.environment.soil.ph);
  });

  it('v7 -> v8 migration backfills automation[*].lastRunAt + cooldownSeconds (P6b1)', () => {
    // A v7 save predates the P6b1 automation policy/cooldown fields. It has
    // an automation entry written by P0–P6a (interval-only, no policy).
    const v7State = freshState();
    const v7Automation = [
      {
        id: 'automation:test-sprinkler',
        type: 'irrigation',
        enabled: true,
        targetId: 'original',
        schedule: { kind: 'interval', value: 3600 },
        resourceConsumption: [{ resourceId: 'resource:water', amount: 5 }],
        energyConsumption: 0.5,
        maintenanceCost: '5',
        environmentalImpact: {
          carbonEmissions: 0.05,
          waterConsumption: 1.2,
          soilDegradation: 0,
          pollution: 0,
          landDisturbance: 0,
          biodiversityImpact: 0,
        },
        // No policy / lastRunAt / cooldownSeconds — these are the P6b1 fields.
      },
    ];
    const withoutP6b1 = {
      ...v7State,
      automation: v7Automation,
    } as unknown as GameState;
    const out = migrations.migrate(withoutP6b1, 7, CURRENT_SCHEMA_VERSION);
    expect(out.automation).toHaveLength(1);
    // lastRunAt + cooldownSeconds backfilled explicitly.
    expect(out.automation[0].lastRunAt).toBe(0);
    expect(out.automation[0].cooldownSeconds).toBe(0);
    // policy left absent — no natural default for a discriminated union.
    expect(out.automation[0].policy).toBeUndefined();
    // Existing fields are preserved (backward compatible).
    expect(out.automation[0].id).toBe('automation:test-sprinkler');
    expect(out.automation[0].schedule).toEqual({ kind: 'interval', value: 3600 });
    expect(out.automation[0].maintenanceCost).toBe('5');
  });

  it('v7 -> v8 migration preserves an existing policy (hand-patched save)', () => {
    // A v7 save that someone hand-patched with a policy must keep it — the
    // migration only backfills missing fields, it never overwrites.
    const v7State = freshState();
    const thresholdPolicy = {
      kind: 'threshold',
      condition: { field: 'world.environment.soil.soilWater', op: '<', value: 30 },
      action: 'apply-water',
      actionParams: { litres: 10 },
    };
    const withPolicy = {
      ...v7State,
      automation: [
        {
          id: 'automation:test-sprinkler',
          type: 'irrigation',
          enabled: true,
          targetId: 'original',
          schedule: { kind: 'interval', value: 3600 },
          resourceConsumption: [{ resourceId: 'resource:water', amount: 5 }],
          energyConsumption: 0.5,
          maintenanceCost: '5',
          environmentalImpact: {
            carbonEmissions: 0.05,
            waterConsumption: 1.2,
            soilDegradation: 0,
            pollution: 0,
            landDisturbance: 0,
            biodiversityImpact: 0,
          },
          policy: thresholdPolicy,
          lastRunAt: 12345,
          cooldownSeconds: 600,
        },
      ],
    } as unknown as GameState;
    const out = migrations.migrate(withPolicy, 7, CURRENT_SCHEMA_VERSION);
    expect(out.automation[0].policy).toEqual(thresholdPolicy);
    expect(out.automation[0].lastRunAt).toBe(12345);
    expect(out.automation[0].cooldownSeconds).toBe(600);
  });

  it('v7 -> v8 migration is idempotent on a v8 save (no field changes)', () => {
    // A v8 save already has all P6b1 fields. Migrating to the current version
    // (v9+) runs later migrations but must not touch the v8 fields. With
    // CURRENT_SCHEMA_VERSION = 9 this runs the v8 -> v9 step, which shallow-
    // copies but applies no patches to a current-shape state, so the result
    // is deep-equal to the input (not reference-equal — the migration copies).
    const v8State = freshState();
    const out = migrations.migrate(v8State, 8, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v8State);
  });

  it('v7 -> v8 migration is a no-op on an empty automation list', () => {
    // P0–P6a saves start with `automation: []` — nothing to backfill.
    const v7State = freshState();
    expect(v7State.automation).toEqual([]);
    const out = migrations.migrate(v7State, 7, CURRENT_SCHEMA_VERSION);
    expect(out.automation).toEqual([]);
  });

  it('v8 -> v9 migration backfills environment energy/landUse/climate fields (P7a)', () => {
    // A v8 save predates the P7a EnvironmentState additions: atmosphere is
    // missing methane/nitrousOxide/aerosols, and environment is missing
    // climateForcing/seaLevelRise/energy/landUse. Simulate that by stripping
    // the v9 fields from a current-shape fixture.
    const v8State = freshState();
    const {
      methaneConcentration: _m,
      nitrousOxideConcentration: _n,
      aerosols: _a,
      ...atmosphereWithoutV9
    } = v8State.world.environment.atmosphere;
    void _m;
    void _n;
    void _a;
    const {
      climateForcing: _cf,
      seaLevelRise: _slr,
      energy: _e,
      landUse: _lu,
      ...environmentWithoutV9
    } = v8State.world.environment;
    void _cf;
    void _slr;
    void _e;
    void _lu;
    const withoutP7a = {
      ...v8State,
      world: {
        ...v8State.world,
        environment: {
          ...environmentWithoutV9,
          atmosphere: atmosphereWithoutV9,
        },
      },
    } as unknown as GameState;
    const out = migrations.migrate(withoutP7a, 8, CURRENT_SCHEMA_VERSION);
    // Atmosphere GHG/aerosol fields backfilled with real-world-ish baselines.
    expect(out.world.environment.atmosphere.methaneConcentration).toBeCloseTo(1.9, 5);
    expect(out.world.environment.atmosphere.nitrousOxideConcentration).toBeCloseTo(0.33, 5);
    expect(out.world.environment.atmosphere.aerosols).toBe(0);
    // Derived climate + long-term consequence fields backfilled to neutral.
    expect(out.world.environment.climateForcing).toBe(0);
    expect(out.world.environment.seaLevelRise).toBe(0);
    // Energy pool (resolves R-P6-3): stored 0 (no free energy), capacity the
    // battery default, rates 0.
    expect(out.world.environment.energy).toEqual({
      stored: 0,
      capacity: PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT,
      generationRate: 0,
      consumptionRate: 0,
    });
    // Land-use accumulators (resolves R-P6-4): all zero.
    expect(out.world.environment.landUse).toEqual({
      developed: 0,
      degraded: 0,
      protected: 0,
    });
    // Existing fields are preserved (backward compatible).
    expect(out.world.environment.atmosphere.co2Concentration).toBe(410);
    expect(out.world.environment.atmosphere.emissions).toBe(0);
    expect(out.world.environment.globalTemperature).toBe(14);
    expect(out.world.environment.soil.soilWater).toBe(100);
  });

  it('v8 -> v9 migration preserves hand-patched energy/climate/landUse values', () => {
    // A v8 save someone hand-patched with non-default energy/climate/landUse
    // values must keep them — the migration only backfills missing fields, it
    // never overwrites.
    const v8State = freshState();
    const handPatched = {
      ...v8State,
      world: {
        ...v8State.world,
        environment: {
          ...v8State.world.environment,
          atmosphere: {
            ...v8State.world.environment.atmosphere,
            methaneConcentration: 2.5,
            nitrousOxideConcentration: 0.5,
            aerosols: -0.1,
          },
          climateForcing: 1.2,
          seaLevelRise: 50,
          energy: { stored: 30, capacity: 200, generationRate: 5, consumptionRate: 8 },
          landUse: { developed: 0.3, degraded: 0.1, protected: 0.2 },
        },
      },
    } as unknown as GameState;
    const out = migrations.migrate(handPatched, 8, CURRENT_SCHEMA_VERSION);
    expect(out.world.environment.atmosphere.methaneConcentration).toBeCloseTo(2.5, 5);
    expect(out.world.environment.atmosphere.nitrousOxideConcentration).toBeCloseTo(0.5, 5);
    expect(out.world.environment.atmosphere.aerosols).toBe(-0.1);
    expect(out.world.environment.climateForcing).toBe(1.2);
    expect(out.world.environment.seaLevelRise).toBe(50);
    expect(out.world.environment.energy).toEqual({
      stored: 30,
      capacity: 200,
      generationRate: 5,
      consumptionRate: 8,
    });
    expect(out.world.environment.landUse).toEqual({
      developed: 0.3,
      degraded: 0.1,
      protected: 0.2,
    });
  });

  it('v8 -> v9 migration is idempotent on a v9 save (no field changes)', () => {
    // A v9 save already has all P7a fields. Migrating from 8 to current (9)
    // runs the v8 -> v9 step, which shallow-copies but applies no patches to a
    // current-shape state, so the result is deep-equal to the input.
    const v9State = freshState();
    const out = migrations.migrate(v9State, 8, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v9State);
  });

  it('v8 -> v9 migration is a no-op when world.environment is missing', () => {
    // Defensive: a malformed save lacking world.environment must not crash the
    // migration — it returns the state unchanged and lets strict validation
    // report the malformation downstream.
    const v8State = freshState();
    const { environment: _env, ...worldWithoutEnv } = v8State.world as typeof v8State.world & {
      environment?: unknown;
    };
    void _env;
    const withoutEnv = {
      ...v8State,
      world: worldWithoutEnv,
    } as unknown as GameState;
    const out = migrations.migrate(withoutEnv, 8, CURRENT_SCHEMA_VERSION);
    // No throw, and world is still without environment (migration didn't add it).
    expect(out.world).toEqual(worldWithoutEnv);
    expect((out.world as { environment?: unknown }).environment).toBeUndefined();
  });

  it('v9 -> v10 migration backfills businesses[*] P8 operational fields (P8a)', () => {
    // A v9 save predates the P8a BusinessState operational additions. It has
    // a business entry written by P0–P7 (no status / lastOperatedAt /
    // supplyChainLevel / upstreamSupplierIds / downstreamCustomerIds /
    // environmentalImpact / wageRate / marketParticipation / lastValuationTick).
    const v9State = freshState();
    const v9Business = {
      id: 'business:test-farm',
      name: 'Test Farm',
      type: 'business:farm',
      ownership: {
        ownerId: 'player:personal',
        structure: 'sole-proprietorship',
        share: 1,
      },
      cash: '0',
      assets: [],
      liabilities: [],
      revenue: '0',
      expenses: '0',
      valuation: '130000',
      employees: 4,
      production: {
        inputResourceIds: ['fertilizer:balanced-10-10-10'],
        outputResourceId: 'resource:food',
        rate: 15,
        efficiency: 0.8,
      },
      // No P8a operational fields — these are what the migration backfills.
    };
    const withoutP8a = {
      ...v9State,
      businesses: [v9Business],
    } as unknown as GameState;
    const out = migrations.migrate(withoutP8a, 9, CURRENT_SCHEMA_VERSION);
    expect(out.businesses).toHaveLength(1);
    // All nine P8a operational fields backfilled explicitly.
    expect(out.businesses[0].status).toBe('operating');
    expect(out.businesses[0].lastOperatedAt).toBe(0);
    expect(out.businesses[0].supplyChainLevel).toBe(0);
    expect(out.businesses[0].upstreamSupplierIds).toEqual([]);
    expect(out.businesses[0].downstreamCustomerIds).toEqual([]);
    expect(out.businesses[0].environmentalImpact).toEqual({
      carbonEmissions: 0,
      waterConsumption: 0,
      soilDegradation: 0,
      pollution: 0,
      landDisturbance: 0,
      biodiversityImpact: 0,
    });
    expect(out.businesses[0].wageRate).toBe('0');
    expect(out.businesses[0].marketParticipation).toEqual([]);
    expect(out.businesses[0].lastValuationTick).toBe(0);
    // Existing P0 fields are preserved (backward compatible).
    expect(out.businesses[0].id).toBe('business:test-farm');
    expect(out.businesses[0].cash).toBe('0');
    expect(out.businesses[0].valuation).toBe('130000');
    expect(out.businesses[0].employees).toBe(4);
    expect(out.businesses[0].production.outputResourceId).toBe('resource:food');
    expect(out.businesses[0].ownership.structure).toBe('sole-proprietorship');
  });

  it('v9 -> v10 migration preserves hand-patched operational values', () => {
    // A v9 save someone hand-patched with non-default operational values must
    // keep them — the migration only backfills missing fields, it never
    // overwrites.
    const v9State = freshState();
    const handPatched = {
      ...v9State,
      businesses: [
        {
          id: 'business:test-mine',
          name: 'Test Mine',
          type: 'business:mineral-mine',
          ownership: {
            ownerId: 'player:personal',
            structure: 'sustainable-enterprise',
            share: 1,
          },
          cash: '5000',
          assets: [],
          liabilities: [],
          revenue: '1000',
          expenses: '800',
          valuation: '180000',
          employees: 5,
          production: {
            inputResourceIds: [],
            outputResourceId: 'resource:minerals',
            rate: 50,
            efficiency: 0.8,
          },
          // Hand-patched P8a values — must survive the migration.
          status: 'idle',
          lastOperatedAt: 9999,
          supplyChainLevel: 0,
          upstreamSupplierIds: ['business:other-mine'],
          downstreamCustomerIds: ['business:chemical-plant'],
          environmentalImpact: {
            carbonEmissions: 0.8,
            waterConsumption: 5,
            soilDegradation: 0.3,
            pollution: 0.2,
            landDisturbance: 0.5,
            biodiversityImpact: 0.4,
          },
          wageRate: '600',
          marketParticipation: ['market:energy'],
          lastValuationTick: 12345,
        },
      ],
    } as unknown as GameState;
    const out = migrations.migrate(handPatched, 9, CURRENT_SCHEMA_VERSION);
    expect(out.businesses[0].status).toBe('idle');
    expect(out.businesses[0].lastOperatedAt).toBe(9999);
    expect(out.businesses[0].supplyChainLevel).toBe(0);
    expect(out.businesses[0].upstreamSupplierIds).toEqual(['business:other-mine']);
    expect(out.businesses[0].downstreamCustomerIds).toEqual(['business:chemical-plant']);
    expect(out.businesses[0].environmentalImpact).toEqual({
      carbonEmissions: 0.8,
      waterConsumption: 5,
      soilDegradation: 0.3,
      pollution: 0.2,
      landDisturbance: 0.5,
      biodiversityImpact: 0.4,
    });
    expect(out.businesses[0].wageRate).toBe('600');
    expect(out.businesses[0].marketParticipation).toEqual(['market:energy']);
    expect(out.businesses[0].lastValuationTick).toBe(12345);
    // The widened 'sustainable-enterprise' ownership enum value survives.
    expect(out.businesses[0].ownership.structure).toBe('sustainable-enterprise');
  });

  it('v9 -> v10 migration is idempotent on a v10 save (no field changes)', () => {
    // A v10 save already has all P8a fields. Migrating from 9 to current (10)
    // runs the v9 -> v10 step, which shallow-copies but applies no patches to
    // a current-shape state, so the result is deep-equal to the input.
    const v10State = freshState();
    const out = migrations.migrate(v10State, 9, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v10State);
  });

  it('v9 -> v10 migration is a no-op on an empty businesses list', () => {
    // P0–P7 saves start with `businesses: []` — nothing to backfill.
    const v9State = freshState();
    expect(v9State.businesses).toEqual([]);
    const out = migrations.migrate(v9State, 9, CURRENT_SCHEMA_VERSION);
    expect(out.businesses).toEqual([]);
  });

  it('v8 -> v10 multi-hop migration backfills both P7a environment + P8a business fields', () => {
    // A v8 save predates BOTH the P7a EnvironmentState additions AND the P8a
    // BusinessState additions. It has a business entry written by P0–P6 (no
    // P8a fields) and an environment written by P0–P6 (no P7a fields). The
    // runner walks v8 -> v9 -> v10, applying both migrations in sequence.
    const v8State = freshState();
    // Strip the P7a environment fields (simulate a v8 save).
    const {
      methaneConcentration: _m,
      nitrousOxideConcentration: _n,
      aerosols: _a,
      ...atmosphereWithoutV9
    } = v8State.world.environment.atmosphere;
    void _m;
    void _n;
    void _a;
    const {
      climateForcing: _cf,
      seaLevelRise: _slr,
      energy: _e,
      landUse: _lu,
      ...environmentWithoutV9
    } = v8State.world.environment;
    void _cf;
    void _slr;
    void _e;
    void _lu;
    // Add a v8-era business (no P8a fields).
    const v8Business = {
      id: 'business:test-store',
      name: 'Test Store',
      type: 'business:general-store',
      ownership: {
        ownerId: 'player:personal',
        structure: 'sole-proprietorship',
        share: 1,
      },
      cash: '1000',
      assets: [],
      liabilities: [],
      revenue: '0',
      expenses: '0',
      valuation: '90000',
      employees: 3,
      production: {
        inputResourceIds: ['fertilizer:balanced-10-10-10'],
        outputResourceId: 'fertilizer:balanced-10-10-10',
        rate: 20,
        efficiency: 0.98,
      },
    };
    const withoutP7aP8a = {
      ...v8State,
      world: {
        ...v8State.world,
        environment: {
          ...environmentWithoutV9,
          atmosphere: atmosphereWithoutV9,
        },
      },
      businesses: [v8Business],
    } as unknown as GameState;
    const out = migrations.migrate(withoutP7aP8a, 8, CURRENT_SCHEMA_VERSION);
    // P7a environment fields backfilled by the v8 -> v9 hop.
    expect(out.world.environment.atmosphere.methaneConcentration).toBeCloseTo(1.9, 5);
    expect(out.world.environment.atmosphere.nitrousOxideConcentration).toBeCloseTo(0.33, 5);
    expect(out.world.environment.atmosphere.aerosols).toBe(0);
    expect(out.world.environment.climateForcing).toBe(0);
    expect(out.world.environment.seaLevelRise).toBe(0);
    expect(out.world.environment.energy).toBeDefined();
    expect(out.world.environment.landUse).toBeDefined();
    // P8a business fields backfilled by the v9 -> v10 hop.
    expect(out.businesses).toHaveLength(1);
    expect(out.businesses[0].status).toBe('operating');
    expect(out.businesses[0].lastOperatedAt).toBe(0);
    expect(out.businesses[0].supplyChainLevel).toBe(0);
    expect(out.businesses[0].upstreamSupplierIds).toEqual([]);
    expect(out.businesses[0].downstreamCustomerIds).toEqual([]);
    expect(out.businesses[0].environmentalImpact).toEqual({
      carbonEmissions: 0,
      waterConsumption: 0,
      soilDegradation: 0,
      pollution: 0,
      landDisturbance: 0,
      biodiversityImpact: 0,
    });
    expect(out.businesses[0].wageRate).toBe('0');
    expect(out.businesses[0].marketParticipation).toEqual([]);
    expect(out.businesses[0].lastValuationTick).toBe(0);
    // Existing P0 business fields preserved across both hops.
    expect(out.businesses[0].id).toBe('business:test-store');
    expect(out.businesses[0].valuation).toBe('90000');
    expect(out.businesses[0].employees).toBe(3);
  });

  it('v10 -> v11 migration backfills businesses[*].inventory + liabilities[*].accruedInterest (P8c)', () => {
    // A v10 save predates the P8c BusinessState additions. It has a business
    // entry written by P8a/P8b (all P8a operational fields present, but NO
    // `inventory` field and NO `accruedInterest` on its liabilities).
    const v10State = freshState();
    const v10Business = {
      id: 'business:test-farm',
      name: 'Test Farm',
      type: 'business:farm',
      ownership: {
        ownerId: 'player:personal',
        structure: 'sole-proprietorship',
        share: 1,
      },
      cash: '5000',
      assets: [],
      liabilities: [
        {
          id: 'liability:1',
          type: 'loan',
          principal: '100000',
          interestRate: 0.05,
          dueAt: 100000,
          // No accruedInterest — P8c backfills this.
        },
      ],
      revenue: '1000',
      expenses: '800',
      valuation: '130000',
      employees: 4,
      production: {
        inputResourceIds: ['fertilizer:balanced-10-10-10'],
        outputResourceId: 'resource:food',
        rate: 15,
        efficiency: 0.8,
      },
      status: 'operating',
      lastOperatedAt: 9999,
      supplyChainLevel: 5,
      upstreamSupplierIds: [],
      downstreamCustomerIds: [],
      environmentalImpact: {
        carbonEmissions: 0.3,
        waterConsumption: 30,
        soilDegradation: 0.05,
        pollution: 0.1,
        landDisturbance: 0.15,
        biodiversityImpact: 0.2,
      },
      wageRate: '450',
      marketParticipation: ['market:food'],
      lastValuationTick: 12345,
      // No inventory — P8c backfills this.
    };
    const withoutP8c = {
      ...v10State,
      businesses: [v10Business],
    } as unknown as GameState;
    const out = migrations.migrate(withoutP8c, 10, CURRENT_SCHEMA_VERSION);
    expect(out.businesses).toHaveLength(1);
    // P8c inventory field backfilled explicitly.
    expect(Array.isArray(out.businesses[0].inventory)).toBe(true);
    expect(out.businesses[0].inventory).toEqual([]);
    // P8c accruedInterest backfilled on each liability.
    expect(out.businesses[0].liabilities[0].accruedInterest).toBe('0');
    // Existing P8a fields are preserved (backward compatible).
    expect(out.businesses[0].id).toBe('business:test-farm');
    expect(out.businesses[0].cash).toBe('5000');
    expect(out.businesses[0].valuation).toBe('130000');
    expect(out.businesses[0].employees).toBe(4);
    expect(out.businesses[0].status).toBe('operating');
    expect(out.businesses[0].lastOperatedAt).toBe(9999);
    expect(out.businesses[0].wageRate).toBe('450');
    expect(out.businesses[0].lastValuationTick).toBe(12345);
    // Existing liability fields preserved.
    expect(out.businesses[0].liabilities[0].principal).toBe('100000');
    expect(out.businesses[0].liabilities[0].interestRate).toBe(0.05);
  });

  it('v10 -> v11 migration preserves hand-patched inventory + accruedInterest values', () => {
    // A v10 save someone hand-patched with non-default inventory +
    // accruedInterest values must keep them — the migration only backfills
    // missing fields, it never overwrites.
    const v10State = freshState();
    const handPatched = {
      ...v10State,
      businesses: [
        {
          id: 'business:test-mine',
          name: 'Test Mine',
          type: 'business:mineral-mine',
          ownership: {
            ownerId: 'player:personal',
            structure: 'corporation',
            share: 1,
          },
          cash: '20000',
          assets: [],
          liabilities: [
            {
              id: 'liability:1',
              type: 'loan',
              principal: '50000',
              interestRate: 0.07,
              dueAt: 200000,
              accruedInterest: '1234', // hand-patched — must survive.
            },
          ],
          revenue: '5000',
          expenses: '3000',
          valuation: '180000',
          employees: 5,
          production: {
            inputResourceIds: [],
            outputResourceId: 'resource:minerals',
            rate: 50,
            efficiency: 0.8,
          },
          status: 'operating',
          lastOperatedAt: 5000,
          supplyChainLevel: 0,
          upstreamSupplierIds: [],
          downstreamCustomerIds: [],
          environmentalImpact: {
            carbonEmissions: 0,
            waterConsumption: 0,
            soilDegradation: 0,
            pollution: 0,
            landDisturbance: 0,
            biodiversityImpact: 0,
          },
          wageRate: '600',
          marketParticipation: [],
          lastValuationTick: 5000,
          inventory: [
            // hand-patched — must survive.
            { resourceId: 'resource:minerals', quantity: 250 },
          ],
        },
      ],
    } as unknown as GameState;
    const out = migrations.migrate(handPatched, 10, CURRENT_SCHEMA_VERSION);
    // Hand-patched inventory preserved (not overwritten with []).
    expect(out.businesses[0].inventory).toEqual([
      { resourceId: 'resource:minerals', quantity: 250 },
    ]);
    // Hand-patched accruedInterest preserved (not overwritten with '0').
    expect(out.businesses[0].liabilities[0].accruedInterest).toBe('1234');
    // Other liability fields preserved.
    expect(out.businesses[0].liabilities[0].principal).toBe('50000');
    expect(out.businesses[0].liabilities[0].interestRate).toBe(0.07);
  });

  it('v10 -> v11 migration is idempotent on a v11 save (no field changes)', () => {
    // A v11 save already has the P8c fields. Migrating from 10 to current
    // (11) runs the v10 -> v11 step, which shallow-copies but applies no
    // patches to a current-shape state, so the result is deep-equal to the
    // input.
    const v11State = freshState();
    const out = migrations.migrate(v11State, 10, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v11State);
  });

  it('v10 -> v11 migration is a no-op on an empty businesses list', () => {
    // A v10 save with `businesses: []` — nothing to backfill.
    const v10State = freshState();
    expect(v10State.businesses).toEqual([]);
    const out = migrations.migrate(v10State, 10, CURRENT_SCHEMA_VERSION);
    expect(out.businesses).toEqual([]);
  });

  it('v10 -> v11 migration backfills accruedInterest on every liability (multiple liabilities)', () => {
    // A v10 business with multiple liabilities, all missing accruedInterest.
    const v10State = freshState();
    const v10Business = {
      id: 'business:test-multi-loan',
      name: 'Multi Loan Co',
      type: 'business:equipment-factory',
      ownership: {
        ownerId: 'player:personal',
        structure: 'corporation',
        share: 1,
      },
      cash: '100000',
      assets: [],
      liabilities: [
        { id: 'l1', type: 'loan', principal: '10000', interestRate: 0.05, dueAt: 1000 },
        { id: 'l2', type: 'loan', principal: '20000', interestRate: 0.03, dueAt: 2000 },
        { id: 'l3', type: 'bond', principal: '50000', interestRate: 0.08, dueAt: 5000 },
      ],
      revenue: '0',
      expenses: '0',
      valuation: '200000',
      employees: 12,
      production: {
        inputResourceIds: ['resource:lumber', 'resource:steel'],
        outputResourceId: 'resource:equipment',
        rate: 8,
        efficiency: 0.82,
      },
      status: 'operating',
      lastOperatedAt: 0,
      supplyChainLevel: 2,
      upstreamSupplierIds: [],
      downstreamCustomerIds: [],
      environmentalImpact: {
        carbonEmissions: 0,
        waterConsumption: 0,
        soilDegradation: 0,
        pollution: 0,
        landDisturbance: 0,
        biodiversityImpact: 0,
      },
      wageRate: '800',
      marketParticipation: ['market:equipment'],
      lastValuationTick: 0,
    };
    const withoutP8c = {
      ...v10State,
      businesses: [v10Business],
    } as unknown as GameState;
    const out = migrations.migrate(withoutP8c, 10, CURRENT_SCHEMA_VERSION);
    // Every liability got accruedInterest backfilled.
    expect(out.businesses[0].liabilities).toHaveLength(3);
    expect(out.businesses[0].liabilities[0].accruedInterest).toBe('0');
    expect(out.businesses[0].liabilities[1].accruedInterest).toBe('0');
    expect(out.businesses[0].liabilities[2].accruedInterest).toBe('0');
    // Inventory backfilled.
    expect(out.businesses[0].inventory).toEqual([]);
  });

  it('v11 -> v12 migration restructures the P0 progression stub into the full ProgressionState (P9a)', () => {
    // A v11 save carries the P0 progression stub shape:
    //   { research: [{id, completedAt}], achievements: [{id, completedAt}],
    //     geneticLegacy: number }
    // v12 replaces it with the nested-object ProgressionState (GDD §11/§12).
    const v11State = freshState();
    const withoutP9a = {
      ...v11State,
      progression: {
        research: [{ id: 'research:stub', completedAt: 100 }],
        achievements: [{ id: 'achievement:stub', completedAt: 200 }],
        geneticLegacy: 5,
      },
    } as unknown as GameState;
    const out = migrations.migrate(withoutP9a, 11, CURRENT_SCHEMA_VERSION);
    // research restructured to {nodes, totalSpent} (old array discarded).
    expect(Array.isArray(out.progression.research.nodes)).toBe(true);
    expect(out.progression.research.nodes).toEqual([]);
    expect(out.progression.research.totalSpent).toBe('0');
    // genetics backfilled (v11 had none); originalLineageId defaults to 'original'.
    expect(Array.isArray(out.progression.genetics.activeTraits)).toBe(true);
    expect(out.progression.genetics.activeTraits).toEqual([]);
    expect(out.progression.genetics.availableTraits).toEqual([]);
    expect(out.progression.genetics.originalLineageId).toBe('original');
    // achievements restructured to {tracked} (old array discarded).
    expect(Array.isArray(out.progression.achievements.tracked)).toBe(true);
    expect(out.progression.achievements.tracked).toEqual([]);
    // prestige backfilled (v11 geneticLegacy number is NOT carried over —
    // different units; it was always 0 on real v11 saves).
    expect(out.progression.prestige.geneticLegacyPoints).toBe('0');
    expect(out.progression.prestige.totalGenerations).toBe(0);
    expect(out.progression.prestige.currentGeneration).toBe(1);
    expect(out.progression.prestige.prestigeMultiplier).toBeCloseTo(1.0, 5);
    expect(out.progression.prestige.historicalRecords).toEqual([]);
    // generationHistory backfilled (v11 had none).
    expect(Array.isArray(out.progression.generationHistory)).toBe(true);
    expect(out.progression.generationHistory).toEqual([]);
  });

  it('v11 -> v12 migration preserves hand-patched v12 progression values', () => {
    // A v11 save someone hand-patched with a partial/full v12 progression must
    // keep the v12 values — the migration only backfills missing sub-fields,
    // it never overwrites.
    const v11State = freshState();
    const handPatchedProgression = {
      research: { nodes: [{ id: 'research:x', categoryId: 'biology', unlocked: true, unlockedAt: 55, prerequisites: [], cost: '10' }], totalSpent: '10' },
      genetics: {
        activeTraits: [{ traitId: 'trait:rapid-growth', active: true, generation: 1, magnitude: 0.8 }],
        availableTraits: ['trait:deep-roots'],
        originalLineageId: 'lineage:custom',
      },
      achievements: { tracked: [{ id: 'achievement:first-million', unlocked: true, unlockedAt: 99, progress: 1 }] },
      prestige: { geneticLegacyPoints: '42', totalGenerations: 2, currentGeneration: 3, prestigeMultiplier: 1.5, historicalRecords: ['history:x'] },
      generationHistory: [{ generationNumber: 1, treeSpeciesId: 'species:white-oak', startDate: 0, endDate: 1000, outcome: 'completed', prestigeEarned: '10' }],
    };
    const withP9a = {
      ...v11State,
      progression: handPatchedProgression,
    } as unknown as GameState;
    const out = migrations.migrate(withP9a, 11, CURRENT_SCHEMA_VERSION);
    // Every hand-patched value preserved.
    expect(out.progression.research.nodes).toHaveLength(1);
    expect(out.progression.research.nodes[0].id).toBe('research:x');
    expect(out.progression.research.nodes[0].unlocked).toBe(true);
    expect(out.progression.research.totalSpent).toBe('10');
    expect(out.progression.genetics.activeTraits).toHaveLength(1);
    expect(out.progression.genetics.activeTraits[0].traitId).toBe('trait:rapid-growth');
    expect(out.progression.genetics.availableTraits).toEqual(['trait:deep-roots']);
    expect(out.progression.genetics.originalLineageId).toBe('lineage:custom');
    expect(out.progression.achievements.tracked).toHaveLength(1);
    expect(out.progression.achievements.tracked[0].id).toBe('achievement:first-million');
    expect(out.progression.prestige.geneticLegacyPoints).toBe('42');
    expect(out.progression.prestige.totalGenerations).toBe(2);
    expect(out.progression.prestige.currentGeneration).toBe(3);
    expect(out.progression.prestige.prestigeMultiplier).toBeCloseTo(1.5, 5);
    expect(out.progression.prestige.historicalRecords).toEqual(['history:x']);
    expect(out.progression.generationHistory).toHaveLength(1);
    expect(out.progression.generationHistory[0].generationNumber).toBe(1);
  });

  it('v11 -> v12 migration is idempotent on a v12 save (no field changes)', () => {
    // A v12 save already has the full progression shape. Migrating from 11 to
    // current (12) runs the v11 -> v12 step, which rebuilds the progression
    // with the same nested values, so the result is deep-equal to the input.
    const v12State = freshState();
    const out = migrations.migrate(v12State, 11, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v12State);
  });

  it('v11 -> v12 migration is a no-op when progression is missing or non-object', () => {
    // Defensive: a malformed save lacking progression (or with a non-object)
    // must not crash the migration — it returns the state unchanged and lets
    // strict validation report the malformation downstream.
    const v11State = freshState();
    const withoutProgression = {
      ...v11State,
      progression: undefined,
    } as unknown as GameState;
    expect(() => migrations.migrate(withoutProgression, 11, CURRENT_SCHEMA_VERSION)).not.toThrow();
    const out = migrations.migrate(withoutProgression, 11, CURRENT_SCHEMA_VERSION);
    // progression still absent — migration did not add it.
    expect((out as { progression?: unknown }).progression).toBeUndefined();

    // Non-object progression (e.g. a stray string) also short-circuits.
    const withString = { ...v11State, progression: 'oops' } as unknown as GameState;
    expect(() => migrations.migrate(withString, 11, CURRENT_SCHEMA_VERSION)).not.toThrow();
  });

  it('v10 -> v12 multi-hop migration backfills both P8c business fields + P9a progression', () => {
    // A v10 save predates BOTH the P8c BusinessState additions AND the P9a
    // ProgressionState restructure. It has a business entry written by P8a/P8b
    // (no `inventory` / `accruedInterest`) and the P0 progression stub. The
    // runner walks v10 -> v11 -> v12, applying both migrations in sequence.
    const v10State = freshState();
    // Restore the P0 progression stub (freshState is now v12-shaped).
    const v10Progression = {
      research: [{ id: 'research:stub', completedAt: 0 }],
      achievements: [],
      geneticLegacy: 0,
    };
    const v10Business = {
      id: 'business:test-farm',
      name: 'Test Farm',
      type: 'business:farm',
      ownership: { ownerId: 'player:personal', structure: 'sole-proprietorship', share: 1 },
      cash: '5000',
      assets: [],
      liabilities: [{ id: 'liability:1', type: 'loan', principal: '100000', interestRate: 0.05, dueAt: 100000 }],
      revenue: '1000',
      expenses: '800',
      valuation: '130000',
      employees: 4,
      production: { inputResourceIds: ['fertilizer:balanced-10-10-10'], outputResourceId: 'resource:food', rate: 15, efficiency: 0.8 },
      status: 'operating',
      lastOperatedAt: 9999,
      supplyChainLevel: 5,
      upstreamSupplierIds: [],
      downstreamCustomerIds: [],
      environmentalImpact: { carbonEmissions: 0.3, waterConsumption: 30, soilDegradation: 0.05, pollution: 0.1, landDisturbance: 0.15, biodiversityImpact: 0.2 },
      wageRate: '450',
      marketParticipation: ['market:food'],
      lastValuationTick: 12345,
      // No inventory — P8c backfills this.
    };
    const withoutP8cP9a = {
      ...v10State,
      businesses: [v10Business],
      progression: v10Progression,
    } as unknown as GameState;
    const out = migrations.migrate(withoutP8cP9a, 10, CURRENT_SCHEMA_VERSION);
    // P8c business fields backfilled by the v10 -> v11 hop.
    expect(out.businesses).toHaveLength(1);
    expect(out.businesses[0].inventory).toEqual([]);
    expect(out.businesses[0].liabilities[0].accruedInterest).toBe('0');
    // P9a progression restructured by the v11 -> v12 hop.
    expect(out.progression.research.nodes).toEqual([]);
    expect(out.progression.research.totalSpent).toBe('0');
    expect(out.progression.genetics.originalLineageId).toBe('original');
    expect(out.progression.achievements.tracked).toEqual([]);
    expect(out.progression.prestige.geneticLegacyPoints).toBe('0');
    expect(out.progression.prestige.currentGeneration).toBe(1);
    expect(out.progression.generationHistory).toEqual([]);
    // Existing business fields preserved across both hops.
    expect(out.businesses[0].id).toBe('business:test-farm');
    expect(out.businesses[0].valuation).toBe('130000');
  });

  it('v12 -> v13 migration backfills eventState (absent) with defaults derived from the environment (P10a)', () => {
    // A v12 save predates the P10a eventState addition. It has a full P7
    // EnvironmentState but no eventState. The migration seeds eventState with
    // empty scheduler queues, empty regions, aggregatedIndicators derived from
    // the environment, and default government/monetary policy.
    const v12State = freshState();
    // Strip eventState to simulate a v12 save (freshState is now v13-shaped).
    const { eventState: _es, ...withoutEventState } = v12State;
    void _es;
    const out = migrations.migrate(
      withoutEventState as unknown as GameState,
      12,
      CURRENT_SCHEMA_VERSION,
    );
    // eventState backfilled.
    expect(out.eventState).toBeDefined();
    // scheduler — empty queues + zeroed id counter.
    expect(out.eventState.scheduler.scheduled).toEqual([]);
    expect(out.eventState.scheduler.active).toEqual([]);
    expect(out.eventState.scheduler.history).toEqual([]);
    expect(out.eventState.scheduler.nextEventId).toBe(0);
    // global.regions — empty (the EventSystem (P10b) seeds the regional breakdown).
    expect(out.eventState.global.regions).toEqual([]);
    // aggregatedIndicators — derived from the environment values in freshState
    // (co2 410, globalTemperature 14, soil health 1, biodiversity 0.8,
    // forest 0.3, resilience 0.8, extinction 0).
    expect(out.eventState.global.aggregatedIndicators.atmosphericCarbon).toBe(410);
    expect(out.eventState.global.aggregatedIndicators.globalTemperature).toBe(14);
    expect(out.eventState.global.aggregatedIndicators.avgSoilHealth).toBeCloseTo(1, 5);
    expect(out.eventState.global.aggregatedIndicators.avgBiodiversity).toBeCloseTo(0.8, 5);
    expect(out.eventState.global.aggregatedIndicators.avgForestCoverage).toBeCloseTo(0.3, 5);
    expect(out.eventState.global.aggregatedIndicators.ecosystemResilience).toBeCloseTo(0.8, 5);
    expect(out.eventState.global.aggregatedIndicators.speciesExtinctionRate).toBe(0);
    // governmentPolicy — schema defaults.
    expect(out.eventState.global.governmentPolicy).toEqual({
      environmentalRegulations: 0.3,
      carbonTaxRate: 0,
      tariffRate: 0,
      subsidies: [],
    });
    // monetaryPolicy — schema defaults.
    expect(out.eventState.global.monetaryPolicy).toEqual({
      interestRate: 0.05,
      inflationTarget: 0.02,
      moneySupplyGrowth: 0.03,
    });
    // globalMarketIndices — empty.
    expect(out.eventState.global.globalMarketIndices).toEqual({});
  });

  it('v12 -> v13 migration preserves hand-patched eventState values', () => {
    // A v12 save someone hand-patched with a partial/full eventState must keep
    // the values — the migration only backfills missing sub-fields, it never
    // overwrites.
    const v12State = freshState();
    const handPatched = {
      ...v12State,
      eventState: {
        scheduler: {
          scheduled: [
            {
              id: 'evt-0',
              type: 'event:drought',
              scheduledAt: 100,
              payload: { severity: 'severe' },
              resolved: false,
              resolvedAt: 0,
              priority: 'high',
            },
          ],
          active: [],
          history: [
            {
              id: 'evt-old',
              type: 'event:heat-wave',
              occurredAt: 50,
              resolvedAt: 80,
              severity: 'moderate',
              outcome: 'mitigated',
              description: 'mitigated heat wave',
            },
          ],
          nextEventId: 7,
        },
        global: {
          regions: [
            {
              id: 'region:temperate-lowlands',
              name: 'Temperate Lowlands',
              climate: {
                temperatureBaseline: 14,
                precipitationBaseline: 800,
                humidityBaseline: 0.6,
              },
              soilHealth: 0.7,
              waterAvailability: 0.5,
              biodiversity: 0.4,
              forestCoverage: 0.2,
              industrialActivity: 0.6,
              pollution: { air: 30, water: 15, soil: 10 },
              vulnerabilities: ['drought-prone'],
              population: 100000,
            },
          ],
          aggregatedIndicators: {
            atmosphericCarbon: 440,
            globalTemperature: 15.2,
            avgSoilHealth: 0.7,
            avgBiodiversity: 0.4,
            avgForestCoverage: 0.2,
            ecosystemResilience: 0.4,
            speciesExtinctionRate: 0.01,
          },
          governmentPolicy: {
            environmentalRegulations: 0.6,
            carbonTaxRate: 0.15,
            subsidies: [{ type: 'subsidy:renewable-energy', rate: 0.3 }],
          },
          monetaryPolicy: {
            interestRate: 0.08,
            inflationTarget: 0.025,
            moneySupplyGrowth: 0.04,
          },
          globalMarketIndices: { 'index:commodity-basket': 110.5 },
        },
      },
    } as unknown as GameState;
    const out = migrations.migrate(handPatched, 12, CURRENT_SCHEMA_VERSION);
    // scheduler — every hand-patched value preserved.
    expect(out.eventState.scheduler.scheduled).toHaveLength(1);
    expect(out.eventState.scheduler.scheduled[0].id).toBe('evt-0');
    expect(out.eventState.scheduler.scheduled[0].type).toBe('event:drought');
    expect(out.eventState.scheduler.scheduled[0].priority).toBe('high');
    expect(out.eventState.scheduler.history).toHaveLength(1);
    expect(out.eventState.scheduler.history[0].outcome).toBe('mitigated');
    expect(out.eventState.scheduler.nextEventId).toBe(7);
    // global.regions — hand-patched region preserved.
    expect(out.eventState.global.regions).toHaveLength(1);
    expect(out.eventState.global.regions[0].id).toBe('region:temperate-lowlands');
    expect(out.eventState.global.regions[0].population).toBe(100000);
    // aggregatedIndicators — every hand-patched value preserved.
    expect(out.eventState.global.aggregatedIndicators.atmosphericCarbon).toBe(440);
    expect(out.eventState.global.aggregatedIndicators.globalTemperature).toBeCloseTo(15.2, 5);
    expect(out.eventState.global.aggregatedIndicators.speciesExtinctionRate).toBeCloseTo(0.01, 5);
    // governmentPolicy — hand-patched values preserved.
    expect(out.eventState.global.governmentPolicy.environmentalRegulations).toBeCloseTo(0.6, 5);
    expect(out.eventState.global.governmentPolicy.carbonTaxRate).toBeCloseTo(0.15, 5);
    expect(out.eventState.global.governmentPolicy.subsidies).toEqual([
      { type: 'subsidy:renewable-energy', rate: 0.3 },
    ]);
    // monetaryPolicy — hand-patched values preserved.
    expect(out.eventState.global.monetaryPolicy.interestRate).toBeCloseTo(0.08, 5);
    expect(out.eventState.global.monetaryPolicy.inflationTarget).toBeCloseTo(0.025, 5);
    // globalMarketIndices — hand-patched index preserved.
    expect(out.eventState.global.globalMarketIndices).toEqual({
      'index:commodity-basket': 110.5,
    });
  });

  it('v12 -> v13 migration is idempotent on a v13 save (no field changes)', () => {
    // A v13 save already has the full eventState shape. Migrating from 12 to
    // current (13) runs the v12 -> v13 step, which rebuilds eventState with
    // the same nested values (backfilling no missing sub-fields), so the
    // result is deep-equal to the input.
    const v13State = freshState();
    const out = migrations.migrate(v13State, 12, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v13State);
  });

  // --------------------------------------------------------------------------
  // P11 (W14 / RV3-3): v13 -> v14 migration backfills `economy.initialSupply`.
  // --------------------------------------------------------------------------
  it('v13 -> v14 migration backfills economy.initialSupply from the conservation invariant', () => {
    // A v13 save predates the initialSupply field. The migration derives it
    // from `sum(accounts.balance) + totalSinks - totalIssued` — exact for any
    // conservation-correct save.
    const v13State = freshState();
    const { initialSupply: _is, ...withoutInitialSupply } = v13State.economy;
    void _is;
    const v13Save = {
      ...v13State,
      economy: withoutInitialSupply,
    } as unknown as GameState;
    const out = migrations.migrate(v13Save, 13, CURRENT_SCHEMA_VERSION);
    // The default fresh state has startingPersonalCash = '50000' in the player
    // account, totalIssued = 0, totalSinks = 0 → derived initialSupply = 50000.
    expect(out.economy.initialSupply).toBe('50000');
  });

  it('v13 -> v14 migration derives correct initialSupply after issuance + sinks', () => {
    // A v13 save that has been played: the authority issued 30000 (totalIssued)
    // and 10000 was sunk (totalSinks). The accounts now sum to
    // 50000 + 30000 - 10000 = 70000. The conservation invariant says
    // initialSupply = sum(balances) + totalSinks - totalIssued
    //               = 70000 + 10000 - 30000 = 50000 (the original start).
    const v13State = freshState();
    // Hand-build a played economy state without initialSupply.
    const playerAccount = v13State.economy.accounts.find(
      (a) => a.id === 'account:player:personal',
    )!;
    const externalAccount = v13State.economy.accounts.find(
      (a) => a.id === 'account:external:default',
    )!;
    const playedAccounts = [
      { ...playerAccount, balance: '60000' }, // grew via issuance
      { ...externalAccount, balance: '10000' }, // received some
    ];
    const { initialSupply: _is, ...econRest } = v13State.economy;
    void _is;
    const played = {
      ...v13State,
      economy: {
        ...econRest,
        accounts: playedAccounts,
        monetarySupply: '70000',
        totalIssued: '30000',
        totalSinks: '10000',
      },
    } as unknown as GameState;
    const out = migrations.migrate(played, 13, CURRENT_SCHEMA_VERSION);
    // 60000 + 10000 + 10000 - 30000 = 50000 — the original starting supply.
    expect(out.economy.initialSupply).toBe('50000');
  });

  it('v13 -> v14 migration is idempotent on a v14 save (hand-patched initialSupply preserved)', () => {
    // A v14 save with a non-default initialSupply (e.g. a game started with
    // 100000) must keep its value — the migration never overwrites.
    const v14State = freshState();
    const handPatched = {
      ...v14State,
      economy: { ...v14State.economy, initialSupply: '100000' },
    } as unknown as GameState;
    const out = migrations.migrate(handPatched, 13, CURRENT_SCHEMA_VERSION);
    expect(out.economy.initialSupply).toBe('100000');
  });

  it('v13 -> v14 migration falls back to default when the accounts ledger is empty', () => {
    // A malformed/pre-P3a save with no accounts ledger: the migration cannot
    // derive initialSupply from the invariant, so it falls back to '50000'.
    const v13State = freshState();
    const { initialSupply: _is, ...econRest } = v13State.economy;
    void _is;
    const noAccounts = {
      ...v13State,
      economy: { ...econRest, accounts: [], totalIssued: '0', totalSinks: '0' },
    } as unknown as GameState;
    const out = migrations.migrate(noAccounts, 13, CURRENT_SCHEMA_VERSION);
    expect(out.economy.initialSupply).toBe('50000');
  });

  // --------------------------------------------------------------------------
  // P11 (W8 / RV4-F-H5): v14 -> v15 migration backfills
  // `eventState.objectives.completed` (persisted end-game objective completion).
  // --------------------------------------------------------------------------
  it('v14 -> v15 migration backfills eventState.objectives.completed (W8 / RV4-F-H5)', () => {
    // A v14 save predates the `objectives` block. The migration backfills
    // `{ completed: [] }`; objectives re-evaluate on the first post-load tick
    // and any still-achieved get recorded then.
    const v14State = freshState();
    const { objectives: _obj, ...eventStateWithoutObjectives } = v14State.eventState as {
      objectives?: unknown;
    };
    void _obj;
    const v14Save = {
      ...v14State,
      eventState: eventStateWithoutObjectives,
    } as unknown as GameState;
    const out = migrations.migrate(v14Save, 14, CURRENT_SCHEMA_VERSION);
    expect(out.eventState.objectives).toBeDefined();
    expect(out.eventState.objectives.completed).toEqual([]);
  });

  it('v14 -> v15 migration is idempotent on a v15 save (hand-patched completed preserved)', () => {
    // A save that already has an `objectives` block (e.g. a v15 save with a
    // recorded completion) must keep its values — the migration never overwrites.
    const v15State = freshState();
    const handPatched = {
      ...v15State,
      eventState: {
        ...v15State.eventState,
        objectives: { completed: ['great-restoration'] },
      },
    } as unknown as GameState;
    const out = migrations.migrate(handPatched, 14, CURRENT_SCHEMA_VERSION);
    expect(out.eventState.objectives.completed).toEqual(['great-restoration']);
  });

  it('v14 -> v15 migration does NOT touch originalTree (pure on the original-tree guard)', () => {
    // The migration comment states it is pure w.r.t. `originalTree.id` /
    // `originalTree.isOriginal` — verify the guard isn't disturbed.
    const v14State = freshState();
    const { objectives: _obj, ...eventStateWithoutObjectives } = v14State.eventState as {
      objectives?: unknown;
    };
    void _obj;
    const originalIdBefore = v14State.originalTree.id;
    const isOriginalBefore = v14State.originalTree.isOriginal;
    const v14Save = {
      ...v14State,
      eventState: eventStateWithoutObjectives,
    } as unknown as GameState;
    const out = migrations.migrate(v14Save, 14, CURRENT_SCHEMA_VERSION);
    expect(out.originalTree.id).toBe(originalIdBefore);
    expect(out.originalTree.isOriginal).toBe(isOriginalBefore);
  });

  it('v15 -> v16 migration backfills eventState.environment.lastSoilHealthBand (W15 follow-up)', () => {
    // Construct a v15 state WITHOUT eventState.environment (the field the
    // v15→v16 migration adds). freshState() + manual override.
    const v15State = freshState();
    // Strip any environment block on eventState (simulate a pre-v16 save).
    const { environment: _stripped, ...eventStateWithoutEnv } = v15State.eventState as {
      environment?: unknown;
    };
    const state = {
      ...v15State,
      eventState: eventStateWithoutEnv,
    } as unknown as GameState;

    const out = migrations.migrate(state, 15, CURRENT_SCHEMA_VERSION);
    expect(out.eventState.environment).toBeDefined();
    expect(out.eventState.environment.lastSoilHealthBand).toBe(0);
  });

  it('v15 -> v16 migration is idempotent on a v16 save (preserves hand-patched band)', () => {
    // A save that already has eventState.environment keeps its value.
    const v15State = freshState();
    const state = {
      ...v15State,
      eventState: {
        ...v15State.eventState,
        environment: { lastSoilHealthBand: 2 },
      },
    } as unknown as GameState;

    const out = migrations.migrate(state, 15, CURRENT_SCHEMA_VERSION);
    expect(out.eventState.environment.lastSoilHealthBand).toBe(2);
  });

  it('v16 -> v17 migration backfills rngVersion=1 (DR-6 — legacy saves keep v1 root-consuming fork)', () => {
    // Construct a v16 state WITHOUT rngVersion (the field the v16→v17 migration
    // adds). freshState() initializes at v2, so strip it to simulate a legacy
    // save that predates the field.
    const v16State = freshState();
    const { rngVersion: _stripped, ...withoutRngVersion } = v16State as {
      rngVersion?: number;
    };
    const state = withoutRngVersion as unknown as GameState;

    const out = migrations.migrate(state, 16, CURRENT_SCHEMA_VERSION);
    // Legacy saves MUST migrate to v1 so their RNG sequence is preserved
    // (the whole point of DR-6 versioning — v2 only affects NEW simulations).
    expect(out.rngVersion).toBe(1);
  });

  it('v16 -> v17 migration is idempotent on a save that already has rngVersion (preserves the value)', () => {
    // A save that already has rngVersion keeps its value (hand-patched or a
    // re-loaded v17 save routed through the migration path).
    const v16State = freshState();
    const state = {
      ...v16State,
      rngVersion: 2,
    } as unknown as GameState;

    const out = migrations.migrate(state, 16, CURRENT_SCHEMA_VERSION);
    expect(out.rngVersion).toBe(2);
  });

  it('v17 -> v18 migration backfills demandInjectedThisTick on every market (W36 — per-tick demand-injection cap)', () => {
    // Construct a v17 state with markets WITHOUT demandInjectedThisTick (the
    // field the v17→v18 migration adds). baseState() initializes markets WITH
    // the field, so strip it to simulate a legacy save that predates it.
    const v17State = freshState();
    const state: GameState = {
      ...v17State,
      economy: {
        ...v17State.economy,
        markets: v17State.economy.markets.map((m) => {
          const { demandInjectedThisTick: _stripped, ...rest } = m as {
            demandInjectedThisTick?: string;
          };
          return rest;
        }) as typeof v17State.economy.markets,
      },
    } as unknown as GameState;
    // Sanity: the market lacks the field pre-migration.
    expect(
      (state.economy.markets[0] as { demandInjectedThisTick?: unknown }).demandInjectedThisTick,
    ).toBeUndefined();

    const out = migrations.migrate(state, 17, CURRENT_SCHEMA_VERSION);
    // Every market is backfilled to '0'.
    expect(out.economy.markets.length).toBeGreaterThan(0);
    for (const m of out.economy.markets) {
      expect(m.demandInjectedThisTick).toBe('0');
    }
  });

  it('v17 -> v18 migration is idempotent on a save that already has demandInjectedThisTick (preserves the value)', () => {
    // A market that already has a non-zero budget (a mid-tick save) keeps its value.
    const v17State = freshState();
    const state: GameState = {
      ...v17State,
      economy: {
        ...v17State.economy,
        markets: v17State.economy.markets.map((m) =>
          m.id === 'market:default' ? { ...m, demandInjectedThisTick: '75000' } : m,
        ),
      },
    } as unknown as GameState;

    const out = migrations.migrate(state, 17, CURRENT_SCHEMA_VERSION);
    const market = out.economy.markets.find((m) => m.id === 'market:default')!;
    expect(market.demandInjectedThisTick).toBe('75000');
  });

  it('v18 -> v19 migration backfills eventState.objectives.details (W74)', () => {
    // A v18 save predates W74 — it has objectives.completed but no details.
    const v18State = freshState();
    const withoutDetails = {
      ...v18State,
      eventState: {
        ...v18State.eventState,
        objectives: {
          completed: ['last-tree'],
        } as unknown as typeof v18State.eventState.objectives,
      },
    };
    const out = migrations.migrate(withoutDetails, 18, CURRENT_SCHEMA_VERSION);
    // details backfilled to {} ; completed preserved.
    expect(out.eventState.objectives.details).toEqual({});
    expect(out.eventState.objectives.completed).toEqual(['last-tree']);
  });

  it('v18 -> v19 migration is idempotent on a v19 save (details already present)', () => {
    const v19State = freshState();
    const out = migrations.migrate(v19State, 18, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v19State);
  });

  it('v19 -> v20 migration backfills economy.cumulativeExtraction (W89)', () => {
    // A v19 save predates W89 — it has no cumulativeExtraction field.
    const v19State = freshState();
    const withoutExtraction = {
      ...v19State,
      economy: {
        ...v19State.economy,
        cumulativeExtraction: undefined,
      },
    } as unknown as GameState;
    const out = migrations.migrate(withoutExtraction, 19, CURRENT_SCHEMA_VERSION);
    // cumulativeExtraction backfilled to '0'; other economy fields preserved.
    expect(out.economy.cumulativeExtraction).toBe('0');
    expect(out.economy.totalSinks).toBe(v19State.economy.totalSinks);
  });

  it('v19 -> v20 migration is idempotent on a v20 save (cumulativeExtraction already present)', () => {
    const v20State = freshState();
    const out = migrations.migrate(v20State, 19, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v20State);
  });

  it('v20 -> v21 migration backfills eventState.global.stabilityHistory (W90)', () => {
    // A v20 save predates W90 — it has no stabilityHistory field.
    const v20State = freshState();
    const withoutHistory = {
      ...v20State,
      eventState: {
        ...v20State.eventState,
        global: {
          ...v20State.eventState.global,
          stabilityHistory: undefined,
        },
      },
    } as unknown as GameState;
    const out = migrations.migrate(withoutHistory, 20, CURRENT_SCHEMA_VERSION);
    expect(out.eventState.global.stabilityHistory).toEqual([]);
  });

  it('v20 -> v21 migration is idempotent on a v21 save (stabilityHistory already present)', () => {
    const v21State = freshState();
    const out = migrations.migrate(v21State, 20, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v21State);
  });

  it('v21 -> v22 migration backfills the progression/environment/business/automation rngStreams slots (W88a)', () => {
    // A v21 save predates W88(a) — its rngStreams has only `weather`.
    const v21State = freshState();
    const withoutSlots = {
      ...v21State,
      rngStreams: { weather: v21State.rngStreams.weather },
    } as unknown as GameState;
    const out = migrations.migrate(withoutSlots, 21, CURRENT_SCHEMA_VERSION);
    expect(out.rngStreams.progression).toEqual([0, 0, 0, 0]);
    expect(out.rngStreams.environment).toEqual([0, 0, 0, 0]);
    expect(out.rngStreams.business).toEqual([0, 0, 0, 0]);
    expect(out.rngStreams.automation).toEqual([0, 0, 0, 0]);
    // The existing weather slot is preserved verbatim.
    expect(out.rngStreams.weather).toEqual(v21State.rngStreams.weather);
  });

  it('v21 -> v22 migration is idempotent on a v22 save (all slots already present)', () => {
    const v22State = freshState();
    const out = migrations.migrate(v22State, 21, CURRENT_SCHEMA_VERSION);
    expect(out).toEqual(v22State);
  });

  it('v21 -> v22 migration preserves hand-patched non-zero slot values', () => {
    // A hand-patched save that already has a non-zero slot keeps it (the
    // migration only backfills MISSING slots).
    const v21State = freshState();
    const handPatched = {
      ...v21State,
      rngStreams: {
        weather: v21State.rngStreams.weather,
        progression: [1, 2, 3, 4],
        // environment/business/automation absent → backfilled to zero.
      },
    } as unknown as GameState;
    const out = migrations.migrate(handPatched, 21, CURRENT_SCHEMA_VERSION);
    expect(out.rngStreams.progression).toEqual([1, 2, 3, 4]); // preserved
    expect(out.rngStreams.environment).toEqual([0, 0, 0, 0]); // backfilled
    expect(out.rngStreams.business).toEqual([0, 0, 0, 0]); // backfilled
    expect(out.rngStreams.automation).toEqual([0, 0, 0, 0]); // backfilled
  });

  it('v22 is the current schema version', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(22);
  });

  it('v12 -> v13 migration is a defensive no-op on the environment derivation when world.environment is missing', () => {
    // Defensive: a malformed save lacking world.environment (so the migration
    // cannot derive aggregatedIndicators from it) must not crash. The
    // migration still backfills eventState with neutral aggregatedIndicators
    // (the fallback defaults) and leaves world without environment (it does
    // NOT add environment — strict validation catches the malformation
    // downstream).
    const v12State = freshState();
    const { eventState: _es, ...withoutEventState } = v12State;
    void _es;
    const { environment: _env, ...worldWithoutEnv } = withoutEventState.world as typeof withoutEventState.world & {
      environment?: unknown;
    };
    void _env;
    const withoutEnv = {
      ...withoutEventState,
      world: worldWithoutEnv,
    } as unknown as GameState;
    expect(() =>
      migrations.migrate(withoutEnv, 12, CURRENT_SCHEMA_VERSION),
    ).not.toThrow();
    const out = migrations.migrate(withoutEnv, 12, CURRENT_SCHEMA_VERSION);
    // eventState backfilled with neutral (fallback) aggregatedIndicators.
    expect(out.eventState).toBeDefined();
    expect(out.eventState.global.aggregatedIndicators.atmosphericCarbon).toBe(410);
    expect(out.eventState.global.aggregatedIndicators.globalTemperature).toBe(14);
    expect(out.eventState.global.aggregatedIndicators.avgSoilHealth).toBeCloseTo(0.5, 5);
    expect(out.eventState.global.aggregatedIndicators.avgBiodiversity).toBeCloseTo(0.5, 5);
    // world still without environment — migration did not add it.
    expect((out.world as { environment?: unknown }).environment).toBeUndefined();
  });

  it('v11 -> v13 multi-hop migration restructures progression AND backfills eventState (P9a + P10a)', () => {
    // A v11 save predates BOTH the P9a ProgressionState restructure AND the
    // P10a eventState addition. It has the P0 progression stub and no
    // eventState. The runner walks v11 -> v12 -> v13, applying both
    // migrations in sequence.
    const v11State = freshState();
    const withoutP9aP10a = {
      ...v11State,
      progression: {
        research: [{ id: 'research:stub', completedAt: 0 }],
        achievements: [],
        geneticLegacy: 0,
      },
    } as unknown as GameState;
    // Strip eventState to simulate a v11 save (freshState is now v13-shaped).
    const { eventState: _es, ...rest } = withoutP9aP10a;
    void _es;
    const out = migrations.migrate(rest as unknown as GameState, 11, CURRENT_SCHEMA_VERSION);
    // P9a progression restructured by the v11 -> v12 hop.
    expect(out.progression.research.nodes).toEqual([]);
    expect(out.progression.research.totalSpent).toBe('0');
    expect(out.progression.genetics.originalLineageId).toBe('original');
    expect(out.progression.achievements.tracked).toEqual([]);
    expect(out.progression.prestige.geneticLegacyPoints).toBe('0');
    expect(out.progression.prestige.currentGeneration).toBe(1);
    expect(out.progression.generationHistory).toEqual([]);
    // P10a eventState backfilled by the v12 -> v13 hop (derived from the
    // environment that survived the v11 -> v12 hop unchanged).
    expect(out.eventState).toBeDefined();
    expect(out.eventState.scheduler.scheduled).toEqual([]);
    expect(out.eventState.scheduler.nextEventId).toBe(0);
    expect(out.eventState.global.regions).toEqual([]);
    expect(out.eventState.global.aggregatedIndicators.atmosphericCarbon).toBe(410);
    expect(out.eventState.global.aggregatedIndicators.globalTemperature).toBe(14);
    expect(out.eventState.global.aggregatedIndicators.avgSoilHealth).toBeCloseTo(1, 5);
    expect(out.eventState.global.governmentPolicy.environmentalRegulations).toBeCloseTo(0.3, 5);
    expect(out.eventState.global.monetaryPolicy.interestRate).toBeCloseTo(0.05, 5);
    expect(out.eventState.global.globalMarketIndices).toEqual({});
  });

  it('current-version saves pass through migrations unchanged (identity)', () => {
    const s = freshState();
    const out = migrations.migrate(s, CURRENT_SCHEMA_VERSION, CURRENT_SCHEMA_VERSION);
    // Identity — no copy when from === target.
    expect(out).toBe(s);
  });

  it('raises UnknownSchemaVersionError for an unknown source version', () => {
    const reg = new MigrationRegistry();
    const s = freshState();
    expect(() => reg.migrate(s, 99, 1)).toThrow(UnknownSchemaVersionError);
  });

  it('raises UnknownSchemaVersionError for a future source version (downgrade)', () => {
    const reg = new MigrationRegistry();
    const s = freshState();
    // `CURRENT_SCHEMA_VERSION + 1` is a hypothetical future save whose
    // migration the running code doesn't know about yet.
    expect(() => reg.migrate(s, CURRENT_SCHEMA_VERSION + 1, 1)).toThrow(
      UnknownSchemaVersionError,
    );
  });

  it('raises UnknownSchemaVersionError when an intermediate migration is missing', () => {
    const reg = new MigrationRegistry();
    reg.register(0, (s) => s);
    // No migration from 1 -> 2 registered.
    const s = freshState();
    expect(() => reg.migrate(s, 0, 2)).toThrow(UnknownSchemaVersionError);
  });

  it('UnknownSchemaVersionError exposes the actual version and known versions', () => {
    const reg = new MigrationRegistry();
    const s = freshState();
    try {
      reg.migrate(s, 99, 1);
      throw new Error('expected throw');
    } catch (err) {
      expect(err).toBeInstanceOf(UnknownSchemaVersionError);
      const e = err as UnknownSchemaVersionError;
      expect(e.actual).toBe(99);
      expect(Array.isArray(e.known)).toBe(true);
    }
  });
});

describe('deserialize() runs migrations before strict validation (TDD §14.3)', () => {
  // Regression: previously `deserialize()` parsed the envelope with the
  // *current* gameStateSchema, which rejected any older save before the
  // migration could fix it. This proves the v0 -> v1 migration actually
  // runs end-to-end via the public deserialize() entry point.
  it('migrates a v0 envelope (missing scheduler) to a valid v1 GameState', () => {
    const v1State = freshState();
    const { scheduler: _scheduler, ...v0State } = v1State;
    void _scheduler;
    const env: SaveEnvelope = {
      schemaVersion: 0,
      state: v0State as unknown as GameState,
    };
    const out = deserialize(env);
    expect(out.scheduler).toBeDefined();
    expect(out.scheduler.events).toEqual([]);
  });

  it('still rejects an unknown schemaVersion (no silent discard)', () => {
    const env = {
      schemaVersion: 999,
      state: freshState(),
    } as unknown as SaveEnvelope;
    expect(() => deserialize(env)).toThrow(UnknownSchemaVersionError);
  });

  it('still rejects a v1 save whose state fails the strict schema', () => {
    const valid = freshState();
    const bad = {
      ...valid,
      originalTree: { ...valid.originalTree, isOriginal: false },
    };
    const env: SaveEnvelope = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      state: bad,
    };
    // The strict post-migration validation must catch the superRefine
    // violation even though the envelope shape itself is fine.
    expect(() => deserialize(env)).toThrow();
  });
});

describe('W39 — bounded arrays truncate at parse time (N9)', () => {
  // The sim trims `transactions` + `processedRequestIds` to their caps each
  // tick (W12 capTail), so a legitimate save never exceeds the cap. W39 adds a
  // parse-time transform (slice(-CAP), keep most-recent N) as defense-in-depth
  // against hand-crafted/corrupt saves — TRUNCATE (not reject) so legacy
  // pre-W12 saves with >cap items still load (no migration trims them).
  function txn(i: number) {
    return {
      id: `txn-${i}`,
      timestamp: i,
      sourceAccount: 'a',
      destinationAccount: 'b',
      amount: '1',
      category: 'c',
      description: `txn ${i}`,
    };
  }

  it('truncates economy.transactions to PROVISIONAL_ECONOMY_MAX_TRANSACTIONS (keeps the most recent N)', () => {
    const cap = PROVISIONAL_ECONOMY_MAX_TRANSACTIONS;
    const base = freshState();
    // Over-cap by 1: timestamps 0..cap (cap+1 records).
    const overTxns = Array.from({ length: cap + 1 }, (_, i) => txn(i));
    const state: GameState = {
      ...base,
      economy: { ...base.economy, transactions: overTxns as never },
    } as unknown as GameState;
    const env: SaveEnvelope = { schemaVersion: CURRENT_SCHEMA_VERSION, state };

    const out = deserialize(env);
    // Truncated to exactly the cap — NOT loaded fully.
    expect(out.economy.transactions).toHaveLength(cap);
    // The MOST-RECENT cap are kept (slice(-cap)): the first kept has timestamp 1
    // (the timestamp-0 record was dropped), the last has timestamp cap.
    expect(out.economy.transactions[0]!.id).toBe('txn-1');
    expect(out.economy.transactions[cap - 1]!.id).toBe(`txn-${cap}`);
  });

  it('leaves economy.transactions untouched when at or under the cap (no truncation for legitimate saves)', () => {
    const cap = PROVISIONAL_ECONOMY_MAX_TRANSACTIONS;
    const base = freshState();
    const atCap = Array.from({ length: cap }, (_, i) => txn(i));
    const state: GameState = {
      ...base,
      economy: { ...base.economy, transactions: atCap as never },
    } as unknown as GameState;
    const env: SaveEnvelope = { schemaVersion: CURRENT_SCHEMA_VERSION, state };

    const out = deserialize(env);
    // Exactly cap — no truncation, no data loss.
    expect(out.economy.transactions).toHaveLength(cap);
    expect(out.economy.transactions[0]!.id).toBe('txn-0');
  });

  it('truncates economy.processedRequestIds to PROVISIONAL_ECONOMY_MAX_PROCESSED_REQUEST_IDS (keeps the most recent N)', () => {
    const cap = PROVISIONAL_ECONOMY_MAX_PROCESSED_REQUEST_IDS;
    const base = freshState();
    // Over-cap by 1: ids 'req-0'..'req-cap' (cap+1 entries).
    const overIds = Array.from({ length: cap + 1 }, (_, i) => `req-${i}`);
    const state: GameState = {
      ...base,
      economy: { ...base.economy, processedRequestIds: overIds },
    } as unknown as GameState;
    const env: SaveEnvelope = { schemaVersion: CURRENT_SCHEMA_VERSION, state };

    const out = deserialize(env);
    expect(out.economy.processedRequestIds).toHaveLength(cap);
    // Most-recent cap kept: 'req-1' first, 'req-cap' last ('req-0' dropped).
    expect(out.economy.processedRequestIds[0]).toBe('req-1');
    expect(out.economy.processedRequestIds[cap - 1]).toBe(`req-${cap}`);
  });
});

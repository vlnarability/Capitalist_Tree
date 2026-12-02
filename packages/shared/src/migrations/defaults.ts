/**
 * Default migrations for the current schema.
 *
 * v0 -> v1: a sample migration that the test suite exercises. v0 saves are
 * hypothetical (we never wrote one in production); the migration exists to
 * prove the framework works end-to-end.
 *
 * v1 -> v2 (P1): backfills `originalTree.pendingIssuances` with an empty
 * array if missing. P1 added this field to queue currency-issuance requests
 * produced by the `harvest-leaves` action handler. P3's EconomySystem
 * drains the queue each tick.
 *
 * v2 -> v3 (P1): backfills `originalTree.foliage.leafGrowthProgress` with
 * 0 if missing. P1 added this accumulator so per-step leaf-growth energy
 * isn't wasted when it's too small to grow a whole leaf.
 *
 * v3 -> v4 (P2): backfills four new GameState shapes for P2 (Resources +
 * Weather):
 *   - `world.weather: WeatherState` — current condition, temperature,
 *     intensity, prev condition, days-in-condition. Defaults to a sunny
 *     spring day at 18 °C.
 *   - `rngStreams.weather: RngState` — persisted RNG sub-stream for the
 *     WeatherSystem so the Markov sequence survives save/load. Defaults
 *     to a zero state (WeatherSystem initializes it on first tick if zero).
 *   - `world.environment.soil.soilWater: number` — soil water content (L).
 *     Defaults to PROVISIONAL_RESOURCE_INITIAL_SOIL_WATER.
 *   - `world.environment.soil.{ph, compaction, microbialActivity}: number`
 *     — extension-point stubs for the soil health derivation. Defaults to
 *     6.5 / 0 / 1.0 respectively.
 *
 * v4 -> v5 (P3a): backfills four new EconomyState fields for the ledger +
 * transaction system (TDD §10.3, §10.4):
 *   - `economy.accounts: AccountState[]` — explicit account ledger. Seeded
 *     with two accounts: `player:personal` (carrying the existing
 *     `player.personalCash` balance) and `external:default` (balance 0).
 *   - `economy.processedRequestIds: string[]` — idempotency set. Defaults
 *     to an empty array.
 *   - `economy.totalIssued: string` — cumulative currency ever issued.
 *     Defaults to `'0'` (the player's starting cash is treated as
 *     pre-existing, not issued by P3a's authority).
 *   - `economy.totalSinks: string` — cumulative currency removed from
 *     circulation. Defaults to `'0'`.
 *
 * The migration is pure and does NOT touch `originalTree.id` or
 * `originalTree.isOriginal` (GDD §16.1/16.2).
 *
 * v8 -> v9 (P7a): backfills the EnvironmentState additions for the
 * EnvironmentSystem (TDD §13, §5.5, §9.2; GDD §10, §170; resolves R-P6-3 /
 * R-P6-4):
 *   - `world.environment.atmosphere.methaneConcentration` — 1.9 (CH4 ppm).
 *   - `world.environment.atmosphere.nitrousOxideConcentration` — 0.33 (N2O ppm).
 *   - `world.environment.atmosphere.aerosols` — 0 (no aerosol perturbation).
 *   - `world.environment.climateForcing` — 0 W/m^2.
 *   - `world.environment.seaLevelRise` — 0 mm.
 *   - `world.environment.energy` — { stored: 0, capacity:
 *     PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT, generationRate: 0,
 *     consumptionRate: 0 }.
 *   - `world.environment.landUse` — { developed: 0, degraded: 0, protected: 0 }.
 *
 * All fields have Zod `.default(...)` so v8 saves parse cleanly under v9, but
 * the migration backfills them explicitly so consumers can rely on their
 * presence without re-running the zod default pipeline. Each field is
 * backfilled only if missing — a v8 save hand-patched with any of these
 * values keeps them. The migration is idempotent under repeated application
 * (defensive — the framework doesn't re-run migrations, but tests do) and is
 * a no-op when `world.environment` is absent (defensive; strict validation
 * catches the malformation downstream).
 *
 * Future agents: when you change GameState's shape, bump CURRENT_SCHEMA_VERSION
 * in constants/provisional.ts and add a real migration here. Migrations MUST
 * be pure and MUST NOT touch `originalTree.id` or `originalTree.isOriginal`.
 */
import type { GameState } from '../schemas/game-state.js';
import { type Migration, migrations } from './registry.js';
import { PROVISIONAL_RESOURCE_INITIAL_SOIL_WATER } from '../constants/resources.js';
import {
  PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_ID,
  PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_ID,
  PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_LABEL,
  PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_LABEL,
} from '../constants/economy.js';
import { PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT } from '../constants/environment.js';

// Sample v0 -> v1 migration. v0 saves had no `scheduler` field; v1 adds it.
// (In reality, no v0 saves exist — this is here to demonstrate the framework.)
const v0ToV1: Migration = (state: GameState): GameState => {
  // We can't actually reconstruct the missing field with full fidelity from
  // a v0 save in the general case. For the sample migration we add an empty
  // scheduler if it's missing, and otherwise return the state unchanged.
  // `state` is typed as GameState (the v1 type) here for simplicity — a real
  // migration would have a separate v0 input type.
  return {
    ...state,
    scheduler: state.scheduler ?? { events: [] },
  };
};

// P1: v1 -> v2 migration. Backfills `originalTree.pendingIssuances` if a
// v1 save lacks it. The field is always present on v2+ saves.
const v1ToV2: Migration = (state: GameState): GameState => {
  const originalTree = state.originalTree as typeof state.originalTree & {
    pendingIssuances?: unknown;
  };
  if (Array.isArray(originalTree.pendingIssuances)) {
    return state;
  }
  return {
    ...state,
    originalTree: {
      ...state.originalTree,
      pendingIssuances: [],
    },
  };
};

// P1: v2 -> v3 migration. Backfills `originalTree.foliage.leafGrowthProgress`
// with 0 if a v2 save lacks it. The field is always present on v3+ saves.
const v2ToV3: Migration = (state: GameState): GameState => {
  const foliage = state.originalTree.foliage as typeof state.originalTree.foliage & {
    leafGrowthProgress?: unknown;
  };
  if (typeof foliage.leafGrowthProgress === 'number') {
    return state;
  }
  return {
    ...state,
    originalTree: {
      ...state.originalTree,
      foliage: {
        ...state.originalTree.foliage,
        leafGrowthProgress: 0,
      },
    },
  };
};

// P2: v3 -> v4 migration. Backfills P2's new GameState shapes:
//   - world.weather
//   - rngStreams.weather
//   - world.environment.soil.soilWater
//   - world.environment.soil.{ph, compaction, microbialActivity}
//
// Each field is backfilled only if missing — fields added by other migrations
// (or by a v3+ save that already includes them) are left untouched. This
// makes the migration idempotent under repeated application (defensive — the
// migration framework doesn't re-run migrations, but tests do).
const v3ToV4: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };

  // 1. rngStreams.weather (top-level addition). The W88(a) progression/
  // environment/business/automation slots are also seeded to the zero state
  // here — the `Migration` type is `(GameState) => GameState` against the
  // CURRENT schema, so a freshly-created rngStreams must satisfy the full
  // v22 shape. The 4 W88(a) slots are UNUSED (zero = "uninitialized, fork
  // from root to seed"); seeding them here is equivalent to what the v21→v22
  // migration backfills, so a v3 save migrated all the way to v22 already
  // carries them + the v21→v22 step no-ops.
  const rngStreams = out.rngStreams as { weather?: unknown } | undefined;
  const isRngState =
    Array.isArray(rngStreams?.weather) && (rngStreams!.weather as unknown[]).length === 4;
  if (!isRngState) {
    out.rngStreams = {
      weather: [0, 0, 0, 0],
      progression: [0, 0, 0, 0],
      environment: [0, 0, 0, 0],
      business: [0, 0, 0, 0],
      automation: [0, 0, 0, 0],
    };
  }

  // 2. world.weather — backfill the entire WeatherState if missing.
  const world = out.world as typeof out.world & {
    weather?: unknown;
  };
  if (
    typeof world.weather !== 'object' ||
    world.weather === null ||
    Array.isArray(world.weather)
  ) {
    out.world = {
      ...out.world,
      weather: {
        condition: 'sunny',
        temperature: 18,
        intensity: 0.5,
        prevCondition: null,
        daysInCondition: 0,
      },
    };
  }

  // 3. world.environment.soil.{soilWater, ph, compaction, microbialActivity}.
  const soil = out.world.environment.soil as typeof out.world.environment.soil & {
    soilWater?: unknown;
    ph?: unknown;
    compaction?: unknown;
    microbialActivity?: unknown;
  };
  const soilPatch: Record<string, unknown> = {};
  if (typeof soil.soilWater !== 'number') {
    soilPatch.soilWater = PROVISIONAL_RESOURCE_INITIAL_SOIL_WATER;
  }
  if (typeof soil.ph !== 'number') {
    soilPatch.ph = 6.5;
  }
  if (typeof soil.compaction !== 'number') {
    soilPatch.compaction = 0;
  }
  if (typeof soil.microbialActivity !== 'number') {
    soilPatch.microbialActivity = 1.0;
  }
  if (Object.keys(soilPatch).length > 0) {
    out.world = {
      ...out.world,
      environment: {
        ...out.world.environment,
        soil: {
          ...out.world.environment.soil,
          ...soilPatch,
        },
      },
    };
  }

  return out;
};

migrations.register(0, v0ToV1);
migrations.register(1, v1ToV2);
migrations.register(2, v2ToV3);
migrations.register(3, v3ToV4);

// P3a: v4 -> v5 migration. Backfills four new EconomyState fields for the
// ledger + transaction system:
//   - economy.accounts
//   - economy.processedRequestIds
//   - economy.totalIssued
//   - economy.totalSinks
//
// `accounts` is seeded with two entries:
//   1. `player:personal` carrying the existing `player.personalCash` balance
//      (so the conservation invariant holds: `sum(balances) + totalSinks
//      === initialSupply + totalIssued` where `initialSupply = personalCash`
//      and `totalIssued = totalSinks = 0`).
//   2. `external:default` with balance `'0'` (placeholder for P3b markets).
//
// Each field is backfilled only if missing — fields already present on a
// v5 save (or a v4 save that someone hand-patched) are left untouched. This
// makes the migration idempotent under repeated application (defensive — the
// migration framework doesn't re-run migrations, but tests do).
//
// The migration is pure and does NOT touch `originalTree.id` or
// `originalTree.isOriginal` (GDD §16.1/16.2).
const v4ToV5: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  const economy = out.economy as typeof out.economy & {
    accounts?: unknown;
    processedRequestIds?: unknown;
    totalIssued?: unknown;
    totalSinks?: unknown;
  };

  const patch: Record<string, unknown> = {};

  // 1. accounts — backfill only if missing or empty.
  if (!Array.isArray(economy.accounts) || economy.accounts.length === 0) {
    patch.accounts = [
      {
        id: PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_ID,
        type: 'player',
        label: PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_LABEL,
        balance: out.player.personalCash,
      },
      {
        id: PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_ID,
        type: 'external',
        label: PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_LABEL,
        balance: '0',
      },
    ];
  }

  // 2. processedRequestIds — backfill with empty array if missing.
  if (!Array.isArray(economy.processedRequestIds)) {
    patch.processedRequestIds = [];
  }

  // 3. totalIssued — backfill with '0' if missing. (The player's starting
  //    cash is treated as pre-existing — P3a's authority has issued nothing
  //    yet. The conservation invariant treats the starting `personalCash`
  //    as `initialSupply`, not `totalIssued`.)
  if (typeof economy.totalIssued !== 'string') {
    patch.totalIssued = '0';
  }

  // 4. totalSinks — backfill with '0' if missing.
  if (typeof economy.totalSinks !== 'string') {
    patch.totalSinks = '0';
  }

  if (Object.keys(patch).length > 0) {
    out.economy = { ...out.economy, ...patch } as typeof out.economy;
  }

  return out;
};

migrations.register(4, v4ToV5);

// P3b: v5 -> v6 migration. Backfills two new EconomyState shapes for the
// market pricing + inflation index (TDD §10.6, GDD §8.5, §6.3):
//   - `economy.inflationIndex: number` — Laspeyres-style basket index of
//     current market prices vs their base prices. `1.0` at game start.
//     Defaults to `1.0` (no inflation observed yet on a fresh migration).
//   - `economy.markets[*].lastPriceUpdate: number` — simulation second at
//     which a market's `price` was last recomputed by the EconomySystem.
//     Defaults to `0` for each existing market entry.
//
// Both fields have Zod `.default(...)` so v5 saves already parse cleanly
// under v6, but the migration backfills them explicitly so consumers can
// rely on the fields being present without re-running through zod's default
// pipeline. The migration is idempotent under repeated application
// (defensive — the framework doesn't re-run migrations, but tests do).
//
// The migration does NOT add the 5 P3b commodity markets (water, fertilizer,
// seeds, food, energy) to legacy saves — only the new initial-state does.
// Old saves keep their existing markets (usually the single placeholder
// `market:default` currency market) and continue playing. New games started
// under v6 get the 5 commodity markets via `initializeState()`.
//
// The migration is pure and does NOT touch `originalTree.id` or
// `originalTree.isOriginal` (GDD §16.1/16.2).
const v5ToV6: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  const economy = out.economy as typeof out.economy & {
    inflationIndex?: unknown;
  };

  const patch: Record<string, unknown> = {};

  // 1. inflationIndex — backfill with 1.0 if missing.
  if (typeof economy.inflationIndex !== 'number' || !isFinite(economy.inflationIndex)) {
    patch.inflationIndex = 1.0;
  }

  // 2. markets[*].lastPriceUpdate — backfill with 0 if any market is missing it.
  if (Array.isArray(out.economy.markets)) {
    let mutated = false;
    const patchedMarkets = out.economy.markets.map((m) => {
      const withMaybe = m as typeof m & { lastPriceUpdate?: unknown };
      if (typeof withMaybe.lastPriceUpdate !== 'number') {
        mutated = true;
        return { ...m, lastPriceUpdate: 0 };
      }
      return m;
    });
    if (mutated) {
      patch.markets = patchedMarkets;
    }
  }

  if (Object.keys(patch).length > 0) {
    out.economy = { ...out.economy, ...patch } as typeof out.economy;
  }

  return out;
};

migrations.register(5, v5ToV6);

// P3c: v6 -> v7 migration. Backfills one new PlayerState field for the
// PersonalSystem (TDD §11, GDD §7):
//   - `player.unpaidDays: number` — cumulative counter of unpaid
//     living-expense days. Defaults to 0 (no unpaid days at migration
//     time — the PersonalSystem starts tracking unpaid bills from the
//     next due bill forward).
//
// The field has a Zod `.default(0)`, so v6 saves parse cleanly under v7, but
// the migration backfills it explicitly so consumers can rely on the field
// being present without re-running through zod's default pipeline. The
// migration is idempotent under repeated application (defensive — the
// framework doesn't re-run migrations, but tests do).
//
// The migration is pure and does NOT touch `originalTree.id` or
// `originalTree.isOriginal` (GDD §16.1/16.2).
const v6ToV7: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  const player = out.player as typeof out.player & { unpaidDays?: unknown };

  if (typeof player.unpaidDays !== 'number' || !Number.isFinite(player.unpaidDays)) {
    out.player = {
      ...out.player,
      unpaidDays: 0,
    };
  }

  return out;
};

migrations.register(6, v6ToV7);

// P6b1: v7 -> v8 migration. Extends each `AutomationState` entry with three
// new optional fields for the condition-based automation engine (TDD §12,
// GDD §9):
//   - `automation[*].policy: AutomationPolicy` — optional discriminated-union
//     trigger (threshold | event | schedule). Absent on P0–P6a interval-only
//     automations.
//   - `automation[*].lastRunAt: number` — sim seconds of last execution.
//   - `automation[*].cooldownSeconds: number` — min gap between runs.
//
// All three fields are optional (no Zod default), so v7 saves parse cleanly
// under v8. The migration backfills `lastRunAt: 0` and `cooldownSeconds: 0`
// on each existing automation entry explicitly (so consumers can rely on the
// fields being present without re-running the zod default pipeline) and
// leaves `policy` absent when missing — a discriminated union has no natural
// default, and `policy: undefined` serializes to absent in JSON anyway. This
// matches the convention of v6 -> v7 (explicit backfill of optional fields so
// consumers don't depend on zod's default fallback).
//
// Each field is backfilled only if missing — fields already present on a v8
// save (or a v7 save hand-patched with a policy) are left untouched. This
// makes the migration idempotent under repeated application (defensive — the
// framework doesn't re-run migrations, but tests do).
//
// The migration is pure and does NOT touch `originalTree.id` or
// `originalTree.isOriginal` (GDD §16.1/16.2).
const v7ToV8: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  if (!Array.isArray(out.automation) || out.automation.length === 0) {
    return out;
  }

  let mutated = false;
  const patchedAutomation = out.automation.map((entry) => {
    const withMaybe = entry as typeof entry & {
      lastRunAt?: unknown;
      cooldownSeconds?: unknown;
    };
    const patch: Record<string, unknown> = {};
    if (typeof withMaybe.lastRunAt !== 'number' || !Number.isFinite(withMaybe.lastRunAt)) {
      patch.lastRunAt = 0;
    }
    if (
      typeof withMaybe.cooldownSeconds !== 'number' ||
      !Number.isFinite(withMaybe.cooldownSeconds)
    ) {
      patch.cooldownSeconds = 0;
    }
    // `policy` is left absent when missing — no natural default for a
    // discriminated union, and absent == `undefined` after JSON round-trip.
    if (Object.keys(patch).length === 0) {
      return entry;
    }
    mutated = true;
    return { ...entry, ...patch };
  });

  if (mutated) {
    out.automation = patchedAutomation;
  }

  return out;
};

migrations.register(7, v7ToV8);

// P7a: v8 -> v9 migration. Backfills the EnvironmentState additions for the
// EnvironmentSystem (TDD §13, §5.5, §9.2; GDD §10, §170; resolves R-P6-3 /
// R-P6-4 from docs/offline-automation.md §6.3 / §6.4):
//   - atmosphere.methaneConcentration / nitrousOxideConcentration / aerosols
//   - climateForcing
//   - seaLevelRise
//   - energy { stored, capacity, generationRate, consumptionRate }
//   - landUse { developed, degraded, protected }
//
// All fields have Zod `.default(...)` so v8 saves already parse cleanly under
// v9, but the migration backfills them explicitly so consumers can rely on
// the fields being present without re-running through zod's default pipeline
// (matching the v3 -> v4 / v5 -> v6 / v6 -> v7 convention).
//
// Each field is backfilled only if missing — a v8 save hand-patched with any
// of these values keeps them. This makes the migration idempotent under
// repeated application (defensive — the framework doesn't re-run migrations,
// but tests do). If `world.environment` is absent the migration returns the
// state unchanged (defensive; strict post-migration validation catches the
// malformation — the schema requires `world.environment`).
//
// `energy.stored` is backfilled to 0 (no legacy save starts with free
// energy); `energy.capacity` to PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT
// so a freshly-migrated save can bank surplus once a solar panel is
// installed. The EnvironmentSystem (P7b) raises `capacity` when a battery is
// actually purchased.
//
// The migration is pure and does NOT touch `originalTree.id` or
// `originalTree.isOriginal` (GDD §16.1/16.2).
const v8ToV9: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };

  // Defensive: `world.environment` is required by the schema, but a malformed
  // save might lack it. Bail out unchanged and let strict validation report
  // the error downstream rather than crashing the migration.
  const env = out.world?.environment as
    | (typeof out.world.environment & {
        climateForcing?: unknown;
        seaLevelRise?: unknown;
        energy?: unknown;
        landUse?: unknown;
      })
    | undefined;
  if (!env || typeof env !== 'object' || Array.isArray(env)) {
    return out;
  }

  const envPatch: Record<string, unknown> = {};

  // 1. atmosphere.methaneConcentration — 1.9 ppm (real-world-ish baseline).
  const atmosphere = env.atmosphere as typeof env.atmosphere & {
    methaneConcentration?: unknown;
    nitrousOxideConcentration?: unknown;
    aerosols?: unknown;
  };
  const atmospherePatch: Record<string, unknown> = {};
  if (
    typeof atmosphere.methaneConcentration !== 'number' ||
    !Number.isFinite(atmosphere.methaneConcentration)
  ) {
    atmospherePatch.methaneConcentration = 1.9;
  }
  if (
    typeof atmosphere.nitrousOxideConcentration !== 'number' ||
    !Number.isFinite(atmosphere.nitrousOxideConcentration)
  ) {
    atmospherePatch.nitrousOxideConcentration = 0.33;
  }
  if (typeof atmosphere.aerosols !== 'number' || !Number.isFinite(atmosphere.aerosols)) {
    atmospherePatch.aerosols = 0;
  }
  if (Object.keys(atmospherePatch).length > 0) {
    envPatch.atmosphere = { ...env.atmosphere, ...atmospherePatch };
  }

  // 2. climateForcing — 0 W/m^2 (no perturbation at baseline).
  if (typeof env.climateForcing !== 'number' || !Number.isFinite(env.climateForcing)) {
    envPatch.climateForcing = 0;
  }

  // 3. seaLevelRise — 0 mm above baseline.
  if (typeof env.seaLevelRise !== 'number' || !Number.isFinite(env.seaLevelRise)) {
    envPatch.seaLevelRise = 0;
  }

  // 4. energy pool — { stored: 0, capacity: default, rates: 0 }.
  if (
    typeof env.energy !== 'object' ||
    env.energy === null ||
    Array.isArray(env.energy)
  ) {
    envPatch.energy = {
      stored: 0,
      capacity: PROVISIONAL_ENERGY_BATTERY_CAPACITY_DEFAULT,
      generationRate: 0,
      consumptionRate: 0,
    };
  }

  // 5. landUse — { developed: 0, degraded: 0, protected: 0 }.
  if (
    typeof env.landUse !== 'object' ||
    env.landUse === null ||
    Array.isArray(env.landUse)
  ) {
    envPatch.landUse = { developed: 0, degraded: 0, protected: 0 };
  }

  if (Object.keys(envPatch).length > 0) {
    out.world = {
      ...out.world,
      environment: { ...env, ...envPatch } as typeof out.world.environment,
    };
  }

  return out;
};

migrations.register(8, v8ToV9);

// P8a: v9 -> v10 migration. Extends each `BusinessState` entry with nine new
// operational fields for the BusinessSystem (TDD §5.7 / §11, GDD §8.2 supply
// chains, §8.3 economic organizations, §8.4 growth pressure, §8.5 market
// simulation):
//   - `status: 'operating'` — operational state.
//   - `lastOperatedAt: 0` — sim seconds of last operate step.
//   - `supplyChainLevel: 0` — position in the supply chain.
//   - `upstreamSupplierIds: []` — business ids this one buys inputs from.
//   - `downstreamCustomerIds: []` — business ids this one sells outputs to.
//   - `environmentalImpact: { all-zero }` — per-business impact (reuses the
//     P6 `environmentalImpactSchema` — pillar 4).
//   - `wageRate: '0'` — bigint minor-units wage per employee per pay period.
//   - `marketParticipation: []` — which commodity markets this business
//     participates in.
//   - `lastValuationTick: 0` — sim seconds of last valuation recompute.
//
// Also note: the `OwnershipState.structure` enum was widened with
// `'sustainable-enterprise'` (GDD §8.3 — the P0 enum was missing it). Zod
// enum widening is backward-compatible, so NO data migration is needed for
// the enum change — existing saves with old enum values parse cleanly under
// the widened enum. The migration here only backfills the nine new
// BusinessState fields.
//
// All v10 fields have Zod `.default(...)`, so v9 saves already parse cleanly
// under v10, but the migration backfills them explicitly so consumers can
// rely on the fields being present without re-running through zod's default
// pipeline (matching the v3 -> v4 / v5 -> v6 / v6 -> v7 / v8 -> v9 convention).
//
// Each field is backfilled only if missing — fields already present on a v10
// save (or a v9 save hand-patched with any of these values) are left
// untouched. This makes the migration idempotent under repeated application
// (defensive — the framework doesn't re-run migrations, but tests do). If
// `state.businesses` is absent or empty the migration returns the state
// unchanged (defensive no-op — this is the P0 case, since fresh games start
// with `businesses: []`; strict post-migration validation catches a
// malformed `businesses` field downstream).
//
// The migration is pure and does NOT touch `originalTree.id` or
// `originalTree.isOriginal` (GDD §16.1/16.2).
const v9ToV10: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };

  // Defensive: `businesses` is required by the schema, but a malformed save
  // might lack it or have a non-array. Bail out unchanged and let strict
  // validation report the malformation downstream rather than crashing the
  // migration. The P0 case (empty `businesses: []`) also short-circuits here
  // — there is nothing to backfill.
  if (!Array.isArray(out.businesses) || out.businesses.length === 0) {
    return out;
  }

  let mutated = false;
  const patchedBusinesses = out.businesses.map((entry) => {
    const withMaybe = entry as typeof entry & {
      status?: unknown;
      lastOperatedAt?: unknown;
      supplyChainLevel?: unknown;
      upstreamSupplierIds?: unknown;
      downstreamCustomerIds?: unknown;
      environmentalImpact?: unknown;
      wageRate?: unknown;
      marketParticipation?: unknown;
      lastValuationTick?: unknown;
    };
    const patch: Record<string, unknown> = {};

    // 1. status — backfill with 'operating' if missing or not a valid enum.
    if (typeof withMaybe.status !== 'string') {
      patch.status = 'operating';
    }

    // 2. lastOperatedAt — backfill with 0 if missing or non-finite number.
    if (
      typeof withMaybe.lastOperatedAt !== 'number' ||
      !Number.isFinite(withMaybe.lastOperatedAt)
    ) {
      patch.lastOperatedAt = 0;
    }

    // 3. supplyChainLevel — backfill with 0 if missing or non-finite number.
    if (
      typeof withMaybe.supplyChainLevel !== 'number' ||
      !Number.isFinite(withMaybe.supplyChainLevel)
    ) {
      patch.supplyChainLevel = 0;
    }

    // 4. upstreamSupplierIds — backfill with [] if missing or non-array.
    if (!Array.isArray(withMaybe.upstreamSupplierIds)) {
      patch.upstreamSupplierIds = [];
    }

    // 5. downstreamCustomerIds — backfill with [] if missing or non-array.
    if (!Array.isArray(withMaybe.downstreamCustomerIds)) {
      patch.downstreamCustomerIds = [];
    }

    // 6. environmentalImpact — backfill with all-zero if missing or non-object.
    if (
      typeof withMaybe.environmentalImpact !== 'object' ||
      withMaybe.environmentalImpact === null ||
      Array.isArray(withMaybe.environmentalImpact)
    ) {
      patch.environmentalImpact = {
        carbonEmissions: 0,
        waterConsumption: 0,
        soilDegradation: 0,
        pollution: 0,
        landDisturbance: 0,
        biodiversityImpact: 0,
      };
    }

    // 7. wageRate — backfill with '0' if missing or non-string.
    if (typeof withMaybe.wageRate !== 'string') {
      patch.wageRate = '0';
    }

    // 8. marketParticipation — backfill with [] if missing or non-array.
    if (!Array.isArray(withMaybe.marketParticipation)) {
      patch.marketParticipation = [];
    }

    // 9. lastValuationTick — backfill with 0 if missing or non-finite number.
    if (
      typeof withMaybe.lastValuationTick !== 'number' ||
      !Number.isFinite(withMaybe.lastValuationTick)
    ) {
      patch.lastValuationTick = 0;
    }

    if (Object.keys(patch).length === 0) {
      return entry;
    }
    mutated = true;
    return { ...entry, ...patch };
  });

  if (mutated) {
    out.businesses = patchedBusinesses;
  }

  return out;
};

migrations.register(9, v9ToV10);

// P8c: v10 -> v11 migration. Extends each `BusinessState` with a per-business
// `inventory` field and each `Liability` with an `accruedInterest` field for
// the market simulation + growth pressure work (TDD §11, GDD §8.4 Growth
// Pressure, §8.5 Market Simulation; resolves the P8b carry-forwards):
//   - `businesses[*].inventory: Array<{ resourceId, quantity }>` — per-business
//     resource stocks. P8b used the shared `state.inventory` pool as a
//     workaround; P8c gives each business its own inventory so production
//     consumes from / credits to the business's stock. Default `[]`.
//   - `businesses[*].liabilities[*].accruedInterest: string` — accrued-but-
//     unpaid interest, tracked SEPARATELY from `principal`. P8b compounded
//     interest into `principal`; P8c accrues into this field and `repay-loan`
//     pays it FIRST, then reduces `principal`. Default `'0'`.
//
// Both v11 fields have Zod `.default(...)`, so v10 saves already parse cleanly
// under v11, but the migration backfills them explicitly so consumers can rely
// on the fields being present without re-running through zod's default
// pipeline (matching the v3 -> v4 / v5 -> v6 / v6 -> v7 / v8 -> v9 / v9 -> v10
// convention).
//
// Each field is backfilled only if missing — fields already present on a v11
// save (or a v10 save hand-patched with any of these values) are left
// untouched. This makes the migration idempotent under repeated application
// (defensive — the framework doesn't re-run migrations, but tests do). If
// `state.businesses` is absent or empty the migration returns the state
// unchanged (defensive no-op — this is the P0 case, since fresh games start
// with `businesses: []`; strict post-migration validation catches a
// malformed `businesses` field downstream).
//
// The migration is pure and does NOT touch `originalTree.id` or
// `originalTree.isOriginal` (GDD §16.1/16.2).
const v10ToV11: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };

  // Defensive: `businesses` is required by the schema, but a malformed save
  // might lack it or have a non-array. Bail out unchanged and let strict
  // validation report the malformation downstream rather than crashing the
  // migration. The P0 case (empty `businesses: []`) also short-circuits here
  // — there is nothing to backfill.
  if (!Array.isArray(out.businesses) || out.businesses.length === 0) {
    return out;
  }

  let mutated = false;
  const patchedBusinesses = out.businesses.map((entry) => {
    const withMaybe = entry as typeof entry & {
      inventory?: unknown;
    };
    const patch: Record<string, unknown> = {};

    // 1. inventory — backfill with [] if missing or non-array.
    if (!Array.isArray(withMaybe.inventory)) {
      patch.inventory = [];
    }

    // 2. liabilities[*].accruedInterest — backfill with '0' on each liability
    //    that is missing it.
    let liabilitiesPatched = false;
    const patchedLiabilities = Array.isArray(entry.liabilities)
      ? entry.liabilities.map((l) => {
          const lWithMaybe = l as typeof l & { accruedInterest?: unknown };
          if (typeof lWithMaybe.accruedInterest !== 'string') {
            liabilitiesPatched = true;
            return { ...l, accruedInterest: '0' };
          }
          return l;
        })
      : entry.liabilities;

    if (liabilitiesPatched) {
      patch.liabilities = patchedLiabilities;
    }

    if (Object.keys(patch).length === 0) {
      return entry;
    }
    mutated = true;
    return { ...entry, ...patch };
  });

  if (mutated) {
    out.businesses = patchedBusinesses;
  }

  return out;
};

migrations.register(10, v10ToV11);

// P9a: v11 -> v12 migration. REPLACES the P0 progression stub with the full
// ProgressionState shape required by GDD §11 (Progression and Generations) and
// §12 (Player Objectives) — TDD §5.1 (`progression: ProgressionState`), TDD
// line 199 (ProgressionSystem: research, genetics, achievements). The P0 stub
// (unchanged from v0 through v11) was:
//   { research: [{id, completedAt}], achievements: [{id, completedAt}],
//     geneticLegacy: number }
// v12 is:
//   { research: { nodes: ResearchNodeState[], totalSpent: string },
//     genetics: { activeTraits: GeneticTraitState[], availableTraits: string[],
//                 originalLineageId: string },
//     achievements: { tracked: AchievementState[] },
//     prestige: { geneticLegacyPoints: string, totalGenerations: number,
//                 currentGeneration: number, prestigeMultiplier: number,
//                 historicalRecords: string[] },
//     generationHistory: GenerationHistoryEntry[] }
//
// This is a STRUCTURAL migration (not a simple field backfill): the v11
// `research` / `achievements` arrays and `geneticLegacy` number are replaced
// by the v12 nested-object shape. Because the ProgressionSystem was a no-op
// stub through v11, no real v11 save has non-empty research / achievements /
// geneticLegacy (they were always `[]` / `[]` / `0` at init), so the
// restructure discards no player data — it upgrades the empty stub to the
// empty v12 defaults.
//
// `genetics.originalLineageId` is backfilled to `'original'` (matching
// `originalTree.id` — GDD §16.1/16.2 and §11.2: the original tree's lineage
// remains identifiable). It is set once and NEVER changes across prestige
// resets (the ProgressionSystem in P9b preserves it).
//
// All v12 fields have Zod `.default(...)`, so once the migration restructures
// the progression field, the v12 schema validates cleanly. The migration is
// idempotent: a v12-shaped progression (already restructured) is rebuilt with
// the same nested values, so the result deep-equals the input. It is a
// defensive no-op when `state.progression` is absent or non-object (lets
// strict validation report the malformation downstream). The migration is pure
// and does NOT touch `originalTree.id` or `originalTree.isOriginal`
// (GDD §16.1/16.2).
const v11ToV12: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  const progression = out.progression as unknown;

  // Defensive: `progression` is required by the schema, but a malformed save
  // might lack it or have a non-object. Bail out unchanged and let strict
  // validation report the malformation downstream rather than crashing the
  // migration.
  if (!progression || typeof progression !== 'object' || Array.isArray(progression)) {
    return out;
  }

  const p = progression as Record<string, unknown>;

  // 1. research — v11 was an array of {id, completedAt}; v12 is {nodes, totalSpent}.
  const existingResearch = p.research;
  let research: { nodes: unknown[]; totalSpent: string };
  if (
    existingResearch &&
    typeof existingResearch === 'object' &&
    !Array.isArray(existingResearch) &&
    Array.isArray((existingResearch as { nodes?: unknown }).nodes)
  ) {
    // v12-shaped — preserve, backfilling any missing sub-field defensively.
    const r = existingResearch as { nodes?: unknown[]; totalSpent?: unknown };
    research = {
      nodes: Array.isArray(r.nodes) ? r.nodes : [],
      totalSpent: typeof r.totalSpent === 'string' ? r.totalSpent : '0',
    };
  } else {
    // v11 array (or missing) — restructure to empty v12 defaults. The old
    // array entries ({id, completedAt}) are discarded: no real v11 save had
    // any (ProgressionSystem was a no-op stub).
    research = { nodes: [], totalSpent: '0' };
  }

  // 2. genetics — v12 only (v11 had no genetics field).
  const existingGenetics = p.genetics;
  let genetics: {
    activeTraits: unknown[];
    availableTraits: unknown[];
    originalLineageId: string;
  };
  if (
    existingGenetics &&
    typeof existingGenetics === 'object' &&
    !Array.isArray(existingGenetics)
  ) {
    const g = existingGenetics as {
      activeTraits?: unknown;
      availableTraits?: unknown;
      originalLineageId?: unknown;
    };
    genetics = {
      activeTraits: Array.isArray(g.activeTraits) ? g.activeTraits : [],
      availableTraits: Array.isArray(g.availableTraits) ? g.availableTraits : [],
      originalLineageId:
        typeof g.originalLineageId === 'string' && g.originalLineageId.length >= 1
          ? g.originalLineageId
          : 'original',
    };
  } else {
    genetics = { activeTraits: [], availableTraits: [], originalLineageId: 'original' };
  }

  // 3. achievements — v11 was an array of {id, completedAt}; v12 is {tracked}.
  const existingAchievements = p.achievements;
  let achievements: { tracked: unknown[] };
  if (
    existingAchievements &&
    typeof existingAchievements === 'object' &&
    !Array.isArray(existingAchievements) &&
    Array.isArray((existingAchievements as { tracked?: unknown }).tracked)
  ) {
    // v12-shaped — preserve.
    const a = existingAchievements as { tracked?: unknown[] };
    achievements = { tracked: Array.isArray(a.tracked) ? a.tracked : [] };
  } else {
    // v11 array (or missing) — restructure to empty v12 defaults.
    achievements = { tracked: [] };
  }

  // 4. prestige — v12 only (v11 had `geneticLegacy: number`, superseded by
  //    `prestige.geneticLegacyPoints: string`). The numeric geneticLegacy is
  //    NOT carried over: it was always 0 on real v11 saves (no-op stub), and
  //    the v12 currency is a bigint string with different units.
  const existingPrestige = p.prestige;
  let prestige: {
    geneticLegacyPoints: string;
    totalGenerations: number;
    currentGeneration: number;
    prestigeMultiplier: number;
    historicalRecords: unknown[];
  };
  if (
    existingPrestige &&
    typeof existingPrestige === 'object' &&
    !Array.isArray(existingPrestige)
  ) {
    const pr = existingPrestige as {
      geneticLegacyPoints?: unknown;
      totalGenerations?: unknown;
      currentGeneration?: unknown;
      prestigeMultiplier?: unknown;
      historicalRecords?: unknown;
    };
    prestige = {
      geneticLegacyPoints: typeof pr.geneticLegacyPoints === 'string' ? pr.geneticLegacyPoints : '0',
      totalGenerations:
        typeof pr.totalGenerations === 'number' && Number.isFinite(pr.totalGenerations)
          ? pr.totalGenerations
          : 0,
      currentGeneration:
        typeof pr.currentGeneration === 'number' && Number.isFinite(pr.currentGeneration)
          ? pr.currentGeneration
          : 1,
      prestigeMultiplier:
        typeof pr.prestigeMultiplier === 'number' && Number.isFinite(pr.prestigeMultiplier)
          ? pr.prestigeMultiplier
          : 1.0,
      historicalRecords: Array.isArray(pr.historicalRecords) ? pr.historicalRecords : [],
    };
  } else {
    prestige = {
      geneticLegacyPoints: '0',
      totalGenerations: 0,
      currentGeneration: 1,
      prestigeMultiplier: 1.0,
      historicalRecords: [],
    };
  }

  // 5. generationHistory — v12 only.
  const existingHistory = p.generationHistory;
  const generationHistory = Array.isArray(existingHistory) ? existingHistory : [];

  out.progression = {
    research,
    genetics,
    achievements,
    prestige,
    generationHistory,
  } as typeof out.progression;

  return out;
};

migrations.register(11, v11ToV12);

// P10a: v12 -> v13 migration. Adds the top-level `eventState: EventState`
// field for the EventSystem (slot #12 — TDD line 200; GDD §10 Environment and
// Climate, §148-152, §404-408; TDD §6.4 Event Scheduling; TDD Milestone 9).
// `eventState` composes:
//   - `scheduler` — the EventSystem scheduler (scheduled / active / history /
//     nextEventId). DISTINCT from the P0 `GameState.scheduler` (the simple
//     priority queue used by the PersonalSystem).
//   - `global` — the regional breakdown + aggregated indicators (derived from
//     regional conditions per GDD §10.2) + government policy + monetary
//     policy + global market indices. EXTENDS P7's `EnvironmentState` with a
//     regional breakdown; does NOT duplicate P7's globals.
//
// All v13 fields have Zod `.default(...)`, so v12 saves already parse cleanly
// under v13, but the migration backfills `eventState` explicitly so consumers
// can rely on the field being present without re-running through zod's default
// pipeline (matching the v3 -> v4 / ... / v11 -> v12 convention).
//
// The migration seeds `eventState.global.aggregatedIndicators` from the save's
// existing P7 `EnvironmentState` globals so a migrated save starts consistent:
//   - atmosphericCarbon  <- world.environment.atmosphere.co2Concentration (410)
//   - globalTemperature  <- world.environment.globalTemperature (14)
//   - avgSoilHealth      <- world.environment.soil.health (1)
//   - avgBiodiversity    <- world.environment.biodiversity.index (0.8)
//   - avgForestCoverage  <- world.environment.forestCoverage (0.3)
//   - ecosystemResilience<- world.environment.ecosystemResilience (0.8)
//   - speciesExtinctionRate <- 0 (no extinction accumulated yet)
// When a source field is absent/malformed the migration falls back to neutral
// defaults rather than crashing (defensive — strict post-migration validation
// catches a malformed environment downstream).
//
// The migration is idempotent: a v13 save with `eventState` already present is
// rebuilt with the same nested values (missing sub-fields backfilled), so the
// result deep-equals the input. It is a defensive no-op when `state` itself is
// non-object (lets strict validation report the malformation downstream). It
// preserves hand-patched `eventState` values — only missing sub-fields are
// backfilled, never overwritten. The migration is pure and does NOT touch
// `originalTree.id` or `originalTree.isOriginal` (GDD §16.1/16.2).
const v12ToV13: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };

  // Defensive: a malformed non-object state must not crash the migration.
  if (!out || typeof out !== 'object' || Array.isArray(out)) {
    return out;
  }

  // Read the existing P7 EnvironmentState globals (defensive — every field is
  // optional). Used to seed aggregatedIndicators so a migrated save starts
  // consistent with its pre-v13 environment.
  const env = (out as { world?: { environment?: Record<string, unknown> } }).world
    ?.environment;
  const envObj =
    env && typeof env === 'object' && !Array.isArray(env) ? env : undefined;
  const atmosphere = envObj?.atmosphere as
    | { co2Concentration?: unknown }
    | undefined;
  const soil = envObj?.soil as { health?: unknown } | undefined;
  const biodiversity = envObj?.biodiversity as { index?: unknown } | undefined;
  const num = (v: unknown, fallback: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;

  const seededAggregatedIndicators = {
    atmosphericCarbon: num(atmosphere?.co2Concentration, 410),
    globalTemperature: num(envObj?.globalTemperature, 14),
    avgSoilHealth: num(soil?.health, 0.5),
    avgBiodiversity: num(biodiversity?.index, 0.5),
    avgForestCoverage: num(envObj?.forestCoverage, 0.3),
    ecosystemResilience: num(envObj?.ecosystemResilience, 0.5),
    speciesExtinctionRate: 0,
  };

  const existing = (out as { eventState?: unknown }).eventState;
  const isObject = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === 'object' && !Array.isArray(v);

  let eventState: Record<string, unknown>;

  if (!isObject(existing)) {
    // v12 save (eventState absent or non-object) — initialize fresh defaults.
    eventState = {
      scheduler: {
        scheduled: [],
        active: [],
        history: [],
        nextEventId: 0,
      },
      global: {
        regions: [],
        aggregatedIndicators: seededAggregatedIndicators,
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
      },
    };
  } else {
    // v13 save (eventState present) — backfill only missing sub-fields;
    // preserve every hand-patched value.
    const existingScheduler = existing.scheduler as Record<string, unknown> | undefined;
    const scheduler = isObject(existingScheduler)
      ? {
          scheduled: Array.isArray(existingScheduler.scheduled)
            ? existingScheduler.scheduled
            : [],
          active: Array.isArray(existingScheduler.active) ? existingScheduler.active : [],
          history: Array.isArray(existingScheduler.history)
            ? existingScheduler.history
            : [],
          nextEventId:
            typeof existingScheduler.nextEventId === 'number' &&
            Number.isFinite(existingScheduler.nextEventId)
              ? existingScheduler.nextEventId
              : 0,
        }
      : {
          scheduled: [],
          active: [],
          history: [],
          nextEventId: 0,
        };

    const existingGlobal = existing.global as Record<string, unknown> | undefined;
    const global = isObject(existingGlobal)
      ? (() => {
          // P11 (W8) / P13-C fix: spread `existingGlobal` first to preserve
          // forward-compatible fields the v12→v13 migration doesn't know about
          // (mirrors the top-level `{ ...existing, scheduler, global }` spread
          // below). Pre-fix this rebuilt `global` as `{}` + a fixed field list,
          // which dropped any unknown sub-field — breaking idempotency for saves
          // migrated through the v12→v13 hop. The reconstructions below then
          // overlay the known sub-fields (each preserves its own existing
          // values + backfills missing ones), so the net effect is "preserve
          // everything, backfill missing".
          const g: Record<string, unknown> = { ...existingGlobal };
          // regions — preserve if array, else [].
          g.regions = Array.isArray(existingGlobal.regions) ? existingGlobal.regions : [];
          // aggregatedIndicators — preserve present sub-fields, backfill missing
          // ones from the seeded (environment-derived) values.
          const existingAgg = existingGlobal.aggregatedIndicators as
            | Record<string, unknown>
            | undefined;
          g.aggregatedIndicators = isObject(existingAgg)
            ? {
                atmosphericCarbon: num(
                  existingAgg.atmosphericCarbon,
                  seededAggregatedIndicators.atmosphericCarbon,
                ),
                globalTemperature: num(
                  existingAgg.globalTemperature,
                  seededAggregatedIndicators.globalTemperature,
                ),
                avgSoilHealth: num(
                  existingAgg.avgSoilHealth,
                  seededAggregatedIndicators.avgSoilHealth,
                ),
                avgBiodiversity: num(
                  existingAgg.avgBiodiversity,
                  seededAggregatedIndicators.avgBiodiversity,
                ),
                avgForestCoverage: num(
                  existingAgg.avgForestCoverage,
                  seededAggregatedIndicators.avgForestCoverage,
                ),
                ecosystemResilience: num(
                  existingAgg.ecosystemResilience,
                  seededAggregatedIndicators.ecosystemResilience,
                ),
                speciesExtinctionRate: num(
                  existingAgg.speciesExtinctionRate,
                  seededAggregatedIndicators.speciesExtinctionRate,
                ),
              }
            : { ...seededAggregatedIndicators };
          // governmentPolicy — preserve present sub-fields, backfill missing.
          const existingGov = existingGlobal.governmentPolicy as
            | Record<string, unknown>
            | undefined;
          g.governmentPolicy = isObject(existingGov)
            ? {
                environmentalRegulations: num(
                  existingGov.environmentalRegulations,
                  0.3,
                ),
                carbonTaxRate: num(existingGov.carbonTaxRate, 0),
                tariffRate: num(existingGov.tariffRate, 0),
                subsidies: Array.isArray(existingGov.subsidies)
                  ? existingGov.subsidies
                  : [],
              }
            : { environmentalRegulations: 0.3, carbonTaxRate: 0, tariffRate: 0, subsidies: [] };
          // monetaryPolicy — preserve present sub-fields, backfill missing.
          const existingMon = existingGlobal.monetaryPolicy as
            | Record<string, unknown>
            | undefined;
          g.monetaryPolicy = isObject(existingMon)
            ? {
                interestRate: num(existingMon.interestRate, 0.05),
                inflationTarget: num(existingMon.inflationTarget, 0.02),
                moneySupplyGrowth: num(existingMon.moneySupplyGrowth, 0.03),
              }
            : { interestRate: 0.05, inflationTarget: 0.02, moneySupplyGrowth: 0.03 };
          // globalMarketIndices — preserve if record, else {}.
          g.globalMarketIndices = isObject(existingGlobal.globalMarketIndices)
            ? existingGlobal.globalMarketIndices
            : {};
          return g;
        })()
      : {
          regions: [],
          aggregatedIndicators: { ...seededAggregatedIndicators },
          governmentPolicy: { environmentalRegulations: 0.3, carbonTaxRate: 0, subsidies: [] },
          monetaryPolicy: { interestRate: 0.05, inflationTarget: 0.02, moneySupplyGrowth: 0.03 },
          globalMarketIndices: {},
        };

    // P11 (W8): spread `existing` to preserve forward-compatible fields the
    // v12→v13 migration doesn't know about (e.g. `objectives` added in v15).
    // Pre-fix this rebuilt eventState as `{ scheduler, global }` explicitly,
    // which dropped any unknown fields — breaking idempotency for v15+ saves
    // migrated through the v12→v13 hop.
    eventState = { ...existing, scheduler, global };
  }

  (out as { eventState: unknown }).eventState = eventState;
  return out;
};

migrations.register(12, v12ToV13);

// P11 (W14 / RV3-3): v13 -> v14 migration. Adds `economy.initialSupply` —
// the starting money supply, persisted so `conservationDiscrepancy()` is
// computable on a LOADED save (the caller no longer needs the original
// config) and so non-default starts compute correct monetary-conditions
// (the market `monetaryConditionsFactor` divides
// `monetarySupply / initialSupply`).
//
// Backfill strategy: derive `initialSupply` from the conservation invariant
//   `sum(accounts.balance) + totalSinks - totalIssued === initialSupply`
// Rearranged: `initialSupply = sum(accounts.balance) + totalSinks - totalIssued`.
// This is EXACT for any conservation-correct save (the invariant holds by
// construction in the ledger). For a save with a conservation discrepancy it
// gives the best estimate. When the accounts ledger is absent/empty (a
// pre-P3a save that never migrated the accounts, or a hand-built state), it
// falls back to `'50000'` — the default `startingPersonalCash`.
//
// Idempotent: a v14 save with `initialSupply` already present keeps its value
// (hand-patched values are preserved, never overwritten). Pure: does NOT
// touch `originalTree.id` / `originalTree.isOriginal` (GDD §16.1/16.2).
const v13ToV14: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  const economy = out.economy as {
    accounts?: { balance?: string }[];
    totalSinks?: string;
    totalIssued?: string;
    initialSupply?: string;
  };

  // Already present (idempotent) — keep the hand-patched value.
  if (economy.initialSupply !== undefined) {
    return out;
  }

  const accounts = Array.isArray(economy.accounts) ? economy.accounts : [];
  const sinks = BigInt(economy.totalSinks ?? '0');
  const issued = BigInt(economy.totalIssued ?? '0');

  // Sum account balances (defensive: skip malformed entries).
  let sumBalances = 0n;
  for (const a of accounts) {
    const bal = a?.balance;
    if (typeof bal === 'string' && /^\d+$/.test(bal)) {
      sumBalances += BigInt(bal);
    }
  }

  // initialSupply = sum(balances) + totalSinks - totalIssued (conservation).
  // Fall back to the default starting cash when the ledger is empty/absent
  // (a pre-P3a save or a hand-built state with no accounts).
  let initialSupply: string;
  if (accounts.length === 0) {
    initialSupply = '50000';
  } else {
    const derived = sumBalances + sinks - issued;
    // If the save has a conservation discrepancy that drives the derived
    // value negative (shouldn't happen for a real save, but be defensive),
    // fall back to the default rather than persisting a negative supply.
    initialSupply = derived >= 0n ? derived.toString(10) : '50000';
  }

  (out.economy as { initialSupply: string }).initialSupply = initialSupply;
  return out;
};

migrations.register(13, v13ToV14);

// P11 (W8 / RV4-F-H5): v14 -> v15 migration. Adds
// `eventState.objectives.completed` — persisted end-game objective completion.
// Pre-v15, objectives were recomputed fresh each tick with no persistence, so
// the `objective-achieved` notification could re-fire on threshold re-crossings
// and after save/load. The fix records completed objectives permanently.
//
// Backfill: `{ completed: [] }`. Objectives re-evaluate on the first post-load
// tick; any that are still achieved get recorded then. A save that already has
// a hand-patched `objectives` block keeps its values (idempotent).
//
// Pure: does NOT touch `originalTree.id` / `originalTree.isOriginal`.
const v14ToV15: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  const eventState = out.eventState as { objectives?: { completed?: string[] } };

  // Already present (idempotent) — keep the hand-patched value.
  if (eventState.objectives !== undefined) {
    return out;
  }

  (out.eventState as { objectives: { completed: string[]; details: Record<string, unknown> } }).objectives = {
    completed: [],
    details: {},
  };
  return out;
};

migrations.register(14, v14ToV15);

// P11 (W15 follow-up / RV4-F-M8): v15 -> v16 migration. Adds
// `eventState.environment.lastSoilHealthBand` — persisted previous-tick soil-
// health severity band so the W15 crossing-throttle can detect
// previous-tick → this-tick escalations for soil.health (a cross-system field
// set by ResourceSystem before EnvironmentSystem runs; without this, a
// sustained-low soil.health emits no notification because the EnvironmentSystem's
// beforeEnv.soil.health is already this-tick's value).
//
// Backfill: `{ lastSoilHealthBand: 0 }` (band 0 = healthy). A loaded save with
// already-critical soil therefore emits ONE environment-soil-health-low
// notification on the first post-load tick (0 -> 2 escalation), then dedups.
// A save that already has a hand-patched `environment` block keeps its values
// (idempotent).
//
// Pure: does NOT touch `originalTree.id` / `originalTree.isOriginal` / the
// `objectives` block added in v14 -> v15.
const v15ToV16: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  const eventState = out.eventState as {
    environment?: { lastSoilHealthBand?: number };
  };

  // Already present (idempotent) — keep the hand-patched value.
  if (eventState.environment !== undefined) {
    return out;
  }

  (out.eventState as { environment: { lastSoilHealthBand: number } }).environment = {
    lastSoilHealthBand: 0,
  };
  return out;
};

migrations.register(15, v15ToV16);

/**
 * DR-6 (docs/reviews/DECISIONS.md): stamp `rngVersion` on legacy saves.
 *
 * Pre-v17 saves have no `rngVersion` field. They MUST migrate in at v1
 * (legacy root-consuming fork) so their RNG sequence does not silently
 * change — the whole point of DR-6's versioning is that switching to the
 * non-root-consuming v2 fork only affects NEW simulations. The gameStateSchema
 * also defaults the field to 1, but the migration stamps it explicitly so the
 * intent is recorded + a future schema change can't accidentally shift it.
 *
 * Idempotent: a save that already has `rngVersion` (e.g. a v17 save re-loaded
 * through the migration path, or a hand-patched save) keeps its value.
 */
const v16ToV17: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  const maybeRngVersion = (out as { rngVersion?: number }).rngVersion;
  if (maybeRngVersion !== undefined) {
    return out;
  }
  (out as { rngVersion: number }).rngVersion = 1;
  return out;
};

migrations.register(16, v16ToV17);

/**
 * P11 (W36 / RV3-4 follow-up): backfill `demandInjectedThisTick` on every
 * market. Pre-v18 saves have no such field; the new per-tick aggregate cap
 * debits this counter each injection + `clearMarkets` resets it each tick.
 *
 * The field has a Zod `.default('0')`, so a v17 save already parses cleanly
 * under v18, but the migration backfills it explicitly so consumers can rely
 * on the field being present without a Zod-parse indirection (matching the
 * v5→v6 / v9→v10 / v10→v11 convention for additive defaulted fields).
 *
 * Idempotent: a market that already has `demandInjectedThisTick` (a v18 save
 * re-loaded through the path, or a hand-patched save) keeps its value.
 */
const v17ToV18: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  if (!Array.isArray(out.economy.markets)) {
    return out;
  }
  let mutated = false;
  const patchedMarkets = out.economy.markets.map((m) => {
    const withMaybe = m as typeof m & { demandInjectedThisTick?: unknown };
    if (typeof withMaybe.demandInjectedThisTick !== 'string') {
      mutated = true;
      return { ...m, demandInjectedThisTick: '0' };
    }
    return m;
  });
  if (mutated) {
    out.economy = { ...out.economy, markets: patchedMarkets } as typeof out.economy;
  }
  return out;
};

migrations.register(17, v17ToV18);

// W74: v18 -> v19 migration. Adds `eventState.objectives.details` — a
// Record<objectiveId, { achievedAt, category, reward }> populated on first
// achievement (richer persistence than the v15 `completed: ObjectiveId[]`).
// Pre-v19 saves have `objectives.completed` but no `details`; backfill
// `details: {}` (legacy completions keep their id in `completed`; `details` is
// populated going forward, + readers fall back to OBJECTIVE_METADATA for
// category/reward on legacy entries). Idempotent — a save that already has
// `details` keeps its value.
const v18ToV19: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  // A pre-v19 save may lack `details` at runtime (the type has it post-W74).
  // Cast to an optional-details view to check, then create a fresh objectives
  // object (don't mutate the input). The v14→v15 migration already set
  // `details: {}` for saves it creates, so this only backfills pre-W74 v18
  // saves that have `objectives.completed` but no `details`.
  const objectives = out.eventState.objectives as {
    completed: string[];
    details?: unknown;
  };
  if (objectives.details === undefined) {
    out.eventState = {
      ...out.eventState,
      objectives: { completed: objectives.completed, details: {} },
    } as typeof out.eventState;
  }
  return out;
};

migrations.register(18, v18ToV19);

// W89: v19 -> v20 migration. Adds `economy.cumulativeExtraction` — a real
// cumulative-extraction ledger (the monetary value of resources extracted by
// extraction-level businesses, incremented in `operateBusiness`). Replaces the
// `totalSinks` proxy the Last Tree achievement used in P9b (totalSinks measured
// monetary destruction, not extraction). Pre-v20 saves have no such field;
// backfill '0' (a loaded save starts accruing from its current extraction
// onward — legacy totalSinks-based progress is intentionally not carried over).
// Idempotent: a save that already has `cumulativeExtraction` keeps its value.
const v19ToV20: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  const economy = out.economy as { cumulativeExtraction?: string };
  if (economy.cumulativeExtraction === undefined) {
    out.economy = {
      ...economy,
      cumulativeExtraction: '0',
    } as typeof out.economy;
  }
  return out;
};

migrations.register(19, v19ToV20);

// W90: v20 -> v21 migration. Adds `eventState.global.stabilityHistory` — a
// yearly env-indicator snapshot array for the Natural Balance achievement's
// sliding-window stability check (replaces the static ecosystemResilience>0.8
// proxy). Pre-v21 saves have no such field; backfill [] (a loaded save starts
// accumulating yearly snapshots from its current year onward). Idempotent: a
// save that already has `stabilityHistory` keeps its value.
const v20ToV21: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  // A pre-v21 save may lack `stabilityHistory` at runtime (the type has it
  // post-W90). Cast to an optional-stabilityHistory view (preserving the other
  // global fields via Omit+intersection) to check, then create a fresh global
  // object (don't mutate the input).
  type GlobalPreV21 = Omit<typeof out.eventState.global, 'stabilityHistory'> & {
    stabilityHistory?: unknown[];
  };
  const global = out.eventState.global as GlobalPreV21;
  if (global.stabilityHistory === undefined) {
    out.eventState = {
      ...out.eventState,
      global: { ...global, stabilityHistory: [] } as typeof out.eventState.global,
    };
  }
  return out;
};

migrations.register(20, v20ToV21);

// W88(a): v21 -> v22 migration. Extends `rngStreams` with the
// progression/environment/business/automation sub-stream slots (DR-14
// qualification 1 / DR-6 — TDD §18.3). The slots are UNUSED in W88(a) (no
// system reads or writes them — zero behavior change); they exist as the
// schema foundation so W88(b) can wire a forking system to persist its
// sub-stream here without a further schema change. Pre-v22 saves have only
// `rngStreams.weather`; backfill each new slot to the zero state `[0,0,0,0]`
// (signals "uninitialized — fork from root to seed it", mirroring
// WeatherSystem's zero-check at weather-system.ts:90). Idempotent: a save that
// already has a slot keeps its value. Additive + zero behavior change — W88(b)
// (wiring a forking system to read its persisted slot) is deferred because the
// P7d/P8b determinism tests pin the exact RNG sequences; re-baselining them is
// the real cost.
const v21ToV22: Migration = (state: GameState): GameState => {
  const out: GameState = { ...state };
  // A pre-v22 save has only `weather`. Cast to an optional-new-slots view
  // (preserving the other streams via intersection) to check each new slot,
  // then create a fresh rngStreams object (don't mutate the input).
  type StreamsPreV22 = typeof out.rngStreams & {
    progression?: unknown;
    environment?: unknown;
    business?: unknown;
    automation?: unknown;
  };
  const streams = out.rngStreams as StreamsPreV22;
  const ZERO: [number, number, number, number] = [0, 0, 0, 0];
  // Only rebuild if at least one new slot is missing (avoids a needless new
  // object on an already-v22 save — keeps the idempotent deep-equal test
  // exact).
  if (
    streams.progression === undefined ||
    streams.environment === undefined ||
    streams.business === undefined ||
    streams.automation === undefined
  ) {
    out.rngStreams = {
      ...streams,
      progression: streams.progression ?? ZERO,
      environment: streams.environment ?? ZERO,
      business: streams.business ?? ZERO,
      automation: streams.automation ?? ZERO,
    } as typeof out.rngStreams;
  }
  return out;
};

migrations.register(21, v21ToV22);

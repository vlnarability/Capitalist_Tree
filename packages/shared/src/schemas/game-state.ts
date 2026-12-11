import { z } from 'zod';
import { gameMetadataSchema } from './metadata.js';
import { simulationClockSchema } from './clock.js';
import { playerStateSchema } from './player.js';
import { treeStateSchema } from './tree.js';
import { worldStateSchema } from './environment.js';
import { economyStateSchema } from './economy.js';
import { businessStateSchema } from './business.js';
import { inventoryStateSchema } from './inventory.js';
import { automationStateSchema } from './automation.js';
import { progressionStateSchema } from './progression.js';
import { historicalStateSchema } from './history.js';
import { rngStateSchema } from './rng.js';
import { schedulerStateSchema } from './scheduler.js';
import { eventStateSchema } from './event-system.js';

/**
 * Per-system RNG sub-streams (P2 — TDD §18.3).
 *
 * The root RNG (`GameState.rngState`) is shared — forks derived from it each
 * step are stateless per-step draws. Systems that need their sub-stream's
 * position to advance across save/load (stateful per-system RNG) MUST
 * persist the child's state here.
 *
 * P2 adds `weather` for the WeatherSystem: the Markov chain's RNG position
 * survives save/load so the weather sequence is reproducible given
 * seed + sequence number (TDD §18.3). See `docs/simulation.md` §6 note.
 *
 * W88(a) (DR-14 qualification 1 / DR-6, 2026-12-02) adds the
 * `progression` / `environment` / `business` / `automation` slots as the
 * schema foundation for persisting those systems' sub-streams. The slots are
 * currently UNUSED — no system reads or writes them yet (zero behavior
 * change). They exist so W88(b) can wire a forking system (Automation /
 * Progression / Environment / Business) to persist its sub-stream here
 * instead of root-forking each tick, without a further schema change. Each
 * slot is initialized to the zero state `[0,0,0,0]` (signals "uninitialized —
 * fork from root to seed it", mirroring WeatherSystem's zero-check at
 * `weather-system.ts:90`); the v21→v22 migration backfills them on legacy
 * saves. HIGH RISK note: W88(b) — actually wiring a forking system to read
 * its persisted slot — is deferred because the P7d/P8b determinism tests pin
 * the exact RNG sequences; re-baselining them is the real cost. W88(a) is
 * additive only.
 */
export const rngStreamsSchema = z.object({
  /** Persisted RNG sub-stream for WeatherSystem (P2). */
  weather: rngStateSchema,
  /**
   * Persisted RNG sub-stream slot for the ProgressionSystem (W88(a) foundation
   * — UNUSED). Reserved for W88(b) to wire Progression's sub-stream here
   * instead of root-forking (`progression.ts:95` deliberately doesn't fork
   * today). Zero `[0,0,0,0]` = uninitialized; a system reading it forks from
   * root to seed it (mirroring WeatherSystem).
   */
  progression: rngStateSchema,
  /**
   * Persisted RNG sub-stream slot for the EnvironmentSystem (W88(a) foundation
   * — UNUSED). Reserved for W88(b) to wire Environment's sub-stream here
   * instead of root-forking (`environment.ts:322` deliberately doesn't fork
   * today). Zero `[0,0,0,0]` = uninitialized.
   */
  environment: rngStateSchema,
  /**
   * Persisted RNG sub-stream slot for the BusinessSystem (W88(a) foundation
   * — UNUSED). Reserved for W88(b) to wire Business's sub-stream here instead
   * of root-forking (`business.ts:54` deliberately doesn't fork today).
   * Zero `[0,0,0,0]` = uninitialized.
   */
  business: rngStateSchema,
  /**
   * Persisted RNG sub-stream slot for the AutomationSystem (W88(a) foundation
   * — UNUSED). AutomationSystem DOES fork from the root each tick today
   * (`systems/automation.ts:112`) but does NOT persist the sub-stream (its
   * fork is stateless per-step — see the `@provisional` note at
   * `automation.ts:15-19`); this slot is the foundation for W88(b) to persist
   * it. Zero `[0,0,0,0]` = uninitialized.
   */
  automation: rngStateSchema,
});
export type RngStreams = z.infer<typeof rngStreamsSchema>;

/**
 * Root GameState (TDD §5.1).
 *
 * Fields beyond the TDD's original list:
 *   - `rngState`: serializable RNG position so determinism survives save/load.
 *     This is required by TDD §18.3 (deterministic tests) and the P0 spec.
 *   - `scheduler`: serializable event scheduler (TDD §6.4). Persisted so
 *     scheduled events survive reload.
 *
 * The original tree is explicitly separated from additional trees (TDD §5.1)
 * at the `originalTree` field. The schema superRefine below enforces GDD
 * §16.1/16.2 (cannot be sold/transferred/replaced) by rejecting saves where
 * `originalTree.isOriginal === false` or `originalTree.id !== 'original'`.
 */
export const gameStateSchema = z
  .object({
    metadata: gameMetadataSchema,
    clock: simulationClockSchema,
    player: playerStateSchema,
    originalTree: treeStateSchema,
    world: worldStateSchema,
    economy: economyStateSchema,
    businesses: z.array(businessStateSchema),
    inventory: inventoryStateSchema,
    automation: z.array(automationStateSchema),
    progression: progressionStateSchema,
    history: historicalStateSchema,
    // P0 additions beyond TDD §5.1 (documented in docs/simulation.md):
    rngState: rngStateSchema,
    // DR-6 (docs/reviews/DECISIONS.md): which `Rng.fork()` behavior this save
    // uses. v1 = legacy root-consuming (preserved for existing saves so their
    // RNG sequence does not silently change); v2 = non-root-consuming (new
    // sims initialize at v2). Default 1 so a legacy save missing the field
    // parses as v1; the v16→v17 migration stamps it explicitly.
    rngVersion: z.union([z.literal(1), z.literal(2)]).default(1),
    scheduler: schedulerStateSchema,
    // P2 addition: per-system RNG sub-streams that need to survive save/load
    // (TDD §18.3). WeatherSystem's is populated at init (forked from root);
    // the W88(a) progression/environment/business/automation slots are
    // initialized to the zero state (UNUSED — foundation for W88(b); zero =
    // "uninitialized, fork from root to seed", mirroring WeatherSystem).
    rngStreams: rngStreamsSchema.default(() => ({
      weather: [0, 0, 0, 0] as [number, number, number, number],
      progression: [0, 0, 0, 0] as [number, number, number, number],
      environment: [0, 0, 0, 0] as [number, number, number, number],
      business: [0, 0, 0, 0] as [number, number, number, number],
      automation: [0, 0, 0, 0] as [number, number, number, number],
    })),
    // P10a (v13): EventSystem state (slot #12 — TDD line 200 "EventSystem:
    // Simulation events and consequences"; GDD §10 Environment, §148-152
    // influence over regional/global markets/governments/regulations/
    // environmental conditions). The EventSystem implementation lands in P10b;
    // the stub in packages/simulation/src/systems/stubs.ts stays a no-op. The
    // field has a `.default(...)` so v12 saves parse cleanly under v13 even
    // without re-running the migration, and the v12 -> v13 migration backfills
    // it explicitly so consumers can rely on its presence (matching the v3 ->
    // v4 / ... / v11 -> v12 convention). Distinct from the P0 `scheduler`
    // field above (which is the simple priority queue used by the
    // PersonalSystem); `eventState.scheduler` is the richer EventSystem
    // scheduler (scheduled / active / history).
    eventState: eventStateSchema.default(() => ({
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
          avgSoilHealth: 0.5,
          avgBiodiversity: 0.5,
          avgForestCoverage: 0.3,
          ecosystemResilience: 0.5,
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
        stabilityHistory: [],
      },
      // P11 (Zod 4 / DR-7): Zod 4 requires the parent .default() value to
      // include every field the schema declares, even those with their own
      // inner .default() (Zod 3 was lenient + filled them in). objectives +
      // environment both have inner defaults in eventStateSchema; mirror them
      // here so the default value matches the full EventState shape.
      objectives: { completed: [], details: {} },
      environment: { lastSoilHealthBand: 0 },
      // W71 (Phase 1A): factions + echoes default to empty records.
      factions: {},
      echoes: {},
    })),
  // W71 (Phase 1A): forestry license — formalized from the ad-hoc field in
  // the clear-cut handler. Persists across save/load. Defaults to false.
  forestryLicense: z.boolean().default(false),
  })
  .superRefine((s, ctx) => {
    // GDD §16.1: The original tree cannot be sold.
    // GDD §16.2: The original tree cannot be replaced.
    // TDD §18.4: No accidental sale or transfer of the original tree.
    if (s.originalTree.isOriginal !== true) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['originalTree', 'isOriginal'],
        message: 'originalTree.isOriginal MUST be true (GDD §16.1/16.2).',
      });
    }
    if (s.originalTree.id !== 'original') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['originalTree', 'id'],
        message: "originalTree.id MUST be 'original' (GDD §16.1/16.2).",
      });
    }
  });

export type GameState = z.infer<typeof gameStateSchema>;

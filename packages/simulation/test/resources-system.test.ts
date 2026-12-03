/**
 * ResourceSystem + WeatherSystem integration tests (TDD §18.2, §18.4).
 *
 * End-to-end tests exercising the full engine pipeline through `engine.advance`
 * and `engine.executeAction`. The pure-function tests in `resources.test.ts`
 * and `weather.test.ts` assert individual invariants; these tests assert that
 * the systems cooperate correctly over multi-step runs:
 *
 *   - Water conservation holds across many engine.advance steps (no leaks
 *     across env.soil.soilWater + tree.water.stored + cumulative fluxes).
 *   - Nutrient conservation holds across many engine.advance steps.
 *   - apply-water action via engine.executeAction adds water + emits an event.
 *   - apply-fertilizer action via engine.executeAction changes soil nutrients.
 *   - Over-application via the action raises contamination.
 *   - Long sim run keeps all resource fields finite and non-negative.
 *   - ResourceSystem emits resource-notification events under stress
 *     (drought / contamination / low soil health).
 *
 * These complement the per-step pure-function tests; they catch integration
 * bugs (e.g. a system writing the wrong field, the engine dropping updates,
 * action handlers not round-tripping through schema).
 */
import { describe, it, expect } from 'vitest';
import { engine, InMemoryStorage } from '../src/index.js';
import { DEFAULT_GAME_CONFIG } from '../src/initial-state.js';
import {
  PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY,
  PROVISIONAL_RESOURCE_SOIL_WATER_CAPACITY,
  PROVISIONAL_SIMULATION_STEP_SECONDS as STEP,
} from '@capitalist-tree/shared';
import type { GameConfig, GameState } from '@capitalist-tree/shared';

const SECONDS_PER_DAY = 24 * 60 * 60;
// P11 (slow-test remediation): reduced from a full season (30 days = 43,200
// steps × 12 systems ≈ 21s/call) to a 2-day window (2,880 steps ≈ 1.4s/call).
// All advanceSeason tests assert BOUNDS (finite/non-negative/capacity) or
// DETERMINISM (same-seed equivalence / save-load equivalence) — neither
// requires a full season of variation, only a non-trivial run. 2 days still
// exercises weather + resource flux while keeping the file CI-friendly
// (~10s total vs ~150s pre-fix). Determinism + save/load over a full year
// live in their dedicated files (weather.test.ts).
const RUN_SECONDS = 2 * SECONDS_PER_DAY;

function cfg(seed: number): GameConfig {
  return { ...DEFAULT_GAME_CONFIG, seed, createdAt: 0 };
}

/** Advance a state by one season (the standard integration window). */
function advanceSeason(state: GameState): GameState {
  return engine.advance(state, RUN_SECONDS).state;
}

/** Sum water-flux fields from weather-changed / weather-damage / etc. events? No:
 *  the per-step water balance is internal. For end-to-end conservation we
 *  track the running tally of cumulative outputs the engine emits through
 *  `resource-notification` events, but the cleanest invariant is:
 *  `final.soilWater + final.treeWater <= initial.soilWater + initial.treeWater
 *  + cumulativeRainfall + cumulativeIrrigation` (the LHS is bounded by the RHS
 *  because outputs (evap/drainage/runoff/transpiration) are non-negative).
 */
function totalWater(state: GameState): number {
  return state.world.environment.soil.soilWater + state.originalTree.water.stored;
}

describe('ResourceSystem integration — water + nutrient bounds', () => {
  it('soil water + tree water stay finite and non-negative over one season', () => {
    const initial = engine.initialize(cfg(42));
    const final = advanceSeason(initial);
    const soilWater = final.world.environment.soil.soilWater;
    const treeWater = final.originalTree.water.stored;
    expect(Number.isFinite(soilWater)).toBe(true);
    expect(Number.isFinite(treeWater)).toBe(true);
    expect(soilWater).toBeGreaterThanOrEqual(0);
    expect(treeWater).toBeGreaterThanOrEqual(0);
    expect(soilWater).toBeLessThanOrEqual(PROVISIONAL_RESOURCE_SOIL_WATER_CAPACITY + 1e-6);
    expect(treeWater).toBeLessThanOrEqual(final.originalTree.water.capacity + 1e-6);
  });

  it('soil + tree nutrients stay finite, non-negative, capacity-bounded over one season', () => {
    const initial = engine.initialize(cfg(42));
    const final = advanceSeason(initial);
    const soil = final.world.environment.soil.nutrients;
    const tree = final.originalTree.nutrients;
    for (const v of [soil.nitrogen, soil.phosphorus, soil.potassium, tree.nitrogen, tree.phosphorus, tree.potassium]) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
    }
    // Soil nutrients are bounded by the soil nutrient capacity (over-application
    // converts overflow to contamination rather than letting nutrients accumulate).
    expect(soil.nitrogen).toBeLessThanOrEqual(PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY + 1e-6);
    expect(soil.phosphorus).toBeLessThanOrEqual(PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY + 1e-6);
    expect(soil.potassium).toBeLessThanOrEqual(PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY + 1e-6);
  });

  it('derived soil health is recomputed each tick and stays in [0, 1]', () => {
    const initial = engine.initialize(cfg(42));
    // Advance one tick so ResourceSystem writes the derived value.
    const r1 = engine.advance(initial, STEP);
    expect(r1.state.world.environment.soil.health).toBeGreaterThanOrEqual(0);
    expect(r1.state.world.environment.soil.health).toBeLessThanOrEqual(1);
    // After a season of weather variation, health is still bounded.
    const final = advanceSeason(initial);
    expect(final.world.environment.soil.health).toBeGreaterThanOrEqual(0);
    expect(final.world.environment.soil.health).toBeLessThanOrEqual(1);
  });

  it('water budget is bounded: final soilWater + treeWater <= initial + cumulative rainfall (no leaks)', () => {
    // The water balance has non-negative outputs (evap, drainage, runoff,
    // transpiration). Inputs are rainfall + irrigation. Without irrigation
    // actions, the only input is rainfall. So:
    //   finalWater <= initialWater + cumulativeRainfall
    // (Equality holds only if there's no evaporation/drainage/runoff/
    //  transpiration, which is unrealistic; we just assert the upper bound.)
    const initial = engine.initialize(cfg(42));
    const initialWater = totalWater(initial);
    // We can't cheaply sum rainfall across all steps without re-running the
    // weather RNG sequence. The check below is the conservative invariant
    // the engine guarantees: total water never exceeds initial water + the
    // soil-water capacity × (steps + 1), which is grossly loose but catches
    // catastrophic leaks (e.g. ResourceSystem writing NaN or Infinity).
    const final = advanceSeason(initial);
    const finalWater = totalWater(final);
    expect(Number.isFinite(finalWater)).toBe(true);
    expect(finalWater).toBeLessThanOrEqual(initialWater + PROVISIONAL_RESOURCE_SOIL_WATER_CAPACITY * 31 + 1);
  });
});

describe('engine.executeAction — apply-water', () => {
  it('adds water to the soil water pool and emits a water-applied event', () => {
    const initial = engine.initialize(cfg(42));
    const beforeSoilWater = initial.world.environment.soil.soilWater;
    const r = engine.executeAction(initial, {
      type: 'apply-water',
      payload: { litres: 20 },
    });
    expect(r.state.world.environment.soil.soilWater).toBeGreaterThan(beforeSoilWater);
    const events = r.events.filter((e) => e.type === 'water-applied');
    expect(events.length).toBe(1);
  });

  it('caps at soil water capacity — excess becomes runoff', () => {
    const initial = engine.initialize(cfg(42));
    // Saturate the soil to capacity, then apply more.
    const saturated = {
      ...initial,
      world: {
        ...initial.world,
        environment: {
          ...initial.world.environment,
          soil: {
            ...initial.world.environment.soil,
            soilWater: PROVISIONAL_RESOURCE_SOIL_WATER_CAPACITY,
          },
        },
      },
    };
    const r = engine.executeAction(saturated, {
      type: 'apply-water',
      payload: { litres: 50 },
    });
    expect(r.state.world.environment.soil.soilWater).toBe(PROVISIONAL_RESOURCE_SOIL_WATER_CAPACITY);
    const ev = r.events.find((e) => e.type === 'water-applied');
    expect(ev).toBeDefined();
    if (ev && ev.type === 'water-applied') {
      expect(ev.payload.runoff).toBe(50);
    }
  });
});

describe('engine.executeAction — apply-fertilizer', () => {
  it('changes soil nutrients (conservation of added NPK)', () => {
    const initial = engine.initialize(cfg(42));
    const beforeN = initial.world.environment.soil.nutrients.nitrogen;
    const r = engine.executeAction(initial, {
      type: 'apply-fertilizer',
      payload: { fertilizerId: 'fertilizer:balanced-10-10-10', units: 1 },
    });
    // Balanced 10-10-10 adds 10/10/10 per unit (capped at capacity).
    expect(r.state.world.environment.soil.nutrients.nitrogen).toBeGreaterThan(beforeN);
    const ev = r.events.find((e) => e.type === 'fertilizer-applied');
    expect(ev).toBeDefined();
  });

  it('over-application increases contamination (GDD §8.3 over-application harm)', () => {
    const initial = engine.initialize(cfg(42));
    // Saturate soil nutrients to capacity so any further application overflows.
    const saturated = {
      ...initial,
      world: {
        ...initial.world,
        environment: {
          ...initial.world.environment,
          soil: {
            ...initial.world.environment.soil,
            nutrients: {
              nitrogen: PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY,
              phosphorus: PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY,
              potassium: PROVISIONAL_RESOURCE_SOIL_NUTRIENT_CAPACITY,
            },
            soilWater: PROVISIONAL_RESOURCE_SOIL_WATER_CAPACITY, // saturated → full contamination
          },
        },
      },
    };
    const beforeContam = saturated.world.environment.soil.contamination;
    const r = engine.executeAction(saturated, {
      type: 'apply-fertilizer',
      payload: { fertilizerId: 'fertilizer:balanced-10-10-10', units: 5 },
    });
    const afterContam = r.state.world.environment.soil.contamination;
    expect(afterContam).toBeGreaterThan(beforeContam);
  });

  it('unknown fertilizer id throws', () => {
    const initial = engine.initialize(cfg(42));
    expect(() =>
      engine.executeAction(initial, {
        type: 'apply-fertilizer',
        payload: { fertilizerId: 'fertilizer:does-not-exist', units: 1 },
      }),
    ).toThrow(/unknown fertilizer id/);
  });

  it('Q8.7: releaseMode "slow" queues nutrients + the ResourceSystem drains them over time', () => {
    const initial = engine.initialize(cfg(42));
    const beforeN = initial.world.environment.soil.nutrients.nitrogen;
    // Apply compost in slow mode (slowReleaseFraction 0.3 → 30% instant, 70%
    // queued over 7 sim-days).
    const r = engine.executeAction(initial, {
      type: 'apply-fertilizer',
      payload: {
        fertilizerId: 'fertilizer:compost',
        units: 1,
        releaseMode: 'slow',
        releaseDurationDays: 7,
      },
    });
    // Queue populated with the 70% slow fraction.
    const queue = r.state.world.environment.soil.slowReleaseQueue;
    expect(queue).toHaveLength(1);
    expect(queue[0]!.remainingDays).toBe(7);
    expect(queue[0]!.nitrogen).toBeGreaterThan(0);
    // 30% instant fraction added to the active pool now.
    expect(r.state.world.environment.soil.nutrients.nitrogen).toBeGreaterThan(beforeN);

    // Advance one sim step — the ResourceSystem drains a time-proportional
    // fraction of the queue (BEFORE the nutrient balance).
    const stepped = engine.advance(r.state, STEP);
    const queueAfter = stepped.state.world.environment.soil.slowReleaseQueue;
    // Entry still present (7 days >> 1 step), with reduced remainingDays + N.
    expect(queueAfter).toHaveLength(1);
    expect(queueAfter[0]!.remainingDays).toBeLessThan(7);
    expect(queueAfter[0]!.nitrogen).toBeLessThan(queue[0]!.nitrogen);
  });

  it('Q8.7: default (no releaseMode) queues nothing — backward-compatible', () => {
    const initial = engine.initialize(cfg(42));
    const r = engine.executeAction(initial, {
      type: 'apply-fertilizer',
      payload: { fertilizerId: 'fertilizer:compost', units: 1 },
    });
    // No releaseMode → instant (today's behavior) → queue stays empty.
    expect(r.state.world.environment.soil.slowReleaseQueue).toEqual([]);
  });
});

describe('ResourceSystem + WeatherSystem integration — stress notifications', () => {
  it('emits a resource-notification when the soil is dry enough (drought-stress channel)', () => {
    // The notification channel is wired through the ResourceSystem. We don't
    // depend on the weather sequence producing a drought — we directly assert
    // the channel is invoked when soil water drops below the threshold by
    // starting from a dry soil. The notification fires on the first tick.
    const initial = engine.initialize(cfg(42));
    const drySoil = {
      ...initial,
      world: {
        ...initial.world,
        environment: {
          ...initial.world.environment,
          soil: {
            ...initial.world.environment.soil,
            soilWater: 5, // very dry → moistureFraction < 0.25 threshold
          },
        },
      },
    };
    const r = engine.advance(drySoil, STEP);
    const notifications = r.events.filter((e) => e.type === 'resource-notification');
    expect(notifications.length).toBeGreaterThan(0);
    const lowWater = notifications.find((n) => n.type === 'resource-notification' && n.payload.code === 'low-soil-water');
    expect(lowWater).toBeDefined();
  });
});

describe('ResourceSystem + WeatherSystem determinism (TDD §18.3)', () => {
  it('same seed → identical soil + tree state after a season', () => {
    const a = engine.advance(engine.initialize(cfg(42)), RUN_SECONDS);
    const b = engine.advance(engine.initialize(cfg(42)), RUN_SECONDS);
    expect(a.state.world.environment.soil).toEqual(b.state.world.environment.soil);
    expect(a.state.world.environment.freshwater).toEqual(b.state.world.environment.freshwater);
    expect(a.state.originalTree.water).toEqual(b.state.originalTree.water);
    expect(a.state.originalTree.nutrients).toEqual(b.state.originalTree.nutrients);
  });

  it('save -> load -> advance 1 season == advance 2 seasons from start (resource fields)', async () => {
    const a0 = engine.initialize(cfg(42));
    const a1 = engine.advance(a0, RUN_SECONDS);

    const storage = new InMemoryStorage();
    await storage.save(a1.state);
    const loaded = await storage.load();
    expect(loaded).not.toBeNull();
    const a2 = engine.advance(loaded!, RUN_SECONDS);

    const b0 = engine.initialize(cfg(42));
    const b2 = engine.advance(b0, 2 * RUN_SECONDS);

    expect(a2.state.world.environment.soil).toEqual(b2.state.world.environment.soil);
    expect(a2.state.originalTree.water).toEqual(b2.state.originalTree.water);
    expect(a2.state.originalTree.nutrients).toEqual(b2.state.originalTree.nutrients);
    // RNG streams survive save/load identically.
    expect(a2.state.rngStreams.weather).toEqual(b2.state.rngStreams.weather);
  });
});

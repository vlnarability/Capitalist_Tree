/**
 * W84 (DR-14, Tier 5 item 12): per-tick targeted-clone invariant (R-P10-6).
 *
 * R-P10-6 requires each system to deep-clone ONLY the slice it owns + share
 * the rest of the GameState by reference — avoiding a full
 * `structuredClone(GameState)` per tick (a perf + GC regression). The
 * systems-purity test (Object.freeze) proves systems don't *mutate* their
 * input; this test proves they don't *fully clone* it either — the majority
 * of top-level slices must be referentially identical (===) between input and
 * output. A regression to `structuredClone(state)` would share zero slices
 * + fail immediately.
 *
 * A system that returns its input unchanged (e.g. a noop stub) shares every
 * slice trivially + also passes — that is not a full deep-clone.
 */
import { describe, it, expect } from 'vitest';
import { engine, defaultSystems, DEFAULT_GAME_CONFIG } from '../src/index.js';
import { Rng } from '../src/rng.js';
import type { SystemContext } from '../src/systems/system.js';
import { PROVISIONAL_SIMULATION_STEP_SECONDS as STEP } from '@capitalist-tree/shared';
import type { GameState } from '@capitalist-tree/shared';

function freshState(): GameState {
  return engine.initialize(DEFAULT_GAME_CONFIG);
}

/** Build a SystemContext matching the engine's runOneStep construction. */
function makeCtx(state: GameState): SystemContext {
  return {
    now: state.clock.elapsedSeconds + STEP,
    stepSeconds: STEP,
    dayOfYear: state.clock.day,
    rng: Rng.fromState(state.rngState, state.rngVersion),
    events: [],
  };
}

describe('W84 — per-tick targeted-clone invariant (R-P10-6)', () => {
  // A system that does a full structuredClone shares NO top-level slice by
  // reference. A targeted-clone system ({ ...state, ownedSlice: clone(...) })
  // shares every slice it doesn't own. Assert the majority are shared — this
  // catches any regression to a per-tick full deep-clone.
  for (const system of defaultSystems) {
    it(`${system.id} shares the majority of top-level slices by reference (no full deep-clone)`, () => {
      const state = freshState();
      const ctx = makeCtx(state);
      const result = system.execute(state, ctx);
      const out = result.state;

      // Count referentially-shared top-level slices. If `out === state`
      // (a noop stub returns its input), every key is shared — also fine.
      const keys = Object.keys(state) as (keyof GameState)[];
      let shared = 0;
      for (const k of keys) {
        if (out[k] === state[k]) shared++;
      }

      // A full structuredClone shares 0; targeted clones share the majority.
      // Require at least half (rounded up) of the top-level slices shared.
      const threshold = Math.ceil(keys.length / 2);
      expect(shared).toBeGreaterThanOrEqual(threshold);
    });
  }

  it('all 12 default systems are covered', () => {
    // Guard against a future system being added without a corresponding
    // targeted-clone check (the for-loop above auto-covers new systems, but
    // this assertion makes the count explicit — matches systems-purity.test.ts).
    expect(defaultSystems.length).toBe(12);
  });
});

/**
 * Quick test: verify checkModeLossConditions emits mode-stewardship-failed
 * when the stewardship score falls outside the Balanced Challenge bounds.
 */
import { describe, it, expect } from 'vitest';
import { initializeState, DEFAULT_GAME_CONFIG } from '../src/index.js';
import { checkModeLossConditions } from '../src/systems/auxiliary.js';
import { computeStewardshipScore } from '../src/progression/stewardship-score.js';
import type { GameState } from '@capitalist-tree/shared';

const DAY = 86_400;

describe('W72: Balanced Challenge stewardship enforcement', () => {
  it('emits mode-stewardship-failed when score < stewardshipMin', () => {
    // Start a Balanced Challenge game.
    const state = initializeState({
      ...DEFAULT_GAME_CONFIG,
      gameMode: 'ngp:balanced-challenge',
    });

    // Verify mode modifiers are set.
    expect(state.world.modeModifiers.stewardshipMin).toBe(4);
    expect(state.world.modeModifiers.stewardshipMax).toBe(6);

    // The pristine state should have score 5 (within bounds).
    const pristineScore = computeStewardshipScore(state);
    console.log('Pristine score:', pristineScore);
    expect(pristineScore).toBe(5);

    // Simulate aggressive harvesting: drop leaves to 1, raise stress.
    const degradedState: GameState = {
      ...state,
      clock: { ...state.clock, day: 5, elapsedSeconds: 5 * DAY },
      originalTree: {
        ...state.originalTree,
        foliage: {
          ...state.originalTree.foliage,
          currentLeaves: 1, // well below 25 (canopy-loss threshold)
        },
        stress: 0.8, // high stress
        damage: [
          { type: 'severe-defoliation' as const, appliedAt: 4 * DAY, severity: 'major' as const },
          { type: 'severe-defoliation' as const, appliedAt: 4 * DAY + 1000, severity: 'major' as const },
          { type: 'severe-defoliation' as const, appliedAt: 4 * DAY + 2000, severity: 'major' as const },
        ],
      },
      world: {
        ...state.world,
        environment: {
          ...state.world.environment,
          forestCoverage: 0.01, // almost completely deforested
          biodiversity: { ...state.world.environment.biodiversity, index: 0.01 },
          soil: { ...state.world.environment.soil, health: 0.01, contamination: 0.9 },
          airQuality: 0.1,
          landUse: { ...state.world.environment.landUse, degraded: 0.9 },
          ecosystemResilience: 0.01,
        },
      },
    };

    const degradedScore = computeStewardshipScore(degradedState);
    console.log('Degraded score:', degradedScore);
    expect(degradedScore).toBeLessThan(4);

    // Now check mode loss conditions.
    const result = checkModeLossConditions(degradedState);
    console.log('Events:', JSON.stringify(result.events, null, 2));
    console.log('Completed:', result.state.eventState.objectives.completed);

    // The mode-stewardship-failed notification should be emitted.
    const failEvent = result.events.find(
      (e) => e.type === 'notification' && e.payload.code === 'mode-stewardship-failed',
    );
    expect(failEvent).toBeDefined();
    expect(failEvent!.payload.severity).toBe('critical');
    expect(result.state.eventState.objectives.completed).toContain('mode:stewardship-failed');
  });

  it('does NOT emit when score is within bounds', () => {
    const state = initializeState({
      ...DEFAULT_GAME_CONFIG,
      gameMode: 'ngp:balanced-challenge',
    });

    // Advance to day 5 but keep the tree pristine (score = 5, within [4, 6]).
    const goodState: GameState = {
      ...state,
      clock: { ...state.clock, day: 5, elapsedSeconds: 5 * DAY },
    };

    const score = computeStewardshipScore(goodState);
    console.log('Good state score:', score);
    expect(score).toBe(5); // within [4, 6]

    const result = checkModeLossConditions(goodState);
    const failEvent = result.events.find(
      (e) => e.type === 'notification' && e.payload.code === 'mode-stewardship-failed',
    );
    expect(failEvent).toBeUndefined();
  });

  it('does NOT emit on day 0 (grace period)', () => {
    const state = initializeState({
      ...DEFAULT_GAME_CONFIG,
      gameMode: 'ngp:balanced-challenge',
    });

    // Day 0 — even with a bad score, the check is skipped.
    const badStateDay0: GameState = {
      ...state,
      clock: { ...state.clock, day: 0, elapsedSeconds: 0 },
      originalTree: {
        ...state.originalTree,
        foliage: {
          ...state.originalTree.foliage,
          currentLeaves: 1,
        },
        stress: 0.9,
      },
    };

    const result = checkModeLossConditions(badStateDay0);
    const failEvent = result.events.find(
      (e) => e.type === 'notification' && e.payload.code === 'mode-stewardship-failed',
    );
    expect(failEvent).toBeUndefined();
  });
});

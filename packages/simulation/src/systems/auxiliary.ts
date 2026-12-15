/**
 * W71: Auxiliary systems wired into the EventSystem.
 *
 * This module contains the engine logic for the new state fields and content
 * that were previously defined but not wired:
 *   - wellBeing / guilt evolution (PersonalSystem doesn't use the new fields)
 *   - aquaticBiodiversity evolution
 *   - environmentalAwareness evolution + pollution event severity reduction
 *   - faction influence evolution (Industrial Lobby rises with eco play)
 *   - achievement check engine (unlocks + Legacy Points)
 *   - cross-region pollution drift
 *
 * All functions are pure: take state, return new state + events.
 */
import type { GameState, SimulationEvent } from '@capitalist-tree/shared';

import { NPCS, ECHO_DEFINITIONS } from '@capitalist-tree/content';
import { PROVISIONAL_CROSS_REGION_POLLUTION_DRIFT } from '@capitalist-tree/shared';
import { computeStewardshipScore } from '../progression/stewardship-score.js';

const DAY = 86_400;

// ============================================================================
// wellBeing / guilt evolution
// ============================================================================

/**
 * Evolve player.wellBeing + player.guilt based on current state.
 * Called every tick. Uses small per-day rates.
 */
export function evolveWellBeingAndGuilt(
  state: GameState,
  dtSeconds: number,
): { state: GameState; events: SimulationEvent[] } {
  const days = dtSeconds / DAY;
  let wellBeing = state.player.wellBeing ?? 1;
  let guilt = state.player.guilt ?? 0;

  // wellBeing: drop from exploit businesses, rise from eco businesses.
  const hasExploit = state.businesses.some(
    (b) => b.type.startsWith('business:overfishing') ||
           b.type.startsWith('business:factory-farm') ||
           b.type.startsWith('business:oil') ||
           b.type.startsWith('business:mining') ||
           b.type.startsWith('business:coal') ||
           b.type.startsWith('business:plastic'),
  );
  const hasEco = state.businesses.some(
    (b) => b.type.startsWith('business:seed-bank') ||
           b.type.startsWith('business:wetland') ||
           b.type.startsWith('business:pollinator') ||
           b.type.startsWith('business:eco-tourism') ||
           b.type.startsWith('business:biochar') ||
           b.type.startsWith('business:permaculture'),
  );

  if (hasExploit) wellBeing -= 0.01 * days;
  if (hasEco) wellBeing += 0.005 * days;
  if (state.originalTree.stress > 0.5) wellBeing -= 0.005 * days;
  if (state.originalTree.alive && state.originalTree.stress < 0.2) wellBeing += 0.003 * days;

  // guilt: rise from exploit businesses.
  if (hasExploit) guilt += 0.002 * days;

  // Clamp.
  wellBeing = Math.max(0, Math.min(1, wellBeing));
  guilt = Math.max(0, Math.min(1, guilt));

  if (wellBeing === state.player.wellBeing && guilt === state.player.guilt) {
    return { state, events: [] };
  }

  return {
    state: {
      ...state,
      player: { ...state.player, wellBeing, guilt },
    },
    events: [],
  };
}

// ============================================================================
// aquaticBiodiversity evolution
// ============================================================================

/**
 * Evolve aquaticBiodiversity based on eco/exploit businesses.
 * - Drops from overfishing + oil derricks (water pollution).
 * - Rises from wetlands + riparian buffers.
 */
export function evolveAquaticBiodiversity(
  state: GameState,
  dtSeconds: number,
): { state: GameState; events: SimulationEvent[] } {
  const days = dtSeconds / DAY;
  let aquaticBio = state.world.environment.aquaticBiodiversity ?? 0.8;

  const hasOverfishing = state.businesses.some((b) => b.type.startsWith('business:overfishing'));
  const hasOil = state.businesses.some((b) => b.type.startsWith('business:oil'));
  const hasWetland = state.businesses.some((b) => b.type.startsWith('business:wetland'));
  const hasRiparian = state.businesses.some((b) => b.type.startsWith('business:riparian'));

  if (hasOverfishing) aquaticBio -= 0.02 * days;
  if (hasOil) aquaticBio -= 0.01 * days;
  if (hasWetland) aquaticBio += 0.005 * days;
  if (hasRiparian) aquaticBio += 0.003 * days;

  // Passive recovery toward 0.8 baseline.
  aquaticBio += (0.8 - aquaticBio) * 0.01 * days;

  aquaticBio = Math.max(0, Math.min(1, aquaticBio));

  if (aquaticBio === state.world.environment.aquaticBiodiversity) {
    return { state, events: [] };
  }

  return {
    state: {
      ...state,
      world: {
        ...state.world,
        environment: {
          ...state.world.environment,
          aquaticBiodiversity: aquaticBio,
        },
      },
    },
    events: [],
  };
}

// ============================================================================
// environmentalAwareness evolution
// ============================================================================

/**
 * Evolve environmentalAwareness. Raised by Forest School research.
 * The Forest School research node is 'research:forest-school'.
 */
export function evolveEnvironmentalAwareness(
  state: GameState,
  dtSeconds: number,
): { state: GameState; events: SimulationEvent[] } {
  const days = dtSeconds / DAY;
  let awareness = state.world.environment.environmentalAwareness ?? 0;

  const hasForestSchool = state.progression.research.nodes.some(
    (n) => n.id === 'research:forest-school' && n.unlocked,
  );

  if (hasForestSchool) {
    awareness = Math.min(0.5, awareness + 0.0017 * days); // ~5% per 30 days, caps at 50%
  }

  if (awareness === state.world.environment.environmentalAwareness) {
    return { state, events: [] };
  }

  return {
    state: {
      ...state,
      world: {
        ...state.world,
        environment: {
          ...state.world.environment,
          environmentalAwareness: awareness,
        },
      },
    },
    events: [],
  };
}

// ============================================================================
// Faction influence evolution
// ============================================================================

/**
 * Evolve faction influence. The Industrial Lobby rises when the player
 * goes eco (backlash); the Conservationist Guild rises when the player
 * goes exploit (counter-movement).
 */
export function evolveFactions(
  state: GameState,
  dtSeconds: number,
): { state: GameState; events: SimulationEvent[] } {
  const days = dtSeconds / DAY;
  const factions = { ...state.eventState.factions };
  const events: SimulationEvent[] = [];

  const lobby = factions['npc:environmental-inspector'] ?? 0;
  const conservationist = factions['npc:conservationist'] ?? 0;

  // Industrial Lobby rises when player has eco businesses (backlash).
  const hasEco = state.businesses.some(
    (b) => b.type.startsWith('business:seed-bank') ||
           b.type.startsWith('business:wetland') ||
           b.type.startsWith('business:pollinator') ||
           b.type.startsWith('business:permaculture'),
  );
  // Conservationist Guild rises when player has exploit businesses.
  const hasExploit = state.businesses.some(
    (b) => b.type.startsWith('business:overfishing') ||
           b.type.startsWith('business:mining') ||
           b.type.startsWith('business:oil') ||
           b.type.startsWith('business:factory-farm'),
  );

  if (hasEco) factions['npc:environmental-inspector'] = Math.min(1, lobby + 0.003 * days);
  if (hasExploit) factions['npc:conservationist'] = Math.min(1, conservationist + 0.003 * days);

  // Trigger Industrial Lobby Backlash at 50% influence.
  if ((factions['npc:environmental-inspector'] ?? 0) > 0.5 && lobby <= 0.5) {
    events.push({
      type: 'notification',
      at: state.clock.elapsedSeconds,
      payload: {
        severity: 'warning',
        code: 'industrial-lobby-backlash',
        message: 'The Industrial Lobby has gained enough influence to push back against eco policies.',
      },
    });
  }

  return {
    state: { ...state, eventState: { ...state.eventState, factions } },
    events,
  };
}

// ============================================================================
// Cross-region pollution drift
// ============================================================================

/**
 * Drift pollution between adjacent regions. Each tick, 50% of a region's
 * air pollution drifts to each orthogonal neighbor.
 */
export function driftCrossRegionPollution(
  state: GameState,
): { state: GameState; events: SimulationEvent[] } {
  const regions = state.eventState.global.regions;
  if (regions.length === 0) return { state, events: [] };

  // Build a copy of pollution levels to write to.
  const newPollution = regions.map((r) => ({ ...r.pollution }));

  for (let i = 0; i < regions.length; i++) {
    const region = regions[i]!;
    // Count orthogonal neighbors to divide the drift evenly.
    const neighbors: number[] = [];
    for (let j = 0; j < regions.length; j++) {
      if (i === j) continue;
      const other = regions[j]!;
      const dx = Math.abs(region.gridX - other.gridX);
      const dy = Math.abs(region.gridY - other.gridY);
      if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) {
        neighbors.push(j);
      }
    }
    // PROVISIONAL_CROSS_REGION_POLLUTION_DRIFT is the TOTAL fraction of air
    // pollution that drifts out per check; split it evenly across neighbors.
    // Scaled by 0.02 so the per-check drift stays gentle (the constant is 0.5).
    const perNeighborRate = (PROVISIONAL_CROSS_REGION_POLLUTION_DRIFT * 0.02) /
      Math.max(1, neighbors.length);
    let totalDrifted = 0;
    for (const j of neighbors) {
      const driftAmount = region.pollution.air * perNeighborRate;
      newPollution[j]!.air += driftAmount;
      totalDrifted += driftAmount;
    }
    // Subtract the drifted amount from the source region.
    newPollution[i]!.air = Math.max(0, newPollution[i]!.air - totalDrifted);
  }

  // Check if anything actually changed.
  let changed = false;
  for (let i = 0; i < regions.length; i++) {
    if (newPollution[i]!.air !== regions[i]!.pollution.air) {
      changed = true;
      break;
    }
  }

  if (!changed) return { state, events: [] };

  return {
    state: {
      ...state,
      eventState: {
        ...state.eventState,
        global: {
          ...state.eventState.global,
          regions: regions.map((r, i) => ({
            ...r,
            pollution: { ...r.pollution, air: newPollution[i]!.air },
          })),
        },
      },
    },
    events: [],
  };
}

// ============================================================================
// NPC visit system
// ============================================================================

/**
 * Check if any NPC should visit this tick. Each NPC has a visitCadenceDays;
 * if enough sim-days have passed since the last visit, the NPC "visits"
 * (emits a notification with their effect description).
 */
export function processNpcVisits(
  state: GameState,
  now: number,
): { state: GameState; events: SimulationEvent[] } {
  const events: SimulationEvent[] = [];
  const day = state.clock.day;
  const echoes = { ...state.eventState.echoes };

  for (const npc of NPCS) {
    if (npc.visitCadenceDays === 0) continue; // event-driven, not cadence-driven

    const lastVisitKey = `npc-last-visit-${npc.id}`;
    const lastVisit = echoes[lastVisitKey] as number | undefined;
    if (lastVisit !== undefined && day - lastVisit < npc.visitCadenceDays) continue;

    // NPC visits — emit a notification.
    events.push({
      type: 'notification',
      at: now,
      payload: {
        severity: npc.category === 'criminal' ? 'warning' : 'info',
        code: `npc-visit-${npc.id}`,
        message: `${npc.icon} ${npc.name}: ${npc.description}`,
      },
    });

    echoes[lastVisitKey] = day;
  }

  if (events.length === 0) {
    return { state, events: [] };
  }

  return {
    state: { ...state, eventState: { ...state.eventState, echoes } },
    events,
  };
}

// ============================================================================
// Echo System — apply at prestige
// ============================================================================

/**
 * Evaluate which echoes should apply based on the previous generation's
 * final state. Called from the prestige handler.
 */
export function evaluateEchoes(state: GameState): Record<string, unknown> {
  const echoes: Record<string, unknown> = {};

  for (const echo of ECHO_DEFINITIONS) {
    // Simple condition evaluation (the real system would parse the triggerCondition string).
    if (echo.id === 'echo:haunted-forest') {
      // Proxy: if forest coverage is low (heavy clear-cutting).
      if (state.world.environment.forestCoverage < 0.2) {
        echoes['echo:haunted-forest'] = true;
      }
    } else if (echo.id === 'echo:blessed-soil') {
      if (state.eventState.objectives.completed.includes('great-restoration')) {
        echoes['echo:blessed-soil'] = true;
      }
    } else if (echo.id === 'echo:eco-legacy') {
      const bio = state.eventState.global.aggregatedIndicators.avgBiodiversity;
      if (bio > 0.7) {
        echoes['echo:eco-legacy'] = true;
      }
    } else if (echo.id === 'echo:exploit-legacy') {
      const bio = state.eventState.global.aggregatedIndicators.avgBiodiversity;
      if (bio < 0.3) {
        echoes['echo:exploit-legacy'] = true;
      }
    } else if (echo.id === 'echo:old-money') {
      if (BigInt(state.player.personalCash) > 1_000_000n) {
        echoes['echo:old-money'] = true;
      }
    }
  }

  return echoes;
}

// ============================================================================
// New Game+ mode loss-condition checks
// ============================================================================

/**
 * Check New Game+ mode loss conditions each tick:
 *   - timeLimitDays: if the current day exceeds the limit AND no ending has
 *     been achieved yet, emit a 'time-up' loss notification (once).
 *   - oneLife: if the tree is dead AND oneLife is set, emit a 'one-life-over'
 *     loss notification (once).
 *   - stewardshipMin / stewardshipMax (Balanced Challenge): if the stewardship
 *     score falls outside [min, max] for a sustained period, emit a
 *     'stewardship-failed' loss notification (once). W72: the score was
 *     previously computed only in the UI layer (apps/web/lib/aesthetic/score.ts),
 *     so the engine could not enforce it. The canonical implementation now
 *     lives in progression/stewardship-score.ts and is imported here.
 *
 * All checks are idempotent — they only fire once per run (tracked via the
 * `objectives.completed` list using sentinel ids 'mode:time-up' /
 * 'mode:one-life-over' / 'mode:stewardship-failed' so they don't re-fire
 * after save/load).
 *
 * Pure: returns a new state with the sentinel recorded + events emitted.
 */
export function checkModeLossConditions(
  state: GameState,
): { state: GameState; events: SimulationEvent[] } {
  const mods = state.world.modeModifiers;
  const completed = state.eventState.objectives.completed;
  const events: SimulationEvent[] = [];
  let next = state;

  // Time limit check.
  const timeLimit = mods.timeLimitDays as number | undefined;
  if (
    timeLimit !== undefined &&
    state.clock.day >= timeLimit &&
    !completed.includes('mode:time-up')
  ) {
    events.push({
      type: 'notification',
      at: state.clock.elapsedSeconds,
      payload: {
        severity: 'critical',
        code: 'mode-time-up',
        message: `Time's up! You reached day ${state.clock.day} of the ${timeLimit}-day limit.`,
      },
    });
    next = {
      ...next,
      eventState: {
        ...next.eventState,
        objectives: {
          ...next.eventState.objectives,
          completed: [...next.eventState.objectives.completed, 'mode:time-up'],
        },
      },
    };
  }

  // One-life check — the tree is dead.
  const oneLife = mods.oneLife as boolean | undefined;
  if (
    oneLife === true &&
    !state.originalTree.alive &&
    !completed.includes('mode:one-life-over')
  ) {
    events.push({
      type: 'notification',
      at: state.clock.elapsedSeconds,
      payload: {
        severity: 'critical',
        code: 'mode-one-life-over',
        message: 'The tree has died. Hardcore Mode: this save cannot be continued.',
      },
    });
    next = {
      ...next,
      eventState: {
        ...next.eventState,
        objectives: {
          ...next.eventState.objectives,
          completed: [...next.eventState.objectives.completed, 'mode:one-life-over'],
        },
      },
    };
  }

  // W72: Stewardship bounds check (Balanced Challenge).
  // The stewardship score (0–10) must stay within [stewardshipMin, stewardshipMax].
  // We skip day 0 (the pristine sapling starts at exactly 5, which is within
  // any reasonable band — we don't want a false positive before the player has
  // taken a single action). The score is recomputed each tick from the live
  // state, so this catches any tick where the player's actions push the score
  // out of bounds.
  const stewardshipMin = mods.stewardshipMin as number | undefined;
  const stewardshipMax = mods.stewardshipMax as number | undefined;
  if (
    (stewardshipMin !== undefined || stewardshipMax !== undefined) &&
    state.clock.day > 0 &&
    !completed.includes('mode:stewardship-failed')
  ) {
    const score = computeStewardshipScore(state);
    const tooLow = stewardshipMin !== undefined && score < stewardshipMin;
    const tooHigh = stewardshipMax !== undefined && score > stewardshipMax;
    if (tooLow || tooHigh) {
      const direction = tooLow ? 'below' : 'above';
      const bound = tooLow ? stewardshipMin : stewardshipMax;
      events.push({
        type: 'notification',
        at: state.clock.elapsedSeconds,
        payload: {
          severity: 'critical',
          code: 'mode-stewardship-failed',
          message: `Stewardship score ${score} fell ${direction} the allowed bound of ${bound}. Balanced Challenge failed.`,
        },
      });
      next = {
        ...next,
        eventState: {
          ...next.eventState,
          objectives: {
            ...next.eventState.objectives,
            completed: [...next.eventState.objectives.completed, 'mode:stewardship-failed'],
          },
        },
      };
    }
  }

  return { state: next, events };
}

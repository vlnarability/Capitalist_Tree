/**
 * Seasonal event scheduler (W71 / Phase 4A wiring).
 *
 * Schedules seasonal events at the start of each season. Called by the
 * EventSystem each tick — checks if the season has changed since the last
 * tick, and if so, schedules a random eligible seasonal event for that
 * season.
 *
 * Pure: returns a new state with the scheduled event appended (or the
 * input state unchanged if no scheduling occurs).
 */
import type { GameState, SimulationEvent } from '@capitalist-tree/shared';
import { PROVISIONAL_SIMULATION_STEP_SECONDS } from '@capitalist-tree/shared';

const SECONDS_PER_DAY = 86_400;
import { SEASONAL_EVENTS } from '@capitalist-tree/content';
import type { EventDefinition } from '@capitalist-tree/shared';

const DAYS_PER_SEASON = 30;
const SECONDS_PER_SEASON = DAYS_PER_SEASON * SECONDS_PER_DAY;

/** Track the last season we scheduled events for (stored on echoes for persistence). */
const SEASONAL_SCHEDULER_KEY = 'lastSeasonalScheduleDay';

/**
 * Check if the season has changed since the last seasonal scheduling.
 * Returns the new season index (0=spring, 1=summer, 2=autumn, 3=winter)
 * or null if no season change occurred.
 */
function getSeasonChange(state: GameState): number | null {
  const currentDay = state.clock.day;
  const lastScheduled = state.eventState.echoes[SEASONAL_SCHEDULER_KEY] as number | undefined;
  const currentSeason = Math.floor(currentDay / DAYS_PER_SEASON) % 4;
  const lastSeason = lastScheduled !== undefined ? Math.floor(lastScheduled / DAYS_PER_SEASON) % 4 : -1;
  if (currentSeason === lastSeason) return null;
  return currentSeason;
}

/** Season names for matching trigger conditions. */
const SEASON_NAMES = ['spring', 'summer', 'autumn', 'winter'];

/**
 * Schedule a seasonal event for the current season.
 *
 * Picks a random eligible event from SEASONAL_EVENTS whose triggerConditions
 * include the current season. Schedules it to fire on the next tick.
 *
 * Pure: returns a new state with the scheduled event appended.
 */
export function scheduleSeasonalEvents(
  state: GameState,
  now: number,
): { state: GameState; events: SimulationEvent[] } {
  const seasonIdx = getSeasonChange(state);
  if (seasonIdx === null) {
    return { state, events: [] };
  }

  const seasonName = SEASON_NAMES[seasonIdx];
  if (!seasonName) {
    return { state, events: [] };
  }

  // Filter seasonal events for this season.
  const eligible = SEASONAL_EVENTS.filter((e) => {
    return e.triggerConditions.some((c) => c.includes(`season = ${seasonName}`) || c.includes(`season in`));
  });

  if (eligible.length === 0) {
    // Still update the last-scheduled marker so we don't re-check every tick.
    return {
      state: {
        ...state,
        eventState: {
          ...state.eventState,
          echoes: {
            ...state.eventState.echoes,
            [SEASONAL_SCHEDULER_KEY]: state.clock.day,
          },
        },
      },
      events: [],
    };
  }

  // Deterministic pick: use the clock + season as a seed.
  const pickIdx = (state.clock.day * 9301 + seasonIdx * 49297 + 233280) % eligible.length;
  const picked = eligible[pickIdx]!;

  // Schedule the event to fire next tick.
  const scheduledAt = Math.floor(now / 60) + 1; // next tick
  const scheduledEvent = {
    id: `seasonal-${state.clock.day}-${picked.id}`,
    type: picked.id,
    scheduledAt,
    payload: {},
    resolved: false,
    resolvedAt: 0,
    priority: 'normal' as const,
  };

  const events: SimulationEvent[] = [
    {
      type: 'event-scheduled',
      at: now,
      payload: {
        eventId: scheduledEvent.id,
        eventTypeId: picked.id,
        scheduledAt,
        priority: 'normal',
      },
    },
    {
      type: 'notification',
      at: now,
      payload: {
        severity: 'info',
        code: 'seasonal-event-scheduled',
        message: `${picked.name} is coming! ${picked.description}`,
      },
    },
  ];

  return {
    state: {
      ...state,
      eventState: {
        ...state.eventState,
        scheduler: {
          ...state.eventState.scheduler,
          scheduled: [...state.eventState.scheduler.scheduled, scheduledEvent],
        },
        echoes: {
          ...state.eventState.echoes,
          [SEASONAL_SCHEDULER_KEY]: state.clock.day,
        },
      },
    },
    events,
  };
}

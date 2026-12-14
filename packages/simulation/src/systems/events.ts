/**
 * EventSystem (TDD §4.2, §6.4 Event Scheduling, line 200 "EventSystem —
 * Simulation events and consequences"; GDD §10 Environment and Climate,
 * §148-152 influence over regional/global markets/governments/regulations,
 * §404-408 monetary authority; TDD Milestone 9: Regional environments,
 * Governments, Monetary policy, Global markets, Climate feedback, Global
 * objectives).
 *
 * Replaces the P0 stub at registry slot #12 — the LAST system. Runs once per
 * simulation step AFTER every gameplay system (TimeSystem #1 →
 * ProgressionSystem #11) so it sees the fully-updated state for the step
 * (registry.ts: "EventSystem — scheduled events; runs last so it sees the
 * full tick"). Slot #12 was reserved for "scheduled events; runs last"
 * (registry.ts).
 *
 * Each step:
 *   1. Seed `eventState.global.regions` with the @provisional default biomes
 *      if empty (first tick — the v13 migration leaves `regions` empty;
 *      `initial-state.ts` documents this).
 *   2. `processScheduledEvents` (self-throttled by
 *      `PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS`) — fire due scheduled events
 *      into `active`, apply their effects, decrement active events'
 *      `remaining`, retire concluded events to `history`. Emits
 *      `event-triggered` / `event-expired`.
 *   3. `evolveRegions` (every tick) — drift each region's indicators
 *      (pollution accumulates from industrialActivity + decays; soil / water
 *      / forest / biodiversity recover at `PROVISIONAL_EVENT_RECOVERY_RATE`
 *      minus pollution stress; biodiversity below
 *      `PROVISIONAL_SPECIES_EXTINCTION_THRESHOLD` collapses irreversibly +
 *      ratchets `speciesExtinctionRate`). Emits `regional-condition-shifted`
 *      for threshold crossings.
 *   4. `aggregateGlobalIndicators` (every tick) — recompute the global
 *      averages from regional conditions (population-weighted) + track min
 *      regional values (GDD §10.2 — a healthy global average must not
 *      conceal a collapsing local ecosystem).
 *   5. `updateGovernmentPolicy` (self-throttled by
 *      `PROVISIONAL_GOVERNMENT_POLICY_INTERVAL_DAYS`) — government tightens
 *      environmental regulations + carbon tax based on degradation. Emits
 *      `government-policy-changed`.
 *   6. `updateMonetaryPolicy` (self-throttled by
 *      `PROVISIONAL_MONETARY_POLICY_INTERVAL_DAYS`) — central bank adjusts
 *      interest rate / inflation target / money-supply growth based on the
 *      commodity-basket market index. Emits `monetary-policy-changed`.
 *
 * RNG fork DEFERRED — R-P10-N (matching the R-P7-1 / R-P8-1 / R-P9-1
 * precedent for the EnvironmentSystem + BusinessSystem + ProgressionSystem
 * no-fork decisions). The EventSystem's transforms are fully deterministic
 * (event scheduling + regional drift + aggregation + policy reactions are
 * pure arithmetic — no stochastic failure modes in P10b), so it does NOT
 * call `ctx.rng.fork('EventSystem')`.
 *
 * WHY DEFERRED (the cross-tick accumulation effect — the subtle case the
 * "slot #12 is LAST" reasoning misses): `Rng.fork()` advances the shared
 * root RNG by exactly one draw BY DESIGN. The persisted `GameState.rngState`
 * is the root state AFTER all per-step forks (`simulation.ts` runOneStep
 * persists `rng.getState()` after the system loop). So at step N+1, every
 * system that forks (BiologySystem #3, AutomationSystem #9) rebuilds its
 * child seed from a root state that includes step N's fork count. Adding an
 * EventSystem fork at #12 adds one draw per step to that accumulated root
 * state, which shifts the child seeds BiologySystem + AutomationSystem derive
 * at every subsequent tick — breaking the calibrated mortality / catch-up
 * death sequences pinned by the P7d / P8b determinism tests (the crippled-
 * tree "starved tree still dies" test at environment.test.ts:984 is
 * calibrated to the current 2-fork-per-step root sequence and flips dies →
 * survives if a third per-step fork lands).
 *
 * The "slot #12 is LAST" reasoning holds only WITHIN a single tick
 * (EventSystem's fork cannot shift a downstream forking system in the SAME
 * tick, because there is no downstream system). But ACROSS ticks the
 * accumulated root state shifts every downstream forker's child seed — that
 * is the perturbation R-P10-N avoids. This is the SAME mechanism documented
 * for the ProgressionSystem at slot #11 (R-P9-1); the EventSystem at slot #12
 * is not exempt just because it is last.
 *
 * The fork lands when (a) P10c's stochastic mechanics (random event rolling
 * via `PROVISIONAL_EVENT_BASE_PROBABILITY`, random severity / duration rolls,
 * climate feedback variance) arrive AND (b) the downstream RNG sequences
 * (BiologySystem mortality, AutomationSystem catch-up) are retuned for the
 * shifted sequence, OR `fork()` is refactored to a non-advancing sub-stream
 * derivation. A determinism test in `events.test.ts` pins the no-fork
 * behaviour: the root RNG state is unchanged across an EventSystem.execute,
 * and the BiologySystem / AutomationSystem RNG sequences are unaffected.
 *
 * P10b SCOPE — what is DEFERRED to P10c (global markets / climate feedback /
 * end-game objectives):
 *   - Random event rolling (`PROVISIONAL_EVENT_BASE_PROBABILITY` per check)
 *     — P10b fires only events explicitly scheduled via `schedule-event` or
 *     forced via `trigger-event`. Random rolling needs the RNG fork (R-P10-N).
 *   - Global market index evolution per tick (the EconomySystem P10c update
 *     of `globalMarketIndices`). P10b only reads / mutates the indices as
 *     event effects + as the central-bank recession / boom signal.
 *   - Climate feedback loops (GHG → temperature → drought/heat/extreme
 *     weather). P10b preserves `atmosphericCarbon` / `globalTemperature` from
 *     the P7 EnvironmentSystem and does NOT close the climate feedback loop.
 *   - End-game objectives (GDD §12). P10b surfaces regional collapse via
 *     `regional-condition-shifted` but does NOT evaluate win/loss conditions.
 *
 * The system is pure: it deep-copies the input state, mutates the copy, and
 * returns the new state. The input is NEVER mutated (TDD §4.1, §18.4).
 *
 * Rendering reads only — the rendering layer MUST NOT evaluate events or
 * policy independently. This system is the single engine-side driver of
 * scheduled-event firing + regional evolution + policy reaction; the UI
 * dispatches event actions (schedule-event, trigger-event, set-government-
 * policy, …) but never runs event processing.
 */
import type { GameState, SimulationEvent } from '@capitalist-tree/shared';
import type { System, SystemContext, SystemResult } from './system.js';
import {
  processScheduledEvents,
  evolveRegions,
  aggregateGlobalIndicators,
  updateGovernmentPolicy,
  updateMonetaryPolicy,
  seedDefaultRegions,
  applyClimateFeedback,
  applyEnvironmentalFeedback,
  evolveGlobalMarketIndices,
  rollRandomEvents,
  evaluateObjectives,
  diffObjectives,
  recordObjectiveAchievements,
} from '../events/index.js';
import {
  PROVISIONAL_SIMULATION_STEP_SECONDS,
  PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS,
} from '@capitalist-tree/shared';
import { scheduleSeasonalEvents } from '../events/seasonal-scheduler.js';
import { evaluateNarrativeEndings } from '../progression/narrative-endings.js';
import { processEventsForChronicle } from './chronicle.js';
import {
  evolveWellBeingAndGuilt,
  evolveAquaticBiodiversity,
  evolveEnvironmentalAwareness,
  evolveFactions,
  driftCrossRegionPollution,
  processNpcVisits,
  checkModeLossConditions,
} from './auxiliary.js';

export const eventSystem: System = {
  id: 'EventSystem',
  execute(state: GameState, ctx: SystemContext): SystemResult {
    // R-P10-6: the event helpers are pure (targeted clones post-b7ab51c), so
    // the upfront full-state deepCopy is redundant — each helper returns a new
    // state. The frozen-input purity is preserved by the helpers' own clones.
    let next: GameState = state;
    const events: SimulationEvent[] = [];

    // @provisional RNG fork DEFERRED — see R-P10-N in the file-level doc.
    // The EventSystem does NOT call `ctx.rng.fork('EventSystem')`. P10c's
    // stochastic event rolling (`rollRandomEvents`) uses a SEEDED sub-RNG
    // derived from a hash of (state.rngState, currentTick, 'events') — ZERO
    // root draws (R-P10-N resolved; see events/random.ts).

    // 0. Evaluate end-game objectives on the INPUT state (before the tick's
    //    transforms) so the post-tick diff can emit `objective-achieved`
    //    notifications for objectives that flip false → true this tick.
    const objectivesBefore = evaluateObjectives(state);

    // 1. Seed regions on the first tick (idempotent — a non-empty regions
    //    list is preserved). The v13 migration leaves `regions` empty; the
    //    EventSystem seeds the @provisional default biomes so the regional
    //    drift + aggregation have meaningful input from tick one.
    if (next.eventState.global.regions.length === 0) {
      next = seedDefaultRegions(next);
    }

    // 2. rollRandomEvents (self-throttled by
    //    PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS) — stochastic event rolling
    //    via a SEEDED sub-RNG (zero root draws — R-P10-N resolved). Rolls
    //    eligible events weighted by probabilityWeight × triggerConditions,
    //    schedules them to fire next tick.
    const currentTick = Math.floor(ctx.now / PROVISIONAL_SIMULATION_STEP_SECONDS);
    const rollResult = rollRandomEvents(next, currentTick);
    next = rollResult.state;
    events.push(...rollResult.events);

    // 3. processScheduledEvents (self-throttled by
    //    PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS) — fire due scheduled events,
    //    apply their effects, retire concluded active events.
    const schedulerResult = processScheduledEvents(next, ctx.now);
    next = schedulerResult.state;
    events.push(...schedulerResult.events);

    // 3b. W71 (Phase 4A wiring): schedule seasonal events at season boundaries.
    //     Checks if the season has changed since the last tick + schedules a
    //     random eligible seasonal event for the new season.
    const seasonalResult = scheduleSeasonalEvents(next, ctx.now);
    next = seasonalResult.state;
    events.push(...seasonalResult.events);

    // 4. evolveRegions (every tick) — drift regional indicators.
    const evolveResult = evolveRegions(next, ctx.stepSeconds);
    next = evolveResult.state;
    events.push(...evolveResult.events);

    // 5. applyClimateFeedback (every tick) — the P7↔P10 bridge: GHG →
    //    temperature → regional climate baseline drift → increased
    //    extreme-weather event probability (read by rollRandomEvents next
    //    tick). Reads P7's globalTemperature + atmosphericCarbon.
    const climateResult = applyClimateFeedback(next, ctx.stepSeconds);
    next = climateResult.state;
    events.push(...climateResult.events);

    // 6. applyEnvironmentalFeedback (every tick) — GDD §10.3 secondary
    //    consequences: deforestation → erosion → soilHealth; soil degradation
    //    → reduced productivity; water scarcity → higher resource prices;
    //    biodiversity loss → reduced resilience; species extinction
    //    irreversible below threshold. P11 (RV4-F-H2): pass `ctx.stepSeconds`
    //    so the per-day rates scale by the tick's day-fraction (was unscaled
    //    → 1440× too fast at a 60s step).
    const envFeedbackResult = applyEnvironmentalFeedback(next, ctx.stepSeconds);
    next = envFeedbackResult.state;
    events.push(...envFeedbackResult.events);

    // 7. evolveGlobalMarketIndices (every tick) — per-tick global market-index
    //    evolution (mean-reversion + supply/monetary/policy/active-event
    //    pressure). GDD §563 markets at global scale.
    const marketResult = evolveGlobalMarketIndices(next, ctx.stepSeconds);
    next = marketResult.state;
    events.push(...marketResult.events);

    // 8. aggregateGlobalIndicators (every tick) — recompute global averages
    //    from regional conditions.
    const aggregateResult = aggregateGlobalIndicators(next);
    next = aggregateResult.state;
    events.push(...aggregateResult.events);

    // 8a. W71: Cross-region pollution drift — 50% of air pollution drifts
    //     to orthogonal neighbors each tick. Throttled to run every
    //     PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS to avoid perf issues.
    if (currentTick % PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS === 0) {
      const driftResult = driftCrossRegionPollution(next);
      next = driftResult.state;
      events.push(...driftResult.events);
    }

    // 8b. W71: Evolve wellBeing + guilt based on eco/exploit businesses.
    const wellBeingResult = evolveWellBeingAndGuilt(next, ctx.stepSeconds);
    next = wellBeingResult.state;
    events.push(...wellBeingResult.events);

    // 8c. W71: Evolve aquaticBiodiversity based on overfishing/wetlands.
    const aquaticResult = evolveAquaticBiodiversity(next, ctx.stepSeconds);
    next = aquaticResult.state;
    events.push(...aquaticResult.events);

    // 8d. W71: Evolve environmentalAwareness (Forest School research).
    const awarenessResult = evolveEnvironmentalAwareness(next, ctx.stepSeconds);
    next = awarenessResult.state;
    events.push(...awarenessResult.events);

    // 8e. W71: Evolve faction influence (Industrial Lobby / Conservationist Guild).
    //     Throttled to run every PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS.
    if (currentTick % PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS === 0) {
      const factionResult = evolveFactions(next, ctx.stepSeconds);
      next = factionResult.state;
      events.push(...factionResult.events);
    }

    // 8f. W71: Process NPC visits (Inspector, Broker, Conservationist on cadence).
    //     Throttled to run every PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS.
    if (currentTick % PROVISIONAL_EVENT_CHECK_INTERVAL_TICKS === 0) {
      const npcResult = processNpcVisits(next, ctx.now);
      next = npcResult.state;
      events.push(...npcResult.events);
    }

    // 9. updateGovernmentPolicy (self-throttled by
    //    PROVISIONAL_GOVERNMENT_POLICY_INTERVAL_DAYS).
    const govResult = updateGovernmentPolicy(next, ctx.now);
    next = govResult.state;
    events.push(...govResult.events);

    // 10. updateMonetaryPolicy (self-throttled by
    //     PROVISIONAL_MONETARY_POLICY_INTERVAL_DAYS).
    const monetaryResult = updateMonetaryPolicy(next, ctx.now);
    next = monetaryResult.state;
    events.push(...monetaryResult.events);

    // 11. evaluateObjectives (read-only) on the post-tick state + diff against
    //     the pre-tick map → emit `objective-achieved` notifications for
    //     objectives that flipped false → true this tick (GDD §12 endings).
    //     P11 (W8 / RV4-F-H5): persist completed objectives in
    //     `eventState.objectives.completed` so the notification does NOT
    //     re-fire on threshold re-crossings or after save/load. Only objectives
    //     NOT already in `completed` emit a notification; all newly-achieved
    //     ids are appended to `completed` (permanent record).
    const objectivesAfter = evaluateObjectives(next);
    const alreadyCompleted = new Set(next.eventState.objectives.completed);
    const newlyAchieved = diffObjectives(objectivesBefore, objectivesAfter);
    for (const id of newlyAchieved) {
      // Only notify the FIRST time an objective is achieved (not on every
      // threshold re-crossing after save/load).
      if (!alreadyCompleted.has(id)) {
        events.push({
          type: 'notification',
          at: ctx.now,
          payload: {
            severity: 'critical',
            code: 'objective-achieved',
            message: `Objective achieved: ${objectivesAfter[id].description}`,
          },
        });
      }
    }
    // Persist: append any newly-achieved ids to the permanent completed set +
    // record rich per-objective details (W74: achievedAt, category, reward) for
    // first-time achievements (idempotent across re-crossings — the first
    // achievedAt is preserved).
    if (newlyAchieved.length > 0) {
      const updated = recordObjectiveAchievements(
        next.eventState.objectives,
        newlyAchieved,
        ctx.now,
      );
      next = {
        ...next,
        eventState: {
          ...next.eventState,
          objectives: updated,
        },
      };
    }

    // 12. W71 (Phase 9 wiring): evaluate narrative endings (Fugitive,
    //     Convicted, Last-Minute Redemption, Tragic End, Balanced Path,
    //     Dynastic Curse). These are separate from the 6 GDD objectives.
    const narrativeEndings = evaluateNarrativeEndings(next);
    for (const endingId of narrativeEndings) {
      if (!next.eventState.objectives.completed.includes(endingId)) {
        events.push({
          type: 'notification',
          at: ctx.now,
          payload: {
            severity: 'critical',
            code: 'narrative-ending-achieved',
            message: `Narrative ending: ${endingId}`,
          },
        });
        next = {
          ...next,
          eventState: {
            ...next.eventState,
            objectives: {
              ...next.eventState.objectives,
              completed: [...next.eventState.objectives.completed, endingId],
            },
          },
        };
      }
    }

    // 12b. W71 (Phase 4C): New Game+ mode loss-condition checks (time limit,
    //      one-life). Idempotent — fires once per run via sentinel ids.
    const modeLossResult = checkModeLossConditions(next);
    next = modeLossResult.state;
    events.push(...modeLossResult.events);

    // 13. W71 (Phase 8 wiring): generate Living World Chronicle entries
    //     from this tick's events. The entries are stored on the echoes
    //     record under a 'chronicle' key (an array of strings).
    const chronicleEntries = processEventsForChronicle(events, next);
    if (chronicleEntries.length > 0) {
      const existingChronicle = (next.eventState.echoes['chronicle'] as string[] | undefined) ?? [];
      next = {
        ...next,
        eventState: {
          ...next.eventState,
          echoes: {
            ...next.eventState.echoes,
            chronicle: [...existingChronicle, ...chronicleEntries],
          },
        },
      };
    }

    // Achievement evaluation is handled by the ProgressionSystem (slot #11)
    // via its own `checkAchievements` helper in progression/achievements.ts,
    // which uses the proper `progression.achievements.tracked` record. The
    // EventSystem does NOT duplicate this work.

    return { state: next, events };
  },
};

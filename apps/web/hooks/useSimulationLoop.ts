'use client';

/**
 * useSimulationLoop — rAF + accumulator driving the Zustand store (P5a).
 *
 * Responsibilities:
 *   - **Boot**: on mount, try `storage.load()`. If a save exists, publish it
 *     via `useGameStore.getState().commitSimState(loaded)`. Otherwise, call
 *     `engine.initialize(initialConfig)` and publish the fresh state. Either
 *     way, set `engineStatus = 'running'` so consumers (panels, dashboard)
 *     can render against a non-null `simState`.
 *   - **Loop**: requestAnimationFrame + accumulator pattern (extracted from
 *     P0's `use-engine-game.ts`). Each frame: accumulate
 *     `realDelta * PROVISIONAL_REAL_TO_SIM_SECONDS * speedMultiplier` sim
 *     seconds; when the accumulator >= 1 second, call `engine.advance(state,
 *     accumulator)` and publish the result via `commitSimState`.
 *   - **Pause**: subscribe to `simState.clock.paused` + `speedMultiplier`.
 *     Cancel the rAF when paused (or multiplier === 0); restart when resumed.
 *     The engine itself is pause-agnostic (TDD §6.3 — the Pause contract);
 *     this hook is where the Pause contract is enforced.
 *   - **Speed**: speed multiplier scales elapsed sim time, so 5x means 5x
 *     more sim seconds per real second.
 *   - **Persistence**: expose `save()`, `load()`, `newGame(config)` so the
 *     UI can wire up Save/Load/New-Game buttons. These update both the
 *     internal state reference and the store's `simState`.
 *
 * The hook does NOT render anything — it's a side-effect hook that drives
 * the store. P5b's panels consume the store via selectors; this hook is the
 * ONLY writer of `simState` outside of UI-initiated `dispatch` calls.
 *
 * Why extract from P0's `use-engine-game.ts` (instead of reusing it)?
 *   - P0's hook held `state` in React `useState`, which re-rendered the
 *     entire page on every simulation step. P5a splits the architecture:
 *     the Zustand store holds the reactive `simState` snapshot (selective
 *     subscriptions prevent full-tree re-renders), and this hook owns the
 *     non-reactive accumulator + rAF lifecycle.
 *   - P0's hook returned `{ state, events, setSpeed, togglePause, save,
 *     load, newGame }` — coupling the consumer to the loop's internals.
 *     P5a's hook returns only `{ ready, accumulator, save, load, newGame }`;
 *     speed / pause / actions go through the store's `dispatch`.
 *
 * Boot contract:
 *   - The hook reads `storage` once on mount (in a `useMemo` / `useRef`).
 *     Changes to the `storage` prop after mount are NOT supported — the hook
 *     is designed for a stable Storage instance per page mount (typically
 *     `createBrowserStorage()` called once in the page component).
 *   - If `storage` is `null` (SSR / Node / unavailable), the hook boots from
 *     `engine.initialize(initialConfig)` directly. This is the same fallback
 *     the P0 page used.
 *
 * Determinism (TDD §18.3):
 *   - The hook adds NO randomness. All randomness flows through the engine's
 *     seeded RNG (rebuilt from `state.rngState` each step). The hook only
 *     advances the clock — it doesn't introduce `Date.now()` or
 *     `Math.random()` into the simulation. (`Date.now()` is used ONLY for
 *     `metadata.lastSavedAt` on save, which is the spec-allowed single
 *     read at game creation / save time.)
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { engine, type Storage } from '@capitalist-tree/simulation';
import type { GameConfig, GameState } from '@capitalist-tree/shared';
import { PROVISIONAL_REAL_TO_SIM_SECONDS } from '@capitalist-tree/shared';
import { useGameStore } from '../stores/game-store';
import {
  PROVISIONAL_UI_COMMIT_THROTTLE_MS,
  PROVISIONAL_UI_LOOP_FRAME_DT_MAX_MS,
} from '../lib/constants';
import { applyCatchUpOnLoadAsync } from '../lib/persistence/offline-catch-up-async';
import { SaveQuotaExceededError } from '../lib/persistence/indexed-db-storage';
// GAP-31 (DR-13): local-only analytics. The collector is initialized once at
// boot (browser only — null in SSR) + records high-signal SimulationEvents via
// the game store's event-entry points. No-op until init, so SSR/tests are
// unaffected (design §4: "the emitter is a no-op if no collector is attached").
import { initAnalytics, recordAnalyticsEvent } from '../lib/analytics/analytics';
import { createBrowserAnalyticsStore } from '../lib/analytics/indexed-db-analytics-store';
// GAP-31 Phase 2: sampled tick-duration + frame-FPS analytics.
import { PerfSampler } from '../lib/analytics/perf-sampler';

// ----------------------------------------------------------------------------
// Public types.
// ----------------------------------------------------------------------------

/** Return value of {@link useSimulationLoop}. */
/** Result of `save()` — `{ ok: true }` on success, `{ ok: false, code }` on
 *  failure (the failure is ALSO surfaced as a critical notification). Lets the
 *  caller show a "Saved" toast ONLY on success. */
export interface SaveResult {
  readonly ok: boolean;
  readonly code?: string;
}

export interface UseSimulationLoop {
  /** True once the boot effect has published a non-null `simState`. */
  readonly ready: boolean;
  /** Current accumulator remainder (sim seconds not yet consumed by a step). */
  readonly accumulator: number;
  /** Save the current state to `storage` (no-op if storage is null). Returns
   *  `{ ok }` so the caller can toast on success only. */
  readonly save: () => Promise<SaveResult>;
  /** Reload the latest save from `storage` (no-op if storage is null). */
  readonly load: () => Promise<void>;
  /** Discard the current state and boot a fresh game from `config`. */
  readonly newGame: (config: GameConfig) => void;
}

// ----------------------------------------------------------------------------
// Hook implementation.
// ----------------------------------------------------------------------------

/**
 * Drive the simulation loop and publish snapshots to the Zustand store.
 *
 * @param initialConfig — GameConfig used when no save is loaded. MUST be
 *   referentially stable across renders (wrap in `useMemo` at the call site)
 *   — the hook only uses it on boot + `newGame()`, but a stable reference
 *   avoids spurious boot-effect reruns in StrictMode.
 * @param storage — Storage instance (typically `createBrowserStorage()`).
 *   Null in SSR / Node / when IndexedDB is unavailable; the hook falls back
 *   to `engine.initialize(initialConfig)` in that case.
 */
export function useSimulationLoop(
  initialConfig: GameConfig,
  storage: Storage | null,
): UseSimulationLoop {
  const [ready, setReady] = useState(false);
  const [accumulator, setAccumulator] = useState(0);

  // Refs (non-reactive; the rAF closure reads from these without subscribing).
  const accumulatorRef = useRef(0);
  const stateRef = useRef<GameState | null>(null);
  const storageRef = useRef<Storage | null>(storage);
  const initialConfigRef = useRef<GameConfig>(initialConfig);

  // Keep storageRef + initialConfigRef in sync (in case the caller swaps
  // them after mount — though the contract says they should be stable).
  useEffect(() => {
    storageRef.current = storage;
  }, [storage]);
  useEffect(() => {
    initialConfigRef.current = initialConfig;
  }, [initialConfig]);

  // Keep stateRef in sync with the store's simState. The store is the
  // authoritative holder; stateRef is a non-reactive mirror the rAF closure
  // reads from to avoid calling getState() every frame (cheaper + avoids
  // any chance of the closure seeing a half-applied update).
  //
  // W69 (playtest 3): the store subscription fires asynchronously (on the next
  // microtask after commitSimState), so the rAF loop can lag 1-2 frames behind
  // a speed change. For the 60x button this meant the first 1-2 frames after
  // clicking still ran at the old speed, making 60x feel "finicky" — the user
  // clicks 60x, waits, sees no advance, clicks again. The fix: also update
  // stateRef synchronously inside the subscribe callback (which Zustand calls
  // synchronously during commitSimState, before the next rAF frame).
  useEffect(() => {
    const unsubscribe = useGameStore.subscribe((state) => {
      stateRef.current = state.simState;
    });
    // Seed stateRef with the current value (in case the loop starts before
    // the subscribe fires).
    stateRef.current = useGameStore.getState().simState;
    return unsubscribe;
  }, []);

  // --------------------------------------------------------------------------
  // Boot effect — load from IDB or initialize fresh, then publish.
  // --------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    let releaseLock: (() => void) | null = null;
    const store = useGameStore.getState();

    async function boot(): Promise<void> {
      store.setEngineStatus('booting');
      // GAP-31 (DR-13): install the analytics collector backed by a SEPARATE
      // IndexedDB database (`capitalist-tree-analytics`) so analytics storage
      // can never risk the save blob. Null in SSR (no IndexedDB) — analytics
      // stays a no-op there. Idempotent: re-running in StrictMode just re-creates
      // the collector (the old one's pending flush drains harmlessly).
      const analyticsStore = createBrowserAnalyticsStore();
      if (analyticsStore) initAnalytics(analyticsStore);
      // P11 (W21 / RV5-F4): concurrent-tab protection. Acquire an exclusive
      // Web Lock so two tabs don't both run the simulation + clobber each
      // other's saves. If the lock is unavailable (another tab holds it),
      // surface a notification but continue booting read-only-ish (the player
      // can still see the state; saving will be the losing tab's problem).
      //
      // The lock is held for the session lifetime by keeping the callback's
      // Promise pending until cleanup calls `releaseLock()`. CRITICALLY, the
      // request is NOT awaited — awaiting a never-resolving Promise would
      // block the boot forever (simState would never publish + the page would
      // stay on "Booting engine…"). Fire the request in the background +
      // let the boot proceed to load/initialize/publish.
      if (typeof navigator !== 'undefined' && navigator.locks) {
        try {
          navigator.locks
            .request(
              'capitalist-tree-session',
              { mode: 'exclusive', ifAvailable: true },
              async (lock) => {
                if (lock === null) {
                  useGameStore.getState().pushNotification({
                    severity: 'warning',
                    code: 'concurrent-tab-detected',
                    message:
                      'Another tab is already running this game. Progress here may be overwritten. Close the other tab to avoid conflicts.',
                    at: 0,
                  });
                  return; // no lock held — nothing to release.
                }
                if (cancelled) return; // unmounted before the lock was granted.
                // Hold the lock until cleanup resolves this Promise.
                await new Promise<void>((resolve) => {
                  releaseLock = resolve;
                });
              },
            )
            .catch(() => {
              // Lock API threw (permissions, aborted) — non-fatal, continue.
            });
        } catch {
          // Lock API unavailable — non-fatal, continue.
        }
      }
      let state: GameState | null = null;
      const s = storageRef.current;
      if (s) {
        try {
          state = await s.load();
          if (state) {
            // GAP-31: record the save-load (out-of-sim gameplay event). The
            // in-sim time is stamped from the loaded state below via
            // commitSimState → setAnalyticsSimTime.
            recordAnalyticsEvent('save-loaded', 'gameplay', {
              saveId: state.metadata.saveId,
            });
          }
        } catch (err) {
          // Don't crash the page — fall through to a fresh initialize.
          console.warn('useSimulationLoop: storage.load() failed, initializing fresh game:', err);
          // GAP-31: record the load failure (error category — high-signal, rare).
          recordAnalyticsEvent('save-load-failed', 'error', {
            message: err instanceof Error ? err.message : String(err),
          });
          state = null;
        }
      }
      if (cancelled) return;
      if (!state) {
        state = engine.initialize(initialConfigRef.current);
      } else {
        // P6d2 — a save was loaded. Run the offline catch-up if the save is
        // stale (elapsed real-ms > PROVISIONAL_OFFLINE_PROMPT_THRESHOLD_MS).
        // `Date.now()` is the spec-allowed single read at save/load time
        // (TDD §18.1); the catch-up processor itself is pure + deterministic
        // given (state, nowMs). A tampered clock is routed to a notification.
        // P11 (W11 / RV5-F1): the catch-up runs in a Web Worker off the main
        // thread with progress reporting so a long absence (30 days ≈ 1800
        // chunks) doesn't freeze the UI. Falls back to synchronous if the
        // Worker is unavailable.
        const catchUpResult = await applyCatchUpOnLoadAsync(
          state,
          Date.now(),
          useGameStore.getState(),
          (completed, total) => useGameStore.getState().setCatchUpProgress({ completed, total }),
        );
        useGameStore.getState().setCatchUpProgress(null); // clear on completion
        state = catchUpResult.state;
        // P6d2: only surface the "While You Were Away" modal when the catch-up
        // actually simulated something (chunksRun > 0). A fresh save reloaded
        // within the chunk threshold produces a 0-chunk summary — popping a
        // "Simulated 0 sim days in 0 chunks" modal on every save/reload is
        // noise (and it blocks the e2e smoke test's post-reload assertions).
        if (catchUpResult.summary !== null && catchUpResult.summary.chunksRun > 0) {
          useGameStore.getState().setPendingOfflineSummary(catchUpResult.summary);
        }
      }
      if (cancelled) return;
      stateRef.current = state;
      accumulatorRef.current = 0;
      setAccumulator(0);
      useGameStore.getState().commitSimState(state, []);
      useGameStore.getState().setEngineStatus('running');
      setReady(true);
    }

    void boot();
    return () => {
      cancelled = true;
      releaseLock?.(); // release the held session lock on unmount.
    };
  }, []);

  // --------------------------------------------------------------------------
  // Loop effect — rAF + accumulator, paused via cancelAnimationFrame.
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (typeof requestAnimationFrame !== 'function') return;

    let raf = 0;
    let lastTs: number | null = null;
    let lastCommitMs = 0;
    // GAP-31 Phase 2: one PerfSampler per session — cadence-gated (every ~60
    // ticks) so perf recording doesn't drown the signal or grow storage.
    const perfSampler = new PerfSampler();
    const loop = (now: number): void => {
      // W70 (playtest 4): read the latest state from BOTH stateRef AND the
      // store. stateRef is updated synchronously by the store subscribe
      // callback, but in rare race conditions (e.g. a speed change dispatched
      // between the last rAF frame and this one) stateRef may be stale by one
      // frame. Reading the store directly here ensures we always have the
      // latest speedMultiplier, which fixes the "finicky 60x" issue where
      // clicking 60x didn't immediately accelerate the sim.
      const current = stateRef.current ?? useGameStore.getState().simState;
      if (!current) {
        // Boot hasn't completed yet — keep ticking so we pick up the first
        // commit. The rAF is cheap when there's no advance to run.
        raf = requestAnimationFrame(loop);
        return;
      }
      // Pause contract: the engine itself doesn't short-circuit on paused
      // (TDD §6.3); this hook enforces it. The pause-watcher below should
      // have cancelled the rAF, but this guard is defensive.
      if (current.clock.paused || current.clock.speedMultiplier <= 0) {
        lastTs = now;
        raf = requestAnimationFrame(loop);
        return;
      }
      if (lastTs != null) {
        // Clamp dt so a long tab-suspend (e.g. laptop sleep) doesn't advance
        // the simulation by an arbitrary amount.
        const realDelta = Math.min(
          PROVISIONAL_UI_LOOP_FRAME_DT_MAX_MS,
          now - lastTs,
        ) / 1000;
        const simDelta =
          realDelta * PROVISIONAL_REAL_TO_SIM_SECONDS * current.clock.speedMultiplier;
        accumulatorRef.current += simDelta;
        if (accumulatorRef.current >= 1) {
          // GAP-31 Phase 2: measure the tick duration for sampled perf analytics.
          const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
          const result = engine.advance(current, accumulatorRef.current);
          const tickDurationMs =
            typeof performance !== 'undefined' ? performance.now() - t0 : 0;
          accumulatorRef.current -= result.consumedSeconds;
          stateRef.current = result.state;
          // Sample tick perf (cadence-gated inside the sampler; no-op until the
          // analytics collector is initialized). lastTs is non-null here (we're
          // inside the `if (lastTs != null)` branch), so now - lastTs is the
          // frame delta.
          perfSampler.recordTick(tickDurationMs, now - lastTs);

          // Throttle commits if PROVISIONAL_UI_COMMIT_THROTTLE_MS > 0.
          // When 0 (default for P5a), commit every step.
          const shouldCommit =
            PROVISIONAL_UI_COMMIT_THROTTLE_MS <= 0 ||
            now - lastCommitMs >= PROVISIONAL_UI_COMMIT_THROTTLE_MS;
          if (shouldCommit) {
            useGameStore.getState().commitSimState(result.state, result.events);
            setAccumulator(accumulatorRef.current);
            lastCommitMs = now;
          } else {
            // Even when throttling the reactive commit, keep stateRef in
            // sync so the next frame sees the latest state.
          }
        }
      }
      lastTs = now;
      raf = requestAnimationFrame(loop);
    };

    const startLoop = (): void => {
      if (raf === 0) {
        lastTs = null;
        lastCommitMs = 0;
        raf = requestAnimationFrame(loop);
      }
    };
    const stopLoop = (): void => {
      if (raf !== 0) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    // Pause-watcher: subscribe to simState changes; cancel/restart the rAF
    // based on `clock.paused` + `speedMultiplier`. Use the store's subscribe
    // API (NOT useGameStore as a hook — this is a non-React context).
    let lastPaused = true;
    const updatePause = (): void => {
      const s = useGameStore.getState().simState;
      const isPaused = !s || s.clock.paused || s.clock.speedMultiplier <= 0;
      if (isPaused !== lastPaused) {
        lastPaused = isPaused;
        if (isPaused) stopLoop();
        else startLoop();
      }
    };
    // Seed the initial pause state — start the loop if not paused.
    updatePause();
    const unsubscribe = useGameStore.subscribe(updatePause);

    return () => {
      stopLoop();
      unsubscribe();
    };
  }, []);

  // --------------------------------------------------------------------------
  // save / load / newGame — exposed for the page's Save/Load/New-Game buttons.
  // --------------------------------------------------------------------------

  const save = useCallback(async (): Promise<SaveResult> => {
    const s = storageRef.current;
    const current = stateRef.current;
    if (!s || !current) return { ok: false };
    // Stamp the save with the current wall-clock time (the spec-allowed
    // single Date.now() read at save time — see docs/simulation.md §14.4).
    const stamped: GameState = {
      ...current,
      metadata: {
        ...current.metadata,
        lastSavedAt: Date.now(),
        lastSimulatedAt: Date.now(),
      },
    };
    stateRef.current = stamped;
    // P11 (W20 / RV5-F3): commit-after-save. Await the save BEFORE committing
    // to the store so a failed save (quota exhaustion) doesn't leave the UI
    // showing a state that isn't persisted. Catch QuotaExceededError →
    // notification (the player keeps playing from the in-memory state, but
    // knows the save didn't land). Returns `{ ok }` so the caller can show a
    // "Saved" toast ONLY on success (failures are already surfaced as critical
    // notifications — showing a success toast on failure would mislead).
    try {
      await s.save(stamped);
      useGameStore.getState().commitSimState(stamped, []);
      return { ok: true };
    } catch (err) {
      if (err instanceof SaveQuotaExceededError) {
        useGameStore.getState().pushNotification({
          severity: 'critical',
          code: 'save-quota-exceeded',
          message: err.message,
          at: stamped.clock.elapsedSeconds,
        });
        return { ok: false, code: 'save-quota-exceeded' };
      } else {
        // Unknown save error — surface it so it isn't silently swallowed.
        useGameStore.getState().pushNotification({
          severity: 'critical',
          code: 'save-failed',
          message: `Save failed: ${(err as Error).message}`,
          at: stamped.clock.elapsedSeconds,
        });
        return { ok: false, code: 'save-failed' };
      }
    }
  }, []);

  const load = useCallback(async () => {
    const s = storageRef.current;
    if (!s) return;
    const loaded = await s.load();
    if (!loaded) return;
    // P6d2 — re-run the offline catch-up on manual Load (same path as boot).
    // A stale save catches up; a tampered clock surfaces a notification; a
    // fresh save just resumes. The parked summary (if any) renders the
    // OfflineModal. P11 (W11): runs in a Web Worker with progress reporting.
    const catchUpResult = await applyCatchUpOnLoadAsync(
      loaded,
      Date.now(),
      useGameStore.getState(),
      (completed, total) => useGameStore.getState().setCatchUpProgress({ completed, total }),
    );
    useGameStore.getState().setCatchUpProgress(null); // clear on completion
    const state = catchUpResult.state;
    stateRef.current = state;
    accumulatorRef.current = 0;
    setAccumulator(0);
    useGameStore.getState().commitSimState(state, []);
    if (catchUpResult.summary !== null) {
      useGameStore.getState().setPendingOfflineSummary(catchUpResult.summary);
    }
  }, []);

  const newGame = useCallback((config: GameConfig) => {
    const fresh = engine.initialize(config);
    stateRef.current = fresh;
    accumulatorRef.current = 0;
    setAccumulator(0);
    useGameStore.getState().commitSimState(fresh, []);
    // P6d2 — a fresh game has no "while you were away" report. Clear any
    // parked summary so a stale modal from a previous load doesn't linger.
    useGameStore.getState().clearPendingOfflineSummary();
  }, []);

  return {
    ready,
    accumulator,
    save,
    load,
    newGame,
  };
}

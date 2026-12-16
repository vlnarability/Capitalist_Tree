'use client';

/**
 * Game store (P5a — TDD §16 State Management, GDD §13 UI).
 *
 * Splits **simulation state** (read-only snapshots produced by the engine —
 * NEVER mutated by UI actions) from **UI state** (panels, advanced mode,
 * selection, notifications, currency cosmetic). The split is enforced by
 * the store's API surface: UI mutators (`setAdvancedView`,
 * `pushNotification`, `setCurrencyCosmetic`, ...) replace the `ui` slice
 * with a new object and leave `simState` referentially unchanged, while
 * simulation mutators (`dispatch`, `commitSimState`) replace `simState` with
 * the engine's fresh output.
 *
 * Public surface consumed by P5b/P5c/P5d:
 *
 *   - **Reactive fields** (subscribe via `useGameStore(s => s.<field>)`):
 *       - `simState: GameState | null` — latest engine snapshot; null until
 *         the loop boots.
 *       - `events: readonly SimulationEvent[]` — bounded recent-event log.
 *       - `engineStatus: 'idle' | 'booting' | 'running'` — boot lifecycle.
 *       - `ui: GameUiState` — UI slice (advancedView, selectedTab,
 *         notifications, selectedCurrencyId).
 *
 *   - **Selectors** (pure helpers; safe to inline or use directly):
 *       - `selectClock`, `selectPlayer`, `selectOriginalTree`, `selectEconomy`
 *         — read primitive sub-slices of `simState`. Returning a sub-slice
 *         from a selector avoids re-rendering components subscribed to OTHER
 *         slices when this slice changes (TDD §16: "selective UI updates").
 *
 *   - **Simulation mutators** (route through the engine — replace simState):
 *       - `dispatch(action: GameAction): readonly SimulationEvent[]` —
 *         routes through `engine.executeAction(state, action)` (TDD §4.1).
 *         Returns the emitted events; UI code can ignore them (they're
 *         already appended to the `events` log) or use them for inline
 *         feedback (e.g. a "purchase failed" toast).
 *       - `commitSimState(state, events?)` — used by the simulation-loop
 *         hook after `engine.advance(...)`. NOT for UI code (UI dispatches
 *         actions, the engine decides what changes).
 *
 *   - **UI mutators** (NEVER mutate simState):
 *       - `setAdvancedView(enabled)`, `setSelectedTab(tab)`,
 *         `setCurrencyCosmetic(currencyId)`, `pushNotification(n)`,
 *         `dismissNotification(id)`, `clearNotifications()`.
 *       - `setEngineStatus(status)` — used by the loop hook to publish boot
 *         progress.
 *
 *   - **UI-only actions**: handled via `applyUiAction` (the symmetric
 *     counterpart to `dispatch` for the `UiAction` union from
 *     `lib/actions.ts`). Currently only `set-currency-cosmetic`. UI mutators
 *     are also exposed individually for ergonomic call sites; `applyUiAction`
 *     is the typed-dispatch path for components that want to send a UIAction
 *     object (e.g. keyboard shortcuts, command palette).
 *
 * Why Zustand (TDD §16: "Zustand or a comparable state manager can coordinate
 * the application interface")?
 *   - Selective subscriptions: `useGameStore(s => s.ui.advancedView)` only
 *     re-renders the consumer when that boolean flips — no per-step re-render
 *     of the entire tree. TDD §16: "Avoid forcing a full React re-render for
 *     every biological simulation step."
 *   - `getState()` lets the simulation loop read + write without subscribing
 *     (the rAF closure is NOT a React component; it should never trigger a
 *     subscription).
 *   - `subscribe()` lets the loop hook react to `clock.paused` changes —
 *     cancelling + restarting its rAF.
 *
 * Purity contract (rule 2 — TDD §4.1):
 *   - `dispatch` calls `engine.executeAction`, which deep-copies the input
 *     state and returns a fresh reference. The store replaces `simState`
 *     with that fresh reference; the previous reference is never mutated.
 *   - UI mutators spread the `ui` slice to produce a new object — same
 *     contract.
 *
 * Cardinal rule (rule 6 — TDD §15.1, GDD §6.1): rendering / UI reads state,
 * NEVER writes. This store is the ONLY place UI code can request state
 * changes, and every UI mutator targets the `ui` slice — never `simState`.
 * `simState` is mutated exclusively by the engine (via `dispatch` /
 * `commitSimState`).
 */
import { create } from 'zustand';
import { engine, OBJECTIVE_IDS, drainPendingIssuances, deriveIssuancePolicy, checkModeLossConditions } from '@capitalist-tree/simulation';
import type { ObjectiveId } from '@capitalist-tree/simulation';
import type {
  GameAction,
  GameState,
  OfflineSummary,
  SimulationEvent,
} from '@capitalist-tree/shared';
import { Locale, DEFAULT_LOCALE } from '@capitalist-tree/content';
import {
  type CosmeticCategory,
  type CosmeticState,
  defaultCosmeticState,
  selectCosmetic as selectCosmeticInState,
  ownCosmetic as ownCosmeticInState,
  getCosmeticById,
  findCurrencyVisual,
} from '@capitalist-tree/rendering';
import {
  PROVISIONAL_UI_DEFAULT_CURRENCY_VISUAL_ID,
  PROVISIONAL_UI_DEFAULT_TAB,
  PROVISIONAL_UI_MAX_EVENT_LOG,
  PROVISIONAL_UI_MAX_NOTIFICATIONS,
} from '../lib/constants';
import type { UiAction } from '../lib/actions';
import { simulationEventsToNotifications } from '../lib/format/event-to-notification';
// W44 (Finding 1): typed-error → notification mapping, used by the `dispatch`
// mutator below to surface engine errors as actionable UI notifications
// instead of letting them propagate to React + the ErrorBoundary. Extracted
// to its own file so this store can import it without a circular dependency
// (dispatch-wrapper.ts imports `useGameStore` from here).
import { errorToNotification } from '../lib/format/error-to-notification';
// GAP-31 (DR-13): bridge high-signal SimulationEvents to local-only analytics
// (separate IndexedDB; no-op until the boot hook initializes the collector).
import {
  recordSimEvents,
  recordSimSummaryIfDue,
  setAnalyticsSimTime,
} from '../lib/analytics/analytics';
// W51 — sustainability score (drives the dynamic aesthetic). Pure derivation
// off the raw GameState; the selector below exposes it to the UI hook + meter.
import { computeSustainabilityScore } from '../lib/aesthetic/score';

// ----------------------------------------------------------------------------
// Public types.
// ----------------------------------------------------------------------------

/** Loop lifecycle. `null` simState corresponds to `'idle' | 'booting'`. */
export type EngineStatus = 'idle' | 'booting' | 'running';

/**
 * UI-side notification (GDD §13.5). Mirrors the engine's `notification`
 * SimulationEvent payload, but carries a client-generated `id` so the
 * notifications panel can dismiss individual entries. Stored in the `ui`
 * slice (NOT in `simState`) — UI-only.
 */
export interface UiNotification {
  readonly id: string;
  readonly severity: 'info' | 'warning' | 'critical';
  readonly message: string;
  readonly code: string;
  /** Simulation seconds at which the notification was raised. */
  readonly at: number;
  /** Wall-clock ms when the UI created this entry. Used for "auto-dismiss after N seconds". */
  readonly createdAtMs: number;
}

/**
 * UI slice (TDD §16: "Interface-specific information such as: selected menu,
 * open panels, advanced mode, display preferences, selected tree, tooltip
 * visibility"). Everything here is presentation / UX state — never read by
 * the engine, never persisted to a save (only the `ui.selectedCurrencyId`
 * could be persisted as a display preference; P5a leaves that to P5b).
 *
 * P5d additions:
 *   - `reducedMotionOverride` — `'auto' | 'on' | 'off'`. The UI's
 *     `useReducedMotion` hook reads this together with the browser's
 *     `prefers-reduced-motion` media query to decide whether to disable
 *     non-essential UI animations (WCAG 2.1 AA / 2.3.3 Animation from
 *     Interactions — GDD §13 doesn't yet have a dedicated accessibility
 *     section; docs/ui.md §"Accessibility decisions" notes the gap +
 *     the WCAG criteria this satisfies).
 *     - `'auto'` (default): follow the OS preference via `matchMedia`.
 *     - `'on'`: force motion-reduced regardless of the OS setting.
 *     - `'off'`: force motion-enabled regardless of the OS setting
 *       (use sparingly — should respect explicit user override only).
 *
 *     P4's `TreeView` does NOT yet consume the hook (its rAF loop animates
 *     branch-sway + particles unconditionally). Documented as a gap in
 *     docs/ui.md §"Accessibility decisions" + R-P5d-2.
 */
// ----------------------------------------------------------------------------
// W55 — Settings panel: UI preference types + localStorage persistence.
// ----------------------------------------------------------------------------

/**
 * W55 — the player's theme override. `'auto'` (default) follows the
 * sustainability-score-driven dynamic aesthetic (W51); `'brutalist'` /
 * `'neutral'` / `'floral'` force a specific tier (mapped to score 0 / 5 / 10
 * respectively in `useAestheticTheme`). UI-only — NOT part of the saved
 * GameState.
 */
export type ThemeOverride = 'auto' | 'brutalist' | 'neutral' | 'floral';

/** localStorage keys for the persisted UI prefs (W55; W67 adds currency + cosmetic). */
const UI_PREF_KEYS = {
  muted: 'ct-audio-muted',
  locale: 'ct-locale',
  reducedMotion: 'ct-reduced-motion',
  theme: 'ct-theme',
  currency: 'ct-currency',
  cosmetic: 'ct-cosmetic',
} as const;

/** SSR-safe localStorage read helper. Returns `null` if unavailable / missing. */
function readPref(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** SSR-safe localStorage write helper. No-op if unavailable. */
function writePref(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // localStorage unavailable — in-memory state still works.
  }
}

export interface GameUiState {
  /** GDD §13.3: advanced interface toggle. False = simplified view. */
  readonly advancedView: boolean;
  /** GDD §13.1: currently-selected top-level tab. */
  readonly selectedTab: string;
  /** GDD §13.5: bounded notifications ring buffer (FIFO). */
  readonly notifications: readonly UiNotification[];
  /**
   * GDD §14 / TDD §15.4: selected currency cosmetic id. Resolved by the
   * rendering package via `findCurrencyVisual(id)`. Cosmetic only — does
   * NOT modify the underlying monetary value.
   */
  readonly selectedCurrencyId: string;
  /**
   * P5d — WCAG 2.1 AA / 2.3.3: in-game reduced-motion override.
   * `'auto'` (default) follows the OS `prefers-reduced-motion` media query;
   * `'on'` / `'off'` force the value regardless of the OS setting. Consumed
   * by `useReducedMotion()`; P4's TreeView is not yet wired (R-P5d-2).
   */
  readonly reducedMotionOverride: 'auto' | 'on' | 'off';
  /**
   * P13-C — the selected UI locale (BCP-47 tag). Resolved by the
   * `@capitalist-tree/content` i18n table via `t(key, locale)`. Defaults to
   * `DEFAULT_LOCALE` ('en'); the `setLocale` mutator changes it. UI-only — NOT
   * part of the saved GameState (a locale switch re-renders, it doesn't mutate
   * simState). See `packages/content/src/i18n/index.ts`.
   */
  readonly locale: Locale;
  /**
   * P6d2 — the "while you were away" summary parked by the catch-up-on-load
   * trigger (`lib/persistence/offline-catch-up-trigger.ts`) when a stale save
   * is loaded and `runOfflineCatchUp` produced a non-zero-chunk summary. The
   * OfflineModal renders this; the player's Continue click clears it via
   * `clearPendingOfflineSummary`. `null` when no modal is shown.
   *
   * UI-only — NOT part of the saved GameState (the summary is a transient
   * report derived at load time; re-deriving it on the next load is cheap
   * and avoids persisting a potentially stale snapshot). Rule 6: this lives
   * on the `ui` slice, so parking / clearing it never touches `simState`'s
   * reference.
   */
  readonly pendingOfflineSummary: OfflineSummary | null;
  /**
   * P11 (W11 / RV5-F1): the Web Worker offline catch-up progress, or `null`
   * when no catch-up is running. `{completed, total}` is updated after each
   * chunk via `postMessage` from the worker so the UI can render a progress
   * bar (30-day absence ≈ 1800 chunks — without this the main thread froze
   * for minutes). `total=0` means the catch-up is zero-chunk (about to
   * complete). UI-only — NOT part of the saved GameState.
   */
  readonly catchUpProgress: { completed: number; total: number } | null;
  /**
   * GAP-36 (GDD §12 — endings): the objective id whose completion ending is
   * currently parked for the EndingScreen to render, or `null` when no ending
   * modal is shown. Set by `commitSimState` when an objective newly completes
   * (the previous simState's `eventState.objectives.completed` gains an id not
   * present before); cleared by `clearPendingEnding` (the modal's Continue).
   *
   * UI-only — NOT part of the saved GameState. On load the previous simState is
   * `null`, so already-completed objectives do NOT re-trigger the ending (the
   * player already saw it). Completion itself IS persisted
   * (`eventState.objectives.completed`, W8) — this field is only the transient
   * "surface it once" signal. Rule 6: lives on the `ui` slice, so parking /
   * clearing it never touches `simState`'s reference.
   */
  readonly pendingEnding: ObjectiveId | null;
  /**
   * W55 (Settings panel) — audio mute. `true` (default) = audio off. The
   * `useAudio` hook reads this (instead of its own local state) so the
   * Settings panel + any future audio consumer agree. Persisted to
   * localStorage (`ct-audio-muted`). UI-only — NOT part of the saved GameState.
   */
  readonly muted: boolean;
  /**
   * W55 (Settings panel) — the player's theme override. `'auto'` (default)
   * follows the sustainability-score-driven dynamic aesthetic (W51);
   * `'brutalist'` / `'neutral'` / `'floral'` force a specific tier. The
   * `useAestheticTheme` hook honors this when not `'auto'`. Persisted to
   * localStorage (`ct-theme`). UI-only — NOT part of the saved GameState.
   */
  readonly themeOverride: ThemeOverride;
  /**
   * W67 (GAP-28) — the player's cosmetic state: one selection per non-currency
   * category (ui / audio / tree / environment / …) + the set of owned cosmetic
   * ids. Currency selection lives in `selectedCurrencyId` (above) — it predates
   * the catalog + stays wired to the existing picker/renderer path. Pure data;
   * persisted to localStorage (`ct-cosmetic`) so selections survive reload.
   * UI-only — NOT part of the saved GameState (cosmetics are presentation,
   * never simulation; DR-3 / rule 6).
   */
  readonly cosmetic: CosmeticState;
  /**
   * Playtest fix — a map of notification `code` → wall-clock ms until which
   * re-emission of that code is suppressed (snoozed). When the player dismisses
   * a notification (✕) or clears all, the affected codes are snoozed for
   * `NOTIFICATION_SNOOZE_MS` so a level-triggered emitter (e.g. the per-tick
   * low-funds warning) doesn't re-add the row on the very next tick. The snooze
   * is time-bounded so a genuinely still-relevant condition resurfaces once it
   * expires (the cash vital in the header is always visible regardless). UI-
   * only — NOT part of the saved GameState. Entries are pruned lazily on read.
   */
  readonly snoozedCodes: Readonly<Record<string, number>>;
}

/**
 * Full Zustand store state. UI code subscribes to slices via selectors
 * (e.g. `useGameStore(s => s.ui.advancedView)`); the simulation-loop hook
 * reads + writes via `useGameStore.getState()`.
 */
export interface GameStoreState {
  // --- Reactive fields ---
  /** Latest engine snapshot. `null` until the loop boots. */
  readonly simState: GameState | null;
  /** Bounded recent-event log (last `PROVISIONAL_UI_MAX_EVENT_LOG` events). */
  readonly events: readonly SimulationEvent[];
  /** Loop lifecycle. */
  readonly engineStatus: EngineStatus;
  /** UI slice. UI mutators replace this reference; simState is untouched. */
  readonly ui: GameUiState;

  // --- Simulation mutators (replace simState via the engine) ---
  dispatch: (action: GameAction) => readonly SimulationEvent[];
  commitSimState: (state: GameState, events?: readonly SimulationEvent[]) => void;
  setEngineStatus: (status: EngineStatus) => void;

  // --- UI mutators (replace the `ui` slice; simState reference is unchanged) ---
  setAdvancedView: (enabled: boolean) => void;
  setSelectedTab: (tab: string) => void;
  setCurrencyCosmetic: (currencyId: string) => void;
  /** P13-C — set the UI locale (re-renders the UI in the chosen language). */
  setLocale: (locale: Locale) => void;
  /**
   * P5d — set the in-game reduced-motion override. `'auto'` follows the OS
   * `prefers-reduced-motion` setting; `'on'` / `'off'` force the value.
   */
  setReducedMotionOverride: (mode: 'auto' | 'on' | 'off') => void;
  /** W55 (Settings) — set the audio mute flag. UI mutator only (rule 6). */
  setMuted: (muted: boolean) => void;
  /** W55 (Settings) — set the theme override. UI mutator only (rule 6). */
  setTheme: (mode: ThemeOverride) => void;
  /**
   * W67 (GAP-28) — select a cosmetic for a category. For `currency`, delegates
   * to `setCurrencyCosmetic` (the existing wiring); for other categories, sets
   * `ui.cosmetic.selections[category]`. No-op if the cosmetic is locked (the
   * pure logic guards). UI mutator only — `simState` unchanged (rule 6).
   * Persisted to localStorage (`ct-cosmetic`).
   */
  selectCosmetic: (category: CosmeticCategory, id: string) => void;
  /** W67 (GAP-28) — grant ownership of a cosmetic (e.g. on achievement). */
  ownCosmetic: (id: string) => void;
  pushNotification: (n: Omit<UiNotification, 'id' | 'createdAtMs'>) => UiNotification;
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;
  /**
   * P6d2 — park an `OfflineSummary` produced by the catch-up-on-load trigger
   * so the OfflineModal can render it. UI mutator only — `simState` is
   * referentially unchanged (rule 6).
   */
  setPendingOfflineSummary: (summary: OfflineSummary) => void;
  /**
   * P6d2 — clear the parked offline summary (the OfflineModal's Continue
   * click). UI mutator only.
   */
  clearPendingOfflineSummary: () => void;
  /**
   * GAP-36 — clear the parked ending (the EndingScreen's Continue click). UI
   * mutator only; `simState` is referentially unchanged.
   */
  clearPendingEnding: () => void;
  /**
   * P11 (W11) — set the Web Worker catch-up progress (`null` = not running).
   * UI mutator only — drives the progress bar while the worker runs chunks.
   */
  setCatchUpProgress: (progress: { completed: number; total: number } | null) => void;

  // --- UI-only action dispatch (symmetric to `dispatch` for `UiAction`) ---
  applyUiAction: (action: UiAction) => void;
}

// ----------------------------------------------------------------------------
// Internal helpers (pure).
// ----------------------------------------------------------------------------

/**
 * Append `next` to `prev`, capping at `max` entries (FIFO). Pure — returns
 * a new array if `next` is non-empty, otherwise returns `prev` unchanged
 * (so Zustand's reference-equality check skips the re-render).
 */
function appendBounded<T>(
  prev: readonly T[],
  next: readonly T[],
  max: number,
): readonly T[] {
  if (next.length === 0) return prev;
  const combined = [...prev, ...next];
  if (combined.length <= max) return combined;
  return combined.slice(combined.length - max);
}

/**
 * Monotonic counter for UI notification ids + a fallback for environments
 * without `crypto.randomUUID`. P5a uses a simple incrementing counter — ids
 * only need to be unique within a session (they're not persisted).
 */
let _notificationCounter = 0;
function nextNotificationId(): string {
  _notificationCounter += 1;
  return `ui-notif-${_notificationCounter}`;
}

/**
 * Playtest fix — how long (wall-clock ms) a dismissed notification code is
 * suppressed before a still-relevant condition may resurface as a single
 * reminder. Long enough that "Dismiss all" feels like it worked (the row
 * doesn't bounce back on the next tick), short enough that a genuinely
 * persistent condition re-surfaces. The cash vital in the header is always
 * visible regardless, so snoozing the low-funds warning never hides the
 * underlying number.
 */
const NOTIFICATION_SNOOZE_MS = 60_000;

/** True when `code` is currently snoozed (its suppression window hasn't
 *  elapsed). Snooze entries are pruned lazily by the mutators that touch the
 *  `snoozedCodes` map. */
function isCodeSnoozed(
  snoozed: Readonly<Record<string, number>>,
  code: string,
  now: number,
): boolean {
  const until = snoozed[code];
  return typeof until === 'number' && until > now;
}

/** Return a new snooze map with expired entries dropped (the window has
 *  elapsed, so the code may re-emit). Keeps the map from growing unbounded. */
function pruneSnoozedCodes(
  snoozed: Readonly<Record<string, number>>,
  now: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [code, until] of Object.entries(snoozed)) {
    if (until > now) out[code] = until;
  }
  return out;
}

// ----------------------------------------------------------------------------
// Selectors (pure helpers — exported for ergonomic subscriptions).
//
// Usage:
//   const clock = useGameStore(selectClock);
//   const elapsed = useGameStore(s => s.simState?.clock.elapsedSeconds ?? 0);
//
// Returning a sub-slice from a selector means React only re-renders the
// consumer when that specific sub-slice's reference changes — so a panel
// subscribed to `selectPlayer` does NOT re-render when `economy` updates.
// For primitive fields, use the inline `s => s.simState?.clock.elapsedSeconds`
// form so React skips re-renders when the primitive value is unchanged.
// ----------------------------------------------------------------------------

export function selectClock(state: GameStoreState): GameState['clock'] | null {
  return state.simState?.clock ?? null;
}
export function selectPlayer(state: GameStoreState): GameState['player'] | null {
  return state.simState?.player ?? null;
}
export function selectOriginalTree(state: GameStoreState): GameState['originalTree'] | null {
  return state.simState?.originalTree ?? null;
}
export function selectEconomy(state: GameStoreState): GameState['economy'] | null {
  return state.simState?.economy ?? null;
}
export function selectWorld(state: GameStoreState): GameState['world'] | null {
  return state.simState?.world ?? null;
}
export function selectAdvancedView(state: GameStoreState): boolean {
  return state.ui.advancedView;
}
export function selectSelectedTab(state: GameStoreState): string {
  return state.ui.selectedTab;
}
export function selectNotifications(state: GameStoreState): readonly UiNotification[] {
  return state.ui.notifications;
}
export function selectSelectedCurrencyId(state: GameStoreState): string {
  return state.ui.selectedCurrencyId;
}
/**
 * P5d — read the in-game reduced-motion override. The `useReducedMotion`
 * hook combines this with the OS `prefers-reduced-motion` media query.
 */
export function selectReducedMotionOverride(
  state: GameStoreState,
): 'auto' | 'on' | 'off' {
  return state.ui.reducedMotionOverride;
}
/**
 * P6d2 — read the parked "while you were away" summary. The OfflineModal
 * subscribes to this; returns `null` when no modal should render.
 */
export function selectPendingOfflineSummary(state: GameStoreState): OfflineSummary | null {
  return state.ui.pendingOfflineSummary;
}
export function selectEngineStatus(state: GameStoreState): EngineStatus {
  return state.engineStatus;
}
export function selectEvents(state: GameStoreState): readonly SimulationEvent[] {
  return state.events;
}

/**
 * W51 — the sustainability score (0–10, integer) that drives the dynamic
 * aesthetic. Returns 5 (balanced) for the pristine initial state; `null`
 * before boot (simState null) so the hook + meter render the `:root` neutral
 * defaults. The selector returns a primitive integer, so components using it
 * only re-render when the score actually changes (not every tick).
 */
export function selectSustainabilityScore(state: GameStoreState): number | null {
  if (!state.simState) return null;
  return computeSustainabilityScore(state.simState);
}

// ----------------------------------------------------------------------------
// Initial state (used by `create` and by the test reset helper).
// ----------------------------------------------------------------------------

export function initialGameUiState(): GameUiState {
  return {
    advancedView: false,
    selectedTab: PROVISIONAL_UI_DEFAULT_TAB,
    notifications: [],
    selectedCurrencyId: PROVISIONAL_UI_DEFAULT_CURRENCY_VISUAL_ID,
    reducedMotionOverride: 'auto',
    locale: DEFAULT_LOCALE,
    pendingOfflineSummary: null,
    pendingEnding: null,
    catchUpProgress: null,
    muted: true,
    themeOverride: 'auto',
    cosmetic: defaultCosmeticState(),
    snoozedCodes: {},
  };
}

// ----------------------------------------------------------------------------
// Store implementation.
// ----------------------------------------------------------------------------

export const useGameStore = create<GameStoreState>((set, get) => ({
  // --- Reactive fields ---
  simState: null,
  events: [],
  engineStatus: 'idle',
  ui: initialGameUiState(),

  // --- Simulation mutators ---

  /**
   * Dispatch a GameAction through the engine (TDD §4.1). Returns the events
   * the engine emitted; they're also appended to the `events` ring buffer
   * for the UI's recent-event log.
   *
   * Purity: `engine.executeAction` deep-copies the input state and returns a
   * fresh reference (TDD §4.1, rule 2). The store replaces `simState` with
   * that fresh reference; the previous reference is never mutated. This is
   * the ONLY path by which UI-initiated actions modify `simState`.
   *
   * W44 (Finding 1): typed engine errors (e.g. `InsufficientFundsError`,
   * `UnknownMarketError`, `OriginalTreeNotTransferableError`) are caught
   * here + auto-converted to `pushNotification` calls — pre-W44 they
   * propagated to React + the ErrorBoundary, crashing the panel. Unknown
   * error classes (programming bugs) are still re-thrown so they surface as
   * unhandled rejections (caught by tests + error-monitoring). On a typed
   * error: the notification is pushed, `simState` is left unchanged
   * (`executeAction` threw before publishing), + `[]` is returned. This
   * makes the previously-unwired `safeDispatch` mapping live for ALL
   * dispatch paths (not just callers that opt into the wrapper).
   */
  dispatch: (action) => {
    const current = get().simState;
    if (!current) {
      // No state yet — the loop hasn't booted. Drop the action silently
      // rather than throwing (P5b's panels may dispatch on first paint
      // before the loop commits its first snapshot). The caller can check
      // `engineStatus === 'running'` before dispatching if it needs to gate.
      return [];
    }
    let result;
    try {
      result = engine.executeAction(current, action);
    } catch (err) {
      // W44 (Finding 1): typed engine error → actionable UI notification.
      // `errorToNotification` returns null for unknown error classes —
      // those are re-thrown (programming bugs must surface). On a typed
      // error: push the notification (the `ui` slice only — `simState`
      // is unchanged because `executeAction` threw before publishing),
      // then return `[]`.
      const payload = errorToNotification(err, current.clock.elapsedSeconds);
      if (payload === null) {
        throw err;
      }
      get().pushNotification(payload);
      return [];
    }
    // FIX: drain any CurrencyIssuanceRequest the action queued onto the
    // original tree, SYNCHRONOUSLY. EconomySystem (which drains the queue)
    // only runs inside engine.advance() — the rAF tick loop — never inside
    // executeAction, which is what dispatch just called. So without this, a
    // harvest dispatched while paused / between ticks would queue the
    // proceeds and then sit undrained until the next tick (or forever if
    // paused): leaves removed, stress added, but no cash credited and no
    // transaction logged. Draining here mirrors exactly what EconomySystem
    // does on advance() — same pure drainPendingIssuances +
    // deriveIssuancePolicy — so manual and automated harvests both credit
    // immediately and identically, and the transaction lands in the panel
    // right away.
    const pending = result.state.originalTree?.pendingIssuances;
    if (pending && pending.length > 0) {
      const drained = drainPendingIssuances(
        result.state,
        result.state.originalTree,
        result.state.metadata.saveId,
        result.state.clock.elapsedSeconds,
        { policy: deriveIssuancePolicy(result.state) },
      );
      result = { state: drained.state, events: [...result.events, ...drained.events] };
    }
    // W72: check New Game+ mode loss conditions SYNCHRONOUSLY after the action.
    // The EventSystem's checkModeLossConditions only runs inside engine.advance()
    // (the rAF tick loop), but by the time the next tick fires, the BiologySystem
    // has regrown leaves and the stewardship score may have recovered above the
    // mode's bounds. Checking here (right after the action, before any regrowth)
    // ensures the mode-failure notification fires when the player's action
    // actually pushed the score out of bounds — matching what they see on screen.
    const modeLossResult = checkModeLossConditions(result.state);
    if (modeLossResult.events.length > 0) {
      result = {
        state: modeLossResult.state,
        events: [...result.events, ...modeLossResult.events],
      };
    }

    set({
      simState: result.state,
      events: appendBounded(get().events, result.events, PROVISIONAL_UI_MAX_EVENT_LOG),
    });
    // P11 (W25): bridge significant SimulationEvents → UI notifications.
    const notes = simulationEventsToNotifications(result.events);
    for (const n of notes) {
      get().pushNotification(n);
    }
    // GAP-31 (DR-13): bridge high-signal events to local-only analytics + keep
    // the collector's sim-time stamp in sync. No-op until boot initializes it.
    setAnalyticsSimTime(result.state.clock.elapsedSeconds);
    recordSimEvents(result.events);
    return result.events;
  },

  /**
   * Publish a new `simState` snapshot from the simulation loop. Called by
   * `useSimulationLoop` after `engine.advance(...)`. Replaces `simState`
   * (and appends emitted events) — the previous `simState` reference is
   * never mutated.
   *
   * NOT for UI code — UI dispatches actions and the engine decides what
   * changes. Exposed on the store so the loop (which lives outside React)
   * can publish without coupling to the store's internals.
   */
  commitSimState: (state, events) => {
    // GAP-36: capture the previous simState BEFORE the swap so we can detect
    // newly-completed objectives (an id in `state.eventState.objectives.completed`
    // absent from `prev`). Only meaningful when prev is non-null — on the
    // initial load prev is null and `completed` is already populated, so we
    // must NOT treat that as new (else every reload re-fires every ending).
    const prev = get().simState;
    set({
      simState: state,
      events: appendBounded(get().events, events ?? [], PROVISIONAL_UI_MAX_EVENT_LOG),
    });
    // P11 (W25): bridge significant SimulationEvents → UI notifications.
    const notes = simulationEventsToNotifications(events ?? []);
    for (const n of notes) {
      get().pushNotification(n);
    }
    // GAP-31 (DR-13): bridge high-signal events to local-only analytics + keep
    // the collector's sim-time stamp in sync. No-op until boot initializes it.
    setAnalyticsSimTime(state.clock.elapsedSeconds);
    recordSimEvents(events ?? []);
    // GAP-31 Phase 2: emit a periodic sim-state snapshot (every sim-day) for
    // trend analysis. No-op until boot initializes the collector; the first
    // commit seeds the cadence without emitting.
    recordSimSummaryIfDue(state);
    // GAP-36: surface an ending when an objective newly completes. Don't
    // clobber an already-pending ending (if two complete in one tick, the
    // second stays recorded in `completed` + shows on the ObjectivesPanel).
    if (prev !== null && get().ui.pendingEnding === null) {
      const prevCompleted = new Set(prev.eventState.objectives.completed);
      const validIds = OBJECTIVE_IDS as readonly string[];
      for (const id of state.eventState.objectives.completed) {
        if (!prevCompleted.has(id) && validIds.includes(id)) {
          set((s) => ({ ui: { ...s.ui, pendingEnding: id as ObjectiveId } }));
          break;
        }
      }
    }
  },

  setEngineStatus: (status) => set({ engineStatus: status }),

  // --- UI mutators (NEVER mutate simState) ---
  //
  // Each mutator spreads `ui` to produce a new reference; `simState` is
  // untouched. Tests in `game-store.test.ts` prove the reference is
  // unchanged (TDD §16: "UI state must not be stored inside the biological
  // or economic simulation" — symmetric: UI mutations must not touch
  // simulation state).

  setAdvancedView: (enabled) =>
    set((s) => ({ ui: { ...s.ui, advancedView: enabled } })),

  setSelectedTab: (tab) =>
    set((s) => ({ ui: { ...s.ui, selectedTab: tab } })),

  setCurrencyCosmetic: (currencyId) => {
    writePref(UI_PREF_KEYS.currency, currencyId);
    set((s) => ({ ui: { ...s.ui, selectedCurrencyId: currencyId } }));
  },

  /** P13-C — set the UI locale. UI mutator only; `simState` unchanged (rule 6).
   *  W55: persisted to localStorage (`ct-locale`) so the pref survives reload. */
  setLocale: (locale) => {
    writePref(UI_PREF_KEYS.locale, locale);
    set((s) => ({ ui: { ...s.ui, locale } }));
  },

  /**
   * P5d — set the in-game reduced-motion override. `'auto'` follows the OS
   * `prefers-reduced-motion` setting via `matchMedia`; `'on'` / `'off'`
   * force the value. The `useReducedMotion()` hook reads this together with
   * the OS media query to compute the final boolean. UI mutator only —
   * `simState` is referentially unchanged (rule 6).
   * W55: persisted to localStorage (`ct-reduced-motion`) so the pref survives reload.
   */
  setReducedMotionOverride: (mode) => {
    writePref(UI_PREF_KEYS.reducedMotion, mode);
    set((s) => ({ ui: { ...s.ui, reducedMotionOverride: mode } }));
  },

  /** W55 (Settings) — set the audio mute flag + persist to localStorage. */
  setMuted: (muted) => {
    writePref(UI_PREF_KEYS.muted, muted ? '1' : '0');
    set((s) => ({ ui: { ...s.ui, muted } }));
  },

  /** W55 (Settings) — set the theme override + persist to localStorage. */
  setTheme: (mode) => {
    writePref(UI_PREF_KEYS.theme, mode);
    set((s) => ({ ui: { ...s.ui, themeOverride: mode } }));
  },

  /**
   * W67 (GAP-28) — select a cosmetic for a category. `currency` delegates to
   * `setCurrencyCosmetic` (existing wiring); other categories update
   * `ui.cosmetic.selections[category]` via the pure catalog logic (which
   * no-ops when the cosmetic is locked). Persisted to localStorage.
   */
  selectCosmetic: (category, id) => {
    if (category === 'currency') {
      // The catalog id (`cosmetic:currency-*`) resolves to the CurrencyVisual id
      // via the entry's `assets.currencyVisualId`; that is what setCurrencyCosmetic
      // + selectedCurrencyId store (the existing wiring predates the catalog).
      const def = getCosmeticById(id);
      const visualId = def?.assets.currencyVisualId;
      if (visualId) get().setCurrencyCosmetic(visualId);
      return;
    }
    const current = get().ui.cosmetic;
    const next = selectCosmeticInState(current, category, id);
    if (next === current) return; // no-op: locked or unknown — don't persist.
    writePref(UI_PREF_KEYS.cosmetic, JSON.stringify(next));
    set((s) => ({ ui: { ...s.ui, cosmetic: next } }));
  },

  /** W67 (GAP-28) — grant ownership of a cosmetic (idempotent). Persisted. */
  ownCosmetic: (id) => {
    const current = get().ui.cosmetic;
    const next = ownCosmeticInState(current, id);
    if (next === current) return; // already owned.
    writePref(UI_PREF_KEYS.cosmetic, JSON.stringify(next));
    set((s) => ({ ui: { ...s.ui, cosmetic: next } }));
  },

  pushNotification: (n) => {
    const now = Date.now();
    // Snooze: if this code was dismissed within its snooze window, drop the
    // re-emission — don't add or refresh the row. A still-relevant condition
    // resurfaces as a single reminder once the window expires. Return a
    // notif-shaped object (callers that read the return get a valid id; the
    // row is NOT persisted) so the type contract holds.
    if (isCodeSnoozed(get().ui.snoozedCodes, n.code, now)) {
      return { ...n, id: nextNotificationId(), createdAtMs: now };
    }
    // Dedup by `code`: if a notification with the same code is already
    // present, refresh it IN PLACE (update message/severity/at/createdAtMs,
    // keep the existing id so the row stays stable and a prior dismiss-by-id
    // still holds) instead of appending a duplicate. Collapses
    // level-triggered spam — e.g. the low-funds warning emitted every tick, or
    // the per-category unpaid-expense variants emitted in one billing tick —
    // to a single row per code. Paired with the snooze, dismiss-all actually
    // sticks instead of bouncing back next tick.
    const existing = get().ui.notifications;
    const idx = existing.findIndex((e) => e.code === n.code);
    let notif: UiNotification;
    if (idx >= 0) {
      notif = {
        ...existing[idx]!,
        severity: n.severity,
        message: n.message,
        at: n.at,
        createdAtMs: now,
      };
      const notifications = [...existing];
      notifications[idx] = notif;
      set((s) => ({ ui: { ...s.ui, notifications } }));
    } else {
      notif = { ...n, id: nextNotificationId(), createdAtMs: now };
      set((s) => ({
        ui: {
          ...s.ui,
          notifications: appendBounded(s.ui.notifications, [notif], PROVISIONAL_UI_MAX_NOTIFICATIONS),
        },
      }));
    }
    return notif;
  },

  dismissNotification: (id) => {
    const now = Date.now();
    set((s) => {
      const target = s.ui.notifications.find((n) => n.id === id);
      // Snooze the dismissed code (if found) so a level-triggered emitter
      // can't re-add the row next tick. Prune expired snooze entries while
      // we're rebuilding the map.
      const snoozedCodes = target
        ? { ...pruneSnoozedCodes(s.ui.snoozedCodes, now), [target.code]: now + NOTIFICATION_SNOOZE_MS }
        : pruneSnoozedCodes(s.ui.snoozedCodes, now);
      return {
        ui: {
          ...s.ui,
          notifications: s.ui.notifications.filter((n) => n.id !== id),
          snoozedCodes,
        },
      };
    });
  },

  clearNotifications: () => {
    const now = Date.now();
    set((s) => {
      // Snooze every code currently in the buffer so "Dismiss all" sticks —
      // a level-triggered emitter (e.g. the per-tick low-funds warning) can't
      // repopulate the row within the snooze window. Prune expired entries
      // while rebuilding the map.
      const snoozedCodes = pruneSnoozedCodes(s.ui.snoozedCodes, now);
      for (const n of s.ui.notifications) {
        snoozedCodes[n.code] = now + NOTIFICATION_SNOOZE_MS;
      }
      return { ui: { ...s.ui, notifications: [], snoozedCodes } };
    });
  },

  // --- P6d2: pending offline summary (UI mutators — never touch simState) ---

  setPendingOfflineSummary: (summary) =>
    set((s) => ({ ui: { ...s.ui, pendingOfflineSummary: summary } })),

  clearPendingOfflineSummary: () =>
    set((s) => ({ ui: { ...s.ui, pendingOfflineSummary: null } })),

  // --- GAP-36: pending ending (UI mutator — never touch simState) ---

  clearPendingEnding: () => set((s) => ({ ui: { ...s.ui, pendingEnding: null } })),

  // P11 (W11) — Web Worker catch-up progress (drives the progress bar).
  setCatchUpProgress: (progress) =>
    set((s) => ({ ui: { ...s.ui, catchUpProgress: progress } })),

  // --- UI-only action dispatch ---
  //
  // `applyUiAction` is the symmetric counterpart to `dispatch` for the
  // `UiAction` union (UI-only actions defined in `lib/actions.ts` that do
  // NOT route through the engine). P5a only ships one variant
  // (`set-currency-cosmetic`); P5b/P5c may add more (e.g. `set-tab`,
  // `toggle-panel`).
  applyUiAction: (action) => {
    switch (action.type) {
      case 'set-currency-cosmetic':
        get().setCurrencyCosmetic(action.payload.currencyId);
        return;
    }
    // Exhaustiveness guard: if a new UiAction variant is added without a
    // case above, TypeScript's switch-on-discriminant will fail to narrow
    // `action` to `never` here (because the new variant remains
    // unhandled), surfacing the missing case at compile time when the
    // union grows beyond a single variant. Runtime throw is a defensive
    // backstop.
    const unhandled: { type: string } = action as { type: string };
    throw new Error(`applyUiAction: unhandled UiAction variant "${unhandled.type}"`);
  },
}));

// Re-export the SetCurrencyCosmeticAction type so consumers can `import
// { setCurrencyCosmetic, type SetCurrencyCosmeticAction }` from one place.
export type { SetCurrencyCosmeticAction } from '../lib/actions';

// ----------------------------------------------------------------------------
// W55 — rehydrate persisted UI prefs (mute / locale / reduced-motion / theme)
// from localStorage into the store at boot. SSR-safe (no-op on server + when
// localStorage is empty / unavailable). Called once from the page root effect.
// ----------------------------------------------------------------------------

/**
 * Read the persisted UI prefs from localStorage + write them into the store.
 * No-op on SSR or when localStorage is unavailable / empty (the store's
 * `initialGameUiState` defaults stand). Safe to call multiple times — only
 * writes when a stored value is present + valid.
 */
export function rehydrateUiPrefs(): void {
  if (typeof window === 'undefined') return;
  const store = useGameStore.getState();
  // Mute: '0' = unmuted, anything else (including null) = muted (default true).
  const mutedPref = readPref(UI_PREF_KEYS.muted);
  if (mutedPref !== null) {
    store.setMuted(mutedPref !== '0');
  }
  // Locale: only accept a known supported locale.
  const localePref = readPref(UI_PREF_KEYS.locale);
  if (localePref === 'en' || localePref === 'zh-CN' || localePref === 'es') {
    store.setLocale(localePref);
  }
  // Reduced motion: only accept a known mode.
  const motionPref = readPref(UI_PREF_KEYS.reducedMotion);
  if (motionPref === 'auto' || motionPref === 'on' || motionPref === 'off') {
    store.setReducedMotionOverride(motionPref);
  }
  // Theme: only accept a known override.
  const themePref = readPref(UI_PREF_KEYS.theme);
  if (
    themePref === 'auto' ||
    themePref === 'brutalist' ||
    themePref === 'neutral' ||
    themePref === 'floral'
  ) {
    store.setTheme(themePref);
  }
  // Currency cosmetic (W67): only accept a known CurrencyVisual id, so a stale
  // or corrupted pref never sets an unknown currency.
  const currencyPref = readPref(UI_PREF_KEYS.currency);
  if (currencyPref && findCurrencyVisual(currencyPref)) {
    store.setCurrencyCosmetic(currencyPref);
  }
  // Cosmetic state (W67): selections + owned ids, persisted as JSON. Shape-
  // checked; malformed JSON is ignored (defaults stand).
  const cosmeticPref = readPref(UI_PREF_KEYS.cosmetic);
  if (cosmeticPref) {
    try {
      const parsed = JSON.parse(cosmeticPref) as CosmeticState;
      if (parsed && parsed.selections && Array.isArray(parsed.ownedCosmeticIds)) {
        useGameStore.setState((s) => ({ ui: { ...s.ui, cosmetic: parsed } }));
      }
    } catch {
      // Malformed JSON — ignore, keep defaults.
    }
  }
}

/**
 * Test-only helper: reset the store to its initial state (null simState,
 * empty events, default UI slice, idle engineStatus). Used by tests in
 * `game-store.test.ts` and `useSimulationLoop.test.ts` to start each test
 * from a clean slate. NOT for production code.
 *
 * Also resets the internal notification counter so test snapshots are
 * deterministic.
 */
export function __resetGameStoreForTests(): void {
  _notificationCounter = 0;
  useGameStore.setState({
    simState: null,
    events: [],
    engineStatus: 'idle',
    ui: initialGameUiState(),
  });
}

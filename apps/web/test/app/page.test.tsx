/**
 * Page-level tests for the NO-SCROLL TABBED SHELL (UI flow rework).
 *
 * The shell replaces the P5c simple/advanced-toggle layout with a fixed-height
 * flow: tree banner (always visible) + a 5-tab bar (Tree / Economy / Automation
 * / Progression / World) + a single internally-scrolling content region + a
 * status bar. These tests verify the new contract:
 *
 *   - The shell mounts (game-screen · tree-banner · tab-content · status-bar).
 *   - All 5 system tabs render; exactly one is `aria-selected` at a time.
 *   - The default tab (Economy) mounts its panels; other tabs' panels are absent
 *     (only the active tab's panels are in the document — no more hidden-behind-
 *     a-toggle wall).
 *   - Clicking a tab switches the mounted panels (Tree tab → biology/environment
 *     mount; economy panels unmount).
 *   - Save / Load / New Game are always in the status bar, regardless of tab.
 *   - NotificationsPanel container is always present; the panel is null by
 *     default + surfaces actionable notifications.
 *   - `simState` reference is untouched when switching tabs (rule 6 — tab state
 *     is local UI state, never writes simState).
 *
 * NOTE: this replaces the prior advanced-view-toggle suite. The toggle model is
 * superseded by the tab bar (the 15 advanced panels are now grouped into 5
 * always-accessible tabs), so the wiring under test changed. The `ui.advancedView`
 * store field + `AdvancedViewToggle` component remain in the codebase, unused.
 *
 * Mocks: `useSimulationLoop` stubbed (ready:true, no rAF/IDB); `createBrowserStorage`
 * → null (no IDB in happy-dom). State is published via `commitSimState`.
 */
// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { engine, DEFAULT_GAME_CONFIG } from '@capitalist-tree/simulation';
import type { GameState } from '@capitalist-tree/shared';
import {
  useGameStore,
  __resetGameStoreForTests,
} from '../../stores/game-store';

// Stub the simulation-loop hook — only `ready`/`accumulator`/callbacks matter.
vi.mock('../../hooks/useSimulationLoop', () => ({
  useSimulationLoop: () => ({
    ready: true,
    accumulator: 0,
    save: vi.fn(),
    load: vi.fn(),
    newGame: vi.fn(),
  }),
}));

// Stub storage so the page's `useMemo(() => createBrowserStorage(), [])` doesn't
// touch IndexedDB (happy-dom doesn't fully implement it).
vi.mock('../../lib/persistence', () => ({
  createBrowserStorage: () => null,
}));

import HomePage from '../../app/page';

// ----------------------------------------------------------------------------
// Helpers.
// ----------------------------------------------------------------------------

function freshState(overrides: Partial<GameState> = {}): GameState {
  return {
    ...engine.initialize({ ...DEFAULT_GAME_CONFIG, createdAt: 1_700_000_000_000 }),
    ...overrides,
  };
}

/** Publish a non-null simState via the store's commit path. */
function publish(state: GameState): void {
  useGameStore.getState().commitSimState(state, []);
}

// ----------------------------------------------------------------------------
// Tests.
// ----------------------------------------------------------------------------

describe('HomePage no-scroll tabbed shell (UI flow rework)', () => {
  beforeEach(() => __resetGameStoreForTests());
  afterEach(() => cleanup());

  it('mounts the shell — tree banner + tabs + content + status bar', () => {
    publish(freshState());
    const { getByTestId } = render(<HomePage />);
    expect(getByTestId('game-screen')).toBeInTheDocument();
    expect(getByTestId('tree-banner')).toBeInTheDocument();
    expect(getByTestId('tab-content')).toBeInTheDocument();
    expect(getByTestId('status-bar')).toBeInTheDocument();
  });

  it('always renders Save / Load / New Game in the status bar', () => {
    publish(freshState());
    const { getByTestId } = render(<HomePage />);
    expect(getByTestId('save-button')).toBeInTheDocument();
    expect(getByTestId('load-button')).toBeInTheDocument();
    expect(getByTestId('new-game-button')).toBeInTheDocument();
  });

  it('renders all 5 system tabs with exactly one selected (default: Economy)', () => {
    publish(freshState());
    const { getAllByRole, getByTestId } = render(<HomePage />);
    const tabs = getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    const selected = tabs.filter((t) => t.getAttribute('aria-selected') === 'true');
    expect(selected).toHaveLength(1);
    expect(getByTestId('tab-economy').getAttribute('aria-selected')).toBe('true');
  });

  it('the default (Economy) tab mounts its panels; tree-detail panels are absent', () => {
    publish(freshState());
    const { queryByTestId, getByTestId } = render(<HomePage />);
    expect(getByTestId('tab-economy').getAttribute('aria-selected')).toBe('true');
    // Economy panels are mounted:
    expect(queryByTestId('harvest-controls')).not.toBeNull();
    expect(queryByTestId('purchase-controls')).not.toBeNull();
    expect(queryByTestId('transactions-panel')).not.toBeNull();
    expect(queryByTestId('currency-cosmetic-picker')).not.toBeNull();
    // Tree-detail panels live on the Tree tab — not mounted by default:
    expect(queryByTestId('biology-panel')).toBeNull();
    expect(queryByTestId('environment-panel')).toBeNull();
  });

  it('clicking the Tree tab mounts biology + environment (and unmounts economy)', async () => {
    publish(freshState());
    const { getByTestId, queryByTestId } = render(<HomePage />);
    fireEvent.click(getByTestId('tab-tree'));
    await waitFor(() => {
      expect(getByTestId('tab-tree').getAttribute('aria-selected')).toBe('true');
      expect(getByTestId('tab-economy').getAttribute('aria-selected')).toBe('false');
    });
    expect(queryByTestId('biology-panel')).not.toBeNull();
    expect(queryByTestId('environment-panel')).not.toBeNull();
    // Switching tabs unmounts the prior tab's panels:
    expect(queryByTestId('harvest-controls')).toBeNull();
  });

  it('leaves the simState reference untouched when switching tabs (rule 6)', () => {
    publish(freshState());
    const before = useGameStore.getState().simState;
    const { getByTestId } = render(<HomePage />);
    fireEvent.click(getByTestId('tab-progression'));
    // Tab selection is local UI state — simState is never written.
    expect(useGameStore.getState().simState).toBe(before);
  });

  it('renders the NotificationsPanel container (panel null when no notifications)', () => {
    publish(freshState());
    const { getByTestId, queryByTestId } = render(<HomePage />);
    expect(getByTestId('notifications-panel-container')).toBeInTheDocument();
    expect(queryByTestId('notifications-panel')).toBeNull();
  });

  it('surfaces actionable notifications', async () => {
    publish(freshState());
    const { getByTestId, queryByTestId } = render(<HomePage />);
    useGameStore.getState().pushNotification({
      severity: 'warning',
      code: 'low-funds',
      message: 'Insufficient funds: needed $5.00, available $1.00.',
      at: 60,
    });
    await waitFor(() => {
      expect(queryByTestId('notifications-panel')).not.toBeNull();
    });
    expect(getByTestId('notifications-panel-count')).toHaveTextContent('1');
  });
});

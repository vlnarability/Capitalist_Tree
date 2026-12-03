'use client';

/**
 * Main game screen (P5b + P5c — GDD §13.1, §13.2 Simplified View, §13.3 Advanced View).
 *
 * Replaces P0's `use-engine-game`-driven page with the real game UI:
 *
 *   - **TreeView dominant** (P4d React wrapper around CanvasTreeRenderer). The
 *     tree is the central visual element per GDD §13.1 ("the original tree is
 *     the dominant visual element"). The surrounding environment reflects
 *     actual simulation conditions (weather particles, day/night, soil).
 *   - **Dashboard surrounds**: money, expenses, tree-condition, resources,
 *     weather, season + clock. Each is a small `Panel` whose body is the
 *     matching dashboard summary component (P5b).
 *   - **Speed controls** (pause + 1x/5x/15x/60x). Dispatched through the store
 *     via `setSpeed` / `pause` / `resume` (P5a action factories).
 *   - **Save / Load / New Game** buttons wired through `useSimulationLoop`
 *     (P5a hook). The hook owns the storage lifecycle; the buttons just call
 *     `loop.save() / loop.load() / loop.newGame(config)`.
 *   - **Advanced view toggle** (P5c — GDD §13.3). When `ui.advancedView` is
 *     true, a second row of Panels surfaces the BiologyPanel /
 *     EnvironmentPanel / HarvestControls / PurchaseControls /
 *     TransactionsPanel / CurrencyCosmeticPicker — the formulas + transactions
 *     + controls GDD §13.3 calls out. The toggle is the gateway: simplified
 *     view (GDD §13.2) by default; advanced view on demand.
 *
 * Architecture (10 Capitalist Tree rules):
 *   - Rule 6 (TDD §15.1, GDD §6.1): rendering / UI reads state, NEVER writes.
 *     The page reads slices of `simState` via narrow Zustand selectors and
 *     dispatches actions only through `useGameStore.getState().dispatch` —
 *     never mutates `simState` directly. The simulation-loop hook is the
 *     ONLY writer of `simState` outside of UI-initiated `dispatch`.
 *   - Rule 2 (purity): `buildTreeRenderData` / `buildEnvironmentRenderData`
 *     are pure mappers — they read `simState` slices and return fresh visual
 *     data snapshots. `useMemo` recomputes only when the input slices change.
 *   - TDD §16 selective UI updates: each Panel subscribes to its own slice
 *     via the dashboard component's narrow selectors. A `player.personalCash`
 *     change re-renders `MoneyDisplay` but NOT `WeatherDisplay`. The page
 *     itself subscribes only to the slices needed to build TreeView's props
 *     (`originalTree` + `world` + `clock`) + the `ui.advancedView` boolean
 *     that gates the advanced panels.
 *
 * Lifecycle:
 *   - Mount: `useSimulationLoop(config, storage)` boots — tries to load from
 *     IDB; on miss, calls `engine.initialize(config)`. Publishes via
 *     `useGameStore.getState().commitSimState(...)`. Sets `ready = true`.
 *   - Each sim step (rAF + accumulator): the hook calls `engine.advance`
 *     and publishes via `commitSimState`. Narrow selectors re-render only
 *     the affected Panels + the TreeView (whose `useMemo` deps changed).
 *   - Save button: `loop.save()` writes the current `simState` to IDB.
 *   - Load button: `loop.load()` re-reads from IDB and republishes.
 *   - New Game button: `loop.newGame(config)` boots a fresh `engine.initialize`
 *     and republishes.
 *   - Advanced view toggle: flips `ui.advancedView` (a UI-only slice —
 *     `simState` reference is untouched, rule 6). The page re-renders to
 *     mount / unmount the advanced Panels.
 */
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import {
  DEFAULT_GAME_CONFIG,
  estimateSustainableHarvest,
  SECONDS_PER_DAY,
  type BiologyContext,
  type TreeSpecies,
} from '@capitalist-tree/simulation';
import {
  buildTreeRenderData,
  buildEnvironmentRenderData,
  resolveCurrencyVisual,
  resolveEnvironmentSkin,
  getCosmeticById,
  type LeafHit,
} from '@capitalist-tree/rendering';
import { findSpeciesById } from '@capitalist-tree/content';
import type { GameConfig } from '@capitalist-tree/shared';
import { useSimulationLoop } from '../hooks/useSimulationLoop';
import { useAestheticTheme } from '../hooks/useAestheticTheme';
import { useCosmeticTheme } from '../hooks/useCosmeticTheme';
import { useGameStore, selectSustainabilityScore, rehydrateUiPrefs } from '../stores/game-store';
import { canopyDensityScale } from '../lib/aesthetic/geometry';
import { createBrowserStorage } from '../lib/persistence';
import { harvest } from '../lib/actions';
import { TreeView } from '../components/tree';
import { AestheticMeter } from '../components/dashboard/AestheticMeter';
import { Panel, Button, ClimatePicker, SettingsModal, type ClimatePickerSelection } from '../components/common';
import {
  MoneyDisplay,
  TreeConditionSummary,
  ExpensesSummary,
  ResourcesSummary,
  WeatherDisplay,
  SpeedControls,
  AdvancedViewToggle,
  NotificationsPanel,
  useTreeConditionTone,
} from '../components/dashboard';
import { BiologyPanel, EnvironmentPanel } from '../components/environment';
import {
  TransactionsPanel,
  HarvestControls,
  LaborControls,
  SeedControls,
  PurchaseControls,
  TradePanel,
  CurrencyCosmeticPicker,
} from '../components/economy';
import { AutomationPanel } from '../components/automation';
import { BusinessesPanel } from '../components/business';
import { ObjectivesPanel } from '../components/objectives';
import { ProgressionPanel } from '../components/progression';
import { EventsPanel } from '../components/events';
import { PolicyPanel } from '../components/policy';
import { OfflineModal, CatchUpProgressBar } from '../components/offline';
// GAP-31 Phase 3: dev-only observability panel (design §5). Gated on IS_DEV so
// it is never rendered in a production build.
import { AnalyticsPanel } from '../components/dev/AnalyticsPanel';
// GAP-28 Pack 1 (DR-3 cosmetic-only): particle flourishes overlay — leaf-fall
// on harvest, coin-shower on a large harvest, confetti on ending. Fixed,
// pointer-events-none, reduced-motion-gated. Pure cosmetic (no sim effect).
import { ParticleFlourishes } from '../components/cosmetics/ParticleFlourishes';
import { EndingScreen } from '../components/common/EndingScreen';
import { WelcomePanel } from '../components/common/WelcomePanel';

// ----------------------------------------------------------------------------
// Page component.
// ----------------------------------------------------------------------------

export default function HomePage(): ReactElement {
  // Stable-on-mount config + storage. The hook's contract says these should
  // be referentially stable across renders (the boot effect runs once).
  const config = useMemo<GameConfig>(
    () => ({ ...DEFAULT_GAME_CONFIG, createdAt: Date.now() }),
    [],
  );
  const storage = useMemo(() => createBrowserStorage(), []);

  // Drive the simulation loop. Returns `ready` (boot done), `accumulator`
  // (rAF remainder, sim seconds), and the Save/Load/NewGame callbacks.
  const loop = useSimulationLoop(config, storage);

  // W51 — drive the dynamic aesthetic (brutalist → neutral → floral) from the
  // sustainability score. Writes the --ct-* CSS vars + --ct-steward + font tier
  // onto <html>. Mount once at the page root; no-op during SSR / pre-boot.
  useAestheticTheme();
  // W67 (GAP-28) — apply the selected UI cosmetic theme (e.g. Woodland) by
  // stamping `data-cosmetic-theme` on <html>. Composes with useAestheticTheme
  // (a discrete attribute overlay; does not fight the score-driven --ct-* vars).
  useCosmeticTheme();

  // Narrow subscriptions: only the slices needed to build TreeView's props.
  // Each selector returns a sub-slice reference; Zustand re-renders this page
  // only when one of these slices is replaced (engine mutators always return
  // fresh references — rule 2 purity contract).
  //
  // We deliberately DON'T subscribe to `simState` as a whole — that would
  // re-render the page on every clock tick (TDD §16 selective UI updates).
  const treeState = useGameStore((s) => s.simState?.originalTree ?? null);
  const worldState = useGameStore((s) => s.simState?.world ?? null);
  const clockState = useGameStore((s) => s.simState?.clock ?? null);
  // W52 — the sustainability score drives the canopy density scale applied to
  // `treeRenderData` below (sparse at exploitation, full at sustainability).
  // Primitive int (null pre-boot) → re-renders only when the score changes.
  const aestheticScore = useGameStore(selectSustainabilityScore);
  // W67 (GAP-28) — the selected currency cosmetic flows to the renderer. The
  // picker sets `ui.selectedCurrencyId`; this resolves it to a CurrencyVisual
  // + passes it to <TreeView> so the engraved/gold/euro cosmetic actually
  // paints. Previously the production page omitted the `currency` prop, so the
  // selection never reached the renderer (only the dev sandbox wired it).
  const selectedCurrencyId = useGameStore((s) => s.ui.selectedCurrencyId);
  const currency = resolveCurrencyVisual(selectedCurrencyId);

  // W92 (Q4.1) — the selected environment cosmetic flows to the renderer. The
  // cosmetics panel sets `ui.cosmetic.selections.environment` (a cosmetic id
  // like `cosmetic:env-golden-hour`); this looks up the catalog entry, reads its
  // `environmentSkinId` asset, + resolves it to an `EnvironmentSkin` that
  // <TreeView> passes to the CanvasTreeRenderer (sky-palette mood overrides +
  // biome backdrop silhouette). Falls back to the default (Classic) when none
  // is selected or the id is unknown. Cosmetic-only — never reaches the sim.
  const selectedEnvCosmeticId = useGameStore(
    (s) => s.ui.cosmetic.selections.environment,
  );
  const environmentSkin = useMemo(() => {
    if (!selectedEnvCosmeticId) return resolveEnvironmentSkin(null);
    const entry = getCosmeticById(selectedEnvCosmeticId);
    return resolveEnvironmentSkin(entry?.assets.environmentSkinId);
  }, [selectedEnvCosmeticId]);

  // TreeView tint: derived from the tree's condition tier (Healthy/Stressed/
  // Critical/Dead). Reads `originalTree.alive` + `originalTree.stress` only.
  const treeTone = useTreeConditionTone();

  // P5c — GDD §13.3: the advanced-view toggle gates the BiologyPanel /
  // EnvironmentPanel / TransactionsPanel / HarvestControls /
  // PurchaseControls / CurrencyCosmeticPicker below. Subscribes narrowly
  // to a primitive boolean — Zustand's `useSyncExternalStore` bails out
  // when the value is unchanged, so an unrelated `simState` commit does
  // NOT re-render the page on this selector. (The other selectors above
  // do re-render the page on every step, but that's intentional — the
  // TreeView needs the fresh slice. The `advancedView` selector rides
  // along for free; the page re-renders + mounts/unmounts the advanced
  // Panels only when the boolean actually flips.)
  const advancedView = useGameStore((s) => s.ui.advancedView);

  // Build TreeRenderData + EnvironmentRenderData once per state change.
  // The mappers are pure (rule 2 + rule 6); `useMemo` re-runs only when the
  // input slices change reference (which the engine guarantees via deep-copy
  // + replace on every advance).
  //
  // W52 — the tree render data's `foliageDensity` is post-multiplied by
  // `canopyDensityScale(score)` so the drawn canopy lushness tracks the
  // stewardship score (sparse at exploitation, full at sustainability). The
  // scale never exceeds 1.0, so the canopy is never drawn fuller than the real
  // leaf-count density — it can only be thinned for mood. Pre-boot (score null)
  // defaults to no scaling. `buildTreeRenderData` returns a fresh object each
  // call, so the spread override does not mutate any cached snapshot.
  const treeRenderData = useMemo(() => {
    if (!treeState || !clockState) return null;
    const base = buildTreeRenderData(treeState, { season: clockState.season });
    const scale = aestheticScore == null ? 1 : canopyDensityScale(aestheticScore);
    const foliageDensity = Math.min(1, Math.max(0, base.foliageDensity * scale));
    return { ...base, foliageDensity };
  }, [treeState, clockState, aestheticScore]);

  const environmentRenderData = useMemo(() => {
    if (!worldState || !clockState) return null;
    return buildEnvironmentRenderData(worldState, clockState);
  }, [worldState, clockState]);

  // Click-to-harvest handler (GDD §5.4 Harvesting). The tree canvas is the
  // focal point of the game (GDD §16 rule 13) — making it clickable lets the
  // player harvest leaves directly from the tree instead of reaching for the
  // HarvestControls input. A click dispatches the sustainable per-day harvest
  // estimate (the same number HarvestControls shows as its recommendation);
  // the engine caps the actual harvest by available foliage AND the species'
  // `maximumHarvestFraction`, so a click on a defoliated or dead tree is a
  // safe no-op rather than an over-harvest. Returns a no-op when the tree is
  // not actionable (no sim state, dead tree, or estimate unavailable) so the
  // click never throws; TreeView stays interactive because the handler is
  // always defined once the page is past the loading gate.
  const dispatch = useGameStore((s) => s.dispatch);
  const onTreeClick = useCallback(
    (hit: LeafHit | null | undefined): void => {
      const tree = treeState;
      const clock = clockState;
      const world = worldState;
      if (!tree || !clock || !world || !tree.alive) return;
      // Per-leaf click targeting (P4d-leaf-targeting / GDD §5.4): the TreeView
      // hit-tests the canopy + reports what the pointer struck.
      //   - hit (LeafHit)  → the click landed on a drawn leaf → harvest exactly
      //                      one leaf (the targeted one). Precise per-leaf plucking.
      //   - undefined      → keyboard activation (Enter/Space) → no pointer
      //                      position, so harvest the sustainable batch so
      //                      keyboard users keep the same throughput as before.
      //   - null           → the click missed every leaf (trunk / sky / ground)
      //                      → no-op (the click "catches nothing").
      // The engine still caps to actual foliage + the species'
      // maximumHarvestFraction, so a click never over-harvests. Batch harvests
      // also remain available via the HarvestControls panel.
      if (hit === null) return; // miss — no leaf to pluck.
      if (hit) {
        // Precise click on a leaf → harvest exactly one.
        dispatch(harvest(tree.id, 1));
        return;
      }
      // Keyboard activation → harvest the sustainable batch (max 1 so a young
      // or winter tree still gives feedback).
      const species: TreeSpecies | undefined = findSpeciesById(tree.speciesId);
      if (!species) {
        dispatch(harvest(tree.id, 1));
        return;
      }
      const ctx: BiologyContext = {
        now: clock.elapsedSeconds,
        stepSeconds: SECONDS_PER_DAY,
        stepDays: 1,
        season: clock.season,
        timeOfDay: clock.timeOfDay,
        species,
        environment: world.environment,
      };
      const estimate = estimateSustainableHarvest(tree, ctx);
      dispatch(harvest(tree.id, Math.max(1, estimate.leavesPerDay)));
    },
    [treeState, clockState, worldState, dispatch],
  );

  // GAP-17 (DR-11) Phase 4: the New Game button opens the climate + species
  // picker modal instead of booting the default config directly. The player
  // picks a Köppen zone + a native species (+ optional highland elevation),
  // and `onPickerSubmit` routes the selection through `loop.newGame`.
  const [pickerOpen, setPickerOpen] = useState(false);
  // GAP-31 Phase 3: the analytics observability panel toggle. Dev-only — the
  // toggle button + panel are not rendered in production builds.
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  // W55 — Settings panel: rehydrate persisted UI prefs (mute / locale /
  // reduced-motion / theme) from localStorage once on mount, + gate the
  // SettingsModal open state.
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    rehydrateUiPrefs();
  }, []);

  const onNewGame = useCallback(() => {
    setPickerOpen(true);
  }, []);

  // Start the game with the picker's selection (climateId + speciesId +
  // elevationM), stamped with the current wall-clock (the spec-allowed single
  // read at game-creation time — TDD §18.1).
  const onPickerSubmit = useCallback(
    (selection: ClimatePickerSelection) => {
      setPickerOpen(false);
      loop.newGame({
        ...DEFAULT_GAME_CONFIG,
        climateId: selection.climateId,
        speciesId: selection.speciesId,
        elevationM: selection.elevationM,
        createdAt: Date.now(),
      });
    },
    [loop],
  );

  // Loading state — boot hasn't published a non-null `simState` yet.
  if (!loop.ready || !treeRenderData || !environmentRenderData) {
    return (
      <main className="mx-auto max-w-7xl p-6">
        <Header onOpenSettings={() => setSettingsOpen(true)} />
        <p className="mt-12 text-center text-sm text-slate-500" data-testid="booting">
          Booting engine…
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6" data-testid="game-screen">
      <Header onOpenSettings={() => setSettingsOpen(true)} />

      {/* P5d — GDD §13.5 Notifications. Floating top-right toast panel.
          The panel returns `null` when there are no actionable
          notifications to show, so this container collapses to nothing
          (no reserved space, no empty UI). ARIA `role="region"` on the
          panel + `role="alert"`/`"status"` per item — keyboard users tab
          through the dismiss buttons; the panel respects
          `prefers-reduced-motion` via `useReducedMotion()` inside. */}
      <div
        className="pointer-events-none fixed right-4 top-4 z-50 w-[min(22rem,calc(100vw-2rem))]"
        data-testid="notifications-panel-container"
      >
        {/* Re-enable pointer events on the panel itself so the buttons
            are clickable; the wrapper stays `pointer-events-none` so
            empty space doesn't intercept clicks meant for the tree. */}
        <div className="pointer-events-auto">
          <NotificationsPanel />
        </div>
      </div>

      {/* P6d2 — GDD §4.2 / TDD §14.4: "While You Were Away" modal. Renders
          only when the catch-up-on-load trigger parked an OfflineSummary on
          the UI slice (a stale save was loaded and runOfflineCatchUp produced
          a non-zero-chunk summary). The modal reads
          `ui.pendingOfflineSummary` and clears it on Continue — it never
          runs simulation logic (the catch-up already ran at load). Returns
          null when no summary is parked, so this mount is a no-op most of
          the time. */}
      <OfflineModal />
      {/* GAP-17 (DR-11) Phase 4: the climate + species picker, opened from the
          New Game button. Returns null when `pickerOpen` is false, so this
          mount is a no-op most of the time. */}
      <ClimatePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSubmit={onPickerSubmit}
      />
      {/* GAP-36 (GDD §12 endings): celebratory modal surfaced when an objective
          newly completes. Renders null when no ending is parked, so this mount
          is a no-op most of the time. */}
      <EndingScreen />
      {/* GAP-33 (first-time tutorial): one-time "Getting Started" orientation,
          dismissed persists to localStorage. Renders null once dismissed. */}
      <WelcomePanel />
      {/* W55 (Settings panel) — centralized UI prefs (mute / locale /
          reduced-motion / theme). Controlled modal opened from the Header
          gear button. Returns null when `settingsOpen` is false. */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      {/* P11 (W11): progress bar for the Web Worker offline catch-up. Renders
          null when no catch-up is running, so this mount is a no-op most of
          the time. Shows while the worker runs chunks, then the OfflineModal
          renders the summary. */}
      <CatchUpProgressBar />

      {/* Top row: speed + save/load controls + the advanced-view toggle.
          Always visible — the player should be able to pause / save /
          switch views without scrolling. */}
      <Panel
        title="Simulation"
        icon="⏱"
        hint="1 real s = 1 sim min"
        className="mb-4"
      >
        <SpeedControls accumulator={loop.accumulator} />
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dotted border-ink/25 pt-3">
          <Button onClick={() => void loop.save()} data-testid="save-button">
            💾 Save
          </Button>
          <Button onClick={() => void loop.load()} data-testid="load-button">
            📂 Load
          </Button>
          <Button onClick={onNewGame} data-testid="new-game-button">
            🌱 New Game
          </Button>
          {/* P5c: the advanced-view toggle lives in the Simulation panel so
              the player can flip between simplified (GDD §13.2) and
              advanced (GDD §13.3) without losing the speed / save controls. */}
          <div className="ml-auto">
            <AdvancedViewToggle />
          </div>
        </div>
      </Panel>

      {/* Main grid: TreeView dominant center; surrounds on the sides.
          Layout collapses to a single column on narrow screens. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left column: money + expenses + resources. */}
        <aside className="flex flex-col gap-4 lg:col-span-3">
          <Panel title="Money" icon="💰" tone="emerald">
            <MoneyDisplay />
          </Panel>
          <Panel title="Expenses" icon="🏠" tone="amber">
            <ExpensesSummary />
          </Panel>
          <Panel title="Resources" icon="💧">
            <ResourcesSummary />
          </Panel>
        </aside>

        {/* Center column: the tree (dominant). */}
        <section className="lg:col-span-6">
          <Panel
            title="The Original Tree"
            icon="🌳"
            tone={treeTone ?? 'slate'}
            hint="P4 procedural renderer"
          >
            {/* W48 (field journal): parchment frame around the canvas. The
                renderer draws its own sky; this is just the matting. */}
            <div className="rounded-sm overflow-hidden border border-ink/25 bg-parchment-3/30">
              <TreeView
                tree={treeRenderData}
                environment={environmentRenderData}
                currency={currency}
                environmentSkin={environmentSkin}
                className="block w-full"
                onHarvest={onTreeClick}
              />
            </div>
            <div className="mt-3">
              <TreeConditionSummary />
            </div>
          </Panel>
        </section>

        {/* Right column: weather + clock. */}
        <aside className="flex flex-col gap-4 lg:col-span-3">
          <Panel title="Weather" icon="🌤">
            <WeatherDisplay />
          </Panel>
        </aside>
      </div>

      {/* P5c — GDD §13.3 Advanced View. Rendered only when the player flips
          `ui.advancedView` to true. The panels themselves subscribe narrowly
          to their own slices (BiologyPanel reads `originalTree` +
          `world.environment` + `clock`; PurchaseControls reads `economy.markets`
          + `player.personalCash`; etc.) so mounting them doesn't add per-step
          re-renders to the page — each panel re-renders independently when its
          slice changes.

          Layout: a responsive 1/2/3-column grid so the panel count stays
          readable across viewport widths (single column on phones, two on
          tablets, three on desktops). The order is intentional — biology
          + environment lead (the player's primary advanced view into the
          tree), then the harvest + market controls (the player's levers),
          then the currency picker (cosmetic) + transactions (history). */}
      {advancedView ? (
        <div
          className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3"
          data-testid="advanced-view"
        >
          <Panel
            title="Biology"
            icon="🧬"
            tone="emerald"
            hint="GDD §13.3 / §5"
          >
            <BiologyPanel />
          </Panel>
          <Panel title="Environment" icon="🌍" hint="GDD §13.3">
            <EnvironmentPanel />
          </Panel>
          <Panel title="Harvest" icon="🍃" tone="emerald" hint="GDD §5.4">
            <HarvestControls />
          </Panel>
          <Panel title="Labor" icon="🛠" tone="amber" hint="P12-D · second income">
            <LaborControls />
          </Panel>
          <Panel title="Genetic Legacy" icon="🌰" tone="amber" hint="GDD §11.2">
            <SeedControls />
          </Panel>
          <Panel title="Markets" icon="🛒" hint="GDD §8.5">
            <PurchaseControls />
          </Panel>
          <Panel
            title="International Trade"
            icon="🚢"
            tone="sky"
            hint="GDD §15 · GAP-24"
          >
            <TradePanel />
          </Panel>
          <Panel title="Transactions" icon="📒" hint="Recent">
            <TransactionsPanel />
          </Panel>
          <Panel title="Currency" icon="💵" hint="Cosmetic only">
            <CurrencyCosmeticPicker />
          </Panel>
          {/* P6d1 — GDD §9 / TDD §12: equipment shop + active automations +
              policy configurator. The panel reads state and dispatches
              purchase-equipment / enable-automation / disable-automation /
              set-automation-policy — it never runs automation logic directly
              (the AutomationSystem owns evaluation + execution). */}
          <Panel title="Automation" icon="🤖" hint="GDD §9 / TDD §12">
            <AutomationPanel />
          </Panel>
          {/* P11-E (Phase 3 game-loop gap): bridges the previously-unreachable
              purchase-business / operate-business / sell-business GameActions
              to the UI. Pre-P11-E Phase 3 "Expansion" was entirely unwired. */}
          <Panel title="Businesses" icon="🏭" hint="GDD §8 / Phase 3">
            <BusinessesPanel />
          </Panel>
          {/* DR-8 (GDD §12 endings): the six long-term objectives were
              evaluated + persisted (W8) but had no UI surface. This panel
              shows each objective's progress + completion status. */}
          <Panel title="Objectives" icon="🎯" hint="GDD §12 / Endings">
            <ObjectivesPanel />
          </Panel>
          {/* P11-E (Phase 5 game-loop gap): bridges unlock-research /
              activate-trait / deactivate-trait / prestige-reset to the UI. */}
          <Panel title="Progression" icon="🧬" hint="GDD §11 / Phase 5">
            <ProgressionPanel />
          </Panel>
          {/* P11-E (Phase 6 game-loop gap): bridges schedule-event /
              cancel-event / trigger-event / resolve-event to the UI. */}
          <Panel title="Events" icon="🌦️" hint="GDD §10 / Phase 6">
            <EventsPanel />
          </Panel>
          {/* P11-E (Phase 6 cont.): bridges set-government-policy /
              set-monetary-policy to the UI. */}
          <Panel title="Policy" icon="🏛️" hint="GDD §404 / Phase 6">
            <PolicyPanel />
          </Panel>
        </div>
      ) : null}
      {/* GAP-28 Pack 1 (DR-3 cosmetic-only): particle flourishes overlay.
          Fixed full-screen canvas, pointer-events-none, z-[55] (above the tree
          + panels, below the dev analytics panel). Reduced-motion-gated inside.
          No-op until a harvest / ending fires; never affects the sim. */}
      <ParticleFlourishes />
      {/* GAP-31 Phase 3: dev-only analytics observability panel (design §5).
          The toggle button + panel are NOT rendered in production builds —
          `process.env.NODE_ENV` is inlined at build time, so this branch is
          tree-shaken out of a production bundle. */}
      {process.env.NODE_ENV !== 'production' ? (
        <>
          <button
            type="button"
            onClick={() => setAnalyticsOpen(true)}
            className="fixed bottom-4 left-4 z-40 rounded-sm border border-ink/40 bg-parchment-2/90 px-3 py-2 text-xs text-ink-2 shadow-lg transition-colors hover:bg-parchment-3"
            aria-label="Open analytics observability panel"
            data-testid="analytics-toggle"
          >
            📊
          </button>
          <AnalyticsPanel open={analyticsOpen} onClose={() => setAnalyticsOpen(false)} />
        </>
      ) : null}
    </main>
  );
}

// ----------------------------------------------------------------------------
// Header (small, presentational — extracted for clarity).
// ----------------------------------------------------------------------------

function Header({ onOpenSettings }: { readonly onOpenSettings: () => void }): ReactElement {
  return (
    <header className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-double border-ink/40 pb-3">
      <div>
        <h1 className="text-2xl font-serif italic tracking-tight text-ink">
          The Capitalist Tree
        </h1>
        <p className="text-xs font-serif text-ink-soft smallcaps">
          a field journal of speculative botany
        </p>
      </div>
      <div className="flex items-center gap-2">
        <AestheticMeter />
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          data-testid="settings-button"
          className="rounded border border-ink/25 bg-parchment px-2 py-1 text-sm text-ink transition-colors hover:bg-parchment-2 focus:border-brass focus:outline-none focus-visible:ring-2 focus-visible:ring-brass/50"
        >
          ⚙
        </button>
      </div>
    </header>
  );
}

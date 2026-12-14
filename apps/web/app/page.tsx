'use client';

/**
 * Main game screen — NO-SCROLL FIELD-NOTEBOOK SHELL (UI flow rework).
 *
 * Replaces the P5c simple/advanced-toggle layout with a single fixed-height
 * shell styled as a naturalist's field journal — it flows screen-to-screen
 * without page scrolling:
 *
 *   ┌──────────────────────────────────────────────────────┐
 *   │ Header — title · cash/day vitals · aesthetic meter ⚙ │
 *   ├──────────────────────────────────────────────────────┤
 *   │ TREE PLATE — the live TreeView, framed + captioned     │  ← on every page
 *   ├──────────────────────┬───────────────────────┬────────┤
 *   │ INDEX (left leaf)    │ active system panels  │ divider│
 *   │  01 Tree    Healthy  │  (the only region that │  tabs  │
 *   │  02 Economy $1,240   │   scrolls — internally)│ fore-  │
 *   │ 03 Auto    2 on      │                        │ edge   │
 *   │ 04 Prog    2/6       │                        │        │
 *   │ 05 World   Autumn    │                        │        │
 *   ├──────────────────────┴───────────────────────┴────────┤
 *   │ STATUS BAR — speed ▶1×/5×/15×/60× · Save/Load/New     │
 *   └──────────────────────────────────────────────────────┘
 *
 * Why this replaces the simple/advanced toggle: the advanced view dumped 15
 * panels into one long scrolling grid (GDD §13.3), so most of the game was
 * hidden behind a toggle + a wall of scroll. The notebook groups those 15
 * panels into 5 systems (Tree / Economy / Automation / Progression / World);
 * the left leaf is a numbered INDEX with a one-line status per system, the
 * right leaf is the active system's panels, and divider tabs on the fore-edge
 * give a parallel quick-switch. Every system is one click away, the tree is
 * pinned on top as a captioned plate, and the page itself never scrolls — only
 * the right leaf's body scrolls, internally, when a system is denser than the
 * viewport. The `ui.advancedView` store field + the `AdvancedViewToggle`
 * component remain in the codebase (unchanged) but are no longer rendered.
 *
 * Architecture (10 Capitalist Tree rules):
 *   - Rule 6 (rendering / UI reads state, NEVER writes): the page reads narrow
 *     Zustand slices + dispatches only through `useGameStore.getState().dispatch`.
 *     The page selection is a local `useState` (UI-only — `simState` untouched).
 *   - Rule 2 (purity): `buildTreeRenderData` / `buildEnvironmentRenderData` are
 *     pure mappers; `useMemo` recomputes only when the input slices change.
 *   - TDD §16 selective updates: the page subscribes to the slices needed to
 *     build TreeView's props (`originalTree` + `world` + `clock`) + the
 *     primitive cash/day/automation/objectives reads for the index + vital
 *     strip. Each Panel subscribes to its own slice.
 *
 * Lifecycle: `useSimulationLoop(config, storage)` boots (IDB load →
 * `engine.initialize` on miss) + publishes via `commitSimState`. Each sim step
 * re-publishes; narrow selectors re-render only affected Panels + TreeView.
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
import { formatMoneyFromStr } from '../lib/format/money';
import { labelForTree } from '../lib/format/tree';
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
  NotificationsPanel,
  TreeThreatBanner,
  useTreeConditionTone,
} from '../components/dashboard';
import { BiologyPanel, EnvironmentPanel } from '../components/environment';
import {
  TransactionsPanel,
  HarvestControls,
  LaborControls,
  SeedControls,
  ReforestControls,
  ClearCutControls,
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
import { RegionMap } from '../components/world/RegionMap';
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
import { TutorialPointer } from '../components/common/TutorialPointer';

// ----------------------------------------------------------------------------
// Tab system — one tab per "important system" (groups the 15 advanced panels).
// The tree is NOT a tab target — it is pinned as the always-visible banner; the
// Tree tab holds the tree's details + health (condition / biology / environment).
//
// W71 (playtest 5): each tab now has SUBTABS — expandable subindices that show
// the panels within that system. The Index on the left is the only navigation;
// the right-side divider tabs have been removed (they were a duplicate).
// ----------------------------------------------------------------------------
const TABS = [
  { id: 'tree', n: '01', label: 'Tree' },
  { id: 'economy', n: '02', label: 'Economy' },
  { id: 'automation', n: '03', label: 'Automation' },
  { id: 'progression', n: '04', label: 'Progression' },
  { id: 'world', n: '05', label: 'World' },
] as const;
type TabId = (typeof TABS)[number]['id'];

// W71: subtabs for each system — the panels within each tab. Clicking a subtab
// scrolls the panel into view (the panel grid is the only scroll region).
const SUBTABS: Record<TabId, readonly { id: string; label: string }[]> = {
  tree: [
    { id: 'condition', label: 'Condition' },
    { id: 'biology', label: 'Biology' },
    { id: 'environment', label: 'Environment' },
  ],
  economy: [
    { id: 'money', label: 'Money' },
    { id: 'expenses', label: 'Expenses' },
    { id: 'harvest', label: 'Harvest' },
    { id: 'labor', label: 'Labor' },
    { id: 'reforest', label: 'Reforest' },
    { id: 'clearcut', label: 'Clear-Cut' },
    { id: 'markets', label: 'Markets' },
    { id: 'trade', label: 'Trade' },
  ],
  automation: [
    { id: 'irrigation', label: 'Irrigation' },
    { id: 'fertilization', label: 'Fertilization' },
    { id: 'harvesting', label: 'Harvesting' },
    { id: 'monitoring', label: 'Monitoring' },
    { id: 'energy', label: 'Energy' },
    { id: 'businesses', label: 'Businesses' },
  ],
  progression: [
    { id: 'objectives', label: 'Objectives' },
    { id: 'research', label: 'Research' },
    { id: 'traits', label: 'Traits' },
    { id: 'prestige', label: 'Prestige' },
  ],
  world: [
    { id: 'regionmap', label: 'World Map' },
    { id: 'weather', label: 'Weather' },
    { id: 'resources', label: 'Resources' },
    { id: 'events', label: 'Events' },
    { id: 'policy', label: 'Policy' },
  ],
};

export default function HomePage(): ReactElement {
  // Stable-on-mount config + storage (the boot effect runs once).
  const config = useMemo<GameConfig>(
    () => ({ ...DEFAULT_GAME_CONFIG, createdAt: Date.now() }),
    [],
  );
  const storage = useMemo(() => createBrowserStorage(), []);

  // Drive the simulation loop. `ready` (boot done), `accumulator` (rAF
  // remainder), + Save/Load/NewGame callbacks.
  const loop = useSimulationLoop(config, storage);

  // W51 — drive the dynamic aesthetic (brutalist → neutral → floral) from the
  // sustainability score. Stamps --ct-* vars + font tier on <html>.
  useAestheticTheme();
  // W67 (GAP-28) — apply the selected UI cosmetic theme (composes with the
  // score-driven tier).
  useCosmeticTheme();

  // Narrow subscriptions: only the slices needed to build TreeView's props.
  const treeState = useGameStore((s) => s.simState?.originalTree ?? null);
  const worldState = useGameStore((s) => s.simState?.world ?? null);
  const clockState = useGameStore((s) => s.simState?.clock ?? null);
  const aestheticScore = useGameStore(selectSustainabilityScore);
  const selectedCurrencyId = useGameStore((s) => s.ui.selectedCurrencyId);
  const currency = resolveCurrencyVisual(selectedCurrencyId);
  const selectedEnvCosmeticId = useGameStore(
    (s) => s.ui.cosmetic.selections.environment,
  );
  const environmentSkin = useMemo(() => {
    if (!selectedEnvCosmeticId) return resolveEnvironmentSkin(null);
    const entry = getCosmeticById(selectedEnvCosmeticId);
    return resolveEnvironmentSkin(entry?.assets.environmentSkinId);
  }, [selectedEnvCosmeticId]);

  // TreeView tint from the tree's condition tier (Healthy/Stressed/Critical).
  const treeTone = useTreeConditionTone();

  // Always-visible vital strip: cash + day. Primitive selectors (string / int)
  // → React re-renders the header only when these change. The page already
  // re-renders each step (TreeView deps), so these ride along for free.
  const cashStr = useGameStore((s) => s.simState?.player.personalCash ?? '0');
  const day = useGameStore((s) => s.simState?.clock?.day ?? 0);
  // Index one-line statuses — primitive reads so the left leaf updates without
  // re-rendering the whole page. `automation` may be an array or a record, so
  // count defensively; `eventState.objectives.completed` is a string[] (W8).
  const automationCount = useGameStore((s) => {
    const a = s.simState?.automation;
    if (!a) return 0;
    return Array.isArray(a) ? a.length : Object.keys(a).length;
  });
  const objectivesDone = useGameStore(
    (s) => s.simState?.eventState.objectives.completed?.length ?? 0,
  );

  // Active tab — local UI state (rule 6: UI-only, simState untouched).
  const [activeTab, setActiveTab] = useState<TabId>('economy');
  // W71: which tabs have their subindices expanded in the Index. The active
  // tab is always expanded; inactive tabs can be expanded by clicking.
  const [expandedTabs, setExpandedTabs] = useState<Set<TabId>>(new Set(['economy']));
  // Climate/species picker (New Game), dev analytics, settings.
  const [pickerOpen, setPickerOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Transient "Saved" toast — shown for ~2s after a successful Save. The
  // save() promise resolves with `{ ok }` so the toast fires ONLY on success
  // (failures are already surfaced as critical notifications).
  const [saveToast, setSaveToast] = useState(false);
  // W69 (playtest 3): transient hint shown when the player clicks a leaf on
  // the tree canvas. Pre-fix the click was a silent no-op — the player got
  // zero feedback that canvas-click harvesting was removed. The hint points
  // them to the Harvest panel on the Economy tab.
  const [harvestHint, setHarvestHint] = useState(false);
  useEffect(() => {
    rehydrateUiPrefs();
  }, []);
  useEffect(() => {
    if (!saveToast) return;
    const t = setTimeout(() => setSaveToast(false), 2500);
    return () => clearTimeout(t);
  }, [saveToast]);
  useEffect(() => {
    if (!harvestHint) return;
    const t = setTimeout(() => setHarvestHint(false), 3000);
    return () => clearTimeout(t);
  }, [harvestHint]);

  // Build TreeRenderData + EnvironmentRenderData once per state change. W52 —
  // the canopy density is post-multiplied by `canopyDensityScale(score)` so the
  // drawn lushness tracks stewardship (sparse at exploitation, full at
  // sustainability); never exceeds 1.0.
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

  // Click-to-harvest (GDD §5.4). The banner tree is the focal click target:
  //   - hit (LeafHit)  → REMOVED: pre-fix a leaf click silently harvested
  //     exactly 1 leaf with no confirmation, no toast, no inline feedback —
  //     the player couldn't tell anything happened (the cash ticked up but
  //     the UX was silent + the canopy shrank by 1 with no explanation).
  //     Playtest feedback: "either add a confirmation tooltip or remove the
  //     click-to-harvest behavior entirely." Removed: a leaf click is now a
  //     no-op. Use the Harvest panel (Economy tab) to choose an amount.
  //   - undefined      → keyboard activation (Enter/Space on the focused
  //     canvas) → harvest the sustainable batch. This is an intentional,
  //     accessible action (the canvas is role="button" + tabIndex=0), so it
  //     stays.
  //   - null           → miss (trunk/sky/ground) → no-op.
  // The engine caps to actual foliage + the species' maximumHarvestFraction.
  const dispatch = useGameStore((s) => s.dispatch);
  const onTreeClick = useCallback(
    (hit: LeafHit | null | undefined): void => {
      const tree = treeState;
      const clock = clockState;
      const world = worldState;
      if (!tree || !clock || !world || !tree.alive) return;
      if (hit === null) return; // miss
      if (hit) {
        // Leaf click — no-op (see comment above). The Harvest panel is the
        // intentional harvest UI; clicking the canvas no longer silently
        // plucks a leaf. W69 (playtest 3): fire the harvest hint toast so
        // the player gets feedback that the click was registered + knows
        // where to go to harvest.
        setHarvestHint(true);
        return;
      }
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

  const onNewGame = useCallback(() => {
    setPickerOpen(true);
  }, []);

  const onPickerSubmit = useCallback(
    (selection: ClimatePickerSelection) => {
      setPickerOpen(false);
      loop.newGame({
        ...DEFAULT_GAME_CONFIG,
        climateId: selection.climateId,
        speciesId: selection.speciesId,
        elevationM: selection.elevationM,
        gameMode: selection.gameMode,
        createdAt: Date.now(),
      });
    },
    [loop],
  );

  // Loading state — boot hasn't published a non-null `simState` yet.
  if (!loop.ready || !treeRenderData || !environmentRenderData) {
    return (
      <main className="mx-auto max-w-7xl p-6">
        <Header
          onOpenSettings={() => setSettingsOpen(true)}
          cash={formatMoneyFromStr(cashStr)}
          day={day}
        />
        <p className="mt-12 text-center text-sm text-slate-500" data-testid="booting">
          Booting engine…
        </p>
      </main>
    );
  }

  const cashDisplay = formatMoneyFromStr(cashStr);

  // Field-notebook index statuses — one terse line per system, derived from
  // the already-subscribed slices. The Tree condition word uses the SAME
  // stress-based tier the Condition panel renders (labelForTree, lib/format/
  // tree.ts) — NOT a foliage-density heuristic. Pre-fix the index derived
  // "Critical" off foliage < 33%, which mislabelled a healthy low-foliage
  // sapling as Critical + spent the emergency wording on a normal young tree.
  // Now "Critical" appears only when stress ≥ 0.7 (a real health emergency),
  // matching the Condition panel exactly.
  const treeCondition = labelForTree(treeState!.alive, treeState!.stress).label;
  const foliagePct = Math.round(treeRenderData.foliageDensity * 100);
  const seasonWord = clockState?.season
    ? clockState.season.charAt(0).toUpperCase() + clockState.season.slice(1)
    : '—';
  const indexSummary: Record<TabId, string> = {
    tree: `${treeCondition} · ${foliagePct}%`,
    economy: cashDisplay,
    automation: `${automationCount} on`,
    progression: `${objectivesDone}/6`,
    world: seasonWord,
  };

  return (
    <main className="ct-shell mx-auto max-w-7xl p-3 sm:p-4" data-testid="game-screen">
      <Header onOpenSettings={() => setSettingsOpen(true)} cash={cashDisplay} day={day} />

      {/* P5d — floating notifications (fixed top-right). The panel returns null
          when there are no actionable notifications, so the container collapses. */}
      <div
        className="pointer-events-none fixed right-4 top-4 z-50 w-[min(22rem,calc(100vw-2rem))]"
        data-testid="notifications-panel-container"
      >
        <div className="pointer-events-auto">
          <NotificationsPanel />
        </div>
      </div>

      {/* Modals — all fixed/portal; they do not affect the shell flow. */}
      <OfflineModal />
      <ClimatePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSubmit={onPickerSubmit}
      />
      <EndingScreen />
      <WelcomePanel />
      <TutorialPointer />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <CatchUpProgressBar />

      {/* TREE PLATE — the live TreeView framed as a botanical plate; always
          visible on every page. Click a leaf to harvest. The caption strip ties
          it to the journal (specimen + day + season). */}
      <div
        className="ct-tree-plate"
        data-testid="tree-banner"
        aria-label="The original tree — press Enter to harvest (use the Harvest panel on the Economy tab to choose an amount)"
      >
        <TreeView
          tree={treeRenderData}
          environment={environmentRenderData}
          currency={currency}
          environmentSkin={environmentSkin}
          className="ct-tree-canvas"
          onHarvest={onTreeClick}
        />
        <div className="ct-plate-caption">
          <span>The Original Tree</span>
          <span className="ct-plate-right">
            Day {day} · {seasonWord}
          </span>
        </div>
      </div>

      {/* SPREAD — two-page layout. Left leaf: a numbered INDEX of the five
          systems with expandable SUBINDICES showing the panels within each
          system. Right leaf: the active system's panels — the only region that
          scrolls (internally). W71: the right-side divider tabs have been
          removed (they were a duplicate of the index); the index is now the
          sole navigation. On narrow screens the spread collapses: the index
          becomes a horizontal strip (see globals.css). */}
      <div className="ct-spread">
        <nav className="ct-page-left" role="tablist" aria-label="Game systems">
          <div className="ct-index-head">Index</div>
          <div className="ct-index">
            {TABS.map((t) => {
              const isActive = activeTab === t.id;
              const isExpanded = isActive || expandedTabs.has(t.id);
              const subtabs = SUBTABS[t.id];
              return (
                <div key={t.id} className="ct-index-entry">
                  <button
                    type="button"
                    role="tab"
                    id={`ct-tab-${t.id}`}
                    aria-selected={isActive}
                    aria-controls="ct-page-body"
                    data-testid={`tab-${t.id}`}
                    className={`ct-index-item ${isActive ? 'ct-index-active' : ''}`}
                    onClick={() => {
                      setActiveTab(t.id);
                      // Auto-expand the active tab's subindices.
                      setExpandedTabs((prev) => new Set(prev).add(t.id));
                    }}
                  >
                    <span className="n">{t.n}</span>
                    <span className="t">{t.label}</span>
                    <span className="s">{indexSummary[t.id]}</span>
                    {subtabs.length > 0 ? (
                      <span
                        className={`ct-index-chevron ${isExpanded ? 'ct-chevron-open' : ''}`}
                        role="button"
                        tabIndex={-1}
                        aria-label={isExpanded ? 'Collapse' : 'Expand'}
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedTabs((prev) => {
                            const next = new Set(prev);
                            if (next.has(t.id)) next.delete(t.id);
                            else next.add(t.id);
                            return next;
                          });
                        }}
                      >
                        {isExpanded ? '▾' : '▸'}
                      </span>
                    ) : null}
                  </button>
                  {isExpanded && subtabs.length > 0 ? (
                    <ul className="ct-subindex" data-testid={`subindex-${t.id}`}>
                      {subtabs.map((st) => (
                        <li
                          key={st.id}
                          className="ct-subindex-item"
                          data-testid={`subtab-${t.id}-${st.id}`}
                          onClick={() => {
                            // Switch to this tab + scroll the panel into view.
                            setActiveTab(t.id);
                            // Defer the scroll to after the tab switch renders.
                            setTimeout(() => {
                              const el = document.getElementById(`panel-${t.id}-${st.id}`);
                              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }, 50);
                          }}
                        >
                          {st.label}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        </nav>

        <div className="ct-page-right">
          {/* PAGE BODY — the active system's Panels in a responsive grid. This
              is the only region that scrolls (internally); the plate, index,
              divider tabs, and status bar stay pinned. */}
          <div
            id="ct-page-body"
            role="tabpanel"
            className="ct-page-body"
            data-testid="tab-content"
          >
        {activeTab === 'tree' ? (
          <>
            {/* W68 (playtest M6): top-level alert banner for active
                pest/disease/blight threats. Renders null when no active
                threats exist, so the Tree tab is unchanged on a healthy tree. */}
            <TreeThreatBanner />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              <Panel id="panel-tree-condition" title="Condition" tone={treeTone ?? 'slate'}>
                <TreeConditionSummary />
              </Panel>
              <Panel id="panel-tree-biology" title="Biology" tone="emerald" hint="GDD §5">
                <BiologyPanel />
              </Panel>
              <Panel id="panel-tree-environment" title="Environment" hint="GDD §13.3">
                <EnvironmentPanel />
              </Panel>
            </div>
          </>
        ) : null}
        {activeTab === 'economy' ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            <Panel id="panel-economy-money" title="Money" tone="emerald">
              <MoneyDisplay />
            </Panel>
            <Panel id="panel-economy-expenses" title="Expenses" tone="amber">
              <ExpensesSummary />
            </Panel>
            <Panel id="panel-economy-harvest" title="Harvest" tone="emerald" hint="GDD §5.4">
              <HarvestControls />
            </Panel>
            <Panel id="panel-economy-labor" title="Labor" tone="amber" hint="P12-D">
              <LaborControls />
            </Panel>
            <Panel id="panel-economy-reforest" title="Reforest" tone="emerald" hint="GDD §10">
              <ReforestControls />
            </Panel>
            <Panel id="panel-economy-clearcut" title="Clear-Cut" tone="rose" hint="W71 exploit">
              <ClearCutControls />
            </Panel>
            <Panel id="panel-economy-markets" title="Markets" hint="GDD §8.5">
              <PurchaseControls />
            </Panel>
            <Panel id="panel-economy-trade" title="International Trade" tone="sky" hint="GDD §15">
              <TradePanel />
            </Panel>
            <Panel id="panel-economy-transactions" title="Transactions" hint="Recent">
              <TransactionsPanel />
            </Panel>
            <Panel id="panel-economy-currency" title="Currency" hint="Cosmetic only">
              <CurrencyCosmeticPicker />
            </Panel>
          </div>
        ) : null}
        {activeTab === 'automation' ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Panel id="panel-automation-equipment" title="Automation" hint="GDD §9 / TDD §12">
              <AutomationPanel />
            </Panel>
            <Panel id="panel-automation-businesses" title="Businesses" hint="GDD §8">
              <BusinessesPanel />
            </Panel>
          </div>
        ) : null}
        {activeTab === 'progression' ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Panel id="panel-progression-objectives" title="Objectives" hint="GDD §12 / Endings">
              <ObjectivesPanel />
            </Panel>
            <Panel id="panel-progression-research" title="Progression" hint="GDD §11">
              <ProgressionPanel />
            </Panel>
          </div>
        ) : null}
        {activeTab === 'world' ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            <Panel id="panel-world-regionmap" title="World Map" hint="3×3 Grid">
              <RegionMap />
            </Panel>
            <Panel id="panel-world-weather" title="Weather">
              <WeatherDisplay />
            </Panel>
            <Panel id="panel-world-resources" title="Resources">
              <ResourcesSummary />
            </Panel>
            <Panel id="panel-world-events" title="Events" hint="GDD §10">
              <EventsPanel />
            </Panel>
            <Panel id="panel-world-policy" title="Policy" hint="GDD §404">
              <PolicyPanel />
            </Panel>
          </div>
        ) : null}
          </div>
        </div>

        {/* W71: the right-side DIVIDER TABS have been REMOVED. They were a
            duplicate of the left-side Index navigation. The Index now has
            expandable subindices that serve as the sole navigation. */}
      </div>

      {/* STATUS BAR — speed + save/load/new-game. Always visible (pinned at the
          foot of the shell) so the player can pause / save / start over without
          leaving the current tab. SpeedControls owns the speed segmented set. */}
      <footer className="ct-statusbar" data-testid="status-bar">
        <SpeedControls accumulator={loop.accumulator} />
        <div className="ct-status-actions">
          <Button
            onClick={() => {
              // Fire the toast optimistically on click so the player gets
              // IMMEDIATE feedback that the save was triggered (pre-fix the
              // toast only appeared after the async save resolved ~200ms later,
              // which read as "no feedback" in playtesting). If the save then
              // fails, a critical notification is pushed by useSimulationLoop
              // and the toast is cleared.
              setSaveToast(true);
              loop
                .save()
                .then((r) => {
                  if (!r.ok) setSaveToast(false);
                })
                .catch(() => setSaveToast(false));
            }}
            data-testid="save-button"
          >
            Save
          </Button>
          <Button onClick={() => void loop.load()} data-testid="load-button">
            Load
          </Button>
          <Button onClick={onNewGame} data-testid="new-game-button">
            New Game
          </Button>
        </div>
      </footer>

      <ParticleFlourishes />

      {/* Transient "Saved" toast — fired on a successful Save (save() resolves
          with `{ ok: true }`). Auto-hides after 2.5s via the effect above.
          Rendered prominently (icon + bold text + high contrast) so the player
          always sees the feedback. Pre-fix the toast was easy to miss in
          playtesting — it appeared ~200ms after the click (async) + sat low. */}
      {saveToast ? (
        <div
          className="pointer-events-none fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-md border-2 border-leaf bg-parchment px-5 py-3 text-base font-semibold text-leaf-dark shadow-xl"
          role="status"
          aria-live="polite"
          data-testid="save-toast"
        >
          <span className="mr-2">✓</span>
          Saved
        </div>
      ) : null}
      {/* W69 (playtest 3): transient hint shown when the player clicks a leaf
          on the tree canvas. Points them to the Harvest panel on the Economy
          tab so the click isn't a silent no-op. */}
      {harvestHint ? (
        <div
          className="pointer-events-none fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-md border-2 border-ink/60 bg-parchment-2 px-5 py-3 text-sm text-ink shadow-xl"
          role="status"
          aria-live="polite"
          data-testid="harvest-hint"
        >
          <span className="mr-2">🌱</span>
          Use the Harvest panel (Economy tab) to harvest leaves.
        </div>
      ) : null}
      {/* GAP-31 Phase 3: dev-only analytics observability panel (tree-shaken
          out of production builds via the NODE_ENV branch). */}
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
// Header — compact, presentational. Carries the always-visible cash/day vitals
// + the aesthetic meter + the settings button. Extracted for clarity.
// ----------------------------------------------------------------------------
function Header({
  onOpenSettings,
  cash,
  day,
}: {
  readonly onOpenSettings: () => void;
  readonly cash: string;
  readonly day: number;
}): ReactElement {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-double border-ink/40 pb-2">
      <div>
        <h1 className="text-xl font-serif italic tracking-tight text-ink">
          The Capitalist Tree
        </h1>
        <p className="text-[10px] font-serif text-ink-soft smallcaps">
          a field journal of speculative botany
        </p>
      </div>
      <div className="flex items-center gap-3">
        {/* Always-visible vitals — the two numbers a player needs at a glance. */}
        <div className="flex items-center gap-3">
          <span className="ct-vital">
            <span className="k">Cash</span>
            <span className="v">{cash}</span>
          </span>
          <span className="ct-vital">
            <span className="k">Day</span>
            <span className="v">{day}</span>
          </span>
        </div>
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

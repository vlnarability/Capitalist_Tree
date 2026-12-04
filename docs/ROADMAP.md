# Roadmap — wrap-up plan (audit 2026-11-25)

A forward-tracking roadmap derived from a full audit of the W52–W79 plan
against the actual codebase, git history, and review docs. Items are marked
`[x]` (confirmed shipped) or `[ ]` (open). **This doc is updated as changes
are confirmed in code** — see the changelog at the bottom.

Last updated: 2026-12-02

---

## ⚠️ Numbering collision — read first

The codebase's **shipped commits** use W-numbers offset ~1 from this plan, **and**
the codebase `W77`–`W81` is a separate death-investigation hotfix stream (the
25yr-death arc ending in `W81`/`fcbf69a`), **not** the roadmap's `W77`–`W79`.
Match by *description*, not number:

| Roadmap item | Shipped as | Commit |
|---|---|---|
| W52 notification bridge | W25/W31 | `69a1f1b` / `68a3211` |
| W53 perform-labor | (codebase "W54") | `a6f7f37` |
| W54 Settings panel | (codebase "W55") | `7e5cb9c` |
| W55 canvas aria-label | (codebase "W56") | `1aa393e` |
| W56 WCAG 2.1 AA | (codebase "W57") | `7eba9ef` |
| W57 design-promise bot 5yr | (codebase "W58") | `1eb55c1` / `e603ebb` |
| roadmap W77/W78/W79 | ≠ codebase W77–W81 (death arc) | — |

---

## Already shipped — no action

- [x] **W52** notification bridge (R-P5d-6) — `event-to-notification.ts:50`,
      wired in `game-store.ts:544` + `:577`. Shipped W25/W31.
- [x] **W53** perform-labor + LaborControls panel — `actions.ts:269`,
      `LaborControls.tsx`, `personal.ts:117`. Commit `a6f7f37`.
- [x] **W54** Settings panel (mute/locale/motion/theme) — `SettingsModal.tsx`,
      mounted `page.tsx:81`. Commit `7e5cb9c`.
- [x] **W55** canvas live aria-label (RV6-7) — `TreeView.tsx:390` dynamic +
      `:416` aria-live region. Commit `1aa393e`.
- [x] **W56** WCAG 2.1 AA audit + remediation — `ui.md:637-646` all 8 criteria
      ✅, contrast suite. Commit `7eba9ef`.
- [x] **W57** design-promise bot — 5yr leg: all 4 scenarios PASS, DR-1 fully
      verified (`DECISIONS.md:243`). Commit `1eb55c1`/`e603ebb`.
- [x] **W57** — 25yr leg (sustainable+balanced): `_w77-long-horizon.test.ts`,
      trees alive at 25yr post-W81. Commits `fcbf69a`/`798224f`.
- [x] Bug A (event flood) — H1 `a48ceee`. Bug B (inert expenses) — W46
      `c419eb1`. Bug C (zero-issuance) — H2 `df28ec2`. W81 25yr death —
      `fcbf69a`.

---

## Remaining work (Phase A–C shipped; Phase D deferred-by-design; Phase E added 2026-12-01 per DR-14)

### 🔴 Phase A — Launch gates + quick wins

- [x] **W72** concurrent-tab re-review (DR-10). **DONE 2026-11-25** — BLOCK
      retained for launch (data-loss risk > UX friction; no telemetry pre-launch;
      post-launch revisit criterion set in DR-10).
- [x] **W57** 100yr extrapolation. **DONE 2026-11-25** —
      `_w57-long-horizon-100yr.test.ts` (env-configurable via `DR1_HORIZON_YEARS`,
      default 100yr, ~45min full run); smoke-tested at 1yr (27s, report
      well-formed); excluded from default suite (run on demand). 5yr DR-1 ✓,
      25yr ✓, 100yr runner shipped. Full 100yr run is on-demand (~45min,
      exceeds the sandbox 10-min command limit).
- [x] **W60** trait-effects `default:` skip → throw on unknown trait
      (`trait-effects.ts:274`). **DONE 2026-11-25** — `default:` now throws for a
      defined-but-unwired trait id (unknown ids still skipped by the
      `getTraitById` guard); +`trait-effects-w60.test.ts` (2 tests).
- [x] **W77** sub-step remainder carry, RV1-3 (`simulation.ts:207`).
      **DONE 2026-11-25** — non-defect: the consumer (`use-engine-game.ts:77-80`)
      already carries the fractional remainder in a fixed-timestep accumulator
      (`accumulator -= consumedSeconds`). The `advance`-layer floor is correct
      (preserves purity / splittability). RV1-3 clarified in MASTER-REVIEW; no
      code change.
- [x] **W76** mark RV5-F8 RESOLVED in MASTER-REVIEW (v0→v1 stub exists,
      `defaults.ts:84`; v0 documented unsupported in `simulation.md:558`).
      **DONE 2026-11-25** — RV5-F8 row marked RESOLVED (v0-unsupported was
      already documented in `simulation.md` + `defaults.ts:85`).
- [x] **W79** doc staleness sweep — `progression.md:858` + `ui.md:13-23`.
      **DONE 2026-11-25** — fixed both confirmed-stale sections: progression.md
      R-P9-2 ("trait-effects wiring deferred" → DONE W9/W32, verified
      `biology-system.ts:132`); ui.md P5d phase status ("This phase" → Shipped).
      Broader doc-vs-HEAD sweep remains ongoing (lower priority).
- [x] **W78** diagnose `biology-system.test.ts` hang (DR-4/DR-6, pre-existing).
      **DONE 2026-11-25** — hang no longer reproduces: 23/23 tests pass in ~22s.
      Root cause was the structural-growth runaway that W80/W81 capped (5yr
      plateau); the long-run invariant tests now complete bounded. DR-4/DR-6 hang
      mentions updated in DECISIONS.md (3 sites).

### 🟡 Phase B — Core sim tightening (now unblocked: W57 5yr validates constants)

- [x] **W73** promote `@provisional` constants → shared config. **DONE 2026-11-25**
      — created `packages/shared/src/constants/decided.ts` (the promotion target
      per `provisional.ts`'s convention) + promoted 10 structural/foundational
      constants (`REAL_TO_SIM_SECONDS`, `SIMULATION_STEP_SECONDS`, the `SPEED_*`
      set, `DAYS_PER_SEASON`/`YEAR`) from `provisional.ts` → `decided.ts` (dropped
      the `PROVISIONAL_` prefix). Backward-compat aliases in `provisional.ts`
      re-export the old names → zero import-site breakage (~47 sites).
      Balance/economy constants stay provisional (need 100yr validation; W58
      wires inflation). Typecheck ✓ (shared+sim), 39 tests ✓.
- [x] **W58** wire `inflationTarget`/`moneySupplyGrowth` into authority issuance
      cadence. **DONE 2026-11-25** — added `deriveIssuancePolicy(state)` to
      `authority.ts` (reads `monetaryPolicy.inflationTarget` +
      `economy.inflationRate`; the authority now reads the fields — were
      display-only). Cooling fee = `max(0, inflation − target)`, **trust-gated**
      to a sane inflation range (the markets annualization is noisy — wild values
      → fee 0, preserving prior behavior) + capped at 10%. Implemented the
      previously-dead `issuanceFeeFraction` application in `requestIssuance`
      (seigniorage withheld; net transferred; fee=0 → no-op, preserves balance).
      `moneySupplyGrowth` read in a gated growable-maxTotal formula (W58b
      activates the cap pending 100yr validation). EconomySystem now derives the
      policy per-tick instead of the static `DEFAULT_ISSUANCE_POLICY`. +w58
      test (8 cases). Full sim suite 1244/1244 ✓.
- [x] **W74** objectives richer persistence. **DONE 2026-11-25** — added
      `eventState.objectives.details`: a `Record<id, { achievedAt, category,
      reward }>` populated on first achievement (parallel to the existing
      `completed: ObjectiveId[]`, which stays for backward compat — zero reader
      churn). Added `OBJECTIVE_METADATA` (category + reward per objective) +
      extracted `recordObjectiveAchievements` (pure writer, idempotent across
      re-crossings — first `achievedAt` preserved). Schema v18→v19 migration
      backfills `details: {}` for pre-W74 saves. +w74 test (7 cases) + 2
      migration tests. shared 73 ✓, sim 1251 ✓.

### 🔵 Phase C — Content/depth big lifts (not launch-gates, parallelizable)

- [x] **W62** hand-author 25 species. **DONE 2026-11-25** — replaced the 25
      factory `makeSpecies` calls across the 5 biome files (temperate 9,
      continental 7, tropical 4, arid 4, polar 1) with full hand-authored
      `TreeSpecies` objects (white-oak/eastern-hemlock gold-standard shape: every
      field explicit + per-species biological reasoning). Values derive from the
      factory's allometric formulas (balance-consistent) via a persisted generator
      script (`scripts/w62-species-generator.py`); species-specific overrides
      preserved (baobab's stout trunk, polylepis/arctic-willow low slenderness).
      Fixed the factory's evergreen-broadleaf form bug — live-oak, southern-beech,
      olive, polylepis were mis-classified as conifers; now correctly
      `form='broadleaf'` (a balance change for those 4 non-default species only;
      DR-1/100yr use white-oak, unaffected). Also fixed a pre-existing
      `SENEAGAL_MAHOGANY`→`SENEGAL_MAHOGANY` typo in the index. content typecheck
      ✓, species tests 31 ✓, sim suite 1234 ✓. Unblocks W63 (art assets).
- [x] **W63** species/seasonal art assets. **DONE 2026-11-26** — the procedural
      renderer's species silhouette system was scaffolded but hollow: `SPECIES_SHAPE_BY_ID`
      mapped only 2/27 species (proto-oak, white-oak) + `speciesShape` was cached
      but never drawn (every species rendered the same round canopy). W63 (a) extends
      `SPECIES_SHAPE_BY_ID` to all 27 hand-authored species (assigned by real-world
      form: broadleaf-round=oak/baobab, broadleaf-oval=beech/kapok, conical=spruce/
      hemlock/pine/redwood, columnar=lodgepole-pine, palm=date-palm) + (b) implements
      per-shape canopy geometry in `_buildStructure` via `canopyGeometryForShape`
      (disc/ellipse for round/oval/columnar, cone narrowing upward for conical,
      downward fan for palm) + branchDepth=0 for palms (trunk-only, fronds=leaf
      slots). The 4-season `SeasonalAppearance` system was already complete. +w63
      test (12 cases: coverage, all-5-shapes-used, assignments, render-smoke per
      shape). rendering typecheck ✓, rendering suite 127 ✓.
- [x] **W68** audio variety. **DONE 2026-11-26** — shipped 1 ambient
      (`ambient:forest` loop) + 3 SFX (`sfx:purchase`, `sfx:notify`, `sfx:error`;
      explicitly NO weather/harvest/seasonal sounds). New audio content registry
      (`packages/content/src/audio/` with `getSoundById` + `UnknownSoundError`),
      a `play-sound` SimulationEvent (registered in the event union), + a
      headless `AudioPlayer` stub (`HeadlessAudioPlayer` — records calls for
      tests/SSR; the real Web Audio player lands with P4d). Wired play-sound
      events into the axe actions: buy-tool → `sfx:purchase`, cut-down-tree
      success → `sfx:notify`, cut-down-tree warnings (no-axe / cut-dead-tree)
      → `sfx:error`. +12 tests; sim suite 1272 ✓.
      Effort M.
- [x] **W69** i18n deeper strings + locales. **DONE 2026-11-30** — expanded the
      i18n translation table from 25 starter keys to 61, all populated across
      the three locales (en/zh-CN/es, UI chrome only — no dynamic notification
      messages). Added the axe feature strings (`action.buyTool`,
      `action.cutDownTree`, `tool.axe`), the W68 audio strings (`audio.ambient`/
      `sfx`/`volume`/`mute` + `settings.audio`), common button chrome
      (`common.ok`/`cancel`/`close`/`save`/`confirm`/`loading`/`back`), settings
      sections (`settings.language`/`gameplay`/`audio`), deeper panels
      (`panel.inventory`/`tools`/`audio`) + speed (`speed.slow`/`normal`/`fast`),
      tree-status (`tree.alive`/`dead`/`health`/`stress`/`age`/`species`), money
      (`money.balance`/`income`/`expense`/`timber`), + severity labels
      (`severity.info`/`warning`/`critical`). New tests assert every key is
      present in all three locale tables (no fallback) + the key sets match
      (no drift). content 31 ✓.
      Effort M.
- [x] **W67** cosmetic catalog + Packs 2-N. **DONE 2026-11-30** — built the
      GAP-28 cosmetic catalog infrastructure (Phase 1) + registered Packs 1–3
      (Pack 1 particle flourishes, already shipped `1b7a0d1`, now catalog-listed;
      Pack 2 The Forest Collection; Pack 3 Rare Materials). Catalog lives in
      `packages/rendering/src/cosmetics/` (sim-safe — the simulation never
      imports rendering, so cosmetic data can never reach the engine; DR-3 /
      rule 6): `CosmeticDefinition` / `CosmeticState` types, the
      `COSMETIC_CATALOG` registry (8 entries across 5 categories), + pure logic
      (`getCosmeticById`, `isOwned`, `isUnlocked`, `selectCosmetic`,
      `ownCosmetic`, …). Pack 2 ships real content: a 4th `CurrencyVisual`
      (Botanical Engraving) + a 2nd ambient `SoundDefinition` (Forest Morning) +
      a Woodland UI theme. Web integration: a `cosmetic` slice on `GameUiState`
      (`selectCosmetic` / `ownCosmetic` mutators, persisted to localStorage) +
      `CosmeticCatalogPanel` in SettingsModal (owned/locked/select per category)
      + `useCosmeticTheme` hook (`data-cosmetic-theme` attribute → Woodland CSS
      overlay in globals.css) + fixed the production bug where the selected
      currency cosmetic never reached `<TreeView>` (now wired via
      `resolveCurrencyVisual`). Tests: catalog logic 17 ✓ (cross-registry
      resolution — every currency/audio entry points at a real visual/sound),
      cosmetic store + panel 11 ✓. Drive-by: fixed a pre-existing W74 test
      fixture (`objectives.details` missing). content 31 ✓, rendering 168 ✓,
      web 566 ✓.
      Effort L.
- [x] **W66** palm render type. **DONE 2026-11-30** — the palm (`SpeciesForm
      'palm'`, used by `species:date-palm`) had layout geometry (W63: fan leaf
      slots, no branches) but the renderers drew it as a generic leaf-blob (no
      frond stems). Added a `FrondSegment` type + `TreeLayout.fronds` field — a
      bounded, evenly-spaced set (~14, scales with `foliageDensity`) radiating
      from the trunk apex across the lower semicircle (the frond crown),
      palm-only (empty for broadleaf/conifer/stumps). All three visual renderers
      now render `layout.fronds` with a distinct `FROND_COLOR` (`#2f6b2f`, dark
      green): SVG `<line>`, Canvas stroked stems (canopy-amplitude sway), + WebGL
      (appended to the branch buffer with per-vertex color — one LINES draw).
      The headless renderer is a no-op (unchanged). New layout tests assert palm
      fronds exist + originate at one apex + radiate downward + scale with
      density; broadleaf/conifer/stump have none. Updated the W64 SVG palm test
      (line count is now > 1, not 1). rendering 151 ✓.
      P6+ tropics. Effort S-M.
- [x] **W64** SVG renderer. **DONE 2026-11-26** — the factory threw "future
      phase" for `kind: 'svg'`. W64 ships `SvgTreeRenderer` (renders the tree as
      SVG markup — `<line>` branches, `<circle>` leaves, sky/ground rects — into a
      container's `innerHTML`; caches the layout by signature). To avoid per-backend
      layout drift, the canvas renderer's `_buildStructure` was extracted to a shared
      `tree-layout.ts` (`buildTreeLayout` + `treeStructureSignature` + `canopyGeometryForShape`)
      that Canvas / SVG / WebGL all consume; `render-colors.ts` holds the shared
      seasonal-foliage + leaf-size helpers. rendering typecheck ✓.
- [x] **W65** WebGL renderer. **DONE 2026-11-26** — the factory threw "future
      phase" for `kind: 'webgl'`. W65 ships `WebGlTreeRenderer` (a minimal shader
      program — vertex + fragment — that draws branches as `gl.LINES` + leaves as
      `gl.POINTS` against a sky-colored clear; lazy shader compile, cached
      layout/buffers, px→clip-space conversion). Every GL call is guarded against
      falsy returns (lost context / mock / compile failure → silent no-op, TDD §15.3).
      Shares `buildTreeLayout` with Canvas + SVG. +w64/w65 test (17 cases: interface,
      no-throw per shape, winter-bare, dead/stump, null-GL no-op, factory wiring).
      rendering 144 ✓.

### ⚪ Phase D — Deferred by design / post-launch — do NOT build now

- [ ] **W71** analytics external adapter (DR-13 / DR-14 Q3.1: only if commercial
      release + a separate privacy DR). Decided-deferred.
- [ ] **W75** stochastic progression mechanics (DR-14 Q7.1: random breakthroughs,
      trait mutations). **Decided-deferred — progression stays deterministic.**
      Note: DR-6 deterministic RNG stream isolation is a *separate* architectural
      concern, NOT abandoned — see W88 in Phase E.
- [ ] **W61** sell-tree non-original (DR-14 Q6.2: single-tree model — no
      non-original trees exist). **Decided not-built.** The handler +
      `TreeSaleNotImplementedError` stay as a `throw`.
- [ ] **W70** per-tick profiler CI trend (profiler + perf-gate done `aa07f83`;
      CI trend/dashboard missing — observation-driven, post-launch, DR-14 Q16.1).

### 🟣 Phase E — Decision-sweep implementation (DR-14, 2026-12-01)

The open design queue is closed (DR-14 in `docs/reviews/DECISIONS.md`). These
are the implementation items the sweep produced — the 100yr launch-gate, the two
Tier 5 reconciliation fixes, the Tier 2 constant promotion, + the larger Tier 3
work. Ordered by dependency/risk.

- [ ] **W82** 100yr balance validation — **launch-gate** (DR-14 qualification 2).
      **Smoke-verified 2026-12-01** — `_w57-long-horizon-100yr.test.ts` at
      `DR1_HORIZON_YEARS=1` (30.8s, report at
      `download/dr1-long-horizon-100yr-report.md`): runner is correct + writes the
      checkpoint report (tree alive, cash/env tracked, collapse flags set). The
      full 100yr run (~45min–2hr, machine-dependent; the runner header says ~2hr)
      is NOT runnable in-sandbox — run in CI:
      `DR1_HORIZON_YEARS=100 npx vitest run packages/simulation/test/_w57-long-horizon-100yr.test.ts`
      (temporarily comment the `vitest.config.ts` exclude line first — vitest
      applies excludes even when a file is passed explicitly). On PASS: promote
      the DR-1 balance/economy constants to `decided.ts` + activate the
      `moneySupplyGrowth` growable cap (W58b). Until then both stay provisional.
      The existing 5yr/25yr legs are necessary but not sufficient.
- [x] **W83** P8-8 doc/code reconciliation (Tier 5 item 3). **DONE 2026-12-01** —
      corrected `docs/business.md` R-P8-8 section: the equipment/labor/land
      markets ARE built (`MarketDefinition`s in `ALL_MARKETS`, asserted in
      `markets.test.ts`); only the buy/hire/purchase actions + category pricing
      are deferred. The "deferred" label referred to lazy seeding.
- [x] **W84** R-P10-6 targeted-clone invariant test (Tier 5 item 12). **DONE
      2026-12-01** — added `packages/simulation/test/w84-targeted-clone.test.ts`
      (13 tests): each of the 12 default systems shares the majority of its
      top-level slices by reference (===) — a regression to a full
      `structuredClone(state)` would share 0 + fail immediately. + count guard.
- [x] **W85** Tier 2 provisional-constant promotion batch — **DONE 2026-12-02**.
      - [x] **Done (2 shared constants, 2026-12-01):** `PROVISIONAL_ACHIEVEMENT_CHECK_INTERVAL_TICKS`
        (Q7.5) + `PROVISIONAL_REGIONAL_AGGREGATION_WEIGHTS` (Q14.1) promoted to
        `decided.ts` as `ACHIEVEMENT_CHECK_INTERVAL_TICKS` /
        `REGIONAL_AGGREGATION_WEIGHTS` (pure re-export under the old PROVISIONAL_
        names for backward compat; no value change, no consumer rewrite). sim
        typecheck ✓ + 1285/1285 ✓.
      - [x] **Done (3 local-sim constants — cross-package import rewiring,
        2026-12-02):** Q7.6 `PROVISIONAL_PRESTIGE_MULTIPLIER_PER_GENERATION`
        (was local in `simulation/src/progression/prestige.ts:80`), Q14.2
        `PROVISIONAL_POLICY_ADJUSTMENT_RATE` (was local in
        `simulation/src/events/global.ts:82`), Q9.5
        `BUSINESS_VALUATION_INTERVAL_SECONDS` (was local in
        `simulation/src/business/valuation.ts:65`). Each: added to `decided.ts`
        (unprefixed name `PRESTIGE_MULTIPLIER_PER_GENERATION` /
        `POLICY_ADJUSTMENT_RATE` / `BUSINESS_VALUATION_INTERVAL_SECONDS`) + a
        backward-compat re-export from the TOPICAL constants file
        (`progression.ts` / `events.ts` / `business.ts`) under the old name (the
        valuation one keeps its unprefixed name — it never carried a PROVISIONAL_
        prefix); the originating sim file now imports it from
        `@capitalist-tree/shared` instead of declaring it locally. No value
        change (0.1 / 0.05 / 86400); no consumer rewrite (the import sites +
        the `POLICY_CONSTANTS` export object keep the same names).
        `valuation.ts` re-exports the name so its public module surface is
        unchanged. Q8.4 `daylightFactor` is a function (no promotion — "keep the
        proxy" stands). Q12.1 rendering provisionals + Q14.3/Q14.4 climate/market
        tuning follow the same pattern (future). Q5.5 canopy curve is a value
        change (piecewise). EXCEPT DR-1 balance constants + moneySupplyGrowth
        (gated on W82). shared + sim typecheck ✓; shared + sim suite
        1365/1365 ✓ (shared 77, sim 1288).
- [x] **W86** unify `events/random.ts` `seasonFromDay` (Q2.6). **DONE
      2026-12-01** — deleted the local 365-day `seasonFromDay`; event triggers
      now read `state.clock.season` (the TimeSystem-derived, climate-aware
      120-day value). Fixed the stale assumption in `events-random.test.ts`
      (day 45 = summer in both four-season + wet-dry calendars). sim 1285 ✓.
- [x] **W87** drop the stale "P4c environment+currency rendering refinements
      (TBD)" tracker (Q12.4). **DONE 2026-12-01** — `docs/rendering.md` P4c row
      marked Dropped (W67 cosmetic catalog + W64/W65 renderers shipped the
      substantive parts).
- [~] **W88** DR-6 deterministic RNG stream isolation as architecture (DR-14
      qualification 1). Persist `rngStreams` sub-streams for the systems that
      lack them, independent of whether stochastic mechanics arrive. **Findings
      (2026-12-01):** `rngStreamsSchema` (`shared/src/schemas/game-state.ts:32`)
      currently has only a `weather` stream. Systems that fork from the root RNG
      today: AutomationSystem (`systems/automation.ts:112`) + BiologySystem
      (`biology-system.ts:267,332`). Systems that deliberately DON'T fork (to
      avoid perturbing the root — `Rng.fork()` advances the root by one draw BY
      DESIGN): Business (`business.ts:54`), Environment
      (`environment.ts:322`), Events (`events.ts:138`), Progression
      (`progression.ts:95`). **Approach (staged, low-risk first):**
      - [x] **(a) DONE 2026-12-02** — extended `rngStreamsSchema` with
        `progression` / `environment` / `business` / `automation` slots (all
        `rngStateSchema`, required — matching the existing `weather` slot's
        treatment) + a v21→v22 migration backfill (each new slot → zero
        `[0,0,0,0]` = "uninitialized, fork from root to seed", mirroring
        WeatherSystem's zero-check). Bumped `CURRENT_SCHEMA_VERSION` to 22.
        Additive + zero behavior change: NO system reads or writes the new
        slots yet. The init factory (`initial-state.ts:459`), the schema
        object-default (`game-state.ts:76`), the shared test fixture
        (`_helpers.ts:199`), the biology test fixture (`_biology-helpers.ts:264`),
        + the v3→v4 migration (`defaults.ts:155`) all seed the 4 new slots to
        zero so the deep-equal round-trip + migration idempotency tests hold.
        +3 migration tests (backfill / idempotent / hand-patched-preserve).
        shared + sim typecheck ✓; shared + sim suite 1368/1368 ✓ (shared 80,
        sim 1288).
      - [ ] **(b) DEFERRED (high-risk)** — wire ONE forking system (Automation)
        to read its persisted stream instead of root-forking. **HIGH RISK: the
        P7d/P8b determinism tests pin the exact RNG sequences; re-baselining
        them is the real cost.** Do (b) when stochastic mechanics are wanted OR
        the determinism tests are re-baselined.
- [x] **W89** achievement real tracking — cumulative-extraction ledger (Q7.3).
      **DONE 2026-12-01** — added `economy.cumulativeExtraction` (string bigint)
      + v19→v20 migration (backfill `'0'`) + bumped `CURRENT_SCHEMA_VERSION` to
      20. Incremented in `operateBusiness` (`business/production.ts`) by the
      market-sale revenue of every extraction-level business
      (`supplyChainLevel === 0`) — the real "resources pulled from the
      environment" measure (replaces the `totalSinks` proxy, which measured
      monetary destruction, not extraction). Wired the Last Tree achievement eval
      (`progression/achievements.ts`) to read `cumulativeExtraction`; renamed the
      threshold to `PROVISIONAL_ACHIEVEMENT_EXTRACTION_REVENUE_THRESHOLD` (value
      retained at 1,000,000 — the new measure is smaller than totalSinks, so the
      achievement is appropriately harder via real extraction). Updated the
      criteria text in `definitions.ts`. Retune the threshold after playtest.
      Tests: v19→v20 migration backfill + idempotent; last-tree progress tracks
      cumulativeExtraction (0 → 0.5 at 500k → 1 at 1M with env saturated). shared
      + sim typecheck ✓; shared + sim suite 1361/1361 ✓.
- [x] **W90** achievement real tracking — Natural Balance stability check (Q7.4).
      **DONE 2026-12-01** — added `eventState.global.stabilityHistory` (yearly
      `{ year, biodiversity, forestCoverage }` snapshots, capped at
      `STABILITY_WINDOW_YEARS = 3`) + v20→v21 migration (backfill `[]`) + bumped
      `CURRENT_SCHEMA_VERSION` to 21. The `recordStabilitySnapshot` pure helper
      (`progression/achievements.ts`) appends one snapshot per sim-year, called
      by the ProgressionSystem before `checkAchievements`. The Natural Balance
      eval now checks year-over-year stability: `sustainFrac = stableTransitions
      / (STABILITY_WINDOW_YEARS − 1)`, where a transition is "stable" if
      biodiversity + forestCoverage each drop ≤ `STABILITY_TOLERANCE` (0.01).
      Replaces the `ecosystemResilience > 0.8` proxy (a static "healthy now"
      check, not stability-over-time). Self-sustaining can't be confirmed
      without history → progress is 0 at game start, rising to 1 after 2 stable
      year-transitions (3 years). Retune window + tolerance after playtest.
      "No player intervention" is a future refinement (tracking player
      actions/year is separate). Tests: v20→v21 migration backfill + idempotent;
      natural-balance progress tracks stabilityHistory (0 → 0.5 with 1 stable
      transition → 1 with 2; a drop caps it at 0.5); recordStabilitySnapshot
      appends once per sim-year. shared + sim typecheck ✓; shared + sim suite
      1365/1365 ✓.
- [ ] **W91** Tier 3 modeling refinements (the larger lifts, batch by system):
      Q7.2 (research-unlock gating on equipment/business capabilities —
      **DONE 2026-12-02**, see findings below), Q8.6
      (`insufficient-energy` automation reason — **DONE 2026-12-02**, see findings
      below), Q8.7 (slow-release fertilizer — **DONE 2026-12-02**, see findings
      below), Q8.8 (verify soil pH/compaction/
      microbial modeled vs stubbed — **VERIFIED 2026-12-02**, see findings below),
      Q9.3 (per-input `consumptionRatios`), Q9.4 (fractional accumulators for
      sub-minor-unit accrual), Q9.7 (severance on lay-off — **DONE 2026-12-02**,
      see findings below), Q10.1
      (`apply-water`/`apply-fertilizer` inventory consumption — currently a
      no-op on inventory), Q10.2 (CPI-weighted inflation index), Q11.1 (wire
      in-step events through `SystemContext` — **DONE 2026-11-18** (commit
      3b11542), **verified 2026-12-02**, see findings below), Q11.3 (`landUse` accumulator for
      `landDisturbance` — **DONE in P7c, verified 2026-12-02**, see findings
      below), Q11.5 (derive `resourceConsumption` at `purchase-equipment` —
      **DONE in P7c, verified 2026-12-02**, see findings below), Q12.3
      (verify/build dynamic screen-reader description — **DEFERRED 2026-12-02**,
      see findings below), Q13.2 (auto-dismiss
      non-actionable notifications — **DEFERRED 2026-12-02**, see findings
      below), Q15.1 (Page Visibility sim-pause — preferred race mitigation;
      BLOCK stays for launch), Q5.2 (smokestacks/sun/haze scene feedback —
      **DONE 2026-12-03**, see findings below).
      **Findings (Q10.1, investigated 2026-12-01):** the `apply-water`
      (`actions/handlers.ts:437`) + `apply-fertilizer` (`:486`) handlers are
      deliberately free — their comments say "P3's EconomySystem will handle the
      purchase transaction when the irrigation action is wired into the economy."
      Wiring inventory consumption changes the action contract (the
      `ApplyWaterAction` payload would need a water-item source field; existing
      tests that apply water without inventory setup would break). Not a safe
      add-on — needs its own focused pass + an inventory-acquisition path
      (buy-water or collect-rainwater) so the player can actually obtain water
      items first.
      **Findings (Q9.4, investigated 2026-12-01):** no current fractional-loss
      site — the `interestRate` is set in `monetaryPolicy` but NOT actively
      applied (no per-tick interest accrual), + the only `Math.floor` candidate
      (`authority.ts:179` `growableMaxTotal`) is a CAP recomputed fresh each call
      from `BASE_CAP × growthFactor^years` (and `BASE_CAP` is `null` until W58b
      activates), so flooring loses nothing. The production-side fractional
      output is already carried by `business.inventory` (sub-day output
      accumulates to a whole unit before sale). Q9.4 is a DEFERRED concern — it
      matters only when per-tick interest accrual (or similar fractional accrual)
      is added; revisit then + add a carry-accumulator field at the accrual site.
      **Findings (Q8.6, DONE 2026-12-02):** the `automation-skipped` reason enum
      (`shared/src/schemas/events-automation.ts:82`) previously had only
      `insufficient-resources`, + the energy-shortfall gate in `executeAutomation`
      (`automation/execute.ts:287`) deliberately reused it — multiple doc comments
      explicitly noted "the frozen reason enum has no `insufficient-energy`
      variant, so the energy shortfall reuses the resources reason." Q8.6 adds the
      `insufficient-energy` variant + swaps the single emission site (the energy
      pre-check in `execute.ts`) to emit it. The input-resource shortfall path
      (`execute.ts:274`, the inventory case) correctly stays `insufficient-resources`.
      The split is a real semantic improvement: the player's remediation differs
      (build/charge more solar + battery capacity vs. acquire more input
      resources), + the new reason is reachable in production (fertilization /
      irrigation / harvesting / monitoring equipment all declare positive
      `baseEnergyConsumption` in content). No schema migration needed — the
      `automation-skipped` event is transient (not persisted on GameState); the
      Zod enum widening is backward-compatible (old events still parse). The
      `evaluate.ts` `SkipReason` alias is unchanged (energy is an execution
      outcome, not an evaluation outcome). Updated the energy-skip assertions in
      `automation-energy-e2e.test.ts` + `energy-pool.test.ts`; the
      resource-inventory assertion in `automation.test.ts:454` stays
      `insufficient-resources`. shared + sim typecheck ✓; shared + sim suite
      1368/1368 ✓; web event/automation/notification tests 55/55 ✓.
      **Findings (Q13.2, investigated + DEFERRED 2026-12-02):** the literal
      framing ("auto-dismiss non-actionable notifications") is muddled —
      non-actionable notifications are ALREADY filtered out of the visible panel
      (the `ACTIONABLE_NOTIFICATION_CODES` whitelist at
      `apps/web/components/dashboard/NotificationsPanel.tsx:95-108` gates which
      codes render); non-actionable codes only accumulate invisibly in the bounded
      FIFO buffer (capped at `PROVISIONAL_UI_MAX_NOTIFICATIONS = 20`). So
      "auto-dismiss non-actionable" as stated would only clear the invisible
      buffer — low user value. The valuable version — auto-dismiss stale
      *actionable* warnings (e.g. a `low-funds` warning once funds recover) —
      needs a design decision: a TTL on actionable notifications (the
      `UiNotification.createdAtMs` field already exists + is documented as
      reserved for auto-dismiss, but has no consumer), OR a re-evaluation pass
      that re-checks the condition. `info` ≠ non-actionable in this codebase
      (severity is a display/ARIA property; actionability is a code-whitelist
      property — they're orthogonal). Deferred until the design call (TTL vs.
      re-evaluation, + which severities auto-dismiss) is made; not a safe
      unilateral add-on.
      **Findings (Q8.8, VERIFIED 2026-12-02):** per-field verdict on the three
      P7a/v9 soil-extension fields (`world.environment.soil.{ph, compaction,
      microbialActivity}`):
      - `microbialActivity` — **genuinely modeled**: mutated each tick by
        `stepSoil` (`environment/soil.ts:96`) toward `microbialTarget(
        organicMatter)`, and `organicMatter` is itself replenished each tick by
        the ResourceSystem (`resource-system.ts:153`) + is player-influenced.
        Change-over-time test at `environment.test.ts:499`. The only one of the
        three with a complete write path.
      - `compaction` — **half-modeled**: DECAYS toward 0 each tick via `stepSoil`
        (`PROVISIONAL_ENV_COMPACTION_DECAY_RATE`), but nothing ever INCREASES
        it. Equipment/business `soilDegradation` routes to `soil.health` via
        `applyEnvironmentalImpact`, NOT to compaction (the inline
        `soilDegradation` comments saying "compaction from equipment traffic"
        were misleading — fixed). So for a fresh game starting at 0, compaction
        is inert (`0 − 0*rate = 0`, stays 0 forever). Decay test at
        `environment.test.ts:476`.
      - `ph` — **stubbed**: read as a static input by `computeSoilHealth`
        (`phFraction`) + water/nutrient uptake (degraded pH reduces uptake), but
        0 post-init write sites anywhere in the repo; stays at 6.5 for the life
        of every save. The SOIL_RESTORATION research node's "balances pH" text
        is description-only (no pH-bonus field exists in the research-bonuses
        schema). No test asserts ph changes.
      The stale schema doc-comment (called all three "extension-point stubs …
      P6+ will populate them") is fixed — P12-D (GAP-20) actually wired all
      three into the READ path (`computeSoilHealth` + uptake factors); only the
      WRITE path was left incomplete for `ph` + (effectively) `compaction`.
      Wiring `compaction`-increase (from equipment traffic) or `ph` dynamics
      (acid rain from carbonEmissions, liming) is a balance-affecting modeling
      addition (shifts soil-health trajectories → determinism-test
      re-baselining, same risk class as W88(b)) + is deferred. Fixed the
      misleading `soilDegradation` comment at `content/src/equipment/harvesting.ts:59`.
      **Findings (Q11.3, DONE in P7c — verified 2026-12-02):** the literal Q11.3
      wiring — "`landDisturbance` accumulates into `landUse.degraded`" — was
      shipped in P7c (resolves R-P6-4). `applyEnvironmentalImpact`
      (`environment/impact.ts:104`) increments `landUse.degraded` (clamped [0,1],
      pro-rated by dtSeconds), called from BOTH the automation path
      (`automation/execute.ts:345`, every equipment fire) + the business-
      operation path (`business/production.ts:556`, every operateBusiness
      cycle). Dedicated test suite at `environment-impact.test.ts`. Residual
      gaps (NOT Q11.3 as worded, but adjacent): (1) `landUse.developed` is never
      incremented — `purchase-business` / `purchase-equipment` don't touch it at
      establishment (it's permanently 0, read only by the wetlandCoverage
      indicator target); (2) `landUse.protected` is never incremented — no
      restoration/conservation action exists; (3) player direct actions
      `cut-down-tree` (`landDisturbance: 1.0`) + `harvest-leaves` (`0.003 ×
      leaves`) emit `landDisturbance` but route it through
      `applyPlayerEnvironmentalImpact` (the regional bridge → `forestCoverage`),
      NOT to `world.environment.landUse.degraded`. Wiring those (mirror the
      `applyEnvironmentalImpact` `landUse.degraded` increment, or call it
      alongside the player-impact bridge) is small + has a clear pattern, but is
      balance-affecting — `cut-down-tree` → degraded ≈1.0 → would trip the Last
      Tree achievement (`landUse.degraded > 0.8`), so it needs the determinism
      + achievement tests checked. Deferred. The unused constant
      `PROVISIONAL_ENV_LAND_DEGRADATION_RATE` (`constants/environment.ts:169`)
      is dead (no caller — the EnvironmentSystem doesn't re-apply, would
      double-count); left in place as a documented no-op.
      **Findings (Q11.5, DONE in P7c — verified 2026-12-02):** the literal Q11.5
      behavior — "derive `resourceConsumption` at `purchase-equipment`" — was
      shipped in P7c (commit `0cb4ec8`, resolves R-P6-6). The `purchase-equipment`
      handler (`automation/actions.ts:399`) calls `deriveResourceConsumption(
      definition)` to populate the `AutomationState.resourceConsumption` array
      from the equipment's `supportedActions` (irrigation → `resource:water` ×
      `PROVISIONAL_AUTOMATION_WATER_PER_FIRE` = 5; fertilization →
      `resource:fertilizer` × `PROVISIONAL_AUTOMATION_FERTILIZER_PER_FIRE` = 1;
      harvesting/monitoring/energy → `[]`). The debit path is live + tested:
      `executeAutomation` pre-checks `hasResources` (`execute.ts:270`, →
      `automation-skipped` reason `insufficient-resources`) + debits via
      `deductResources` (`execute.ts:320`). Derivation tests at
      `automation-energy-e2e.test.ts:142-176`; debit test at
      `automation.test.ts:321-339`. Fixed the stale module-doc comment at
      `actions.ts:327-331` (said "resourceConsumption left empty — derived in a
      future phase"; the code at line 399 already derives it). Residual gap
      (separate item, NOT Q11.5): the nominal per-fire amounts are local
      `@provisional` constants, not derived from the policy's `actionParams`
      (litres/units) — flagged R-P7-6 in `docs/environment.md`; a future
      refinement.
      **Findings (Q9.7, DONE 2026-12-02):** the `lay-off-employees` handler
      (`business/actions.ts:799`) now charges severance — debits
      `floor(wageRate × actual × PROVISIONAL_BUSINESS_SEVERANCE_PAY_PERIODS)`
      (new constant = 7 pay periods = one week of wages per laid-off employee,
      `constants/business.ts`) from `business.cash` → authority (sink, mirroring
      the wage sink at `production.ts:424`), clamped to the business's available
      balance. Graceful: a broke business pays what it can (possibly 0); the
      lay-off always proceeds (no throw — mirrors the wage path's graceful
      `insufficient-funds` handling). The `business.cash` mirror is synced via
      `syncBusinessCash`. The `employees-laid-off` event payload gained an
      optional `severancePaid: z.string().default('0')` field (backward-
      compatible — no migration; the `automation-skipped` enum-widening
      convention). Resolves the documented `@provisional No severance charge in
      P8b (deferred to P8c — GDD §17 labor model)` carry-forward. At the default
      `wageRate` '400' ($4, WATER_EXTRACTION_PLANT), severance = $28/employee.
      NO determinism/long-horizon/DR-1 impact: none of the bots hire or lay off
      employees (they dispatch only `harvest-leaves` / `apply-water` /
      `apply-fertilizer`). +2 business tests (severance-paid-when-funded +
      clamped-when-broke); the existing lay-off test gained `severancePaid: '0'`
      assertions (broke business). shared + sim typecheck ✓; shared + sim suite
      1370/1370 ✓. Updated `docs/business.md` + the action-schema comment.
      Residual gap (separate): no tenure-based severance or unpaid-severance
      liability (a new debt on the business) — the clamped-to-cash model is
      provisional.
      **Findings (Q12.3, investigated + DEFERRED 2026-12-02):** the canvas
      `aria-label` + `aria-live="polite"` region ALREADY exist + are dynamic
      (W56 / commit `1aa393e`) — built by a local `buildCanvasAriaLabel` helper
      (`TreeView.tsx:105`) that produces e.g. "Capitalist tree. Healthy,
      moderate canopy. Spring, clear skies. Click to harvest leaves." The live
      region announces only the condition tier ("Tree condition: Healthy.").
      Q12.3 would enrich the content (species display name, height, age,
      time-of-day, growth stage) + add i18n (the current label is English-only).
      It is well-scoped as additive UI work BUT bigger than a single-turn pick:
      (a) the species DISPLAY NAME is not on `TreeRenderData` (only `speciesId`
      — `findSpeciesById` lives in content + is used at `page.tsx:249` for
      harvest, not passed to TreeView); (b) the LOCALE (`ui.locale`) is not read
      in TreeView today; (c) the `t(key, locale)` i18n function has NO parameter
      interpolation + is missing keys for season/weather/canopy/time-of-day/
      growth-stage/sentence-template (zh-CN/es word order differs); (d) a
      `describeTreeState(state, locale)` helper would replace the inline
      `buildCanvasAriaLabel`, following the `lib/format/describe.ts` pattern
      (English-only siblings); (e) the older `components/tree/TreeView.test.tsx`
      has stale pre-W56 static-label assertions that would need reconciliation.
      Deferred — not a safe single-turn add-on given the i18n design decisions
      (fully-localized sentence templates vs. English glue matching `describe.ts`)
      + the threading work. The existing W56 label is already a WCAG 2.1 AA pass
      (W56), so this is enrichment, not a gap.
      **Findings (Q7.2, DONE 2026-12-02):** research-unlock gating on
      equipment/business is now wired, resolving the named `R-P9-3` carry-
      forward (`research.ts:170,369` — "Non-trait unlocks … wiring into the
      equipment / business systems is a future task"). The research system
      already had `isResearchUnlocked(state, nodeId)` + research nodes already
      declared `effects.unlocks: string[]` (forward refs with no consumer).
      Added: (a) an optional `requiredResearch: z.string().min(1).optional()`
      field to `equipmentDefinitionSchema` + `businessTypeDefinitionSchema`
      (default undefined = always allowed — backward-compatible: every pre-Q7.2
      definition has no field, so existing tests + saves are unaffected); (b) a
      `ResearchNotUnlockedError` class (`progression/errors.ts`) + a
      `requireResearchUnlocked(state, requiredResearch, contextId)` helper
      (`progression/research.ts`) that no-ops when the field is undefined +
      throws when set-but-not-unlocked; (c) the gate call in both
      `purchaseEquipmentHandler` (`automation/actions.ts`, after
      `getEquipmentById`, before the transfer — so a rejected purchase moves no
      money) + `purchaseBusinessHandler` (`business/actions.ts`, after
      `requireSupportedAction`); (d) gated 3 tier-2 equipment on their
      thematic automation research nodes — SPRINKLER_T2 →
      `research:advanced-irrigation`, SPREADER_T2 →
      `research:precision-fertilization`, HARVESTER_T2 →
      `research:autonomous-harvesting` — + added the reverse `effects.unlocks`
      mapping on those 3 research nodes (so the research UI can show what each
      unlocks). These 3 equipment were purchased in 0 test files, so gating
      them broke nothing. NO determinism/long-horizon/DR-1 impact (the bots
      don't touch progression + don't purchase tier-2 equipment). +2
      automation tests (rejected-without-research + succeeds-after-unlock);
      the `ResearchNotUnlockedError` is thrown BEFORE the transfer, so no money
      moves on a rejected purchase. Updated the 2 `R-P9-3` TODO comments +
      the progression barrel header. shared + sim + content typecheck ✓;
      shared + sim suite 1372/1372 ✓. Residual: the pre-existing
      `unlockRequirements: { minTreeMaturity, minPlayerLevel }` field on
      EquipmentDefinition is STILL unwired (the purchase handler doesn't check
      it) — a separate follow-up; + no existing BUSINESS type is gated (the
      field exists on the schema but no business definition sets it — left for
      future content).
      **Findings (Q10.2, investigated + DEFERRED 2026-12-02):** the inflation
      model ALREADY EXISTS + is wired end-to-end — a Laspeyres-style basket
      index (`computeInflationIndex` at `economy/markets.ts:285`), currently
      UNIFORM-weighted (`Σ(price_i / basePrice_i) / N` over 8 markets). Q10.2
      is purely a weighting change: add a `weight` field to `MarketDefinition`
      + weight constants, + change `computeInflationIndex` to a weighted
      average. It is well-scoped (one test, `markets.test.ts:286-300`, pins the
      uniform-weight result `1.625` + is explicitly labeled "uniform weights" —
      designed to be updated when weights arrive) + the determinism/long-
      horizon bots do NOT pin inflation. BUT it is BALANCE-AFFECTING — the
      weighted index flows into 5 consumers (well-being real purchasing power,
      business wage pressure `applyInflationPressure`, UI real-cash display,
      offline summary, market-price-changed events) + 1 rate consumer (the
      authority cooling-fee trust gate). A CPI-weighted index (heavy on
      water/fertilizer/food consumables, light on land/equipment durables)
      would shift the index magnitude → shift well-being + wage trajectories →
      shift the DR-1 financial-independence path. Same risk class as W88(b) —
      deferred rather than making a unilateral balance call. The
      `markets.ts:103` comment + `docs/economy.md` R-5 both flag the
      CPI-weighting as the deliberate P5+ extension point, so the path is clear
      when a balance pass is scheduled.
      **Findings (Q11.1, DONE — verified 2026-12-02):** already implemented in
      commit `3b11542` (2026-11-18). `SystemContext` carries `events: readonly
      SimulationEvent[]` (the live per-step accumulator threaded by `runOneStep`
      in `simulation.ts`); `AutomationSystem` (slot #9) reads
      `ctx.events.map((e) => e.type)` + passes the list to `evaluatePolicy`,
      which matches `policy.condition.eventType` via `tickEvents.includes(...)`.
      Event policies matching an event type emitted by slots #1–#8 fire
      correctly (2 passing tests in `automation.test.ts`). Determinism green
      (`determinism-acceptance.test.ts` 4/4 — routing events to the evaluator
      doesn't change WHAT events are generated). The ROADMAP / DECISIONS /
      `offline-automation.md` §6.1 entries were STALE (described the pre-wiring
      state) — updated to "DONE" + the residual gap. **Residual gap (separate
      follow-up):** AutomationSystem is slot #9, so events emitted by slots
      #10–#12 (EnvironmentSystem / ProgressionSystem / EventSystem) are NOT
      visible to event policies — `government-policy-changed`,
      `monetary-policy-changed`, `research-unlocked`, `achievement-unlocked`,
      `event-triggered`, etc. can't be matched. Closing it requires reordering
      AutomationSystem to slot #13 (violates the registry's
      order-is-determinism contract) or a second automation pass (double-fire
      risk on cooldown) — a determinism-affecting change, deferred.
      **Findings (Q9.3, DONE 2026-12-02):** per-input `consumptionRatio` added
      to `resourceCostSchema` (optional `z.number().positive()`, absent = 1.0 =
      full consumption — backward-compatible with pre-Q9.3 saves, which have no
      field). Applied via a new `effectiveConsumptionAmount(cost)` helper in
      `automation/execute.ts`, used by BOTH `hasResources` (pre-check) +
      `deductResources` (debit) so they agree (a mismatch would let a fire pass
      the pre-check then over-/under-debit). Models efficiency/loss (e.g. 0.8 =
      80% consumed, 20% lost to evaporation/runoff/drift). The pre-existing
      `baseEnvironmentalImpact.waterConsumption` field is a SEPARATE metric
      (routed to `freshwater.availability`, an environmental-state debit — NOT
      the player inventory), so `consumptionRatio` is a new field, not a
      duplicate. NO content sets a non-default ratio today (zero balance change
      — backward-compatible); NO DR-1 / long-horizon / determinism impact (the
      bots bypass `executeAutomation` entirely, invoking apply-water/
      apply-fertilizer as player actions that don't touch inventory). +2
      automation tests (ratio scales the debit 10→8 at 0.5; ratio scales the
      insufficient-resources pre-check). Residual: setting non-default ratios
      on tier-2/tier-3 equipment (to align inventory debit with the
      environmental `waterConsumption` field) is a balance-affecting
      consistency fix — deferred; + wiring the declared-but-unwired research
      `effects.multiplier` (advanced-irrigation "-10% water waste" etc.) to
      reduce the ratio at runtime is a natural follow-up (requires clarifying
      the multiplier semantics — "+0.1 efficiency" vs "-10% waste" — a design
      decision).
      **Findings (Q8.7, DONE 2026-12-02):** slow-release fertilizer wired as an
      opt-in additive mechanic. The `slowReleaseFraction` field ALREADY existed
      on `fertilizerCompositionSchema` (default 1.0, set to 0.3 on `compost`)
      but was a STUB — the pure `applyFertilizer` never read it. Now honored
      only when the caller opts in via a new optional `releaseMode: 'instant' |
      'slow'` on `applyFertilizerActionSchema` (default absent = 'instant' =
      today's behavior — 100% instant, queue empty). When `'slow'`:
      `slowReleaseFraction` of the NPK is added instantly (capped at capacity,
      overflow → contamination as today); the remainder is queued on a new
      `env.soil.slowReleaseQueue: Array<{N, P, K, remainingDays}>` field
      (`.default([])` — backward-compatible with pre-Q8.7 saves via safeParse,
      no schema-version bump, mirroring the `nutrientRunoff` / `airQuality`
      precedent). A new `drainSlowRelease(env, stepDays)` pure helper in
      `resources/nutrients.ts` runs in `ResourceSystem` (slot #4, sole owner of
      `env.soil.nutrients`) BEFORE `computeNutrientBalance` each tick — it
      releases a time-proportional fraction (`entry.{nutrient} × stepDays /
      remainingDays`, a constant per-tick rate since remaining amount + time
      shrink proportionally → full dose released exactly over the configured
      duration regardless of sim step rate), capped at capacity (overflow lost
      to leach/runoff; entry still drains at its intended rate → deterministic
      lifetime). Optional `releaseDurationDays` on the action (default
      `PROVISIONAL_SLOW_RELEASE_DURATION_DAYS` = 14). For instant fertilizers
      (`slowReleaseFraction: 1.0` — balanced/urea) `'slow'` is a no-op (0
      queued). The intrinsic contamination + organic matter scale with the FULL
      units (the fertilizer's salts/organic matter enter the soil regardless of
      release mode). **Zero DR-1 / W57-100yr / W77-25yr / design-promise-bot
      impact**: those tests invoke `apply-fertilizer` with `fertilizer:compost`
      but do NOT set `releaseMode` → instant → today's exact trajectories
      (they assert only loose thresholds — deathDay, collapseDay,
      tree-survives-horizon — not exact `soil.nutrients`). Zero determinism
      risk (the determinism-acceptance test doesn't invoke `apply-fertilizer`).
      shared + sim typecheck ✓; shared + sim suite 1384/1384 ✓ (+10 Q8.7
      tests: 8 pure — slow/instant/no-op/custom-duration/drain-linear/
      drain-empty/drain-cap; 2 integration — dispatch+ResourceSystem drain +
      backward-compat). Residual (deferred): the existing
      `slowReleaseFraction: 0.3` on `compost` is NOT auto-honored (only opt-in
      via `releaseMode: 'slow'`) — wiring it to fire automatically on every
      compost application would shift the DR-1 / W57 / W77 trajectories (a
      balance-affecting change requiring re-baselining the long-horizon
      report); the opt-in path lets callers opt in per-application without
      that cost.
      **Findings (Q5.2, DONE 2026-12-03):** built the sun disk + smokestack
      industrial skyline as two new additive render passes in
      `packages/rendering/src/canvas-tree-renderer.ts`, driven entirely by
      existing `EnvironmentRenderData` fields (`timeOfDay`, `pollutionLevel`)
      — no schema change, no sim change, no `EnvironmentRenderData` shape
      change. The sun (`_renderSun`, called inside `_renderSky` between the
      gradient + the cloud overlay so clouds occlude it) arcs across the sky
      with `timeOfDay`: rises at dawn (0.25), peaks at noon (0.5, apex at 12%
      of canvas height), sets at dusk (0.75), absent at night. Its fill lerps
      clean pale-yellow (`#fff2b0`) → polluted orange-red (`#d05a2a`) with
      `pollutionLevel` + its opacity drops from 1.0 → 0.35 — a smoggy
      atmosphere literally dims + reddens the sun (mirrors real-world smog
      sunsets), giving the player an at-a-glance atmospheric-degradation read
      alongside the existing haze overlay. The smokestacks
      (`_renderSmokestacks`, called after `_renderSky` but before `_renderGround`
      so the ground horizon sits in front of the stack bases) are a back-layer
      industrial silhouette whose count (1 → 4), height (0 → 32% of canvas),
      and opacity (0 → 0.85) all scale with `pollutionLevel`; below
      `SMOKESTACK_MIN_POLLUTION` (0.08) no stacks are drawn (a pristine
      horizon). Each active stack emits `PLUMES_PER_STACK` (3) drifting smoke
      puffs whose positions are a pure function of `_timeAccumMs` + stack/puff
      indices — deterministic, no `Math.random` (keeps the render path
      test-stable + consistent with the particle-pool determinism rule).
      Stacks flank the tree (a 20%-width centre gap keeps the trunk unobscured).
      The existing `_renderPollutionHaze` (the "haze" of Q5.2) is unchanged —
      it already covered the full-scene smog wash; the new sun + smokestacks
      add the two missing celestial + industrial readouts. 12 new
      `@provisional` constants in `constants/rendering.ts` (sun: radius, clean
      + polluted colors, min opacity, apex-Y fraction; smokestacks: max count,
      color, max height + opacity, min-pollution threshold, plume radius +
      per-stack count) — all visual-tuning knobs, promotable to `decided.ts`
      after playtest. Purely additive to the production Canvas renderer; the
      headless + SVG + WebGL backends are untouched (headless is a no-op
      snapshotter; SVG/WebGL are deferred W64/W65 stubs). One existing test
      adjusted: the "dead stump draws no arcs" snapshot test was rendering at
      noon (where the new sun adds an arc) — switched its env to midnight
      (timeOfDay 0, no sun) so the `arc === 0` assertion stays meaningful;
      the test's intent (stump = no leaves + no damage markers) is
      time-of-day-independent. 8 new Q5.2 tests (sun drawn at noon / absent at
      midnight / arcs dawn<noon<dusk / dims under pollution; smokestacks
      absent at pollution 0 / present at high pollution / plumes drift over
      time / no-throw across the full 0→1 pollution × day-phase range).
      rendering typecheck ✓; rendering suite 176/176 ✓ (was 168); web
      tree/dashboard/common suite 121/121 ✓.
- [x] **W92** Tier 2 cosmetic line — environment/background skins (Q4.1:
      time-of-day moods + biome backdrops), then tree skins. Reuses the W67
      catalog infra. Deferred Phase 4 cosmetics stay gated on commercial release
      (Q4.2); extra save slots tied to payment forbidden (Q4.3). **DONE
      2026-12-03 — environment skins shipped** (the first half of the line):
      `EnvironmentSkin` descriptor + `ENVIRONMENT_SKINS` registry (6 skins:
      Classic default + Golden Hour / Twilight mood overrides + Misty Mountains
      / Desert Dunes / Northern Lights biome backdrops) +
      `resolveEnvironmentSkin` / `resolveFlatSkyColor` resolvers in a new
      `packages/rendering/src/environment-skins.ts` (mirrors `currency-visuals`).
      Catalog Pack 4 (`pack:environment-skins`) registered 6 entries with a new
      `CosmeticAssets.environmentSkinId` asset ref; Classic is `unlock:default`,
      the rest `unlock:free` (no storefront — Q4.2 paid cosmetics gate on
      commercial release). All three renderers consume the skin: Canvas
      `_renderSky` applies per-phase sky-anchor overrides (gradient stops) +
      a new `_renderBackdrop` draws mountains/dunes/aurora silhouettes (z-order
      sky → backdrop → sun → smokestacks → ground → tree); SVG resolves a flat
      sky fill via `resolveFlatSkyColor` + draws a mountains/dunes `<path>`;
      WebGL resolves the flat clear colour. `setEnvironmentSkin` hot-swaps at
      runtime. Web wiring: `TreeViewProps.environmentSkin` + TreeView rAF
      hot-swap + `page.tsx` resolves `ui.cosmetic.selections.environment` →
      catalog entry → `environmentSkinId` → skin (mirrors the currency path).
      The existing `CosmeticCatalogPanel` lists the new category automatically
      (it iterates `ALL_COSMETIC_CATEGORIES`). Tree-skin palette application
      (Pack 3) remains a future increment (catalog entries + selection already
      ship; the renderer reads `treeSkinId` later). Tests: environment-skins
      10 ✓, catalog cross-ref (every env entry → real skin, no orphans) ✓,
      canvas sky-override + backdrop (mountains/dunes/aurora night-only) ✓,
      SVG sky-override + backdrop ✓, WebGL skin applied ✓, store selection ✓.
      rendering 208 ✓, web 598 ✓ (3 pre-existing TreeView aria-label failures
      unrelated — Q12.3 stale tests).

---

## Launch-readiness verdict

With Phase A done + W72 resolved (BLOCK retained), the only true launch-gate
left is **W82 — the 100yr balance validation run** (DR-14 qualification 2): the
DR-1 balance/economy constants + the `moneySupplyGrowth` cap stay provisional
until the on-demand 100yr runner passes. W57's DR-1 targets already pass at 5yr
+ 25yr (`DECISIONS.md:243`) — necessary but not sufficient. Everything else in
B/C/D/E is depth/polish/implementation, not gating.

---

## Changelog

- 2026-12-04 — **Field Notebook layout (lean into the naturist identity).**
  Switched the implemented shell from Captain's Console (horizontal text tabs)
  to the **Field Notebook** layout the showcase explored. The tree becomes a
  framed, captioned botanical PLATE (`The Original Tree · Day N · Season`),
  always visible on every page. Below it a two-page SPREAD: the left leaf is a
  numbered INDEX of the five systems, each with a one-line live status derived
  from real state (Tree `Healthy · 78%`, Economy `$1,240`, Automation `2 on`,
  Progression `2/6`, World `Autumn`) — no placeholders; the right leaf is the
  active system's panels; divider tabs on the fore-edge are a parallel
  quick-switch that stays in sync with the index (verified: clicking a divider
  tab updates the index's `aria-selected` + mounts the right panels).
  `globals.css` swaps the Captain's Console tab CSS for `.ct-tree-plate` /
  `.ct-spread` / `.ct-page-left` / `.ct-index-item` / `.ct-page-right` /
  `.ct-divtab` + tier adaptations + a mobile collapse (≤640px: index →
  horizontal strip, divider tabs hide). `page.tsx` adds narrow
  automation-count + objectives-done selectors for the index statuses. The page
  still never scrolls (`pageScroll:false` verified at 1440 + 375 across all 3
  tiers). The `page.test.tsx` tab contract is unchanged (index items carry
  `role="tab"` + `tab-{id}` testids). 567 web tests green; typecheck clean;
  build OK.
- 2026-12-04 — **UI flow rework: no-scroll tabbed shell + 5×3 redesign showcase.**
  Replaced the simple/advanced-toggle layout (which hid 15 panels behind a
  toggle + a wall of scroll) with a fixed-height shell that flows screen-to-
  screen without page scrolling:
  - **Shell** (`page.tsx` rewritten + `.ct-shell` CSS in `globals.css`): tree
    banner always at the top (visible on every tab) → a 5-tab bar (Tree ·
    Economy · Automation · Progression · World, grouping the 15 panels by
    system) → a single internally-scrolling content region → a status bar with
    speed + save/load/new-game + always-visible cash/day vitals. The page
    itself never scrolls (`100dvh` flex shell; verified `pageScroll:false` at
    1440 / 820 / 375). The `ui.advancedView` field + `AdvancedViewToggle`
    component remain in the codebase, unused (superseded by the tab bar).
  - **Anti-AI redesign** applied across **5 layouts × 3 themes = 15
    combinations** in `download/ui-redesign-showcase.html` (Captain's Console
    / Split Ledger / HUD Dock / Field Notebook / Teletype Console × Brutalist
    / Neutral / Floral). Each layout is a distinct way to present the buttons
    + flow (text tabs / vertical icon rail / dock pills / divider tabs / F-key
    menu). Recommended layout (Captain's Console) implemented in the real game
    across all 3 tiers (the score-driven theme system auto-themes the shell).
  - **Anti-AI compliance:** stripped decorative emoji from panel titles +
    buttons (23→0); tabular numerals on all stats; ARIA tablist/tabpanel;
    `prefers-reduced-motion` guard on shell transitions + the brutalist
    press-translate; 44px touch targets; no purple/neon/`rounded-2xl`/icon-card
    clichés. Contrast AA (brutalist `#c0c0bc` vs ink ≈ 9:1).
  - **Test update:** `page.test.tsx` rewritten for the tab contract (8 tests:
    shell mounts, 5 tabs, default Economy, tab switching mounts/unmounts panels,
    simState untouched on tab switch, save/load/new-game + notifications
    preserved). Needed change: the old suite encoded the simple/advanced
    contract this redesign replaces.
  - Verified: 567 web tests green; typecheck clean; production build ✓;
    before/after screenshots at desktop + mobile in `download/` (before
    `pageScroll:true` → after `pageScroll:false`).
- 2026-12-03 — **aesthetic tier distinctness v2 — push to full identity**
  (Brutalist + Floral). v1 added discrete structural layers but the two
  end-tiers still read as only mildly-different Neutral. v2 pushes each to a
  full, unmistakable identity:
  - **Display fonts** (self-hosted): Oswald (condensed grotesque) → brutalist
    headings; Caveat (handwritten) → floral headings. Tried `next/font/google`
    first but its build-time fetch threw `Cannot read properties of null` in
    the google loader (Next 15.5 fragility), so reverted to SELF-HOSTED woff2
    under `apps/web/public/fonts/` (oswald-latin.woff2, caveat-latin.woff2) +
    `@font-face` in globals.css → CSS vars `--ct-font-brutalist-display` /
    `--ct-font-floral-display`, each with a system-font fallback. No build-time
    fetch, no runtime external request (fully posture-aligned).
  - **Brutalist**: cold concrete-grey body (#c0c0bc, AA-safe for ink-soft at
    ~5:1 — fixes a latent v1 issue where #aeaeb1 failed 4.5:1 for ink-soft on
    the body), denser 24px exposed-joint grid + a diagonal hazard-stripe top
    vignette; Oswald uppercase 0.14em-tracked headings; 3px solid ink + 5px
    offset-shadow stamped buttons (collapse-to-0 + translate on :active);
    3px ink inputs; `.ct-panel` cards = 3px solid ink border + 4px hard offset
    shadow + a black/caution-yellow hazard-stripe bar across the top edge.
  - **Floral**: foxed warm parchment (pressed-leaf stains + brown foxing spots
    + ledger rules); Caveat handwritten headings (`.smallcaps` panel labels
    excluded → stay serif + turn italic, a caption-tier handwriting); soft
    pill buttons (9999px + diffuse shadow + italic); `.ct-panel` cards = warm
    cream fill + 1px leaf border + soft outer shadow + inset leaf hairline +
    0.5rem radius, with two pressed-note accents — a leaf-tinted washi-tape
    strip pinned askew across the top edge (`::before`) + a faint pressed-leaf
    line drawing in the bottom-right corner (`::after`, inline SVG).
  - **Neutral**: UNCHANGED (no `[data-aesthetic-tier="neutral"]` rule; SSR /
    score 4–6 → `:root` defaults).
  - Added a stable `ct-panel` marker class to `Panel.tsx` (no rule of its own)
    as the card-level theming hook.
  - Verified: headless-Chromium computed-style extraction (Oswald + Caveat
    load; brutalist btn 3px/5px shadow, panel 3px/4px shadow + hazard
    `::before`; floral btn 9999px, panel 8px radius + leaf-tinted rotated
    `::before` + pressed-leaf SVG `::after`; neutral btn shadow none + panel
    `::before` none — unchanged); production `next build` ✓; prod server
    serves both woff2 (HTTP 200, `font/woff2`) + the built CSS bundle contains
    `CT Oswald`/`CT Caveat` + both vars + both filenames + `data-aesthetic-tier`;
    aesthetic/common/dashboard 181 ✓; typecheck clean.
- 2026-12-03 — **aesthetic tier distinctness** (Brutalist + Floral vs Neutral).
  The score-driven palette/radius/font vars interpolate smoothly, but the two
  end-tiers read as only mildly-different Neutral — same button silhouette,
  border weight, + heading typography. Added discrete `[data-aesthetic-tier]`
  structural CSS layers in globals.css ON TOP of the interpolated color:
  Brutalist = concrete-grey bg + hard exposed-joint grid, uppercase tracked
  mono headings, stamped offset-shadow square buttons (2px ink border, solid
  3px offset that collapses to 0 on `:active` + translates the button — the
  "stamped plate" press), 2px ink inputs; Floral = warm parchment + pressed-
  leaf botanical stains, italic serif headings, soft pill buttons (9999px
  radius + diffuse shadow + italic Georgia label), soft-radius inputs.
  Brutalist font stack upgraded from Courier to a geometric-mono stack
  (ui-monospace / Cascadia Code / Source Code Pro / Menlo / Consolas → Courier
  fallback). Neutral is UNCHANGED (no `[data-aesthetic-tier="neutral"]` rule;
  SSR/no-attribute → neutral `:root` defaults). `.rounded-full` / `.rounded-none`
  (pips, avatars, progress rings) are excluded from the silhouette override.
  Verified via headless-Chromium computed-style extraction: brutalist button
  radius 0 / shadow `3px 3px 0` / uppercase; floral button radius 9999px /
  shadow soft diffuse / italic; neutral button radius 1px / shadow none.
  Aesthetic/settings 84 ✓, common/dashboard 112 ✓.
- 2026-12-03 — **W92 (Q4.1)** environment/background skins — the first half of
  the Tier 2 cosmetic line. New `EnvironmentSkin` descriptor + 6-skin registry
  (Classic default + Golden Hour / Twilight mood overrides + Misty Mountains /
  Desert Dunes / Northern Lights biome backdrops) + resolvers in
  `packages/rendering/src/environment-skins.ts`. Catalog Pack 4
  (`pack:environment-skins`) registered with a new
  `CosmeticAssets.environmentSkinId` asset ref (Classic `unlock:default`, rest
  `unlock:free` — no storefront; Q4.2 paid cosmetics gate on commercial
  release). All three renderers consume the skin: Canvas applies per-phase
  sky-anchor overrides (gradient stops) + draws a mountains/dunes/aurora
  backdrop silhouette (`_renderBackdrop`, z-order sky → backdrop → sun →
  smokestacks → ground → tree); SVG resolves a flat sky fill + backdrop path;
  WebGL resolves the flat clear colour. `setEnvironmentSkin` hot-swaps at
  runtime. Web wiring via `TreeViewProps.environmentSkin` + `page.tsx` resolves
  `ui.cosmetic.selections.environment` → skin (mirrors the currency path); the
  existing `CosmeticCatalogPanel` lists the new category automatically. Tree-skin
  palette application (Pack 3) remains a future increment. rendering 208 ✓, web
  598 ✓ (3 pre-existing Q12.3 aria-label failures unrelated).
- 2026-12-03 — **leafCount authoritative** (every leaf visible + clickable).
  `buildTreeLayout` was generating `round(120 × foliageDensity)` slots + the
  Canvas renderer then drew `round(slots × canopyFactor × density ×
  conditionFactor)` of them — density applied twice, fully decoupled from
  `tree.leafCount`. A "20 leaves" tree could draw ~5. Fix: layout generates a
  fixed pool of `PROVISIONAL_RENDER_MAX_LEAF_SLOTS` (256, > max content
  leafCapacity of 200); each backend draws exactly the first `tree.leafCount`
  of them. Positions stay cache-stable (leafCount is NOT in the structural
  signature → the LCG seed + every slot's position is fixed as leaves
  grow/drop). Exposed `renderer.cachedActiveLeafCount` (== drawn == clickable).
  Palm fronds fixed at the biological 14 (silhouette stems, not money-leaves).
  Rendering 185→208 ✓.
- 2026-12-02 — **W91 / Q8.7** slow-release fertilizer (opt-in additive
  mechanic). The `slowReleaseFraction` field on `fertilizerCompositionSchema`
  (default 1.0, 0.3 on compost) was a STUB — `applyFertilizer` never read it.
  Now honored only when the caller opts in via a new optional `releaseMode:
  'instant' | 'slow'` on `applyFertilizerActionSchema` (default absent =
  'instant' = today's behavior). When 'slow': `slowReleaseFraction` of the NPK
  is added instantly, the remainder queued on a new `env.soil.slowReleaseQueue`
  field (`.default([])`, backward-compatible — no schema-version bump). A new
  `drainSlowRelease` helper runs in ResourceSystem (slot #4) before
  `computeNutrientBalance` each tick, releasing a time-proportional fraction
  (constant per-tick rate, step-rate-independent, capped at capacity with
  overflow lost). Optional `releaseDurationDays` (default 14). For instant
  fertilizers (balanced/urea) 'slow' is a no-op. Zero DR-1 / W57 / W77 /
  determinism impact (those tests don't set `releaseMode` → instant →
  unchanged). shared + sim typecheck ✓; suite 1384/1384 ✓ (+10 tests).
- 2026-12-02 — **W91 / Q9.3 + Q11.1** per-input consumptionRatios + event-
  policy wiring verification. Q9.3: added optional `consumptionRatio` to
  `resourceCostSchema` (absent = 1.0, backward-compatible) + an
  `effectiveConsumptionAmount` helper applied in both `hasResources` +
  `deductResources` (`automation/execute.ts`) so the pre-check + debit agree;
  models efficiency/loss (0.8 = 80% consumed). Zero balance change (no content
  sets a non-default ratio) + zero DR-1 impact (bots bypass executeAutomation);
  +2 automation tests. Q11.1: verified ALREADY DONE (commit `3b11542`,
  2026-11-18) — `SystemContext.events` threads the live per-step accumulator to
  `AutomationSystem` (slot #9) → `evaluatePolicy` matches `eventType` via
  `tickEvents.includes`; 2 passing tests, determinism green. Updated 3 stale
  docs (ROADMAP / DECISIONS / offline-automation §6.1) that still described the
  pre-wiring "always condition-not-met" state. Residual gap (slots #10–#12
  events invisible to slot #9) documented as a separate determinism-affecting
  follow-up. shared + sim typecheck ✓; automation+progression+migration 126/126
  ✓.
- 2026-12-02 — **W91 / Q7.2** research-unlock gating on equipment/business
  (resolves the named `R-P9-3` carry-forward): added an optional
  `requiredResearch: z.string().min(1).optional()` field to
  `equipmentDefinitionSchema` + `businessTypeDefinitionSchema` (default
  undefined = always allowed — backward-compatible), a `ResearchNotUnlockedError`
  class + a `requireResearchUnlocked(state, requiredResearch, contextId)` helper
  (no-ops when undefined, throws when set-but-not-unlocked), + wired the gate
  into `purchaseEquipmentHandler` + `purchaseBusinessHandler` (after content
  resolution, BEFORE the money transfer — a rejected purchase moves no money).
  Gated 3 tier-2 equipment on their thematic automation research nodes:
  SPRINKLER_T2 → `research:advanced-irrigation`, SPREADER_T2 →
  `research:precision-fertilization`, HARVESTER_T2 →
  `research:autonomous-harvesting` (+ added the reverse `effects.unlocks`
  mapping on those nodes). These 3 equipment were purchased in 0 test files →
  zero regressions. NO determinism/DR-1 impact (bots don't touch progression or
  tier-2 equipment). +2 automation tests (rejected-without-research +
  succeeds-after-unlock). shared + sim + content typecheck ✓; shared + sim
  suite 1372/1372 ✓. Also investigated Q10.2 (CPI-weighted inflation) →
  DEFERRED: the basket index already exists (uniform-weighted); CPI-weighting
  is well-scoped (one pinning test) but BALANCE-AFFECTING (flows into well-being
  + wage pressure → shifts DR-1 trajectory, same risk class as W88b).
- 2026-12-02 — **W91 / Q9.7** severance on lay-off: the `lay-off-employees`
  handler (`business/actions.ts:799`) now charges severance — debits
  `floor(wageRate × actual × PROVISIONAL_BUSINESS_SEVERANCE_PAY_PERIODS)` (new
  constant = 7, `constants/business.ts` — one week of wages per laid-off
  employee) from `business.cash` → authority (sink, mirroring the wage sink),
  clamped to the available balance (graceful — a broke business pays what it
  can, possibly 0; the lay-off always proceeds, no throw). The `business.cash`
  mirror is synced via `syncBusinessCash`. The `employees-laid-off` event
  payload gained an optional `severancePaid: z.string().default('0')` field
  (backward-compatible, no migration). Resolves the documented `@provisional No
  severance in P8b (deferred to P8c)` carry-forward. NO determinism/DR-1 impact
  (no bot hires/lay-offs). +2 business tests (paid-when-funded +
  clamped-when-broke); existing lay-off test gained `severancePaid: '0'`
  assertions. shared + sim typecheck ✓; shared + sim suite 1370/1370 ✓. Also
  investigated Q12.3 (dynamic screen-reader description) → DEFERRED: the
  aria-label/live-region already exist + are dynamic (W56); Q12.3 is enrichment
  (species name, height, age, time-of-day, i18n) but needs species-display-name
  + locale threading to TreeView + i18n key/sentence-template decisions + stale-
  test reconciliation — not a safe single-turn add-on.
- 2026-12-02 — **W91 verification round** — investigated Q8.8 / Q11.3 / Q11.5:
  - **Q11.5** (derive `resourceConsumption` at `purchase-equipment`) — already
    DONE in P7c (commit `0cb4ec8`, R-P6-6): `purchase-equipment` calls
    `deriveResourceConsumption(definition)` at `actions.ts:399`; debit path is
    live + tested. Marked done in the roadmap; fixed the stale module-doc
    comment at `actions.ts:327-331` (said "left empty — derived in a future
    phase"). Residual gap (R-P7-6, separate): nominal per-fire amounts are local
    `@provisional` constants, not derived from `actionParams`.
  - **Q11.3** (`landUse` accumulator for `landDisturbance`) — already DONE in
    P7c (R-P6-4): `applyEnvironmentalImpact` routes `landDisturbance` →
    `landUse.degraded` from both the automation + business-operation paths, with
    a dedicated test suite. Marked done. Residual gaps (deferred, balance-
    affecting): `developed`/`protected` never incremented; player actions
    `cut-down-tree`/`harvest-leaves` route to regional `forestCoverage` not
    global `landUse.degraded` (wiring cut-down-tree → degraded ≈1.0 would trip
    the Last Tree achievement → needs determinism + achievement tests checked).
  - **Q8.8** (verify soil pH/compaction/microbial) — VERIFIED, per-field verdict:
    `microbialActivity` genuinely modeled (mutates each tick toward
    organicMatter-driven target); `compaction` half-modeled (decays but never
    increased → inert in fresh games); `ph` stubbed (read as static input, never
    mutated post-init). Fixed the stale schema doc-comment (called all three
    "stubs" — P12-D actually wired them into the read path) + the per-field
    comments + the misleading `soilDegradation` "compaction from equipment
    traffic" comment at `harvesting.ts:59` (it debits `soil.health`, not
    compaction). Wiring `compaction`-increase or `ph` dynamics is balance-
    affecting (determinism-test re-baselining) + deferred.
  Comment-only changes (no code behavior change). shared + sim typecheck ✓;
  shared + sim targeted tests (environment, automation, automation-energy-e2e)
  ✓.
- 2026-12-02 — **W91 / Q8.6** `insufficient-energy` automation skip reason:
  added the `insufficient-energy` variant to the `automation-skipped` reason
  enum (`shared/src/schemas/events-automation.ts:82`) + swapped the single
  emission site — the energy-pool pre-check in `executeAutomation`
  (`automation/execute.ts:287`) — from `insufficient-resources` to
  `insufficient-energy`. Previously the energy shortfall deliberately reused
  `insufficient-resources` ("the frozen reason enum has no insufficient-energy
  variant"); the split is a real semantic improvement — the player's
  remediation differs (build/charge solar + battery vs. acquire input
  resources) + the new reason is reachable in production (fertilization /
  irrigation / harvesting / monitoring equipment all declare positive
  `baseEnergyConsumption`). The input-resource shortfall path stays
  `insufficient-resources`. No schema migration (the event is transient; the
  Zod enum widening is backward-compatible). Updated energy-skip assertions in
  `automation-energy-e2e.test.ts` + `energy-pool.test.ts`; the inventory
  assertion in `automation.test.ts:454` is unchanged. shared + sim typecheck ✓;
  shared + sim suite 1368/1368 ✓; web event/automation/notification tests
  55/55 ✓. Also investigated Q13.2 (auto-dismiss non-actionable notifications)
  → DEFERRED: non-actionable notifications are already filtered out of the
  visible panel (the `ACTIONABLE_NOTIFICATION_CODES` whitelist gates rendering),
  so the literal framing is low-value; the valuable version (auto-dismiss stale
  actionable warnings) needs a TTL-vs-re-evaluation design decision.
- 2026-12-02 — **W88(a)** DR-6 RNG stream isolation foundation: extended
  `rngStreamsSchema` with `progression` / `environment` / `business` /
  `automation` sub-stream slots (all `rngStateSchema`, required — matching the
  existing `weather` slot) + a v21→v22 migration backfill (each → zero
  `[0,0,0,0]` = "uninitialized, fork from root to seed"). Bumped
  `CURRENT_SCHEMA_VERSION` to 22. Additive + zero behavior change — NO system
  reads or writes the new slots yet (W88(b), the actual forking-system wiring,
  is deferred: the P7d/P8b determinism tests pin the exact RNG sequences +
  re-baselining them is the real cost). The init factory, schema object-default,
  shared/biology test fixtures, + the v3→v4 migration all seed the 4 new slots
  to zero so round-trip equality + migration idempotency hold. +3 migration
  tests. shared + sim typecheck ✓; shared + sim suite 1368/1368 ✓.
- 2026-12-02 — **W85** (complete) Tier 2 constant promotion — finished the 3
  staged local-sim constants: promoted `PROVISIONAL_PRESTIGE_MULTIPLIER_PER_GENERATION`
  (Q7.6, prestige.ts) → `PRESTIGE_MULTIPLIER_PER_GENERATION`,
  `PROVISIONAL_POLICY_ADJUSTMENT_RATE` (Q14.2, events/global.ts) →
  `POLICY_ADJUSTMENT_RATE`, + `BUSINESS_VALUATION_INTERVAL_SECONDS` (Q9.5,
  business/valuation.ts, unprefixed) from local sim `const`s to `decided.ts`.
  Each re-exported from its topical constants file (progression.ts / events.ts /
  business.ts) under the old name; the originating file imports it from
  `@capitalist-tree/shared`. No value change (0.1 / 0.05 / 86400); no consumer
  rewrite (POLICY_CONSTANTS + all usage sites unchanged). shared + sim typecheck
  ✓; shared + sim suite 1365/1365 ✓.
- 2026-12-01 — **W90** Natural Balance sliding-window stability check (Q7.4):
  replaced the `ecosystemResilience > 0.8` proxy (static "healthy now") with a
  real year-over-year stability check — `eventState.global.stabilityHistory`
  (yearly snapshots, capped at 3), recorded once per sim-year by the
  ProgressionSystem. sustainFrac = stable transitions / 2 (need 2 stable years
  for full progress). v20→v21 migration (backfill `[]`). shared + sim typecheck
  ✓; shared + sim suite 1365/1365 ✓.
- 2026-12-01 — **W89** cumulative-extraction ledger (Q7.3): replaced the Last
  Tree achievement's `economy.totalSinks` proxy (monetary destruction, not
  extraction) with a real `economy.cumulativeExtraction` counter — incremented
  by extraction-level (`supplyChainLevel === 0`) business market-sale revenue in
  `operateBusiness`. v19→v20 migration (backfill `'0'`); threshold renamed
  `PROVISIONAL_ACHIEVEMENT_EXTRACTION_REVENUE_THRESHOLD` (value retained 1M;
  retune after playtest). shared + sim typecheck ✓; shared + sim suite
  1361/1361 ✓.
- 2026-12-01 — **DR-14 design-decision sweep**: 62 open decisions across 16
  topics resolved (all accepted defaults + 3 binding qualifications). The open
  design queue is closed; implementation moves to Phase E. See DECISIONS.md
  §DR-14. GAP-17/31/28 resolution banners added; Tier 5 re-verified against code
  (10 verified, 1 partial → W84, 1 not-verified → W83).
- 2026-12-01 — **W82** 100yr launch-gate smoke-verified: the
  `_w57-long-horizon-100yr.test.ts` runner at `DR1_HORIZON_YEARS=1` (30.8s)
  produces a well-formed checkpoint report at
  `download/dr1-long-horizon-100yr-report.md`. The full 100yr run (~45min–2hr) is
  a CI job (exceeds the sandbox limit); the exact command + the
  vitest.config.ts exclude-toggle are documented in the W82 entry. The gate
  itself (promote DR-1 constants + activate moneySupplyGrowth cap) stays open
  until the 100yr run passes in CI.
- 2026-12-01 — **W85** (partial) Tier 2 constant promotion: promoted
  `PROVISIONAL_ACHIEVEMENT_CHECK_INTERVAL_TICKS` (Q7.5) +
  `PROVISIONAL_REGIONAL_AGGREGATION_WEIGHTS` (Q14.1) to `decided.ts` (pure
  re-export, no value change). 3 local-sim constants (prestige/policy/valuation)
  staged — need cross-package import rewiring. sim typecheck ✓ + 1285/1285 ✓.
- 2026-12-01 — **W83** P8-8 doc reconciliation: business.md R-P8-8 section
  corrected (equipment/labor/land markets ARE built, lazily seeded — not
  deferred).
- 2026-12-01 — **W84** R-P10-6 targeted-clone invariant test added
  (`w84-targeted-clone.test.ts`, 13 tests) — each system shares the majority of
  its slices by reference (no full per-tick deep-clone).
- 2026-12-01 — **W86** events/random.ts seasonFromDay unified to the 120-day
  calendar — deleted the local 365-day derivation; event triggers now read
  `state.clock.season` (climate-aware). Fixed events-random.test.ts assumption.
- 2026-12-01 — **W87** rendering.md P4c "TBD" tracker dropped (W67/W65 shipped
  the substantive parts).
- 2026-12-01 — fixed pre-existing w68-audio count staleness (W67 added a 2nd
  ambient; test now asserts 2 ambients + 3 SFX + 5 total). sim suite 1285/1285 ✓.
- 2026-11-25 — initial audit + roadmap created.
- 2026-11-25 — W72 RESOLVED: concurrent-tab BLOCK retained for launch; DR-10
  re-reviewed with post-launch revisit criterion.
- 2026-11-25 — W60 RESOLVED: trait-effects `default:` now throws (loud failure
  for defined-but-unwired traits); +trait-effects-w60.test.ts.
- 2026-11-25 — W77 RESOLVED (by design): sub-step remainder already carried by
  the consumer's fixed-timestep accumulator; RV1-3 clarified as non-defect in
  MASTER-REVIEW (no code change — moving carry into `advance` would break purity).
- 2026-11-25 — W76 RESOLVED: RV5-F8 marked RESOLVED in MASTER-REVIEW (v0
  unsupported already documented in simulation.md + defaults.ts).
- 2026-11-25 — W79: corrected two confirmed-stale doc sections (progression.md
  R-P9-2 trait-effects wiring → DONE W9/W32; ui.md P5d phase status → Shipped).
- 2026-11-25 — W57 RESOLVED: 100yr long-horizon runner shipped
  (`_w57-long-horizon-100yr.test.ts`, env-configurable via `DR1_HORIZON_YEARS`,
  smoke-tested at 1yr); DECISIONS/MASTER-REVIEW updated (25yr+100yr runners now
  both exist). Full 100yr run is on-demand (~45min).
- 2026-11-25 — W78 RESOLVED: biology-system.test.ts hang no longer reproduces
  (23/23 in ~22s); root cause was the structural-growth runaway fixed by
  W80/W81; DECISIONS.md hang mentions updated (3 sites).
- 2026-11-25 — W73: created `decided.ts` + promoted 10 structural constants
  from `provisional.ts` (backward-compat aliases, zero import-site breakage);
  typecheck (shared+sim) + 39 tests ✓. Balance constants stay provisional.
- 2026-11-25 — W58: `deriveIssuancePolicy` wires `monetaryPolicy` into the
  authority (cooling fee ← inflationTarget, trust-gated + capped; moneySupplyGrowth
  ← growable cap formula, gated W58b); implemented the dead `issuanceFeeFraction`
  application; EconomySystem derives policy per-tick. Full sim suite 1244/1244 ✓.
- 2026-11-25 — W74: objectives richer persistence — `objectives.details`
  (achievedAt/category/reward) + `OBJECTIVE_METADATA` + `recordObjectiveAchievements`
  (pure writer); schema v18→v19 migration backfills `details: {}`. shared 73 ✓,
  sim 1251 ✓.

**Phase B complete (2026-11-25):** W73, W58, W74 all resolved. The core sim is
tightened — provisional structural constants promoted to `decided.ts`, the
monetary-policy levers wired into authority issuance, + objective completion
persists rich metadata. See the per-item checkboxes above.

- 2026-11-25 — W62: hand-authored the 25 factory species as full `TreeSpecies`
  objects (generator `scripts/w62-species-generator.py`, balance-consistent via
  the factory formulas); fixed the evergreen-broadleaf form bug + the
  SENEAGAL→SENEGAL typo. content typecheck ✓, species 31 ✓, sim 1251 ✓.
- 2026-11-26 — W63: species silhouettes — extended `SPECIES_SHAPE_BY_ID` to all
  27 species + implemented per-shape canopy geometry (`canopyGeometryForShape`:
  disc/cone/fan distributions; palm branchDepth=0). The shape was cached but not
  drawn before; now each species renders a distinct silhouette. rendering 127 ✓.
- 2026-11-26 — W64/W65: SVG + WebGL renderers — extracted the canvas layout to a
  shared `tree-layout.ts` (`buildTreeLayout` + `treeStructureSignature` +
  `canopyGeometryForShape`) + `render-colors.ts` so all three backends paint the
  same geometry; shipped `SvgTreeRenderer` (SVG markup into a container) +
  `WebGlTreeRenderer` (GL_LINES branches + GL_POINTS leaves, minimal shader
  program). The factory's svg/webgl cases no longer throw. rendering 144 ✓.
- 2026-11-26 — Darkness fix: the scene was super-dark no matter the time/weather
  because the night light level (0.25) stacked a 75% black overlay on a near-black
  night sky (#0a0a1f) + the sim starts at midnight. Raised night 0.25→0.7, dawn/dusk
  0.7→0.9, + brightened the night sky to #1a2540/#2a3550. The scene is now 70-100%
  bright at all times. rendering 144 ✓, sim 1251 ✓.
- 2026-11-26 — Axe feature (W-axe): buy-tool action (sink transfer of 2000 minor,
  credits `state.inventory.items` with `tool:axe`, reusable) + cut-down-tree action
  (requires axe ownership; kills the tree — alive=false/stress=1/health=0/wear past
  death threshold + 'axed' damage; maxes exploitation via `applyPlayerEnvironmentalImpact`
  trashing the home region — no `exploitation` field exists; sells wood via
  `computeTimberYield` = biomassScore × quality × `PROVISIONAL_TIMBER_VALUE_PER_BIOMASS_MINOR`).
  Both money flows through `transfer()` so conservation holds. +9 tests; sim 1260 ✓.
- 2026-11-26 — W68 audio variety: 1 ambient (`ambient:forest`) + 3 SFX
  (`sfx:purchase`/`sfx:notify`/`sfx:error`; NO weather/harvest/seasonal). New audio
  content registry + `play-sound` SimulationEvent + `HeadlessAudioPlayer` stub.
  Wired play-sound into the axe actions (buy→purchase, cut-success→notify,
  cut-warnings→error). +12 tests; sim 1272 ✓.
- 2026-11-30 — W69 i18n deeper strings: expanded the translation table 25 → 61
  keys, all populated across en/zh-CN/es (UI chrome only). Added axe + W68 audio
  strings, common button chrome, settings sections, deeper panels/speed, tree-
  status, money, + severity labels. New tests assert full locale coverage (no
  fallback) + no key-set drift. content 31 ✓.
- 2026-11-30 — W66 palm render type: added `TreeLayout.fronds` (palm-only,
  ~14 evenly-spaced stems radiating from the apex) + a `FROND_COLOR` constant.
  All three visual renderers (SVG/Canvas/WebGL) now render the frond crown with
  the distinct dark-green color; broadleaf/conifer/stumps have empty fronds.
  New layout tests (palm fronds exist, single apex, downward, density-scaled;
  others empty) + updated the W64 SVG palm line-count test. rendering 151 ✓.
- 2026-11-30 — W67 cosmetic catalog + Packs 2-N (GAP-28): catalog infrastructure
  in `packages/rendering/src/cosmetics/` (CosmeticDefinition/CosmeticState +
  COSMETIC_CATALOG registry + pure logic) + Packs 1–3 registered (particle
  flourishes, The Forest Collection, Rare Materials). Pack 2 ships a 4th
  CurrencyVisual (Botanical Engraving), a 2nd ambient sound (Forest Morning), +
  a Woodland UI theme. Web: `cosmetic` store slice + persistence,
  `CosmeticCatalogPanel` in SettingsModal, `useCosmeticTheme` hook + Woodland
  CSS overlay, + fixed the production TreeView currency-prop gap. Catalog logic
  17 ✓ + cosmetic store/panel 11 ✓; content 31 ✓, rendering 168 ✓, web 566 ✓.

**Phase A complete (2026-11-25):** W72, W57, W60, W77, W76, W79, W78 all
resolved. The only true launch-gate (W72 warn-vs-block re-review) is decided —
BLOCK retained. See the per-item checkboxes above.

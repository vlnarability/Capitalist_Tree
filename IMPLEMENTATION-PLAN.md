# IMPLEMENTATION-PLAN.md — Roadmap for All FUTURE.md Features

This document covers the implementation + testing plan for all 63 ideas in
FUTURE.md (16 eco + 16 exploit + 13 universal + 18 gap-closers). It is
organized into 12 phases, each with a clear scope, estimated effort,
dependency graph, and testing strategy.

**Convention:** Each phase is a set of PRs that can be developed + merged
independently. Phases are ordered by dependency (earlier phases unlock
later ones) + by impact (high-impact features come first).

---

## Architecture Principles

1. **Content is data.** Every new business, equipment, research node, event,
   and NPC is a pure data object in `packages/content/src/` — no engine logic
   in content files. The engine reads content via registry lookups
   (`getEquipmentById`, `getBusinessTypeById`, etc.).

2. **Actions are schema-first.** Every new player action follows the existing
   pattern: Zod schema in `packages/shared/src/schemas/actions-*.ts` → handler
   in `packages/simulation/src/actions/handlers.ts` → action factory in
   `apps/web/lib/actions.ts` → UI component in `apps/web/components/`.

3. **State is additive.** New state fields (e.g. `forestryLicense`,
   `wellBeing`, `aquaticBiodiversity`) are added to the game-state schema with
   `.default(...)` so existing saves parse cleanly. Migrations backfill the
   defaults.

4. **Tests are deterministic.** Every new mechanic is tested with deterministic
   seeds (no `Date.now()` or `Math.random()` in the engine). Event-triggered
   mechanics use the existing `Rng.fork()` pattern.

5. **UI follows the subindex pattern.** Every new panel gets a `Panel` with an
   `id` + a subtab entry in the `SUBTABS` map in `page.tsx`. The subindex
   navigation auto-includes it.

---

## Phase 1: Foundation — Systems & State (Weeks 1-3)

**Goal:** Add the shared state fields, sub-indicators, and engine systems that
all later phases depend on.

### 1A: New State Fields + Sub-indicators

**Scope:**
- `player.wellBeing`: 0-1 sub-indicator (drops with exploit actions, rises
  with rest + eco actions). Drives the max shift length (12h at wellBeing >
  0.5, 8h at 0.3-0.5, 6h below 0.3).
- `player.guilt`: 0-1 sub-indicator (rises from cutting old-growth tree,
  sweatshop ownership, illegal dumping). Permanently reduces stewardship by
  `guilt × 1` (clamped).
- `environment.aquaticBiodiversity`: 0-1 sub-indicator (driven by overfishing,
  wetlands, riparian buffers). Factored into the global biodiversity rollup.
- `environment.environmentalAwareness`: 0-1 sub-indicator (raised by the
  Forest School). Reduces pollution event severity by `awareness × 50%`.
- `eventState.global.factions`: record of NPC faction influence levels
  (Industrial Lobby, Conservationist Guild, etc.).
- `eventState.global.echoes`: persistent state from previous generations
  (haunted forest, blessed soil, cursed stump).
- `forestryLicense`: boolean (already implemented in PR #4 as an ad-hoc field;
  formalize into the schema).

**Files:**
- `packages/shared/src/schemas/game-state.ts` — add fields with defaults
- `packages/shared/src/schemas/player.ts` — wellBeing, guilt
- `packages/shared/src/schemas/events-biology.ts` — aquaticBiodiversity, environmentalAwareness
- `packages/simulation/src/initial-state.ts` — seed defaults
- `packages/shared/src/migrations/` — migration for existing saves

**Testing:**
- Unit test: every new field has a `.default()` + parses cleanly from a v1
  save with the field missing.
- Unit test: `wellBeing` drops by the expected amount from each exploit action.
- Integration test: `aquaticBiodiversity` factors into the global biodiversity
  rollup.

### 1B: Multi-Region World Map

**Scope:**
- Expand `eventState.global.regions` from 1 home region to a 3×3 grid (9
  regions). The player starts owning the center region; adjacent regions can
  be purchased ($500 each).
- Each region has its own biodiversity, forest coverage, soil health,
  industrial activity, and pollution. Regions interact: pollution drifts to
  adjacent regions (50% of the source region's pollution), and wildlife
  corridors connect forest patches across regions.
- The World tab gains a region map view (color-coded by health).

**Files:**
- `packages/shared/src/schemas/event-system.ts` — region grid schema
- `packages/simulation/src/events/regional.ts` — cross-region pollution drift
- `packages/simulation/src/initial-state.ts` — seed 9 regions
- `apps/web/components/world/RegionMap.tsx` — new visual component
- `apps/web/app/page.tsx` — add RegionMap to the World tab

**Testing:**
- Unit test: pollution from region A drifts to adjacent region B at 50%.
- Unit test: purchasing a region requires $500 + adjacency.
- Visual test: the region map renders 9 cells with correct color-coding.

### 1C: Achievement + Legacy Point System

**Scope:**
- `eventState.global.achievements`: a record of unlocked achievements (id +
  unlockedAt). Achievements are pure data in `packages/content/src/achievements/`.
- Legacy Points: earned from achievements, persisted across prestige resets
  in `progression.prestige.legacyPoints`. Spent on start-of-game bonuses via
  a "Legacy Shop" on the New Game screen.
- The genealogy family tree reads from the achievement record + the prestige
  history.

**Files:**
- `packages/shared/src/schemas/progression.ts` — legacyPoints field
- `packages/content/src/achievements/` — achievement definitions (63+
  achievements, one per FUTURE.md idea)
- `packages/simulation/src/progression/achievements.ts` — achievement check
  engine (runs each tick, checks conditions, unlocks)
- `apps/web/components/progression/AchievementPanel.tsx` — UI
- `apps/web/components/progression/GenealogyTree.tsx` — family tree visualization
- `apps/web/components/progression/LegacyShop.tsx` — New Game bonus selection

**Testing:**
- Unit test: each achievement's condition is evaluated correctly.
- Unit test: Legacy Points persist across prestige resets.
- Unit test: the Legacy Shop applies the selected bonus on New Game.

---

## Phase 2: Eco Content — Investments (Weeks 3-5)

**Goal:** Implement the 16 eco investment ideas from FUTURE.md.

### 2A: Eco Facilities (8 ideas)

**Scope:** Implement each as a business-type definition + purchase action +
UI panel. Each follows the existing business pattern
(`packages/content/src/businesses/`).

| Idea | Type | Cost | Key Mechanic |
|------|------|------|--------------|
| Seed Bank | Facility | $500 | Stores species, insurance against extinction |
| Wetland Restoration | Land-use | $200 | Boosts water + biodiversity, reduces flood severity |
| Pollinator Sanctuary | Facility | $150 | Boosts photosynthesis 15%, requires bio > 60% |
| Eco-Tourism Lodge | Business | $800 | Revenue scales with bio + forest |
| Riparian Buffer | Land-use | $60 | Reduces runoff 80%, boosts aquatic bio |
| Biochar Facility | Business | $400 | Waste → permanent soil health + carbon credits |
| Beekeeping Apiary | Business | $120/hive | Honey revenue + pollination, requires bio > 40% |
| Permaculture Food Forest | Business | $500 | Self-sustaining income + food + biodiversity |

**Files per idea:**
- `packages/content/src/businesses/<name>.ts` — definition
- `packages/content/src/businesses/index.ts` — register
- `packages/simulation/src/actions/handlers.ts` — purchase handler (shared
  pattern, may already exist via `purchase-business`)
- `apps/web/components/economy/<Name>Controls.tsx` — UI
- `apps/web/components/economy/index.ts` — export
- `apps/web/app/page.tsx` — add Panel to Economy tab + subtab

**Testing per idea:**
- Unit test: purchase debits cash, creates the business state.
- Unit test: the business's effect fires each tick (e.g. apiary produces
  honey, biochar boosts soil health).
- Unit test: prerequisites are enforced (apiary requires bio > 40%).
- Integration test: the business participates in the economy (revenue,
  expenses, employees).

### 2B: Eco Research + Specializations (5 ideas)

**Scope:** New research nodes + the specialization mastery system.

| Idea | Type | Key Mechanic |
|------|------|--------------|
| Mycorrhizal Network | Research | Boosts growth 20%, drought resistance |
| Composting Facility | Business + Research | Waste → compost → soil health |
| Tree Census | Action | Discovers rare species with permanent bonuses |
| Forest School | Facility | Raises environmental awareness (reduces pollution events) |
| Genetic Diversity Reservoir | Facility | Insurance against extinction, passive bio recovery |

**Specialization Masteries (Eco-D2):**
- `progression.mastery`: tracks which mastery the player is pursuing (none,
  pollinator, water, soil, forest, energy).
- When the player owns 5+ assets of the same type, the mastery activates.
- Pursuing a mastery locks out the others (UI disables the purchase buttons).
- Each mastery unlocks a unique product/ability + an ending variant.

**Files:**
- `packages/content/src/progression/research/nodes.ts` — new research nodes
- `packages/shared/src/schemas/progression.ts` — mastery field
- `packages/simulation/src/progression/masteries.ts` — mastery check engine
- `apps/web/components/progression/MasteryPanel.tsx` — UI

**Testing:**
- Unit test: each research node's bonus is applied when unlocked.
- Unit test: mastery activates at 5+ assets + locks out other masteries.
- Unit test: each mastery's unique product/ability fires correctly.

### 2C: Eco Spatial Systems (3 ideas)

**Scope:** Wildlife corridors, ecosystem synergy system, riparian buffer
placement — the spatial puzzle layer.

- `eventState.global.ecoAssets`: a record of placed eco assets with grid
  coordinates (x, y) on the home region's placement grid.
- The synergy system checks adjacencies each tick and applies bonuses/penalties.
- The World tab gains a "Placement Grid" view where the player positions
  assets.

**Files:**
- `packages/shared/src/schemas/event-system.ts` — ecoAsset placement schema
- `packages/simulation/src/systems/eco-synergy.ts` — new system (slot #13)
  that evaluates adjacencies + applies bonuses
- `apps/web/components/world/PlacementGrid.tsx` — visual grid

**Testing:**
- Unit test: adjacent synergistic assets get the bonus.
- Unit test: adjacent incompatible assets get the penalty.
- Unit test: the placement grid renders correctly with assets positioned.

---

## Phase 3: Exploit Content — Extraction Chains (Weeks 5-7)

**Goal:** Implement the 16 exploit ideas from FUTURE.md.

### 3A: Exploit Businesses (8 ideas)

| Idea | Type | Cost | Key Mechanic |
|------|------|------|--------------|
| Overfishing Fleet | Equipment | $300/boat | Aquatic bio damage, collapse at <20% |
| Hunting Lodge | Business | $400 | Trophy revenue, bio damage |
| Mining Operation | Business | $1000 | Soil degradation, toxic runoff |
| Oil Derrick | Business | $2000 | Carbon emissions, spill risk |
| Pulp Mill | Business | $1500 | Consumes foliage directly, kills tree option |
| Factory Farm | Business | $1200 | Pollution, disease risk, well-being drop |
| Plastic Plant | Business | $2000 | Permanent contamination, requires oil input |
| Coal Power Plant | Facility | $2500 | 10× solar energy, extreme emissions |

**Files per idea:** Same pattern as Phase 2A (content definition → handler →
UI → test).

**Testing per idea:**
- Unit test: the business generates revenue + applies environmental damage.
- Unit test: well-being drops from exploitative businesses.
- Unit test: the business's supply chain inputs are consumed correctly
  (e.g. plastic plant consumes oil).

### 3B: Exploit Equipment + Upgrades (4 ideas)

| Idea | Type | Key Mechanic |
|------|------|--------------|
| Clear-Cut Automation Fleet | Equipment | Autonomous logging drones, 15%/day |
| Factory Trawler | Upgrade | 3× fishing, 5× bio damage |
| Strip Mine | Upgrade | 3× mining, permanent soil damage |
| Fracking Operation | Upgrade | Eliminates spill, destroys groundwater |

**Files:**
- `packages/content/src/equipment/` — equipment definitions
- `packages/simulation/src/automation/` — automation policies for clear-cut

**Testing:**
- Unit test: each upgrade multiplies the base business's output + damage.
- Unit test: the clear-cut automation fleet fires the clear-cut action
  automatically.

### 3C: Exploit Shadow Economy (4 ideas)

| Idea | Type | Key Mechanic |
|------|------|--------------|
| Illegal Dumping | Business | Permanent contamination, fine risk |
| Smuggling Ring | Service | Tariff-free trade, interception risk |
| Real Estate Speculation | Market | Buy/sell land, market crashes |
| Monoculture Plantation | Business | 2× yield, ½ bio, 3× pest severity |

**Files:**
- `packages/shared/src/schemas/actions-economy.ts` — new action schemas
- `packages/simulation/src/actions/handlers.ts` — handlers
- `apps/web/components/economy/` — UI components

**Testing:**
- Unit test: illegal dumping raises contamination permanently.
- Unit test: smuggling ring bypasses tariffs, interception chance fires.
- Unit test: real estate prices respond to development + degradation.
- Unit test: monoculture doubles yield + halves biodiversity.

---

## Phase 4: Universal Systems (Weeks 7-9)

**Goal:** Implement the 13 universal ideas that serve all play styles.

### 4A: Event Systems (4 ideas)

| Idea | Key Mechanic |
|------|--------------|
| Seasonal Events Calendar | 2-3 events per season, visible calendar |
| Dynamic Market Events | Price spikes/crashes, 5-day advance notice |
| Dynamic NPCs | Inspector, Broker, Conservationist, Poacher (4 NPCs) |
| New Game+ Modes | 6 modifiers (Hardcore, Speed Run, Eco/Exploit/Balanced Challenge, Chaos) |

**Files:**
- `packages/content/src/events/seasonal.ts` — seasonal event definitions
- `packages/content/src/events/market-events.ts` — market event definitions
- `packages/content/src/npcs/` — NPC definitions + behavior trees
- `packages/simulation/src/events/scheduler.ts` — seasonal + market event
  scheduling
- `packages/simulation/src/systems/npc.ts` — NPC system (slot #14)
- `apps/web/components/world/EventCalendar.tsx` — calendar UI
- `apps/web/components/world/NpcPanel.tsx` — NPC interaction UI

**Testing:**
- Unit test: seasonal events fire in the correct season.
- Unit test: market events modify prices for the specified duration.
- Unit test: each NPC's visit triggers the correct action (fine, subsidy,
  quest, poaching).
- Unit test: New Game+ modifiers alter the starting state correctly.

### 4B: Meta-Progression (4 ideas)

| Idea | Key Mechanic |
|------|--------------|
| Achievement-Driven Milestone Rewards | Legacy Points from achievements, spend on New Game bonuses |
| Companion Characters | 5 recruitable NPCs with loyalty + quests |
| Time Capsule | Bury state, unearth at prestige for bonuses |
| Genealogy Family Tree | Visual lineage across prestige resets |

**Files:**
- `packages/simulation/src/progression/companions.ts` — companion system
- `packages/simulation/src/progression/time-capsule.ts` — capsule system
- `apps/web/components/progression/CompanionPanel.tsx`
- `apps/web/components/progression/GenealogyTree.tsx`
- `apps/web/components/progression/TimeCapsulePanel.tsx`

**Testing:**
- Unit test: companions provide their passive bonus + lose loyalty from
  conflicting actions.
- Unit test: the time capsule records state + applies bonuses on prestige.
- Unit test: the genealogy tree renders N generations with correct stats.

### 4C: World Systems (5 ideas)

| Idea | Key Mechanic |
|------|--------------|
| Multi-Region World Map | 3×3 grid, cross-region interactions |
| Technology Tree Overhaul | Branching tree (Eco/Industrial/Hybrid), mutual exclusivity |
| Trade Route System | Passive income from price differentials, disruption risk |
| Weather Control System | 3 modes (rain/sun/frost), overuse → climate instability |
| Player-Created Custom Events | Trigger/action system, exportable JSON |

**Files:**
- `packages/content/src/progression/research/tree.ts` — tech tree definition
  with branch structure + mutual exclusivity
- `packages/simulation/src/systems/trade-routes.ts` — trade route system
  (slot #15)
- `packages/simulation/src/weather/control.ts` — weather manipulation
- `packages/simulation/src/systems/custom-events.ts` — custom event engine
  (slot #16)
- `apps/web/components/world/TradeRoutePanel.tsx`
- `apps/web/components/world/WeatherControlPanel.tsx`
- `apps/web/components/progression/TechTree.tsx`

**Testing:**
- Unit test: the tech tree enforces mutual exclusivity at higher tiers.
- Unit test: trade routes generate income + can be disrupted.
- Unit test: weather control changes the weather + overuse triggers
  instability.
- Unit test: custom events fire on the correct trigger + execute the action.

---

## Phase 5: Gap-Closers — Eco Tension (Weeks 9-10)

**Goal:** Implement the 8 eco gap-closer ideas (tension + decision depth +
replayability).

### 5A: Eco Threats (5 ideas)

| Idea | Key Mechanic |
|------|--------------|
| Invasive Species Invasion | Recurring event, targets highest-value asset, 10-day response window |
| Climate Tipping Points | Irreversible thresholds, visible "climate clock", race condition |
| Political Backlash | Industrial Lobby faction, counter-lobby, zoning reform threat |
| Ecosystem Collapse Cascade | Death spiral when any indicator < 30%, emergency actions cost 2× |
| The Old-Growth Dilemma | Tree becomes worth $5000 at age 365+, moral choice |

**Files:**
- `packages/content/src/events/invasive-species.ts` — invasion event definitions
- `packages/simulation/src/systems/tipping-points.ts` — tipping point system
- `packages/simulation/src/systems/factions.ts` — faction system
- `packages/simulation/src/systems/collapse-cascade.ts` — cascade system
- `packages/simulation/src/biology/old-growth.ts` — old-growth modifier

**Testing:**
- Unit test: invasive species target the correct asset + are repelled by
  biosecurity response.
- Unit test: tipping points trigger at the correct temperature + are
  irreversible.
- Unit test: the Industrial Lobby's influence rises with eco actions +
  triggers zoning reform at 70%.
- Unit test: the collapse cascade drags down linked indicators + is broken
  by emergency investment.
- Unit test: the old-growth modifier activates at 365 days + the cut-down
  action pays $5000.

### 5B: Eco Depth + Replayability (3 ideas)

| Idea | Key Mechanic |
|------|--------------|
| Ecosystem Synergy System | Adjacent asset bonuses/penalties |
| Specialization Masteries | 5 masteries, lock-out, unique products |
| Seasonal Eco Strategy | In-season bonus, out-of-season penalty |

**Files:**
- `packages/simulation/src/systems/eco-synergy.ts` — (from Phase 2C, completed)
- `packages/simulation/src/progression/masteries.ts` — (from Phase 2B, completed)
- `packages/simulation/src/systems/seasonal-eco.ts` — seasonal modifier system

**Testing:**
- Unit test: synergies + penalties apply correctly (covered in Phase 2C).
- Unit test: masteries lock out correctly (covered in Phase 2B).
- Unit test: seasonal modifiers give +50% in-season, -30% out-of-season.

---

## Phase 6: Gap-Closers — Exploit Payoff (Weeks 10-11)

**Goal:** Implement the 5 exploit gap-closer ideas.

### 6A: Exploit Emotional Payoff + Replayability (3 ideas)

| Idea | Key Mechanic |
|------|--------------|
| The Reckoning | Late-game cinematic, 3 choices (Flee/Justice/Redemption) |
| Rival Competitors | AI exploiters, market share, sabotage, cartel |
| Dynastic Exploit Legacy | Prestige consequences, Dynastic Curse after 3 generations |

**Files:**
- `packages/content/src/endings/reckoning.ts` — Reckoning ending definition
- `packages/simulation/src/systems/rivals.ts` — AI rival system (slot #17)
- `packages/simulation/src/progression/dynastic-legacy.ts` — legacy system

**Testing:**
- Unit test: The Reckoning triggers at the correct thresholds + offers the
  correct choices based on state.
- Unit test: rivals produce/pollute + respond to sabotage/cartel.
- Unit test: the dynastic legacy applies starting-state modifiers based on
  the previous generation's play style.

### 6B: Exploit Progression (1 idea)

| Idea | Key Mechanic |
|------|--------------|
| Vertical Integration + Industrial Empire ending | Own all 6 supply chain levels, 150% efficiency, new ending |

**Files:**
- `packages/simulation/src/progression/vertical-integration.ts` — integration
  check + bonus
- `packages/content/src/endpoints/industrial-empire.ts` — ending definition

**Testing:**
- Unit test: the integration bonus activates when all 6 levels are owned.
- Unit test: the Industrial Empire ending triggers at the correct conditions.

---

## Phase 7: Gap-Closers — Freeplay (Weeks 11-12)

**Goal:** Implement the 5 freeplay gap-closer ideas.

### 7A: Freeplay Progression + Emotional Payoff (4 ideas)

| Idea | Key Mechanic |
|------|--------------|
| The Balanced Path ending | Stewardship 4-6 for 100 days + $5K + one eco + one exploit asset |
| Dynamic Quest System | Procedural quests every 20-30 days, scaled to state |
| The Pivot Cinematic | Short narrative cinematics at stewardship thresholds |
| The Letter from the Future | Procedural epilogue at end-of-run |

**Files:**
- `packages/content/src/endings/balanced-path.ts` — ending definition
- `packages/simulation/src/progression/quest-engine.ts` — procedural quest
  generator
- `apps/web/components/common/PivotCinematic.tsx` — cinematic overlay
- `apps/web/components/common/LetterFromFuture.tsx` — epilogue generator

**Testing:**
- Unit test: the Balanced Path ending triggers at the correct conditions.
- Unit test: the quest engine generates quests scaled to the player's state.
- Unit test: the pivot cinematic triggers at the correct threshold crossing.
- Unit test: the letter from the future generates the correct text based on
  final state.

### 7B: Freeplay Tension (1 idea)

| Idea | Key Mechanic |
|------|--------------|
| The Hybrid Fragility | Eco+exploit assets simultaneously → 2%/day crisis chance |

**Files:**
- `packages/simulation/src/systems/hybrid-fragility.ts` — fragility system
  (slot #18)

**Testing:**
- Unit test: the crisis chance fires when both eco + exploit assets are
  active.
- Unit test: the crisis targets the correct pair of conflicting assets.
- Unit test: the Buffer Zone prevents the crisis.

---

## Phase 8: Gap-Closers — Universal (Weeks 12-13)

**Goal:** Implement the 3 universal gap-closer ideas.

| Idea | Key Mechanic |
|------|--------------|
| The Living World Chronicle | Auto-generated narrative for every significant event |
| The Echo System | Previous generations' choices leave persistent state |
| Carbon Credit Market | (Already in eco ideas; formalize as a universal market) |

**Files:**
- `packages/simulation/src/systems/chronicle.ts` — chronicle engine (slot #19)
  that listens to events + generates narrative paragraphs
- `packages/simulation/src/progression/echoes.ts` — echo system that reads
  the previous generation's final state + applies starting modifiers
- `packages/content/src/markets/carbon-credits.ts` — carbon credit market
- `apps/web/components/progression/ChroniclePanel.tsx` — chronicle viewer

**Testing:**
- Unit test: the chronicle generates a paragraph for each significant event
  type.
- Unit test: the echo system applies the correct starting modifier based on
  the previous generation's actions.
- Unit test: the carbon credit market pays the player for sequestration +
  charges for emissions.

---

## Phase 9: Content Polish — Endings + Achievements (Weeks 13-14)

**Goal:** Define all endings, achievements, and ending cinematics.

### 9A: New Endings

| Ending | Path | Conditions |
|--------|------|-----------|
| Great Restoration | Eco | Bio + forest + resilience all > 0.8 (existing) |
| Last Tree Standing | Exploit | Bio + forest both < 0.2 (existing) |
| Industrial Empire | Exploit | Own all 6 supply chain levels + $100K + stewardship ≤ 2 |
| The Balanced Path | Freeplay | Stewardship 4-6 for 100 days + $5K + mixed assets |
| Last-Minute Redemption | Exploit→Eco | Raise bio+forest+soil above 30% in 30 days from Reckoning |
| Fugitive | Exploit | Flee from the Reckoning |
| Convicted | Exploit | Face Justice from the Reckoning |
| Tragic End | Exploit | Fail the Redemptive Pivot |
| Mastery endings (5) | Eco | Reach 5+ assets in one mastery + stewardship ≥ 8 |
| Dynastic Curse | Exploit | 3 exploit-heavy generations in a row |

### 9B: Achievements

One achievement per FUTURE.md idea (63+), plus meta-achievements:
- "Renaissance": one achievement from each play style.
- "Author": chronicle reaches 1000 entries.
- "Dynasty": 10 generations in the genealogy tree.
- "Polymath": all Hybrid-branch tech nodes researched.
- "Echo Hunter": encounter all 10 echo types.

**Files:**
- `packages/content/src/endings/` — ending definitions
- `packages/content/src/achievements/` — achievement definitions
- `packages/simulation/src/progression/endings.ts` — ending check engine

**Testing:**
- Unit test: each ending triggers at the correct conditions.
- Unit test: each achievement unlocks at the correct conditions.
- Integration test: the ending cinematic plays + the genealogy tree records
  the ending.

---

## Phase 10: Integration + Balance (Weeks 14-15)

**Goal:** Playtest all 3 paths with all content implemented, tune the
balance.

### 10A: Balance Pass

- Run 3 full playtests (eco, exploit, freeplay) with all content.
- Verify every dimension hits 10/10 on the fun ratings.
- Tune costs, damage rates, recovery rates, and event frequencies based on
  playtest data.
- Verify the eco path has active threats (invasives, tipping points,
  political backlash).
- Verify the exploit path's tree mortality fires within 10-15 days of
  sustained clear-cutting.
- Verify the freeplay path's Hybrid Fragility creates meaningful tension.

### 10B: Performance Pass

- Profile the simulation with all 19 systems active (original 10 + 9 new).
- Optimize the hot paths (EnvironmentSystem, EventSystem, BiologySystem).
- Verify the rAF loop maintains 60fps with 9 regions + 20+ businesses + 10+
  active events.

### 10C: Save/Load Migration

- Write migrations for every schema version from the current (v18) to the
  final version with all new fields.
- Test loading a v18 save (pre-content) into the final version.
- Verify all new fields get their defaults + no data is lost.

---

## Phase 11: E2E + Visual Testing (Weeks 15-16)

**Goal:** Comprehensive automated test coverage.

### 11A: E2E Smoke Tests

- Extend `apps/web/e2e/smoke.spec.ts` to cover the new content:
  - Purchase a clear-cut, verify forest coverage drops.
  - Purchase a forestry license, verify no fine.
  - Purchase an eco facility (apiary), verify honey production.
  - Trigger a seasonal event, verify the effect.
  - Hire a companion, verify the passive bonus.
  - Reach the Balanced Path ending conditions.
  - Prestige, verify the echo system applies.

### 11B: Visual Regression Tests

- Screenshot every tab with all content panels visible.
- Screenshot the region map, placement grid, tech tree, genealogy tree.
- Screenshot the pivot cinematics + ending screens.

---

## Phase 12: Documentation + Release (Week 16)

**Goal:** Update all docs + ship.

- Update `README.md` with the new content overview.
- Update `docs/` with the new systems' architecture.
- Update `FUTURE.md` to mark all ideas as "Implemented."
- Write a changelog for the release.
- Deploy to Vercel + run a final live playtest.

---

## Dependency Graph

```
Phase 1 (Foundation)
  ├── Phase 2 (Eco Content)
  │     ├── Phase 5 (Eco Gap-Closers)
  │     └── Phase 9 (Endings + Achievements)
  ├── Phase 3 (Exploit Content)
  │     ├── Phase 6 (Exploit Gap-Closers)
  │     └── Phase 9 (Endings + Achievements)
  ├── Phase 4 (Universal Systems)
  │     ├── Phase 7 (Freeplay Gap-Closers)
  │     ├── Phase 8 (Universal Gap-Closers)
  │     └── Phase 9 (Endings + Achievements)
  └── Phase 10 (Integration + Balance)
        ├── Phase 11 (E2E + Visual Testing)
        └── Phase 12 (Documentation + Release)
```

**Critical path:** Phase 1 → Phase 4 → Phase 10 → Phase 11 → Phase 12.
Phases 2, 3, 5, 6, 7, 8 can run in parallel after Phase 1.

---

## Testing Strategy Summary

| Level | Scope | Tool | Count (est.) |
|-------|-------|------|-------------|
| Unit | Each action handler, system, content definition | Vitest | ~800 |
| Integration | Cross-system interactions (economy → environment → events) | Vitest | ~200 |
| E2E | Full gameplay loops (eco run, exploit run, freeplay run) | Playwright | ~30 |
| Visual | Screenshot regression for all tabs + panels | Playwright | ~50 |
| Performance | 60fps with all systems + content | Manual + PerfSampler | ~10 |
| Migration | Save compatibility across versions | Vitest | ~20 |
| **Total** | | | **~1110 tests** |

---

## Effort Estimates

| Phase | Weeks | PRs (est.) | New Files (est.) | New Tests (est.) |
|-------|-------|-----------|-------------------|-------------------|
| 1. Foundation | 3 | 3 | 25 | 150 |
| 2. Eco Content | 2 | 4 | 40 | 200 |
| 3. Exploit Content | 2 | 4 | 40 | 200 |
| 4. Universal Systems | 2 | 5 | 35 | 200 |
| 5. Eco Gap-Closers | 1 | 2 | 15 | 80 |
| 6. Exploit Gap-Closers | 1 | 2 | 12 | 60 |
| 7. Freeplay Gap-Closers | 1 | 2 | 10 | 50 |
| 8. Universal Gap-Closers | 1 | 1 | 8 | 40 |
| 9. Endings + Achievements | 1 | 2 | 15 | 50 |
| 10. Integration + Balance | 1 | 3 | 5 | 30 |
| 11. E2E + Visual | 1 | 2 | 5 | 30 |
| 12. Documentation + Release | 1 | 1 | 5 | 0 |
| **Total** | **17** | **31** | **215** | **1090** |

**17 weeks of development, ~31 PRs, ~215 new files, ~1090 new tests.**

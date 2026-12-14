# DESIGN.md — Game Design Principles & Review Framework

This document defines the design principles that govern The Capitalist Tree,
serving as both a development guide and a review framework. Each principle is
marked as a **Requirement** (must be met) or a **Recommendation** (should be
met where feasible).

When reviewing the game loop, score each principle on a 1-5 scale:

| Score | Meaning |
|-------|---------|
| 1 | Not met — critical gap that undermines the game |
| 2 | Partially met — present but insufficient |
| 3 | Adequately met — functional but could be improved |
| 4 | Well met — solid implementation with minor gaps |
| 5 | Excellently met — best-in-class execution |

---

## 1. Core Gameplay & Mechanics (The Foundation)

### 1.1 Tight Core Loop (Requirement)

Establish a clear, repeatable cycle of action, reward, and progression that
feels good within the first 30 seconds.

**In The Capitalist Tree:** The core loop is Harvest → Earn → Invest → Grow.
The player harvests leaves (action), receives cash (reward), invests in
equipment/research/reforest (progression), and the tree grows larger (visible
feedback). The loop should be satisfying within the first 30 seconds: the
player clicks "Harvest", sees cash increase, and can immediately buy water or
work a shift.

### 1.2 High Decision Density (Recommendation)

Maximize meaningful choices with real trade-offs while minimizing downtime,
dead air, and menu friction. Fun = Interesting Decisions / Time.

**In The Capitalist Tree:** Every tick the player chooses: harvest vs. rest,
sustainable vs. aggressive, eco investment vs. exploit profit, short-term
cash vs. long-term stewardship. The decision density is high when multiple
tabs have actionable choices and low when the player is just waiting for
the sim to advance. Menu friction should be minimized by the subindex
navigation + one-click actions.

### 1.3 Consistent Rules & Affordances (Requirement)

Ensure game physics, mechanics, and visual cues behave predictably so players
can form strategies rather than guessing how the world works.

**In The Capitalist Tree:** The simulation is deterministic (same seed → same
result). The Liebig's Law of the Minimum principle is consistently applied
(the bottleneck resource limits growth). The stewardship score formula is
transparent (visible components). Weather events follow seasonal patterns.
The player should never be surprised by a mechanic they couldn't predict
from the game's established rules.

### 1.4 Clear Win/Loss States (Requirement)

Define explicit goals and failure conditions so players always know what
they are striving toward and what threatens them.

**In The Capitalist Tree:** 12 endings (6 GDD objectives + 6 narrative) give
clear long-term goals. The tree's condition (Healthy → Stressed → Critical →
Dead) is the primary loss state. The stewardship label (SUSTAINABILITY →
BALANCED → EXPLOITATION) is the primary feedback state. The player should
always know: what ending am I pursuing? What's threatening my tree?

---

## 2. Player Experience & Pacing (The Flow)

### 2.1 Flow State Balance (Requirement)

Match rising difficulty with the player's growing skill — too easy causes
boredom, while too hard causes frustration.

**In The Capitalist Tree:** Early game is simple (harvest + work). Mid game
adds complexity (equipment, research, businesses, multi-region). Late game
adds tension (climate tipping points, collapse cascades, the Reckoning).
The speed controls (1x → 60x) let the player self-pace. The difficulty
curve should feel like a gentle ramp, not a cliff.

### 2.2 Overlapping Goal Horizons (Recommendation)

Layer short-term (next 30 seconds), medium-term (next 10 minutes), and
long-term (endgame) objectives so players always have a reason to keep
playing.

**In The Capitalist Tree:**
- Short-term: "harvest enough to pay the next bill" (30 sim-days)
- Medium-term: "unlock this research node" or "buy this business" (10-50
  sim-days)
- Long-term: "reach the Great Restoration" or "build an Industrial Empire"
  (100+ sim-days)

The player should always have all three horizons active simultaneously.

### 2.3 Onboarding Without Info-Dumps (Recommendation)

Teach mechanics through interactive level design and gradual introduction
rather than walls of text or long tutorials.

**In The Capitalist Tree:** The Welcome panel + TutorialPointer are the
onboarding. The GDD § references in panel hints are flavor, not required
reading. The game should teach by doing: the first harvest teaches the
core loop, the first bill teaches expenses, the first pest event teaches
stress. New mechanics (clear-cut, reforest, research) should be discoverable
through the UI without a tutorial popup.

### 2.4 Pacing Variety (Recommendation)

Alternate between high-intensity tension and low-intensity breathing room
to prevent player fatigue.

**In The Capitalist Tree:** High-intensity moments: pest outbreaks, the
Reckoning, collapse cascades, tree mortality. Low-intensity moments:
sustainable harvesting, watching the tree grow, planning the next
investment. The seasonal calendar creates natural rhythm (spring = active,
winter = dormant). The speed controls let the player compress or expand
time as desired.

---

## 3. Systems, Balance & Economy (The Depth)

### 3.1 Risk vs. Reward (Requirement)

Tie higher payouts to higher danger or resource commitment so players
constantly weigh safe plays against bold ones.

**In The Capitalist Tree:**
- Clear-cutting: high payout ($100/cut) but high risk (fines, forest loss,
  stewardship drop, tree mortality).
- 12-hour shifts: more cash but exhaustion + well-being drop.
- Exploit businesses: high revenue but high environmental damage.
- Eco businesses: lower revenue but restorative + stewardship bonus.
- The Reckoning: the ultimate risk/reward — attempt redemption or flee.

### 3.2 Anti-Dominant Strategy Design (Recommendation)

Prevent a single weapon, tactic, or build from outclassing everything else,
which stops players from "optimizing the fun out of the game."

**In The Capitalist Tree:** The stewardship score penalizes pure exploit
(biodiversity loss, stress, defoliation). The tree mortality path
penalizes sustained clear-cutting. The monthly expenses prevent pure
hoarding. The seasonal events disrupt fixed strategies (winter = no growth,
drought = water shortage). No single strategy should be strictly optimal —
each should have trade-offs.

### 3.3 Resource Sinks & Faucets (Requirement)

Balance how resources enter the game (faucets) and leave it (sinks) so
currencies and items retain value throughout the entire playthrough.

**In The Capitalist Tree:**
- Cash faucets: harvest, labor, business revenue, clear-cut timber, eco-
  tourism, trade routes.
- Cash sinks: living expenses, equipment purchase, research unlock,
  reforest, region purchase, forestry license, business wages.
- The $240/month expense is the baseline sink. Late-game sinks (multi-
  region expansion, vertical integration) scale with the player's income.

### 3.4 Emergent Synergy (Recommendation)

Design systems that interact with one another in unexpected ways, rewarding
player creativity over rigid scripted solutions.

**In The Capitalist Tree:** The Ecosystem Synergy System (eco assets provide
bonuses to adjacent assets) creates spatial puzzles. The Carbon Credit
Market lets exploit-players offset their damage with eco investments. The
Hybrid Fragility system creates tension when running both eco + exploit
simultaneously. The Echo System carries consequences across generations,
rewarding long-term planning. These interactions should create "aha!"
moments where the player discovers a strategy the designers didn't
explicitly script.

---

## 4. Feedback & Usability (The "Game Feel")

### 4.1 Juiciness & Kinesthetics (Recommendation)

Pair every player action with immediate visual, audio, and tactile feedback
so inputs feel weighty and responsive.

**In The Capitalist Tree:**
- Save toast ("✓ Saved") — immediate feedback on save.
- StewardshipDelta floating text ("+1" / "−0.5") — immediate feedback on
  score changes.
- Harvest-hint toast ("🌱 Use the Harvest panel") — feedback on canvas click.
- Tree condition label (Healthy/Stressed/Critical) — visible state change.
- Canopy density scaling with stewardship — visual feedback on score.
- The aesthetic tier shift (Brutalist → Neutral → Floral) — palette change
  on stewardship transitions.

### 4.2 UI Clarity & Readability (Requirement)

Surface critical information (health, cooldowns, threats) clearly at a glance
without cluttering the screen or requiring excessive clicks.

**In The Capitalist Tree:**
- Header: cash, day, stewardship score + label (always visible).
- Tab summaries: each tab shows a one-line status (e.g. "Healthy · 21%").
- TreeThreatBanner: top-level alert for active pest/disease.
- Expenses countdown: "Next bill in 18 sim-days."
- The subindex navigation: expandable panel list for quick navigation.
- Potential clutter: too many panels on the Economy tab. The subindex
  mitigates this by letting the player scroll to specific panels.

### 4.3 Forgiving Inputs (Recommendation)

Include subtle quality-of-life mechanics so the game responds to player
intent rather than punishing tiny timing misses.

**In The Capitalist Tree:**
- The harvest input defaults to the recommended level (not max).
- The tree-canvas click is a no-op (not a silent harvest).
- The speed controls let the player pause at any time.
- The Save button fires the toast optimistically (before the async resolves).
- The 60x speed fix ensures speed changes propagate immediately.
- Potential gap: no undo for destructive actions (clear-cut, cut-down-tree).

---

## 5. Production & Iteration (The Process)

### 5.1 Playable Prototype First (Requirement)

Build a gray-box version of the core mechanic early to verify that the game
is fun before investing in art, story, or extra features.

**In The Capitalist Tree:** The core loop (harvest → earn → invest → grow)
was playable from P1. The 5 playtests across this conversation verified
the fun at each iteration. The content roadmap (FUTURE.md) was built on
top of a working core, not in parallel with it.

### 5.2 Scope Discipline (Requirement)

Cut features that do not directly serve the core loop; a finished, focused
small game always beats an unfinished ambitious one.

**In The Capitalist Tree:** The 63 ideas in FUTURE.md are scoped into 12
phases with clear dependencies. Each phase is independently mergeable.
The implementation prioritizes high-impact, low-effort features first
(seasonal events, NPCs, New Game+) before high-effort features (tech tree
overhaul, multi-region interactions). Features that don't serve the core
loop (e.g. overfishing without aquatic biodiversity) are deferred until
their supporting systems exist.

### 5.3 Blind Playtesting (Recommendation)

Watch new players play without explaining anything to uncover confusing UI,
pacing bottlenecks, and unintended exploits.

**In The Capitalist Tree:** The 5 playtests in this conversation were blind
(agent-browser, no pre-existing knowledge of the game's state). They
uncovered: the stewardship score dropping on sustainable harvest, the tree
not dying from clear-cutting, the 60x speed being finicky, the harvest
input defaulting too high, the expenses label being unclear, and the
event trigger dropdown being inconsistent. Each finding was fixed in a
subsequent PR. Blind playtesting should continue after each major content
drop.

---

## Review Template

When reviewing the game loop, use this template:

```
## Game Loop Review (date)

### 1. Core Gameplay & Mechanics
- 1.1 Tight Core Loop: [score]/5 — [notes]
- 1.2 High Decision Density: [score]/5 — [notes]
- 1.3 Consistent Rules & Affordances: [score]/5 — [notes]
- 1.4 Clear Win/Loss States: [score]/5 — [notes]

### 2. Player Experience & Pacing
- 2.1 Flow State Balance: [score]/5 — [notes]
- 2.2 Overlapping Goal Horizons: [score]/5 — [notes]
- 2.3 Onboarding Without Info-Dumps: [score]/5 — [notes]
- 2.4 Pacing Variety: [score]/5 — [notes]

### 3. Systems, Balance & Economy
- 3.1 Risk vs. Reward: [score]/5 — [notes]
- 3.2 Anti-Dominant Strategy Design: [score]/5 — [notes]
- 3.3 Resource Sinks & Faucets: [score]/5 — [notes]
- 3.4 Emergent Synergy: [score]/5 — [notes]

### 4. Feedback & Usability
- 4.1 Juiciness & Kinesthetics: [score]/5 — [notes]
- 4.2 UI Clarity & Readability: [score]/5 — [notes]
- 4.3 Forgiving Inputs: [score]/5 — [notes]

### 5. Production & Iteration
- 5.1 Playable Prototype First: [score]/5 — [notes]
- 5.2 Scope Discipline: [score]/5 — [notes]
- 5.3 Blind Playtesting: [score]/5 — [notes]

### Overall Score: [total]/75
### Top 3 Strengths:
1.
2.
3.
### Top 3 Gaps:
1.
2.
3.
### Recommended Next Steps:
1.
2.
3.
```

# FUTURE.md — Content Roadmap

Ideas for future implementation, organized by play style. Each idea is a
conceptual sketch (mechanics, costs, achievements) — not a spec. Implementation
requires the standard action schema → handler → UI → test pipeline.

---

## Eco Play Style

### 1. Wildlife Corridors

Build connected habitat strips between forest patches that boost biodiversity
recovery beyond what reforest alone can achieve. Each corridor segment costs
$100 + requires adjacent forest coverage > 50%. Corridors multiply the
biodiversity recovery rate by 1.5× for all connected forest patches. Visually
represented as dashed lines on the World tab map. A "Corridor Network"
achievement unlocks when 5+ corridors are connected.

### 2. Seed Bank & Native Species Reintroduction

A facility ($500) that stores genetic material from native species. The player
can collect seeds from the original tree (a new "Collect Seeds" action, separate
from the prestige-path seed production) and bank them. Each banked species adds
+2% to the biodiversity ceiling (normally capped at ~90%). A "Living Library"
achievement unlocks at 10 banked species. The seed bank also provides insurance
— if a pest/disease event would drop biodiversity below 50%, the bank
automatically restores 10% (one-time per event, consumes a stored seed).

### 3. Wetland Restoration

Convert degraded land into wetlands — a new land-use type that acts as a
biodiversity multiplier + water filtration system. Each wetland project costs
$200 + requires a degraded-land parcel. Wetlands boost the home region's water
availability by 20% and provide a passive biodiversity recovery of +0.5%/day
(stacks with reforest). They also reduce the severity of flood events by 50%.
The "Wetland Network" achievement unlocks at 3 wetlands.

### 4. Pollinator Sanctuary

A dedicated habitat for bees, butterflies, and other pollinators that boosts the
original tree's photosynthesis rate by 15% (pollinators improve flowering
efficiency). Costs $150 to establish + $10/sim-day maintenance. Requires
biodiversity > 60% to function (pollinators need diverse habitat). If
biodiversity drops below 60%, the sanctuary goes dormant until biodiversity
recovers. The "Hundred Hives" achievement unlocks at 5 sanctuaries.

### 5. Carbon Credit Market

A policy-driven market where the player earns tradable carbon credits for
sequestration (reforest, solar panels, carbon capture research). Each credit =
1 ton CO₂ sequestered, sellable at a market price that fluctuates with the
global temperature anomaly (higher warming = higher credit value, incentivizing
early eco action). The player can also BUY credits to offset exploit actions —
a bridge mechanic for the freeplay path. The "Carbon Trader" achievement
unlocks at $10,000 in credit sales.

### 6. Mycorrhizal Network

Research that unlocks the ability to inoculate the tree's root system with
beneficial fungi, creating an underground network that shares nutrients between
the original tree and planted trees. Each inoculation costs $75 + boosts the
growth rate of all trees in the region by 20%. The network also provides
drought resistance — inoculated trees lose 50% less water during drought
events. The "Wood Wide Web" achievement unlocks when the network connects 10+
trees.

### 7. Composting Facility

A business ($300) that converts organic waste (fallen leaves, harvest residue)
into nutrient-rich compost. Each composting cycle (10 sim-days) produces 5
compost units that boost soil health by 3% each when applied. The facility
also reduces the player's food expenses by 20% (the compost supports a kitchen
garden). Requires a minimum of 20 fallen leaves per cycle (the tree naturally
sheds leaves seasonally). The "Closed Loop" achievement unlocks at 50 compost
cycles completed.

### 8. Tree Census & Biodiversity Survey

A periodic survey action ($50, every 30 sim-days) that scans the region and
discovers new species. Each survey has a chance (scaled by forest coverage +
biodiversity) to find rare species that provide permanent bonuses: a rare
lichen boosts photosynthesis by 5%, a rare bird species reduces pest outbreak
severity by 20%, a rare fungus improves soil health by 5%. The "Field
Naturalist" achievement unlocks at 10 rare species discovered. Surveys also
reveal hidden biodiversity deficits (e.g. "aquatic biodiversity is lower than
terrestrial — consider wetland restoration").

### 9. Eco-Tourism Lodge

A business ($800) that generates passive income from tourists who visit to see
the pristine ecosystem. Revenue scales with biodiversity + forest coverage: at
80% biodiversity + 80% forest, the lodge generates $100/sim-day. At 50%/50% it
generates $30/day. At <30% biodiversity it generates nothing (tourists won't
visit a degraded landscape). The lodge creates 3 jobs (reduces unemployment,
boosts the labor market). The "Eco-Resort" achievement unlocks at $20,000 in
eco-tourism revenue. The lodge is a bridge between eco and economy — it makes
the eco path financially viable without resorting to exploitation.

### 10. Riparian Buffer Restoration

Plant vegetated strips along waterways that filter runoff + protect water
quality. Each buffer segment costs $60 + requires a water source (river, lake,
or coastline). Buffers reduce nutrient runoff by 80% + boost aquatic
biodiversity (a new sub-indicator) by 0.3%/day. They also provide a natural
flood barrier — flood events are 40% less severe in regions with riparian
buffers. The "Riverkeeper" achievement unlocks at 5 buffer segments. Buffers
are visible on the World tab as green strips along water features.

### 11. Renewable Energy Cooperative

A community-scale renewable energy system ($1200) that combines solar, wind,
and micro-hydro. Generates 3× the energy of a single solar panel + provides a
passive income of $20/sim-day (sell excess to the grid). The cooperative also
reduces the region's industrialActivity by 10% (clean energy displaces fossil
fuels). Requires a river or coastline for the hydro component. The "Energy
Independence" achievement unlocks when the cooperative meets 100% of the
region's energy demand.

---

## Exploit Play Style

### 1. Overfishing Fleet

Buy fishing boats ($300 each) that harvest fish from the region's water bodies.
Each boat generates $50/sim-day in fish revenue but reduces the water-based
biodiversity (a new sub-indicator: aquatic biodiversity) by 2% per day per
boat. When aquatic biodiversity drops below 20%, the fish population collapses
and revenue drops to zero. A "Factory Trawler" upgrade ($2000) automates the
fleet + triples throughput but quintuples the biodiversity damage. The "Empty
Nets" achievement unlocks at aquatic biodiversity = 0.

### 2. Hunting Lodge & Trophy Market

Build a hunting lodge ($400) that generates revenue from trophy hunts. Each
hunt produces $100-500 (randomized, based on biodiversity — rarer animals =
higher payout) but reduces biodiversity by 3%. The lodge also reduces the
"Tracked Species" count. A "Game Ranch" upgrade ($1500) lets the player breed
specific trophy animals, reducing the biodiversity cost but requiring ongoing
feed costs. The "Big Game" achievement unlocks at $10,000 in trophy revenue.

### 3. Mining Operation

Buy a mineral mine ($1000) that extracts raw minerals from the soil. Each
extraction generates $80/sim-day but degrades soil health by 1% per day and
produces toxic runoff that contaminates freshwater. A "Strip Mine" upgrade
($3000) triples throughput but makes the soil damage permanent (the
degraded-land flag never recovers). The mine also reduces the tree's nutrient
uptake (the soil is depleted). The "Hole in the Ground" achievement unlocks at
100 days of continuous mining.

### 4. Oil Derrick

Buy an oil derrick ($2000) that pumps crude oil from underground reserves.
Each derrick generates $150/sim-day but produces heavy carbon emissions
(+0.5/day) and has a 5% chance per day of a spill event that contaminates
soil + water + reduces biodiversity by 10%. A "Fracking Operation" upgrade
($5000) eliminates the spill risk but permanently destroys the groundwater
reserve (water availability drops to 0). The "Black Gold" achievement unlocks
at $50,000 in oil revenue.

### 5. Pulp Mill

A business ($1500) that converts trees (not just timber — actual trees,
including the original) into pulp for paper products. Higher throughput than
the sawmill but lower value per unit ($15/unit vs lumber's $25). The pulp mill
can consume the original tree's foliage directly (bypassing the harvest action)
for a lump-sum payout, but this kills the tree. The "Paper Pusher" achievement
unlocks at $20,000 in pulp revenue.

### 6. Real Estate Development

Buy land parcels ($500 each) and develop them into housing/commercial lots that
generate passive rental income ($30/sim-day per lot). Each developed lot
permanently removes 5% forest coverage + reduces biodiversity by 2%. The lots
also increase the monthly expenses (the player's cost of living rises with
gentrification). A "Gated Community" upgrade ($2000) doubles rental income but
locks out 10% of the region's biodiversity permanently. The "Slumlord"
achievement unlocks at 20 developed lots.

### 7. Factory Farm

A business ($1200) that intensively raises livestock for meat production.
Generates $120/sim-day but produces massive pollution (air + water + soil),
requires 50L water/day, and reduces biodiversity by 0.5%/day (habitat
conversion + methane emissions). A "CAFO Upgrade" ($3000) doubles output but
triples pollution + requires a permanent 10% forest coverage removal for the
facility footprint. The factory farm also generates a "disease risk" — a 3%
daily chance of an outbreak that halves output for 10 days and reduces the
player's health (well-being). The "Factory Farmer" achievement unlocks at
$30,000 in meat revenue.

### 8. Clear-Cut Automation Fleet

A late-game automation system ($5000) that deploys autonomous logging drones
to clear-cut the forest without human intervention. Each drone removes 15%
forest coverage per day (vs 10% for manual clear-cut) and can operate
continuously. The fleet requires the Industrial Logging research + a drone
control tower ($1000, one-time). The drones also generate a "noise pollution"
effect that reduces biodiversity by an additional 1%/day (wildlife flees the
noise). The "Automated Annihilation" achievement unlocks at 1000 total trees
clear-cut by drones. The fleet is the ultimate exploit-path investment —
maximum throughput, maximum damage, zero labor.

### 9. Plastic Manufacturing Plant

A business ($2000) that converts oil (from the oil derrick) into plastic
goods for sale. Generates $200/sim-day but produces persistent organic
pollutants that never decay (the contamination flag only goes up, never down).
Each plant also microplastics contamination that reduces soil health by 0.2%
per day permanently (the microplastics don't break down). A "Single-Use
Specialist" upgrade ($3000) doubles output but increases the contamination
rate by 5×. The "Plastic Planet" achievement unlocks at 100 days of continuous
plastic production. The plant creates a supply chain: oil derrick → plastic
plant → consumer goods market, the most profitable (and most destructive)
chain in the game.

### 10. Sweatshop

A business ($600) that manufactures cheap goods using low-wage labor. Generates
$70/sim-day but reduces the player's well-being (the guilt mechanic — a new
well-being sub-indicator that drops with exploitative actions). The sweatshop
also undercuts the labor market, reducing the domestic labor price by 20% (the
player can hire cheaper). A "Offshore Outsourcing" upgrade ($1500) moves
production abroad, eliminating the well-being penalty but also eliminating the
jobs (the labor market shrinks). The "Race to the Bottom" achievement unlocks
at $15,000 in sweatshop revenue. The well-being mechanic adds a human cost to
exploitation — the player's character suffers, eventually reducing their work
capacity (max shift length drops from 12h to 8h at well-being < 30%).

### 11. Waste Incinerator

A facility ($800) that burns waste for energy, generating 5 kWh/day of power
+ $30/sim-day from waste disposal fees. But it produces dioxin emissions that
reduce air quality by 2% per day + increase the region's cancer rate (a new
well-being sub-indicator: public health). The incinerator can also burn
clear-cut timber directly (bypassing the sawmill) for a quick energy boost,
but at 1/3 the lumber market value. A "Waste-to-Energy" upgrade ($2000)
captures some emissions but still produces toxic ash that contaminates soil.
The "Burn It All" achievement unlocks at 200 days of continuous incineration.

---

## Universal Content (all play styles)

### 1. Seasonal Events Calendar

A dynamic event system tied to the sim-year's seasons. Each season has 2-3
possible events (some positive, some negative, some choice-driven):

- **Spring:** "Bloom Festival" (+10% harvest revenue for 5 days), "Late Frost"
  (-15% photosynthesis for 3 days)
- **Summer:** "Drought" (water availability -30%), "Heat Wave" (stress +20%),
  "Tourist Season" (+$200 from visitors if biodiversity > 50%)
- **Autumn:** "Harvest Premium" (leaf value +50% for 5 days), "Wildfire Risk"
  (chance of fire if forest coverage < 30%)
- **Winter:** "Dormancy" (tree growth pauses, stress decays 2× faster), "Winter
  Market" (lumber prices +30%)

The calendar is visible on the World tab, showing the current season +
upcoming events. Adds replayability (each playthrough has a different event
sequence) + strategic depth (the player can time actions around expected
events).

### 2. Achievement-Driven Milestone Rewards

A meta-progression system where earning achievements (reforest 50 trees,
clear-cut 100 acres, reach stewardship 10, etc.) grants permanent "Legacy
Points" that persist across prestige resets. Legacy Points can be spent on
start-of-game bonuses: +1 stewardship, $1000 starting cash, a free research
node, +10% harvest value, etc. This gives the player a reason to pursue
different play styles across multiple runs — a pure eco run earns different
achievements than a pure exploit run, and the combined Legacy Points make the
next run more flexible. The "Renaissance" achievement unlocks when the player
has earned at least one achievement from each play style.

### 3. Dynamic World Events & NPCs

Non-player characters (NPCs) that exist in the world and create dynamic events:

- **The Environmental Inspector:** Visits periodically (every 60 sim-days).
  If stewardship < 4, issues a fine proportional to the biodiversity deficit.
  If stewardship > 7, grants an eco subsidy ($200-500). The player can bribe
  the inspector ($300, 30% chance of success, 70% chance of double fine).
- **The Timber Broker:** A traveling merchant who offers bulk timber contracts
  — "I'll buy all your lumber for the next 10 days at 1.5× market price, but
  you must deliver at least 50 units/day." Creates a time-pressure mini-game.
- **The Conservationist:** An NPC who offers bounties for ecological milestones
  — "$500 if you raise biodiversity to 80% within 20 days." Creates optional
  timed challenges for the eco path.
- **The Poacher:** Randomly appears when biodiversity > 60% and forest coverage
  > 50%. If the player doesn't deal with them within 5 days (via a "Report
  Poacher" action that costs $50 or a "Ignore Poacher" action that gains $100
  but reduces biodiversity by 5%), they reduce biodiversity by 10%.

NPCs add narrative texture + reactive decision-making, making the world feel
alive rather than purely mechanical. Each NPC has a relationship meter that
shifts based on the player's actions (the inspector becomes more lenient with
high stewardship; the broker offers better prices with a history of reliable
deliveries).

### 4. Multi-Region World Map

Expand the game from a single home region to a 3×3 grid of regions, each with
its own biodiversity, forest coverage, soil health, and industrial activity.
The player starts in the center region and can expand to adjacent regions
(requires $500 per expansion). Each region can be specialized: one for
eco-restoration, one for logging, one for mining, etc. Regions interact —
pollution from a mining region drifts into adjacent eco regions, and wildlife
corridors connect forest patches across regions. The world map is visible on
the World tab, with each region color-coded by health. The "Continental"
achievement unlocks when all 9 regions are owned.

### 5. Technology Tree Overhaul

Replace the current flat research list with a branching tech tree. The tree
has three branches — Eco, Industrial, and Hybrid — each with 8-10 nodes. Eco
and Industrial branches are mutually exclusive at the higher tiers (you can't
research both "Carbon Capture" and "Strip Mining"), forcing the player to
commit to a path. The Hybrid branch contains bridge techs ("Sustainable
Forestry", "Carbon Credit Market") that require prerequisites from both sides.
The tech tree is visualized as a node graph on the Progression tab, with
locked nodes grayed out + available nodes highlighted. The "Polymath"
achievement unlocks when the player researches all Hybrid-branch nodes.

### 6. Dynamic Market Events

Market events that create temporary price spikes/crashes, forcing the player
to adapt their strategy:

- **Lumber Boom:** Lumber price triples for 10 days (clear-cutters rush to
  exploit, eco-players can sell banked lumber at a premium).
- **Fertilizer Shortage:** Fertilizer price 5× for 15 days (eco-players with
  composting facilities gain an advantage; exploit-players with fertilizer
  factories profit).
- **Carbon Tax Hike:** The carbon tax rate doubles for 20 days (exploit-players
  pay more; eco-players with carbon credits profit).
- **Green Subsidy:** The government pays $50/sim-day for every active solar
  panel for 10 days (eco-players get a windfall; exploit-players are
  incentivized to pivot).
- **Trade War:** Import/export tariffs double for 15 days (self-sufficient
  players are unaffected; trade-dependent players suffer).

Market events are announced 5 days in advance (visible on the World tab),
giving the player time to prepare. The events are semi-random (weighted by
the current state — a high-pollution world is more likely to get a carbon
tax hike).

### 7. New Game+ Modes

After prestiging (reaching a new generation), the player can choose from
several New Game+ modifiers that change the rules:

- **Hardcore Mode:** One life — if the tree dies, the save is deleted. No
  save-scumming.
- **Speed Run:** A 100-sim-day timer. The player must reach an ending before
  time runs out. Endings have point values (Great Restoration = 1000 pts,
  Wealthiest Being = 800 pts, etc.) and the score is posted to a leaderboard.
- **Eco Challenge:** Start with 0% biodiversity + 0% forest coverage. The
  player must restore the ecosystem to 80%+ within 50 sim-days.
- **Exploit Challenge:** Start with 90% biodiversity + 90% forest coverage.
  The player must drive both below 20% within 50 sim-days (the Last Tree
  Standing speedrun).
- **Balanced Challenge:** The stewardship score must stay between 4 and 6
  for the entire run. Going below 4 or above 6 ends the game.
- **Chaos Mode:** Random events fire 3× more frequently. The seasonal
  calendar is shuffled. Market volatility is 5× higher.

Each New Game+ mode has its own achievement set + a badge displayed on the
save file. Completing a mode unlocks the next tier of Legacy Point bonuses.

### 8. Companion Characters

Recruitable NPCs that provide passive bonuses + occasional events:

- **The Gardener:** +20% plant growth rate. Occasionally finds rare seeds.
  Costs $200 hiring fee + $20/sim-day wage.
- **The Logger:** +30% clear-cut timber yield. Occasionally gets injured
  (medical costs). Costs $150 hiring fee + $25/sim-day wage.
- **The Scientist:** +10% research speed. Occasionally discovers a free
  research node. Costs $300 hiring fee + $30/sim-day wage.
- **The Merchant:** +15% sell prices at all markets. Occasionally opens a
  limited-time premium shop. Costs $250 hiring fee + $20/sim-day wage.
- **The Activist:** +1 stewardship (passive). Occasionally triggers
  eco-protests that shut down exploit businesses for 3 days. Costs $100 hiring
  fee + $15/sim-day wage.

The player can hire up to 2 companions at a time. Companions have a loyalty
meter that rises with consistent payment + drops if the player's actions
conflict with the companion's values (the Logger loses loyalty from reforest;
the Activist loses loyalty from clear-cut). At 0 loyalty, the companion quits.
At 100 loyalty, the companion offers a unique quest with a permanent reward.

---

## Implementation Priority

These ideas are roughly prioritized by impact + feasibility:

1. **Seasonal Events Calendar** (universal) — high replayability, moderate effort
2. **Achievement-Driven Milestone Rewards** (universal) — meta-progression, moderate effort
3. **Dynamic Market Events** (universal) — economic depth, low effort
4. **Dynamic World Events & NPCs** (universal) — narrative depth, high effort
5. **Companion Characters** (universal) — player attachment, moderate effort
6. **Eco-Tourism Lodge** (eco) — eco economy bridge, moderate effort
7. **Overfishing Fleet** (exploit) — aquatic biodiversity, moderate effort
8. **Mining Operation** (exploit) — soil degradation chain, moderate effort
9. **Wildlife Corridors** (eco) — visual + mechanical, high effort
10. **Technology Tree Overhaul** (universal) — major rework, high effort

Each idea should be prototyped in a separate feature branch + playtested
before merging to main.

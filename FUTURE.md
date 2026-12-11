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

### 12. Biochar Production Facility

A kiln ($400) that converts dead organic matter (fallen branches, harvested
foliage, pest-damaged leaves) into biochar — a stable carbon-sequestration
soil amendment. Each batch (5 sim-days) consumes 10 organic waste units +
produces 3 biochar units. Each biochar unit permanently increases soil health
by 2% (biochar doesn't decay) + sequesters 0.1 tons CO₂ (eligible for carbon
credits). The facility is the eco-path's answer to the pulp mill — it turns
waste into a permanent asset rather than a disposable product. The "Terra
Preta" achievement unlocks at 100 biochar units produced (named after the
Amazonian dark earth created by pre-Columbian biochar).

### 13. Beekeeping Apiary

A modular apiary system ($120 per hive) that produces honey (a sellable
commodity at $15/unit, 1 unit/hive/5 days) + boosts crop yields in the
surrounding region by 25% (pollination services). Hives require biodiversity
> 40% to survive — below that, the bees lack forage and the hive collapses
(consuming the $120 investment). A "Queen Breeding" research ($200) unlocks
the ability to breed resistant queens that survive at biodiversity > 25% +
produce 50% more honey. The apiary creates a tangible link between ecosystem
health and economic output — the eco-player's honey farm scales with their
environmental stewardship. The "Honey Baron" achievement unlocks at $10,000
in honey revenue.

### 14. Forest School Educational Program

A community facility ($350) that educates local children about ecology,
creating a long-term stewardship culture. Each program cycle (30 sim-days)
permanently raises the region's "environmental awareness" sub-indicator by
5% (caps at 50%). Environmental awareness reduces the severity of all
pollution events by 1% per point (at 50% awareness, pollution events are
50% less severe) + increases the effectiveness of eco research by 10%. The
school also generates a small income from tuition ($10/sim-day). The "Roots
and Shoots" achievement unlocks when 3 generations of students have passed
through the program (90 sim-days of continuous operation). This is the
eco-path's slowest but most permanent investment — cultural change that
outlasts any single tree.

### 15. Genetic Diversity Reservoir

A cryogenic storage facility ($600) that preserves genetic samples from
every species the player encounters. Unlike the seed bank (which stores
plant species), the reservoir stores animal + fungal + microbial samples.
Each stored sample provides a passive +0.1% biodiversity recovery rate
(stacks up to +5% at 50 samples) + insurance against extinction events —
if a species would go extinct (biodiversity drops below 0.2), the reservoir
can reintroduce it (one-time, consumes 3 stored samples, restores 5%
biodiversity). The reservoir requires liquid nitrogen (ongoing energy cost:
2 kWh/day) to maintain. The "Ark" achievement unlocks at 100 stored samples.
The reservoir is the ultimate insurance policy for a long eco run — it
prevents the catastrophic biodiversity collapses that pest/disease events
can cause.

### 16. Permaculture Food Forest

A self-sustaining multi-story food production system ($500) that mimics a
natural forest ecosystem. Combines canopy trees (the original tree),
understory fruit trees, shrubs (berries), ground cover (herbs), and root
crops in a single integrated plot. Generates $40/sim-day in diverse food
products (fruits, nuts, herbs, roots) with zero maintenance cost after
establishment (the system is self-fertilizing via nitrogen-fixing
understory species + self-pollinating via the pollinator sanctuary).
Requires biodiversity > 50% + soil health > 60% to establish. The food
forest reduces the player's food expenses by 50% (home-grown food) +
provides a +0.3%/day biodiversity boost (the diverse plantings create
habitat). The "Edible Ecosystem" achievement unlocks at 3 food forests.
This is the eco-path's endgame economy — a self-sustaining system that
generates income + food + biodiversity simultaneously.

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

### 12. Illegal Dumping Service

A shadow business ($300) that accepts toxic waste from other regions for
disposal fees ($80/sim-day per contract). The waste is dumped directly into
the soil + water, bypassing all environmental regulations. Each dumping
contract permanently raises soil contamination by 5% + water contamination
by 3% (these flags never decay). The player can take up to 5 simultaneous
contracts. A "Midnight Run" upgrade ($800) doubles the contract capacity +
eliminates the 5% chance of getting caught (fine = 3× monthly revenue). The
"Dirty Money" achievement unlocks at $25,000 in dumping revenue. This is
the exploit-path's fastest cash generator but the most permanently damaging
— the contamination never recovers, making the land unusable for any eco
play later.

### 13. Monoculture Plantation

Replace the diverse forest with a single-species tree plantation (e.g. eucalyptus
or palm oil). Costs $500 to establish + generates $60/sim-day in commodity
revenue (wood pulp / palm oil). The plantation DOUBLES the tree's leaf
production (monoculture trees are bred for yield) but HALVES biodiversity
(a monoculture supports almost no wildlife) + increases pest outbreak
severity by 3× (monocultures are pest magnets). A "Genetically Modified"
upgrade ($1500) triples yield but makes the tree permanently dependent on
chemical fertilizers (if fertilizer isn't applied every 5 days, the tree
starts dying). The "Green Desert" achievement unlocks at 200 days of
continuous plantation operation. The plantation is the exploit-path's
perverse mirror of reforest — it plants trees, but for pure extraction,
with devastating ecological trade-offs.

### 14. Smuggling Ring

An underground logistics network ($700) that bypasses import/export tariffs
entirely. All international trade becomes tariff-free, + the player can
smuggle contraband (endangered species parts, illegal timber, banned
pesticides) at 3× the normal profit margin. Each smuggling run has a 10%
chance of interception (fine = 5× the run's value + a temporary 50% tariff
penalty on all trade for 10 days). A "Corrupt Official" upgrade ($2000)
reduces the interception chance to 3% but requires a $50/sim-day bribe.
The "Contraband King" achievement unlocks at $30,000 in smuggling revenue.
The smuggling ring adds a risk/reward gambling layer to the trade system —
the player can skirt the rules for massive profit, but one bad roll can
wipe out weeks of gains.

### 15. Coal Power Plant

A heavy industrial facility ($2500) that burns coal for massive energy
generation (20 kWh/day — 10× a solar panel). Excess energy can be sold to
the grid for $40/sim-day. But the plant produces extreme carbon emissions
(+1.5/day), sulfur dioxide (air quality -3%/day), and coal ash (soil
contamination +1%/day, permanent). The plant requires a continuous coal
supply — either imported (expensive) or mined from a mineral mine (creating
a vertical supply chain: mine → power plant → grid). A "Clean Coal"
research ($1000, requires Industrial Logging) reduces emissions by 30% but
the name is greenwashing — it's still the dirtiest power source in the game.
The "Dark Satanic Mills" achievement unlocks at $40,000 in coal energy
revenue. The coal plant is the exploit-path's energy infrastructure —
it powers the energy-hungry exploit facilities (strip mine, factory farm,
plastic plant) at the cost of catastrophic environmental damage.

### 16. Real Estate Speculation

A financial mechanics system ($1000 entry) that lets the player buy + sell
land parcels at fluctuating prices. Land prices are driven by a simulated
market — they rise with development (more businesses = higher land value)
and fall with environmental degradation (nobody wants to live in a wasteland).
The player can "flip" parcels: buy low (in a degraded area), invest in
minimal cleanup to raise the price, then sell high. Or buy forested land,
clear-cut it for timber, then sell the "improved" (developed) land at a
profit. A "Subprime Mortgage" upgrade ($2000) lets the player leverage
their land holdings (borrow against equity), amplifying both gains and
losses. A market crash event (5% chance per 30 days) can wipe out 50% of
land value overnight. The "Flip This House" achievement unlocks at $50,000
in speculation profit. This adds a Wall Street layer to the exploit path —
the player can profit from environmental destruction without directly
causing it, just by trading the land that others destroy.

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

### 9. Weather Control System

A late-game technology ($3000, requires Solar Efficiency + Battery Technology
research) that lets the player actively influence the weather instead of just
enduring it. Three modes:
- **Rain Dance:** Forces rain for 5 days (boosts water availability + tree
  growth, but increases flood risk by 20%).
- **Sun Dial:** Forces sunny weather for 5 days (boosts photosynthesis by 30%,
  but increases drought risk by 15%).
- **Frost Shield:** Prevents frost events for 10 days (protects the tree from
  cold damage, but costs 10 kWh/day to maintain).

Each weather manipulation costs $100 + has a cooldown of 15 days. Overuse
triggers a "climate instability" penalty — after 3 manipulations within 30
days, there's a 25% chance of a severe weather event (supercell storm, polar
vortex, heat dome) that the player can't prevent. The "Rainmaker" achievement
unlocks after 20 successful weather manipulations. Available to all play
styles — the eco-player uses it to protect their forest; the exploit-player
uses it to prevent frost from slowing clear-cutting.

### 10. Time Capsule

A one-time-per-save feature ($200) that lets the player bury a "time capsule"
at any point in the game. The capsule records the current state (stewardship
score, biodiversity, forest coverage, cash, day) + a short player-authored
message. When the player prestiges (starts a new generation), the capsule is
"unearthed" + provides a permanent bonus based on the recorded state:
- If stewardship was 7+: +1 starting stewardship in the new generation.
- If biodiversity was 80%+: +5% starting biodiversity.
- If cash was >$5000: +$500 starting cash.
- If forest coverage was 80%+: +10% starting forest coverage.

The capsule's message is displayed as a "letter from your past self" at the
start of the new generation, adding a narrative thread across prestige resets.
Only one capsule can be active at a time — burying a new one replaces the old.
The "Letter to the Future" achievement unlocks after opening a capsule in a
3rd-generation run. This mechanic rewards long-term planning + gives the
prestige system more emotional weight.

### 11. Trade Route System

A logistics network that connects the player's region to 3-5 foreign markets
(a new World tab sub-panel). Each trade route generates passive income from
the price differential between domestic + foreign markets, but requires:
- An initial investment ($300 per route).
- A caravan/ship (purchased once, $200).
- Ongoing fuel/maintenance ($10/sim-day per route).

Trade routes can be disrupted by:
- Bandit attacks (10% chance per route per 10 days, lose 1 shipment's revenue).
- Storms (weather-dependent, more severe with climate change).
- Trade wars (policy events that close routes for 10 days).
- Route decay (if maintenance isn't paid, the route closes after 5 days).

A "Trade Fleet" upgrade ($1000) automates all routes + eliminates the bandit
risk. A "Silk Road" achievement unlocks at $20,000 in trade route revenue.
Available to all play styles — the eco-player uses routes to sell eco-tourism
souvenirs + honey; the exploit-player uses routes to export lumber + minerals.

### 12. Player-Created Custom Events

A creative tool that lets the player define their own milestone events using
a simple trigger/action system. Triggers can be:
- "When biodiversity reaches 80%" → display a custom celebration message.
- "When cash drops below $100" → auto-pause the simulation.
- "When stewardship hits 10" → trigger a fireworks animation.
- "When the tree dies" → auto-save a memorial screenshot.

Actions can be: display a message, play a sound, pause/resume the sim, trigger
an animation, or change the UI theme. Custom events are saved with the game
state + can be shared via export/import (a JSON string). The "Event Planner"
achievement unlocks after creating 5 custom events. This adds a sandbox/
creative layer — the player can roleplay their own story beats, set personal
challenges, or create speedrun checkpoints. It also gives the community a
way to share challenge runs (e.g. "try this save with these custom events").

### 13. Genealogy Family Tree

A visual family tree on the Progression tab that tracks the player's lineage
across prestige resets. Each generation is a node on the tree, showing:
- The generation number + duration (sim-days survived).
- The ending achieved (if any).
- The stewardship score at the end.
- A portrait (procedurally generated from the generation's key stats —
  color-coded by stewardship tier, with icons for major achievements).
- The player's chosen name for the generation (optional, via a text input
  at prestige time).

The tree grows vertically (scrollable) + horizontally (if the player
branches by saving a copy before prestiging). Hovering over a node shows
a tooltip with the full stats. Clicking a node loads a read-only snapshot
of that generation's final state (so the player can revisit their past
runs). The "Dynasty" achievement unlocks at 10 generations. The family
tree gives the prestige system a tangible, visual legacy — the player can
see their entire playthrough history at a glance, with each generation's
choices reflected in the tree's shape.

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

---

## Fun Ratings (assuming all ideas are implemented)

Ratings assume the full content roadmap above is live — all 16 eco ideas,
16 exploit ideas, 13 universal ideas, plus the existing forestry chain
(clear-cut, sawmill, lumber market, logging equipment, forestry license)
and the balance fixes from PRs #1–#5. Ratings are on a 1–10 scale across
five dimensions, with an overall score + a qualitative summary.

### Eco Play Style — Overall: 8.5 / 10

| Dimension | Score | Notes |
|-----------|-------|-------|
| Progression satisfaction | 9 | The stewardship climb (5→6→7→8→9→10 SUSTAINABILITY) is the game's best reward loop. Each eco-action (reforest, unlock research, build a sanctuary) has a visible, immediate score impact. The permaculture food forest + eco-tourism lodge give the eco path a real endgame economy. |
| Decision depth | 8 | The player chooses between 16+ eco investments, each with different cost/benefit profiles. The tech tree forces meaningful choices (which eco research first?). Wildlife corridors + riparian buffers add spatial strategy. The carbon credit market adds a timing layer (sell high when warming is bad). |
| Variety / replayability | 8 | Each eco run can specialize differently: a pollinator-focused build, a wetland-focused build, a biochar-focused build. The seasonal calendar + dynamic events ensure no two runs are identical. The seed bank + genetic reservoir make each run's biodiversity journey unique. |
| Emotional payoff | 9 | Watching a wasteland transform into a thriving ecosystem (biodiversity 0%→90%, forest 0%→100%, stewardship EXPLOITATION→SUSTAINABILITY) is genuinely moving. The "Great Restoration" ending feels earned. The forest school + genealogy family tree add long-term emotional stakes. |
| Risk / tension | 7 | The eco path is currently low-tension — the main threats (pest/disease events) are manageable with research. The genetic reservoir + seed bank provide insurance, further reducing tension. Adding the "poacher" NPC + climate instability from weather control would help. The main tension is economic — can you afford the eco investments before the bills come due? |

**Summary:** The eco path is the game's most rewarding experience. The
progression from exploitation to restoration is a genuine redemption arc,
and the 16 eco ideas give the player a rich toolkit of constructive
investments. The permaculture food forest + eco-tourism lodge solve the
cash-starvation problem, making the eco path financially viable. The main
gap is tension — the eco path needs more active threats (invasive species,
climate-driven disasters, political backlash from exploit-aligned NPCs)
to keep the player on their toes.

### Exploit Play Style — Overall: 9.0 / 10

| Dimension | Score | Notes |
|-----------|-------|-------|
| Progression satisfaction | 9 | The exploit path has the best economic progression: clear-cut → sawmill → lumber market → mining → oil → plastic → real estate. Each tier unlocks a new, more profitable (and more destructive) income source. The "Last Tree Standing" ending is a clear, dramatic goal. |
| Decision depth | 9 | The player manages a complex supply chain: oil derrick → plastic plant → consumer goods, or mine → coal plant → grid, or clear-cut → sawmill → lumber → equipment factory. The smuggling ring + real estate speculation add financial strategy. The forestry license vs. fine risk is a genuine cost/benefit calculation. |
| Variety / replayability | 8 | Each exploit run can specialize: a logging empire, a mining baron, a factory farm tycoon, a real estate speculator. The New Game+ "Exploit Challenge" (drive bio + forest below 20% in 50 days) adds a speedrun mode. The sweatshop + factory farm add a human-cost dimension. |
| Emotional payoff | 8 | The exploit path delivers a different emotional payoff: the thrill of extraction + the creeping dread of consequences. Watching the stewardship label flip to EXPLOITATION → CRITICAL → DOOMED is a visceral "I did this" moment. The tree dying is a genuine gut-punch. The "Slumlord" + "Black Gold" achievements are darkly satisfying. |
| Risk / tension | 10 | The exploit path is the game's high-tension experience. Every action has a consequence: clear-cutting triggers fines, the tree approaches mortality, the environmental inspector visits, the well-being meter drops, pest outbreaks hit harder (monoculture), market crashes wipe out speculation gains. The player is always one bad roll away from disaster. |

**Summary:** The exploit path is the game's most fun experience — not
because destruction is fun, but because the consequences make every
decision feel weighty. The 16 exploit ideas create a rich extraction
toolkit with genuine supply-chain depth (oil → plastic → consumer goods,
mine → coal → grid). The tension is constant: the tree is dying, the
inspector is coming, the fine might hit, the market might crash, the
well-being meter is dropping. The main gap is that the exploit path's
emotional payoff (thrill + dread) is less universally appealing than
the eco path's (restoration + hope), but for players who enjoy
dark-satisfaction games, it's the stronger experience.

### Regular / Freeplay Play Style — Overall: 8.0 / 10

| Dimension | Score | Notes |
|-----------|-------|-------|
| Progression satisfaction | 7 | The freeplay path is inherently less focused — the player isn't pursuing a specific ending, so the progression feels more open-ended. The companion characters + time capsule + genealogy family tree add meta-progression that rewards mixed play. The "Renaissance" achievement (one achievement from each play style) gives a goal. |
| Decision depth | 9 | The freeplay path has the most decision depth because ALL options are on the table. The player can pivot from clear-cutting to reforesting, from mining to eco-tourism, from sweatshops to forest schools. The tech tree's Hybrid branch (Sustainable Forestry, Carbon Credits) is specifically designed for mixed play. The carbon credit market lets the player offset exploit actions with eco investments. |
| Variety / replayability | 10 | The freeplay path has the highest replayability because every run is unique. The seasonal calendar, dynamic market events, NPC interactions, and New Game+ modes ensure no two runs play the same. The player can try a different specialization each time: eco-heavy with a side of logging, balanced with trade routes, exploit-early-eco-late, etc. |
| Emotional payoff | 7 | The freeplay path's emotional payoff is the redemption arc — the pivot from exploitation to restoration. This is the game's strongest narrative beat, but it only fires when the player chooses to pivot. A pure freeplay run (no pivot) is less emotionally impactful than a committed eco or exploit run. |
| Risk / tension | 7 | The freeplay path's tension is moderate — the player can always pivot away from a failing strategy, which reduces the stakes. The main tension is economic: can the player afford to maintain both exploit investments (which generate income but degrade the environment) and eco investments (which cost money but restore the environment)? The carbon credit market + eco-tourism lodge make this balance viable. |

**Summary:** The freeplay path is the game's most flexible experience —
all 45 ideas are available, and the player can mix-and-match freely. The
Hybrid tech branch + carbon credit market + sustainable forestry research
are specifically designed to bridge the eco/exploit divide, making mixed
play viable rather than just "doing both badly." The main weakness is
focus: without a clear ending goal, the freeplay path can feel aimless.
The New Game+ modes (especially "Balanced Challenge" — keep stewardship
between 4 and 6) + the companion character quests give the freeplay path
much-needed structure. The genealogy family tree + time capsule give
long-term players a reason to keep coming back.

### Comparative Summary

| Play Style | Overall | Best For |
|-----------|---------|----------|
| **Eco** | 8.5 / 10 | Players who enjoy constructive, restorative gameplay with a clear positive goal. The "Great Restoration" ending is the game's most emotionally satisfying conclusion. |
| **Exploit** | 9.0 / 10 | Players who enjoy high-tension, risk/reward gameplay with dark-satisfaction consequences. The supply-chain depth + constant threat of disaster make every decision feel weighty. |
| **Freeplay** | 8.0 / 10 | Players who enjoy open-ended, experimental gameplay with maximum replayability. The ability to pivot between strategies + the Hybrid tech branch make this the most flexible path. |

**The exploit path rates highest** because it has the best tension
(constant consequences), the best economic progression (a real supply
chain), and the most dramatic emotional payoff (the thrill of extraction
+ the dread of consequences). The eco path is a close second — its
restoration arc is deeply satisfying, but it lacks the exploit path's
constant tension. The freeplay path is the most replayable but the least
focused, making it the best "second run" experience after the player has
committed to eco or exploit first.

**The key to making all three paths equally fun:** give the eco path more
active threats (invasive species, climate disasters, political backlash),
give the freeplay path more structure (New Game+ modes, companion quests),
and keep the exploit path's tension high (the inspector, the well-being
meter, the tree mortality). With all 45 ideas implemented, the game would
offer three genuinely distinct experiences — constructive, destructive,
and experimental — each with its own emotional payoff + mechanical depth.

---

## Path to 10/10 — Closing the Gap on Every Dimension

The ratings above identify 7 dimensions scoring below 10. This section
proposes specific ideas to close each gap. Ideas are tagged with the
dimension + play style they target.

### Eco: Risk / Tension (7 → 10)

The eco path is too safe. The player invests, the score climbs, the
endings approach. There's no active threat trying to undo their progress.
These ideas make the eco path a fight against forces that want to destroy
what the player has built.

**Eco-T1: Invasive Species Invasion**
A recurring event (every 40-60 sim-days, scaling with biodiversity —
higher biodiversity = more attractive target) where an invasive species
arrives in the region. The invasion targets the player's highest-value
eco asset: if they have a pollinator sanctuary, the invasive species
attacks the bees; if they have a food forest, it attacks the fruit trees;
if they have wetlands, it attacks the aquatic plants. The player has 10
days to respond via a "Biosecurity Response" action ($100 + requires
biodiversity > 50% for natural predator support). If they fail to
respond, the targeted asset is destroyed (lost investment) + biodiversity
drops 10%. This creates a "defend your investment" tension that the eco
path currently lacks. The "Biosecurity" achievement unlocks after
successfully repelling 5 invasions. Adds an active-defense layer — the
eco player can't just build and forget, they must actively protect what
they've built.

**Eco-T2: Climate Tipping Points**
If the global temperature anomaly exceeds 2°C (driven by the exploit
path or by accumulated background emissions), irreversible climate
tipping points trigger: the permafrost releases methane (temperature
jumps +0.5°C permanently), the Amazon shifts from carbon sink to carbon
source (forest coverage declines 1%/day globally), the Gulf Stream
weakens (weather becomes more extreme). The eco player must race against
these tipping points — if they trigger before the player reaches the
Great Restoration ending, the ending becomes unreachable (the damage is
permanent). This creates a time-pressure tension: the player can't just
play slowly and safely, they must outpace the climate. The "Tipping
Point" achievement unlocks if the player reaches Great Restoration
before any tipping point triggers. The tipping points are visible on
the World tab as a "climate clock" — a progress bar showing how close
the temperature is to each threshold.

**Eco-T3: Political Backlash from Exploit-Aligned Factions**
A faction system: if the player goes heavily eco, an "Industrial Lobby"
NPC faction gains influence and pushes back. They lobby the government
to cut eco subsidies, impose "regulatory reform" that weakens
environmental protections (raising the fine threshold for clear-cutting
so the exploit path becomes more viable for competitors), and run
misinformation campaigns that temporarily reduce the stewardship score
by 1 (the public is confused about whether eco actions are actually
helping). The player can counter-lobby ($200 per cycle, 30 sim-days) or
build a "Public Education" campaign ($500, one-time, permanently
reduces the lobby's influence). If the lobby's influence exceeds 70%,
they trigger a "Zoning Reform" event that converts one of the player's
eco assets into a developable parcel (the asset is destroyed, the player
gets $200 compensation). This creates a political defense layer — the
eco player must maintain public support, not just ecological health.

**Eco-T4: Ecosystem Collapse Cascade**
If any single eco indicator (biodiversity, forest coverage, soil health,
resilience) drops below 30% — even temporarily, from a pest event or a
drought — a collapse cascade can trigger: the low indicator drags down
the others (biodiversity < 30% → forest coverage starts declining from
lack of seed dispersal; forest < 30% → soil health declines from erosion;
soil < 30% → biodiversity declines from nutrient loss). The cascade
accelerates each day it's not addressed. The player must break the
cascade by investing heavily in the weakest indicator (e.g. emergency
reforest if forest is the bottleneck, emergency compost if soil is the
bottleneck). Emergency actions cost 2× normal. This creates a "death
spiral" threat — the eco player can't let any indicator get too low,
even briefly, or the whole system can unravel. The "Pulling Back from
the Brink" achievement unlocks after breaking a collapse cascade that
had progressed past 2 indicators.

**Eco-T5: The Old-Growth Dilemma**
A late-game moral tension: the original tree, if it survives to
maturity (365+ sim-days), becomes an "old-growth" tree with unique
ecological value (+10% biodiversity, +5% resilience, a permanent
stewardship +1). But it also becomes worth $5000 as timber (vs $100
for a sapling). The exploit path's "cut-down-tree" action is always
available. The player faces a genuine dilemma: cut the old-growth tree
for a massive payout (funding 10+ reforest plantings), or preserve it
for the permanent eco bonus. If they cut it, a "Memorial Grove" event
triggers — the player can plant a circle of trees around the stump,
which provides a permanent +2% biodiversity but also a permanent -1
stewardship (the guilt of killing an ancient tree). This is a
non-mechanical tension — the player must decide what kind of
steward they are. There's no right answer. The "Difficult Choice"
achievement unlocks either way, but the genealogy family tree records
the decision for posterity.

### Eco: Decision Depth (8 → 10) + Variety / Replayability (8 → 10)

The eco path has 16 investments but they're all "buy and benefit." These
ideas add interdependence, trade-offs, and specialization paths.

**Eco-D1: Ecosystem Synergy System**
Eco assets provide bonuses to ADJACENT eco assets, creating a spatial
puzzle. A pollinator sanctuary next to a food forest triples the food
forest's yield. A wetland next to a riparian buffer doubles the water
filtration. A wildlife corridor connecting a seed bank to a reforested
area boosts the reforest's biodiversity gain by 50%. But placing
incompatible assets adjacent creates penalties: a composting facility
next to a pollinator sanctuary (smell disturbs the bees) reduces the
sanctuary's output by 30%. The player must plan their eco asset
placement like a city planner, creating synergistic clusters. This adds
a spatial-strategy layer that dramatically increases decision depth +
replayability (each run's layout is different based on terrain + event
sequence). The World tab gains a "placement grid" view showing synergy
bonuses + penalty zones.

**Eco-D2: Specialization Masteries**
Instead of buying everything, the player can pursue a "Mastery" in one
eco discipline by investing heavily (5+ assets of the same type). A
Pollinator Master (5+ apiaries/sanctuaries) unlocks a unique "Royal
Jelly" product worth $500/unit. A Water Master (5+ wetlands/buffers)
unlocks a "Living Filter" that passively cleans the entire region's
water. A Soil Master (5+ biochar/composting) unlocks "Terra Petra
Superior" — a soil amendment that permanently maxes soil health. But
pursuing a Mastery locks out the others (you can't be a Pollinator
Master AND a Soil Master in the same run). This forces specialization +
creates 5+ distinct eco play styles (pollinator, water, soil, forest,
energy) instead of one generic "buy everything" path. Each Mastery has
its own achievement + ending variant.

**Eco-D3: Seasonal Eco Strategy**
Each season favors a different eco action: spring is best for reforest
(growth bonus), summer is best for pollinator sanctuaries (peak
forage), autumn is best for composting (leaf fall), winter is best for
biochar (slow pyrolysis in cold weather is more efficient). Acting
in-season gives a 50% bonus to the action's effect; acting out-of-season
gives a 30% penalty. The player must plan their eco investment calendar
around the seasons, creating a timing layer. The seasonal calendar
already exists as a universal idea — this links it directly to eco
gameplay. The "Seasonal Steward" achievement unlocks for completing one
full year with all in-season actions.

### Exploit: Emotional Payoff (8 → 10) + Variety / Replayability (8 → 10)

The exploit path's emotional payoff (thrill + dread) is strong but
niche. These ideas broaden the emotional range + add variety.

**Exploit-E1: The Reckoning**
A late-game event that triggers when the exploit path has done
catastrophic damage (biodiversity < 10%, forest < 10%, soil health <
20%). A "Reckoning" cinematic plays: the environmental inspector
returns with a court order, the tree's condition is "Terminal," the
well-being meter is at zero, and the player faces a final choice:
- **Flee:** Abandon the plot, keep the cash, get the "Fugitive" ending
  (the save is marked as a fugitive run — in future generations, a
  bounty hunter NPC tracks the player).
- **Face Justice:** Surrender, lose 90% of cash, get the "Convicted"
  ending (the save is marked as a convicted run — in future generations,
  the player starts with a -1 stewardship penalty but +1 starting cash
  from "underground connections").
- **Redemptive Pivot:** If the player has ANY eco research unlocked,
  a third option appears: a desperate 30-day restoration sprint. If
  the player can raise biodiversity + forest + soil above 30% in 30
  days, they get the "Last-Minute Redemption" ending (the rarest +
  most emotionally powerful ending in the game). If they fail, the
  tree dies + the "Tragic End" ending triggers.

This transforms the exploit path's endgame from a gradual decline
into a dramatic narrative climax with a genuine moral choice. The
"Reckoning" is the exploit path's emotional payoff — not just thrill +
dread, but reckoning, consequence, and (possibly) redemption.

**Exploit-E2: Rival Competitors**
AI-controlled rival exploiters operate in adjacent regions, creating
a competitive dynamic. The rivals clear-cut, mine, and pollute their
own regions, and their pollution drifts into the player's region
(cross-region contamination). The player can:
- **Out-compete:** produce more than the rival (market share
  mechanics — whoever produces more lumber controls the market price).
- **Sabotage:** pay $500 to sabotage a rival's operation (30% chance
  of success, 70% chance of retaliation — the rival sabotages the
  player back).
- **Collaborate:** form a "cartel" with the rival to fix prices (both
  profit, but the combined pollution triggers a global environmental
  crisis faster).

Rivals create a competitive tension that doesn't exist in the current
single-player eco system. Each rival has a personality (Aggressive,
Cautious, Sneaky) that determines their strategy + response to the
player's actions. The "Monopoly" achievement unlocks for bankrupting
all rivals. The "Cartel" achievement unlocks for forming a cartel with
all rivals.

**Exploit-E3: The Dynastic Exploit Legacy**
When the player prestiges after an exploit run, the next generation
inherits the consequences: starting biodiversity is 10% lower, soil
health is 5% lower, the home region's forest coverage starts at 20%
(was 40%). But the player also inherits "Old Money" — +$2000 starting
cash + a free forestry license. The genealogy family tree shows the
"dark generations" with a different color. After 3 exploit-heavy
generations, a "Dynastic Curse" event triggers: the land is so
degraded that the only ending reachable is "Last Tree Standing" — the
game forces the player to complete the destruction their ancestors
started. Alternatively, a single eco-heavy generation can break the
curse (the "Breaking the Cycle" achievement). This adds a multi-
generational narrative weight to the exploit path — your choices
don't just affect this run, they affect every future run.

### Exploit: Progression Satisfaction (9 → 10)

**Exploit-P1: The Vertical Integration Milestone**
When the player owns the full supply chain (e.g. mine → coal plant →
grid + oil derrick → plastic plant → consumer goods + clear-cut →
sawmill → lumber), a "Vertical Integration" bonus activates: all
supply-chain businesses operate at 150% efficiency + 20% lower
maintenance (the player eliminates middleman costs). A special
"Industrial Empire" ending becomes available: own all 6 supply chain
levels (0-5) + reach $100,000 net worth + stewardship ≤ 2. This
ending is the exploit path's equivalent of the Great Restoration —
a clear, ambitious goal that rewards the player for building the
complete exploit machine. The ending cinematic shows the player's
industrial empire from space (a sprawling, smog-covered landscape
with a single dead tree at the center). This gives the exploit path
the same "definitive endgame goal" that makes the eco path's Great
Restoration so satisfying.

### Freeplay: Progression Satisfaction (7 → 10)

**Freeplay-P1: The Balanced Path Ending**
A new ending specifically for the freeplay path: "The Balanced Path."
Requirements: stewardship stays between 4 and 6 for 100 consecutive
sim-days + reach $5000 net worth + own at least one eco asset + one
exploit asset. This ending celebrates the player who neither
committed to pure restoration nor pure destruction, but found a
sustainable middle ground. The ending cinematic shows a landscape
that's neither pristine nor destroyed — a working landscape with a
healthy tree, a small solar array, a modest logging operation, and a
thriving community. This gives the freeplay path a definitive goal
that's just as meaningful as the eco + exploit endings, but requires
a completely different play style (moderation + balance rather than
commitment to one extreme).

**Freeplay-P2: Dynamic Quest System**
A procedural quest generator that creates personalized goals based
on the player's current state. Examples:
- "The Merchant's Request": sell 50 units of lumber within 10 days
  (rewards $500 + a trade route discount).
- "The Conservationist's Challenge": raise biodiversity by 10%
  within 15 days (rewards a free eco research node).
- "The Mayor's Dilemma": the town needs $1000 for infrastructure —
  donate it (stewardship +1) or refuse (the town's economy shrinks,
  reducing all market prices by 10% for 30 days).
- "The Rival's Taunt": a competitor challenges the player to
  out-produce them in lumber within 20 days (winner takes $1000
  from the loser).

Quests are generated every 20-30 sim-days, scaled to the player's
current capabilities. The player can have up to 3 active quests.
Completing 10 quests unlocks the "Quest Master" achievement + a
permanent +5% to all production. This gives the freeplay path a
structured progression that adapts to whatever the player is doing,
eliminating the "aimless" feeling that currently drags down the
freeplay score.

### Freeplay: Emotional Payoff (7 → 10)

**Freeplay-E1: The Pivot Cinematic**
When the player crosses the stewardship threshold from EXPLOITATION
(≤3) to BALANCED (4-6) or from BALANCED to SUSTAINABILITY (≥7) for
the first time in a run, a short cinematic plays:
- **Exploitation → Balanced:** "You look at the stump where the
  forest once stood. The axe feels heavier now. You decide to try
  something different." The screen transitions from a harsh, desaturated
  palette to the normal palette.
- **Balanced → Sustainability:** "The first new shoot breaks through
  the soil. A bird lands on the sapling — the first you've seen in
  months. You allow yourself a small smile." The screen transitions
  from the normal palette to the warm, vibrant Floral palette.
- **Sustainability → Balanced (reverse):** "The solar panel hums
  quietly. The sawmill awaits. You tell yourself it's just this once."
  The Floral palette slowly desaturates.
- **Balanced → Exploitation (reverse):** "The forest falls. The cash
  register rings. You don't look back." The palette goes cold + harsh.

These cinematics give the freeplay pivot emotional weight — it's not
just a number changing, it's a narrative moment. The first pivot in
each direction is the most impactful; subsequent pivots are briefer.
The "Crossroads" achievement unlocks for pivoting in both directions
in a single run.

**Freeplay-E2: The Letter from the Future**
At the end of each freeplay run (when the player reaches an ending or
the tree dies), the game generates a "letter from the future" — a
procedurally written epilogue that describes what happened to the
land after the player's stewardship ended. The letter is based on the
final state:
- If biodiversity > 80%: "The forest you planted grew into a cathedral
  of green. Deer returned. The river ran clear. Children played in the
  shade of trees they didn't plant, but you did."
- If biodiversity < 20%: "The land you left behind is a dust bowl.
  The river is dry. The last bird left years ago. Sometimes the wind
  carries the sound of an axe, but there are no trees left to fell."
- If stewardship stayed between 4-6: "The land you left is a working
  landscape — neither wild nor ruined. The tree still stands. The
  mill still turns. It's not perfect, but it endures."

The letter is saved to the genealogy family tree, creating a literary
record of each generation's legacy. This transforms the freeplay
path's emotional payoff from "you reached a number" to "you wrote a
story," making every run feel meaningful regardless of which ending
was reached.

### Freeplay: Risk / Tension (7 → 10)

**Freeplay-T1: The Hybrid Fragility**
The freeplay path's ability to do both eco + exploit actions is its
strength, but also its vulnerability. A new "systemic fragility"
mechanic: if the player has BOTH high-exploit assets (oil derrick,
strip mine, factory farm) AND high-eco assets (pollinator sanctuary,
food forest, genetic reservoir) simultaneously, a "Systemic
Contradiction" tension builds. Each day both types are active, there's
a 2% chance of a "Crisis Event" where the contradiction manifests:
- The factory farm's runoff poises the pollinator sanctuary's bees
  (apiary output halves for 10 days).
- The oil derrick's spill contaminates the food forest's soil (food
  forest output drops 50% for 20 days).
- The strip mine's dust chokes the wetland's filtration (water
  quality drops 30% for 15 days).

The player can resolve the contradiction by selling off one type of
asset (committing to a path) or by building a "Buffer Zone" ($300,
a no-build strip that prevents cross-contamination between adjacent
assets). This creates a genuine tension for the freeplay path: the
more the player does both, the more fragile their system becomes.
The "Walking the Tightrope" achievement unlocks for reaching an
ending with both eco + exploit assets active + no crisis events
triggered.

### Universal: Closing Remaining Gaps

**Universal-1: The Living World Chronicle**
A persistent, auto-generated chronicle that records every significant
event in the game as a narrative paragraph, creating a running story
of the player's run. Examples:
- "Day 14: The player planted a tree. The forest coverage rose to 45%.
  A robin was spotted in the new branches."
- "Day 23: The player clear-cut the eastern forest. The timber sold
  for $87. The stewardship score fell to 4. A fox left the area."
- "Day 47: A pest outbreak struck. The player's biosecurity response
  failed. The pollinator sanctuary was lost. The silence was deafening."

The chronicle is viewable on the Progression tab + is saved to the
genealogy family tree. It transforms the game from a spreadsheet into
a story. The "Author" achievement unlocks when the chronicle reaches
1000 entries. This boosts emotional payoff across ALL play styles —
every action, good or bad, becomes a sentence in a story the player
is writing. It's the lowest-effort, highest-impact idea in this
document.

**Universal-2: The Echo System**
Previous generations' choices leave "echoes" — persistent
environmental ghosts that the current generation must deal with:
- If a previous generation clear-cut heavily, the current generation
  starts with a "haunted forest" — a patch of dead trees that can't
  be reforested until the player performs a "Memorial Planting"
  ($200, a ceremonial tree that exorcises the echo).
- If a previous generation reached the Great Restoration ending, the
  current generation starts with a "blessed soil" — soil health starts
  at 80% (was 64%) + a rare species from the previous generation's
  seed bank is already planted.
- If a previous generation killed the old-growth tree, the current
  generation starts with a "cursed stump" — the original tree's
  growth rate is 20% slower until the player builds a "Memorial Grove"
  around the stump.

Echoes create a narrative through-line across prestige resets, making
each generation feel connected to the ones before it. The "Echo
Hunter" achievement unlocks for encountering all 10 echo types.

### Summary: What Each Dimension Needs to Reach 10/10

| Play Style | Dimension | Current | Key Gap | Solution |
|-----------|-----------|---------|---------|----------|
| Eco | Tension | 7 | Too safe — no active threats | Eco-T1 through T5: invasives, tipping points, political backlash, collapse cascades, old-growth dilemma |
| Eco | Decision Depth | 8 | All investments are independent | Eco-D1: synergy system (spatial puzzle), Eco-D2: specialization masteries (lock-out paths) |
| Eco | Replayability | 8 | One optimal build | Eco-D2: 5+ mastery specializations, Eco-D3: seasonal eco strategy |
| Exploit | Emotional Payoff | 8 | Thrill+dread is niche | Exploit-E1: The Reckoning (moral climax), Exploit-E3: dynastic legacy |
| Exploit | Replayability | 8 | One optimal supply chain | Exploit-E2: rival competitors, Exploit-E3: dynastic consequences |
| Exploit | Progression | 9 | No definitive endgame | Exploit-P1: Vertical Integration + Industrial Empire ending |
| Freeplay | Progression | 7 | No clear goal | Freeplay-P1: Balanced Path ending, Freeplay-P2: dynamic quest system |
| Freeplay | Emotional Payoff | 7 | Pivot is mechanical, not narrative | Freeplay-E1: pivot cinematics, Freeplay-E2: letter from the future |
| Freeplay | Tension | 7 | Can always pivot away | Freeplay-T1: systemic fragility (eco+exploit contradiction crises) |

**Total new ideas: 18** (5 eco, 5 exploit, 5 freeplay, 3 universal).
Combined with the existing 45, that's **63 ideas** — enough to make
every dimension of every play style a 10/10.

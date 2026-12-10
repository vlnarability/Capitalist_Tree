/**
 * Economy provisional constants (P3 — TDD §10, GDD §6).
 *
 * Every value here corresponds to (or stands in for) an unresolved design
 * decision listed in GDD §17 (currency issuance mechanics, monetary policy,
 * inflation model). They live in a dedicated file so economy tuning is
 * localized to one place. The simulation engine imports these via
 * `@capitalist-tree/shared` — never use magic numbers inside the EconomySystem.
 *
 * CONVENTION: `PROVISIONAL_ECONOMY_*` prefix and a `// PROVISIONAL (GDD §17:
 * <item>)` comment pointing at the GDD entry the value resolves. When a
 * value is promoted from "provisional" to "decided" via playtesting, move it
 * to a sibling `decided.ts` and remove the prefix.
 */

// PROVISIONAL (GDD §6.2 / §17: currency issuance mechanics and monetary policy)
//
// Account id of the central monetary authority. The authority is the virtual
// "mint" — it is the source of newly issued currency and the sink for currency
// removed from circulation (taxes, fees, central-bank interventions).
//
// The authority does NOT have an entry in `economy.accounts` — its net
// position is implied by `totalIssued - totalSinks`. Transactions involving
// the authority use this string as `sourceAccount` (issuance) or
// `destinationAccount` (sink).
export const PROVISIONAL_ECONOMY_AUTHORITY_ACCOUNT_ID = 'authority';

// PROVISIONAL (GDD §8.1 / §17: personal vs business finances)
//
// Account id of the player's personal cash account. Personal and business
// finances MUST remain separate (GDD §8.1) — this is the personal-cash
// account only. P3c may add business accounts (e.g. `business:<id>:cash`).
export const PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_ID = 'player:personal';

// PROVISIONAL (GDD §17: currency issuance mechanics)
//
// Default external-participants account. Markets and external suppliers
// transact through this account. P3b will populate per-market accounts.
export const PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_ID = 'external:default';

// PROVISIONAL (GDD §17: currency issuance mechanics and monetary policy)
//
// Human-readable labels for the default accounts. The UI may override these
// with localized strings; these are the canonical fallbacks.
export const PROVISIONAL_ECONOMY_PLAYER_ACCOUNT_LABEL = 'Player Personal';
export const PROVISIONAL_ECONOMY_EXTERNAL_ACCOUNT_LABEL = 'External Participants';

// PROVISIONAL (GDD §17: currency issuance mechanics and monetary policy)
//
// Maximum currency (minor units, bigint-as-string) that may be issued per
// single CurrencyIssuanceRequest. `null` means no per-request cap. P3a
// defaults to uncapped so we can validate the ledger plumbing end-to-end;
// P3c+ may set a cap as a monetary-policy lever.
export const PROVISIONAL_ECONOMY_ISSUANCE_MAX_PER_REQUEST_MINOR: string | null = null;

// PROVISIONAL (GDD §17: currency issuance mechanics and monetary policy)
//
// Maximum cumulative currency issuance across all requests. `null` means no
// cumulative cap. P3a defaults to uncapped.
export const PROVISIONAL_ECONOMY_ISSUANCE_MAX_TOTAL_MINOR: string | null = null;

// PROVISIONAL (GDD §17: currency issuance mechanics and monetary policy)
//
// Fraction of each issued amount that is immediately sunk (removed from
// circulation) as an issuance fee, in [0, 1]. 0 = no fee (P3a default). A
// non-zero value would record a separate `fee` transaction sinking the fee
// portion back to the authority — keeping the conservation invariant intact.
// P3a does NOT honour this field yet (no fee transactions); the hook exists
// so P3c can wire it without changing the schema.
export const PROVISIONAL_ECONOMY_ISSUANCE_FEE_FRACTION = 0;

// Transaction category constants — short machine codes used in the
// `category` field of TransactionRecord. These are NOT Zod enums (yet) so
// P3b/c can add new categories without a schema migration. They are the
// canonical strings the engine emits; consumers may switch on them.
export const PROVISIONAL_ECONOMY_CATEGORY_ISSUANCE = 'issuance';
export const PROVISIONAL_ECONOMY_CATEGORY_SINK = 'sink';
export const PROVISIONAL_ECONOMY_CATEGORY_TRANSFER = 'transfer';
export const PROVISIONAL_ECONOMY_CATEGORY_PURCHASE = 'purchase';
export const PROVISIONAL_ECONOMY_CATEGORY_EXPENSE = 'expense';
export const PROVISIONAL_ECONOMY_CATEGORY_TAX = 'tax';
export const PROVISIONAL_ECONOMY_CATEGORY_FEE = 'fee';
// W68 (playtest C4): harvest-driven issuances are categorized as 'harvest' so
// the Transactions panel shows "Harvest +$75.00" instead of the opaque
// "Issuance +$75.00". Pre-fix every harvest credited cash via a generic
// CurrencyIssuanceRequest, which the authority recorded with the 'issuance'
// category — semantically accurate (it IS an issuance) but illegible to a
// player reading their transaction log. The 'harvest' category is a UI-facing
// refinement of 'issuance'; the monetary mechanics are identical.
export const PROVISIONAL_ECONOMY_CATEGORY_HARVEST = 'harvest';

// ============================================================================
// P3b — Market pricing + inflation index (TDD §10.6, GDD §8.5, §6.3).
//
// All values here are @provisional per GDD §17 ("Exact inflation model" +
// "currency issuance mechanics and monetary policy"). They parameterize the
// pricing model in packages/simulation/src/economy/markets.ts — the engine
// never hardcodes tuning numbers, only imports from here.
// ============================================================================

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Per-market price elasticity — how strongly a market's price responds to
// the demand/supply ratio. The target price is computed as:
//
//   targetPrice = basePrice × supplyDemandFactor × monetaryConditionsFactor
//   supplyDemandFactor = clamp(
//     1 + ELASTICITY × ln( max(demand, MIN_SCALE) / max(supply, MIN_SCALE) ),
//     MIN_FRACTION, MAX_MULTIPLIER
//   )
//
// 0.1 = a 2× demand-over-supply moves the price by ln(2) × 0.1 ≈ 6.9%.
// Conservative for a starter economy; P5+ tuning will calibrate from
// playtest data. The log form (rather than the linear difference) ensures
// extreme imbalances (supply → 0 with demand huge, or vice-versa) push
// the raw factor past the clamps, so the clamps actually engage — see
// `packages/simulation/src/economy/markets.ts` for the full derivation.
export const PROVISIONAL_ECONOMY_MARKET_PRICE_ELASTICITY = 0.1;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Floor on the supply/demand ratio components. Prevents the elasticity
// formula from producing NaN / ±Infinity when a market has no recent
// activity (supply and demand both 0). Both `demand` and `supply` are
// floored at `MIN_SCALE` before the ratio is taken: with MIN_SCALE = 10,
// a market with `demand=5, supply=0` gets `ratio = max(5, 10) / max(0, 10)
// = 10 / 10 = 1.0` → `factor = 1.0` (no pressure). A market with
// `demand=100, supply=0` gets `ratio = 100 / 10 = 10` → `factor = 1 +
// ELASTICITY × ln(10) ≈ 1.23`.
export const PROVISIONAL_ECONOMY_MARKET_MIN_SCALE = 10;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Floor on the supply/demand pricing factor. `supplyDemandFactor` is clamped
// to `[MIN_FACTOR, MAX_MULTIPLIER]` before multiplying into the target price.
// 0.5 = price can fall to half its base (oversupply crash). Tuned for a
// forgiving starter economy.
export const PROVISIONAL_ECONOMY_MARKET_PRICE_MIN_FRACTION = 0.5;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Ceiling on the supply/demand pricing factor. 2.0 = price can rise to
// double its base (acute scarcity). Tuned so a sapling-era player can
// still afford water during a drought.
export const PROVISIONAL_ECONOMY_MARKET_PRICE_MAX_MULTIPLIER = 2.0;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Monetary conditions elasticity — how strongly market prices respond to a
// change in the money supply relative to the starting supply. The target
// price multiplier is:
//
//   monetaryConditionsFactor = 1 + MONETARY_CONDITIONS_ELASTICITY
//                                      × (monetarySupply / initialSupply - 1)
//
// 0.5 = a 100% growth in money supply (vs the starting supply) raises all
// prices by 50% (capped to MAX_MULTIPLIER per-market). Captures the GDD §8.5
// rule that "monetary conditions" feed into prices (TDD §10.6 lists
// "monetary conditions" as a price driver).
export const PROVISIONAL_ECONOMY_MONETARY_CONDITIONS_ELASTICITY = 0.5;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Price smoothing factor in [0, 1]. Each tick the market's `price` lerps
// toward the `targetPrice`:
//
//   price' = price + (targetPrice - price) × SMOOTHING
//
// 0.25 = 25% of the gap closes per tick. With SIMULATION_STEP_SECONDS = 60,
// prices converge to ~95% of target within ~8 ticks (~8 sim-minutes). Slower
// smoothing makes the economy feel sticky; faster smoothing makes prices
// swing wildly on each purchase. 0.25 is a starter value.
export const PROVISIONAL_ECONOMY_MARKET_PRICE_SMOOTHING = 0.25;

// W45 (event-flood fix): minimum relative price movement required to emit a
// `market-price-changed` event. The emit guard in `updateMarkets` is
// `|newPrice - oldPrice| / oldPrice >= EMIT_THRESHOLD` (not merely `!==`).
//
// Why this exists alongside the `lerpBigInt` nudge removal: the nudge removal
// stops pure float jitter on low-basePrice markets (where ±1 minor unit is a
// large relative move — 10% on water at price 10 — so the `!==` guard alone
// would still flood). But high-basePrice markets (land at 93046, equipment at
// 18609) keep drifting ~1 minor unit per tick for hundreds of ticks while
// supply slowly converges from INITIAL_SUPPLY (100) toward its equilibrium
// (20); a 1-unit move on land is 0.001% — genuine noise, but the `!==` guard
// treats it as a move and emits. The relative threshold suppresses those
// sub-0.5% moves while preserving meaningful ones (a real purchase shock
// moves the lerp by ≥0.25 × gap, which on any market exceeds 0.5% once the
// target gap is ≥2% of the price).
//
// 0.005 = 0.5%. Chosen so that: water (price 10) 1-unit move = 10% → emits;
// energy (46) 1-unit = 2.2% → emits; land (93046) 1-unit = 0.001% →
// suppressed; equipment (18609) 1-unit = 0.0054% → suppressed. Nothing
// consumes `market-price-changed` events (verified — they are log-only), so
// suppressing sub-threshold state-price moves from the event log is safe; the
// panel reads `market.price` from state directly and is unaffected.
export const PROVISIONAL_ECONOMY_MARKET_PRICE_EMIT_REL_THRESHOLD = 0.005;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Per-tick supply refill rate (units per tick). Markets passively restock
// each tick, representing background supplier activity. Combined with the
// demand decay (below), this gives markets a natural equilibrium supply of
// `SUPPLY_REFILL_RATE / SUPPLY_DECAY = 1 / 0.05 = 20` units when no
// purchases occur. This is intentionally lower than INITIAL_SUPPLY (100) so
// a fresh game's markets slowly drain toward equilibrium as the player
// starts purchasing, providing visible supply dynamics without the market
// immediately bouncing back to full stock after a purchase spike (which
// would erase the demand signal before prices can respond).
export const PROVISIONAL_ECONOMY_MARKET_SUPPLY_REFILL_RATE = 1;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Per-tick demand decay (fraction in [0, 1]). Each tick the market's demand
// is multiplied by `(1 - DECAY)`. A purchase adds to demand; the decay
// gradually returns it to 0 when no further purchases occur. 0.01 = 1% of
// the demand evaporates each tick — slow enough that a single purchase
// spike keeps the demand signal (and elevated prices) for ~50–100 ticks,
// giving the pricing model time to actually move the price in response.
// A faster decay (e.g. 0.1) would erase the spike before the smoothed
// price could respond, leaving the demand signal invisible to players.
export const PROVISIONAL_ECONOMY_MARKET_DEMAND_DECAY = 0.01;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Per-tick supply decay (fraction in [0, 1]). Symmetric to demand decay —
// markets with no demand slowly spoil / rotate stock. 0.05 = 5% of supply
// evaporates each tick. Lower than demand decay so markets don't drain
// themselves when nothing happens.
export const PROVISIONAL_ECONOMY_MARKET_SUPPLY_DECAY = 0.05;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Annualization factor for the derived inflation rate. Each tick, the
// EconomySystem computes `inflationIndex` (Laspeyres basket of current
// prices / base prices) and derives `inflationRate` as:
//
//   inflationRate = (indexNow / indexPrev - 1) × ANNUALIZATION
//
// With SIMULATION_STEP_SECONDS = 60 (1 sim-minute) and
// PROVISIONAL_REAL_TO_SIM_SECONDS = 60, one real second = one sim second;
// one real minute = one sim minute. So one tick = 1 real minute = 1/525600
// of a year. ANNUALIZATION = 525600 expresses the per-tick index change
// as an annualized rate for display purposes (the UI may show "2.4%/yr").
//
// This is purely cosmetic — the per-tick index change is what drives real
// purchasing power (the basket index itself, not the annualized rate).
export const PROVISIONAL_ECONOMY_INFLATION_RATE_ANNUALIZATION = 525_600;

// PROVISIONAL (GDD §17: Exact inflation model)
//
// Initial equilibrium supply for a freshly seeded market. Markets start
// with `supply = INITIAL_SUPPLY, demand = 0`, so the supply/demand factor
// is `1 + ELASTICITY × ln(MIN_SCALE / INITIAL_SUPPLY) = 1 + 0.1 × ln(0.1)
// ≈ 0.77` — a mild deflationary bias that's quickly overtaken by the
// player's purchases or by monetary-conditions growth (issuance).
export const PROVISIONAL_ECONOMY_MARKET_INITIAL_SUPPLY = 100;

// PROVISIONAL (GDD §8.1 / §17: personal vs business finances)
//
// Account id prefix for per-market external accounts. Each market has a
// dedicated external account (`market:water`, `market:fertilizer`, ...).
// Purchases transfer cash from `player:personal` to the market's account —
// the market "holds" the revenue. P3c+ may drain these to the authority
// (supplier taxes) or route to player-owned business accounts (TDD §10.5).
export const PROVISIONAL_ECONOMY_MARKET_ACCOUNT_PREFIX = 'market:';

// ============================================================================
// P3c — PersonalSystem: recurring living expenses + well-being indicators
// (TDD §11, GDD §7).
//
// All values here are @provisional per GDD §17 ("starting currency and initial
// living expenses" + "currency issuance mechanics and monetary policy"). They
// parameterize the PersonalSystem in
// `packages/simulation/src/systems/personal.ts` and the pure helpers in
// `packages/simulation/src/personal/*` — the engine never hardcodes tuning
// numbers, only imports from here.
// ============================================================================

// PROVISIONAL (GDD §17: starting currency and initial living expenses)
//
// Interval between recurring living-expense bills, in simulation days. The
// PersonalSystem schedules a `bill-due` event every BILLING_INTERVAL_DAYS sim
// days; when the event fires, the system attempts to pay each of the 5
// categories (food, housing, utilities, healthcare, transportation — GDD
// §7.1) out of `player:personal` (sinking the cash to the authority).
//
// 30 sim days ≈ 1 sim month (at 120 sim days/year — see
// PROVISIONAL_DAYS_PER_YEAR). Picked so a player who checks in daily sees
// roughly one bill per real-world month at 1x speed (1 real day = 1 sim
// day). Tunable.
export const PROVISIONAL_PERSONAL_BILLING_INTERVAL_DAYS = 30;

// PROVISIONAL (GDD §17: starting currency and initial living expenses)
//
// Convenience constant: BILLING_INTERVAL_DAYS expressed in sim seconds
// (30 × 86400 = 2_592_000). Avoids recomputing `days × SECONDS_PER_DAY` at
// every call site.
export const PROVISIONAL_PERSONAL_BILLING_INTERVAL_SECONDS =
  PROVISIONAL_PERSONAL_BILLING_INTERVAL_DAYS * 24 * 60 * 60;

// W46 (inert-expenses fix): delay before the FIRST bill fires, in sim seconds.
// 1 sim day (86_400). Pre-W46 the first bill fired at the full
// BILLING_INTERVAL (day 30), leaving a 30-day dead zone with zero expense
// activity — combined with the zero-default `livingExpenses` seeding, the
// expense system felt entirely inert for the first month. With the defaults
// now seeded (so the UI shows real amounts from tick 0) + the first bill at
// day 1, the player encounters the expense system within the first ~24 min
// of play at 1× speed (1440 ticks), instead of ~12 hours.
//
// The first bill is a FULL month's amount (not pro-rated) — this is the
// "first month's rent due upfront" pattern. `ensureNextBillScheduled` uses
// `player.lastBillAt === 0` (no bill has fired yet) + `now < FIRST_BILL_DELAY`
// to detect "first bill ever" + schedule at this delay; subsequent bills
// resume at the regular BILLING_INTERVAL cycle boundary (day 30, 60, ...).
// 1 day chosen so the player has a short ramp to earn before the first bill
// but encounters expenses early; tunable.
export const PROVISIONAL_PERSONAL_FIRST_BILL_DELAY_SECONDS = 24 * 60 * 60;

// PROVISIONAL (GDD §17: starting currency and initial living expenses)
//
// Per-cycle (monthly) amounts for each living-expense category, in bigint
// minor units as string. These populate `player.livingExpenses` at game
// start. Tuned so a fresh player with $500 (50_000 minor) starting cash can
// survive roughly 6 cycles (6 sim months = ~half a sim year) before going
// broke if they never harvest — that gives the player a comfortable ramp
// to learn the harvest → currency loop (P3d integration test exercises
// this end-to-end).
//
//   food:          $30 / cycle  =   3_000 minor
//   housing:      $120 / cycle  =  12_000 minor
//   utilities:     $40 / cycle  =   4_000 minor
//   healthcare:    $20 / cycle  =   2_000 minor
//   transportation:$30 / cycle  =   3_000 minor
//   -------------------------------------------
//   total:        $240 / cycle  =  24_000 minor
//
// The exact split (e.g. housing dominating) reflects typical household
// budget proportions. P5+ tuning will calibrate from playtest data; the
// relative weights matter more than the absolute magnitudes for the
// well-being derivation (financial-security is normalized by the total).
// W71 (playtest 5): reduced living expenses from $240 → $180/month total.
// Pre-fix the eco-player was cash-starved by Day 6 ($320 left, $240 bill
// coming). The $60/month reduction gives the eco-player enough breathing
// room to afford research + reforest without going broke.
export const PROVISIONAL_PERSONAL_EXPENSE_FOOD_MINOR = '2000';
export const PROVISIONAL_PERSONAL_EXPENSE_HOUSING_MINOR = '9000';
export const PROVISIONAL_PERSONAL_EXPENSE_UTILITIES_MINOR = '3000';
export const PROVISIONAL_PERSONAL_EXPENSE_HEALTHCARE_MINOR = '1500';
export const PROVISIONAL_PERSONAL_EXPENSE_TRANSPORTATION_MINOR = '2500';

// PROVISIONAL (GDD §17: starting currency and initial living expenses)
//
// Threshold below which the PersonalSystem emits a `low-funds` notification
// (severity `'warning'`). When `player:personal` balance drops below this,
// the player is at risk of being unable to pay the next bill. Tuned to one
// billing cycle's worth of expenses (24_000 minor = $240) so the warning
// fires when the player has exactly one bill cycle of runway left.
export const PROVISIONAL_PERSONAL_LOW_FUNDS_THRESHOLD_MINOR = '24000';

// PROVISIONAL (GDD §7.2, §7.3, §17: wealth and diminishing returns)
//
// Wealth scale for the financial-security derivation (the half-saturation
// point of the saturating-hyperbola happiness function — see
// `packages/simulation/src/personal/well-being.ts`). At this wealth level,
// financial security is exactly 0.5.
//
// Set to 100_000 minor units = $1_000 nominal. At $1_000 of disposable
// cash, the player has crossed the poverty line into "financial security"
// (GDD §7.3 — "the difference between poverty and financial security
// should be substantial"). The hyperbola's diminishing-returns property
// (GDD §7.3 — "the difference between being wealthy and extraordinarily
// wealthy should be considerably smaller") falls out of the function form:
//
//   security(wealth) = wealth / (wealth + SCALE)
//
// Marginal gain per dollar = SCALE / (wealth + SCALE)^2 — monotonically
// decreasing in wealth. A player going from $100 → $1_000 sees +0.41
// security; going from $1_000 → $10_000 sees +0.41 again (log-scale
// invariance of the hyperbola — same delta per 10× step in absolute
// terms); $10_000 → $100_000 adds only +0.08; $100_000 → $1M adds +0.009.
// This satisfies GDD §7.3's "difference between wealthy and extraordinarily
// wealthy should be considerably smaller".
//
// Real (inflation-adjusted) wealth is used in the derivation, so an
// inflationary economy that doubles prices without doubling the player's
// cash halves their real purchasing power (and thus their security) —
// exposing GDD §6.3's "nominal vs real" distinction.
export const PROVISIONAL_WELL_BEING_WEALTH_SCALE_MINOR = '100000';

// PROVISIONAL (GDD §7.2, §7.3, §17: wealth and diminishing returns)
//
// Per-unpaid-day physical-health penalty. Each day the player cannot pay a
// bill reduces physical health by this fraction. Clamped by
// PROVISIONAL_WELL_BEING_UNPAID_HEALTH_PENALTY_MAX.
//
// 0.005 = 0.5% per unpaid day. With 30 unpaid days (one full billing cycle
// unpaid), health drops by 15% — meaningful but recoverable. 200 unpaid
// days (≈6.5 unpaid billing cycles) maxes out the penalty at 50% (the
// cap below) — the player is in serious trouble but not dead (GDD §16.3:
// tree death does not end the game; analogously, financial ruin does not
// end the simulation either).
export const PROVISIONAL_WELL_BEING_UNPAID_HEALTH_PENALTY_PER_DAY = 0.005;

// PROVISIONAL (GDD §7.2, §7.3, §17: wealth and diminishing returns)
//
// Maximum fraction of physical health that unpaid days can remove. 0.5 =
// unpaid bills can drop physical health from 1.0 to 0.5 but no further.
// Below 0.5 the system caps the penalty — a perpetually broke player
// stays at 0.5 health rather than spiralling to 0 (which would be
// unrecoverable and frustrating). Other health drivers (nutrition,
// housing, environmental exposure, pollution, stress — GDD §7.2) will
// add their own penalties in later phases.
export const PROVISIONAL_WELL_BEING_UNPAID_HEALTH_PENALTY_MAX = 0.5;

// PROVISIONAL (GDD §7.2, §7.3, §17: wealth and diminishing returns)
//
// Per-tick recovery rate for `player.unpaidDays`. Each tick the PersonalSystem
// runs, if the player's most recent bill was paid (or no bill was due this
// tick), the unpaidDays counter decays by this fraction. 0.01 = 1% of the
// counter evaporates per tick — slow enough that the player feels the
// consequence of unpaid bills for ~100 ticks (~100 sim minutes) but fast
// enough that a player who recovers financially returns to baseline within
// a reasonable play session.
//
// A "decay" rather than "subtract 1 per tick" lets the recovery slow as the
// counter approaches 0 (asymptotic), preventing the counter from going
// negative. Math.max(0, floor(unpaidDays * (1 - 0.01))) per tick.
export const PROVISIONAL_WELL_BEING_UNPAID_RECOVERY_PER_TICK = 0.01;

// PROVISIONAL (GDD §7.2, §7.3, §17: wealth and diminishing returns)
//
// Weight of `financialSecurity` in the happiness derivation. Happiness is
// a weighted blend of financial security, physical health, and a baseline
// "leisure/relationships/environment" term (the latter is a constant
// placeholder for P6+ EnvironmentSystem and future social systems).
//
//   happiness = W_SECURITY × security + W_HEALTH × health + W_BASELINE × baseline
//
// 0.5 = financial security contributes half of happiness. Picked so a
// player who is financially secure but physically unhealthy (or vice
// versa) is at ~0.65 happiness — neither thriving nor miserable. GDD §7.3
// ("A player can become extremely rich while remaining unhappy or
// unhealthy") is satisfied because no single driver can push happiness
// above `1 - (sum of the other weights)` — a rich player with poor
// health caps at `W_SECURITY + W_BASELINE = 0.7`.
export const PROVISIONAL_WELL_BEING_HAPPINESS_WEIGHT_SECURITY = 0.5;

// PROVISIONAL (GDD §7.2, §7.3, §17: wealth and diminishing returns)
//
// Weight of `physicalHealth` in the happiness derivation. 0.3 = physical
// health contributes 30% of happiness.
export const PROVISIONAL_WELL_BEING_HAPPINESS_WEIGHT_HEALTH = 0.3;

// PROVISIONAL (GDD §7.2, §7.3, §17: wealth and diminishing returns)
//
// Baseline happiness weight — captures leisure, relationships, environment,
// and accumulated stress (GDD §7.2 lists these as happiness drivers not yet
// modelled by P3c). 0.2 = 20% baseline so happiness never drops below 0.2
// even for a destitute, unhealthy player — the game remains playable.
// P6+ EnvironmentSystem + future social systems will replace this constant
// with real derivations.
export const PROVISIONAL_WELL_BEING_HAPPINESS_BASELINE = 0.2;

// ---------------------------------------------------------------------------
// P11 (W12 / RV5-F2): bounded array caps. Pre-fix, `economy.transactions`
// and `economy.processedRequestIds` grew unboundedly — a 100-year run at
// 60s/tick (~52.5M ticks) could accumulate millions of entries, bloating
// saves and slowing load. The caps keep the most recent N entries (tail);
// older entries are pruned when the cap is exceeded. The values are generous
// enough for the UI (TransactionsPanel shows recent history) while keeping
// save size bounded.
// ---------------------------------------------------------------------------

/** Max transaction records kept (most recent). @provisional — tunable. */
export const PROVISIONAL_ECONOMY_MAX_TRANSACTIONS = 5000;

/** Max processed-request-id entries kept (idempotency set, most recent). */
export const PROVISIONAL_ECONOMY_MAX_PROCESSED_REQUEST_IDS = 10000;

// ---------------------------------------------------------------------------
// PROVISIONAL (P12-D follow-up — the `perform-labor` action: a second income
// path distinct from harvesting leaves that costs the player's health).
//
// The player can do wage labor to earn cash without touching the tree. Each
// hour worked pays a fixed wage (issued from the monetary authority, like
// harvest issuance) and accrues exhaustion on `player.laborExhaustion`. The
// PersonalSystem decays exhaustion each tick (rest) and the well-being
// derivation turns it into a physical-health penalty — overworking makes the
// player sick. This gives the player a deliberate tradeoff: reliable labor
// income vs. the passive-but-finite income from harvesting a cared-for tree.
//
// Balance (tuned against the $240/mo living-expense bill + the $10/leaf
// harvest income from P12-C follow-up #3):
//   - wage:        $5/hour   =   500 minor/hour  (8h shift = $40 = 4000 minor)
//   - exhaustion:  0.05/hour                    (8h shift = 0.40 exhaustion)
//   - max shift:   12 hours                     (cap per action)
//   - health penalty max: 0.5                   (exhaustion=1 → health -0.5)
//   - recovery:    0.10/tick                    (full recovery ~10 ticks)
//   - min health to work: 0.15                  (too worn out to labor)
// A maxed-out labor burst (~20h before the exhaustion cap) earns ~$100, then
// ~10 ticks of rest recover — comparable to sustainable harvesting (~$300/mo)
// but with a health cost, so the two strategies are viable alternatives.
// ---------------------------------------------------------------------------

/** Wage per hour of labor, in bigint minor units as string. @provisional. */
export const PROVISIONAL_LABOR_WAGE_MINOR_PER_HOUR = '500';

/** Maximum hours a single `perform-labor` action can cover. @provisional. */
export const PROVISIONAL_LABOR_MAX_HOURS_PER_SHIFT = 12;

/** Exhaustion accrued per hour worked (added to `player.laborExhaustion`).
 * @provisional. */
export const PROVISIONAL_LABOR_EXHAUSTION_PER_HOUR = 0.05;

/** Cap on `player.laborExhaustion` (the [0,1] field ceiling). @provisional. */
export const PROVISIONAL_LABOR_EXHAUSTION_MAX = 1.0;

/** Max physical-health penalty from exhaustion (`laborExhaustion=1` → health
 * drops by this much). @provisional. */
export const PROVISIONAL_LABOR_HEALTH_PENALTY_MAX = 0.5;

/** Fraction of `laborExhaustion` recovered per tick (asymptotic decay toward
 * 0 — rest). @provisional. */
export const PROVISIONAL_LABOR_EXHAUSTION_RECOVERY_PER_TICK = 0.10;

/** The player cannot labor if `player.health` is below this — too worn out.
 * @provisional. */
export const PROVISIONAL_LABOR_MIN_HEALTH_TO_WORK = 0.15;

/** Transaction category label for wage-labor issuance. Free-form string
 * (matches the existing free-form business categories). */
export const PROVISIONAL_ECONOMY_CATEGORY_LABOR = 'labor';

// ──────────────────────────────────────────────────────────────────────
// Government + monetary policy depth (P13-B / GAP-25 — GDD §6.2 monetary
// authority, §3.3 "Influence governments and environmental regulations",
// §15 governments / central banking).
//
// These constants make the policy levers in `governmentPolicy` /
// `monetaryPolicy` bite: `environmentalRegulations` mitigates industrial
// pollution, `carbonTaxRate` prices carbon emissions, and `interestRate`
// anchors loan rates to the central-bank policy rate. @provisional per
// GDD §17 — calibrate from playtesting.
// ──────────────────────────────────────────────────────────────────────

/** Effectiveness of `governmentPolicy.environmentalRegulations` at curbing
 * industrial pollution output (0 = no effect even at reg=1; 1 = reg=1 fully
 * eliminates pollution deltas). 0.8 → at reg=1, pollution + industrialActivity
 * deltas are cut by 80%. @provisional (GDD §3.3 / §17). */
export const PROVISIONAL_ENV_REG_EFFECTIVENESS = 0.8;

/** Price per unit of `EnvironmentalImpact.carbonEmissions` charged as the
 * carbon tax (= carbonEmissions × `governmentPolicy.carbonTaxRate` × this),
 * in bigint minor currency units. $1.00 = 100 minor per emission unit.
 * Sunk player:personal → authority. @provisional (GDD §3.3 / §17). */
export const PROVISIONAL_CARBON_TAX_PRICE_PER_UNIT = 100;

/** Loan rate spread over the central-bank policy rate: a loan's `interestRate`
 * = `monetaryPolicy.interestRate` + this spread (credit-risk premium). 0.02 =
 * +2% over the policy rate. Anchoring loan rates to `monetaryPolicy.interestRate`
 * makes the central-bank lever bite (raising the policy rate raises borrowing
 * costs). @provisional (GDD §6.2 / §17). */
export const PROVISIONAL_LOAN_SPREAD_OVER_POLICY_RATE = 0.02;

/** Transaction category label for the carbon-tax sink. Free-form string. */
export const PROVISIONAL_ECONOMY_CATEGORY_CARBON_TAX = 'carbon-tax';

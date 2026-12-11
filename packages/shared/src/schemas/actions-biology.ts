import { z } from 'zod';

/**
 * Biology-related GameAction variants (P1 — TDD §7.5).
 *
 * These are added to the `GameAction` discriminated union via
 * `packages/shared/src/schemas/actions.ts`. P1 introduces:
 *
 *   - `harvest-leaves`: player-initiated leaf harvest. The handler calls the
 *     pure `harvestLeaves` biology function, applies the result to the tree
 *     state (foliage reduction, stress, damage record), and emits a
 *     `harvest-completed` SimulationEvent carrying the `HarvestResult` (which
 *     in turn carries the `CurrencyIssuanceRequest` P3 will fulfil).
 *
 * HOW TO EXTEND: add a new variant with a unique `type` literal. Do NOT loosen
 * the union with a catch-all.
 */

export const harvestLeavesActionSchema = z.object({
  type: z.literal('harvest-leaves'),
  payload: z.object({
    /** Tree to harvest. MUST match `originalTree.id` (or, later, an owned tree id). */
    treeId: z.string().min(1),
    /** Requested leaf count. The handler caps this to the available foliage and
     *  the species' `maximumHarvestFraction`. */
    requestedLeaves: z.number().int().nonnegative(),
  }),
});
export type HarvestLeavesAction = z.infer<typeof harvestLeavesActionSchema>;

/**
 * `plant-seed` action (GAP-19 / GDD §11.2 — Genetic Legacy: the seed production
 * → planting loop). Consumes ONE seed from the tree's `seeds` accumulator +
 * credits `PROVISIONAL_PROGRESSION_LEGACY_POINTS_PER_SEED` genetic-legacy points
 * to `state.progression.prestige.geneticLegacyPoints` (the prestige currency
 * that funds `unlock-research`). A mid-generation earning mechanism that
 * supplements the generation-end prestige bonus — gives the player a reason to
 * accumulate + plant seeds between prestige resets.
 *
 * The handler (`packages/simulation/src/actions/handlers.ts plantSeedHandler`):
 *   1. Resolves the tree (P1: only the original tree — rejects with an error if
 *      `treeId` doesn't match `originalTree.id`).
 *   2. Verifies `tree.seeds >= 1` (rejects with `InsufficientSeedsError` if 0 —
 *      the tree has produced no seeds to plant yet).
 *   3. Decrements `tree.seeds` by 1.
 *   4. Credits `PROVISIONAL_PROGRESSION_LEGACY_POINTS_PER_SEED` to
 *      `geneticLegacyPoints` (bigint string arithmetic — TDD §10.1 precision
 *      discipline, same as `unlock-research` / `prestige-reset`).
 *   5. Emits a `seed-planted` event carrying the seeds consumed (1), the seeds
 *      remaining, the points gained, + the resulting genetic-legacy balance.
 */
export const plantSeedActionSchema = z.object({
  type: z.literal('plant-seed'),
  payload: z.object({
    /** Tree to plant a seed from. MUST match `originalTree.id`. */
    treeId: z.string().min(1),
    /** Simulation second at which the planting runs (deterministic event `at`). */
    tick: z.number().int().nonnegative(),
  }),
});
export type PlantSeedAction = z.infer<typeof plantSeedActionSchema>;

/**
 * `cut-down-tree` action (W-axe — player buys an axe, then fells the original
 * tree for timber). The handler:
 *   1. Resolves the tree (rejects if `treeId` !== `originalTree.id`).
 *   2. Graceful-rejects (no throw) if the tree is already dead (`!alive`) — a
 *      stump has no merchantable wood.
 *   3. Graceful-rejects if the player doesn't own an axe
 *      (`state.inventory.items` has no `tool:axe` with quantity ≥ 1).
 *   4. Computes the timber yield via `computeTimberYield(tree, species)`
 *      (biomassScore × quality × `PROVISIONAL_TIMBER_VALUE_PER_BIOMASS_MINOR`).
 *   5. Kills the tree: `alive=false`, `stress=1`, `health=0`, `wear` past the
 *      death threshold, `foliage.currentLeaves=0`, + a `TreeDamageState` entry
 *      `{ type: 'axed', severity: 1, appliedAt }`.
 *   6. Maxes exploitation: `applyPlayerEnvironmentalImpact(state, large impact)`
 *      spikes the home region's industrialActivity + craters forestCoverage /
 *      biodiversity / soilHealth (the codebase has no `exploitation` field, so
 *      the regional trashing is the visible "max exploitation" signal).
 *   7. Sells the wood in one shot: `transfer(authority → player:personal,
 *      category 'timber', amount = yield)` (issuance — money enters
 *      circulation; the dead tree won't tick to drain a queued issuance).
 *   8. Mirrors `player.personalCash` + emits `transaction-recorded` +
 *      `biology-notification` (code `tree-cut-down`).
 *
 * The axe is NOT consumed (reusable across generations). `tick` is the
 * deterministic simulation second for the event `at` timestamp.
 */
export const cutDownTreeActionSchema = z.object({
  type: z.literal('cut-down-tree'),
  payload: z.object({
    /** Tree to fell. MUST match `originalTree.id`. */
    treeId: z.string().min(1),
    /** Simulation second at which the cut runs (deterministic event `at`). */
    tick: z.number().int().nonnegative(),
  }),
});
export type CutDownTreeAction = z.infer<typeof cutDownTreeActionSchema>;

/**
 * `reforest` action (W68 / playtest M1 — GDD §10 environmental restoration).
 *
 * Plants a second tree / restores habitat on the home region. The ONLY player
 * lever on forest coverage — pre-fix forest coverage was purely derived from the
 * single original tree's canopy, stuck at 0.3 for any sapling (age < 90 days),
 * with no action the player could take to raise it. For an eco game this was the
 * most glaring gap: the Great Restoration ending (forest coverage > 0.8) was
 * unreachable from a sapling start.
 *
 * The handler (`packages/simulation/src/actions/handlers.ts reforestHandler`):
 *   1. Debits `PROVISIONAL_REFOREST_COST_MINOR` from `player:personal` →
 *      `authority` (sunk as a reforestation expense). Rejects with
 *      InsufficientFundsError if the player can't afford it.
 *   2. Calls `applyPlayerEnvironmentalImpact` with NEGATIVE impacts (restoration:
 *      +forestCoverage, +biodiversity, +soilHealth, -pollution, carbon
 *      sequestration). The regional indicators persist + evolve via evolveRegions.
 *   3. The EnvironmentSystem folds the home region's forest coverage into the
 *      global `env.forestCoverage` (takes the max of the tree-derived coverage
 *      and the regional coverage) so the reforestation shows up in the UI +
 *      the stewardship score.
 *   4. Emits a `biology-notification` (code `reforested`) so the player sees
 *      confirmation.
 *
 * `tick` is the deterministic simulation second for the event `at` timestamp.
 */
export const reforestActionSchema = z.object({
  type: z.literal('reforest'),
  payload: z.object({
    /** Simulation second at which the reforesting runs (deterministic event `at`). */
    tick: z.number().int().nonnegative(),
  }),
});
export type ReforestAction = z.infer<typeof reforestActionSchema>;

/**
 * W71 (playtest 5): `clear-cut` action — cut down forest for timber revenue.
 *
 * The exploit-path counterpart to `reforest`. Instead of planting trees, the
 * player cuts down the surrounding forest for a lump-sum timber payout. Each
 * clear-cut:
 *   - Pays the player a timber value proportional to the forest coverage removed.
 *   - Drastically reduces forest coverage (-10% per cut).
 *   - Reduces biodiversity (habitat destruction).
 *   - Raises industrialActivity (logging operation).
 *   - Risk: if the player doesn't have a forestry license, there's a chance of
 *     getting caught and paying a fine.
 *
 * The player can buy a forestry license (see `buy-forestry-license` action)
 * to eliminate the fine risk. Without a license, each clear-cut has a 30%
 * chance of a fine that costs more than the timber revenue.
 */
export const clearCutActionSchema = z.object({
  type: z.literal('clear-cut'),
  payload: z.object({
    /** Simulation second at which the clear-cutting runs. */
    tick: z.number().int().nonnegative(),
  }),
});
export type ClearCutAction = z.infer<typeof clearCutActionSchema>;

/**
 * W71: `buy-forestry-license` action — purchase a forestry license that
 * eliminates the fine risk for clear-cutting.
 *
 * Costs a one-time fee ($500). Once purchased, the license persists for the
 * rest of the save (no recurring cost). Without a license, each clear-cut has
 * a 30% chance of a fine equal to 2× the timber revenue.
 */
export const buyForestryLicenseActionSchema = z.object({
  type: z.literal('buy-forestry-license'),
  payload: z.object({
    /** Simulation second at which the purchase runs. */
    tick: z.number().int().nonnegative(),
  }),
});
export type BuyForestryLicenseAction = z.infer<typeof buyForestryLicenseActionSchema>;

/**
 * W71 (Phase 1B): `purchase-region` action — buy an adjacent region on the
 * 3×3 world map. Costs $500. The region must be adjacent to a region the
 * player already owns (orthogonal adjacency — no diagonals). Once purchased,
 * the player can perform eco/exploit actions in that region.
 */
export const purchaseRegionActionSchema = z.object({
  type: z.literal('purchase-region'),
  payload: z.object({
    /** The region id to purchase (must exist in eventState.global.regions). */
    regionId: z.string().min(1),
    /** Simulation second at which the purchase runs. */
    tick: z.number().int().nonnegative(),
  }),
});
export type PurchaseRegionAction = z.infer<typeof purchaseRegionActionSchema>;

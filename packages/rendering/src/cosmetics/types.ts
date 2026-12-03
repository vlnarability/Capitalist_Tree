/**
 * Cosmetic catalog infrastructure (GAP-28 / W67 — DR-3 cosmetic-only).
 *
 * A metadata registry of every cosmetic in the game, independent of the
 * simulation engine (rule 6 / TDD §15.1 / GDD §6.1: cosmetics NEVER reach the
 * sim). The catalog holds stable IDs + category + name + description + unlock
 * method + asset references (as string IDs — the web app resolves them via the
 * existing currency-visual / audio / theme registries). `CosmeticState` tracks
 * which cosmetics a player owns + which they have selected per category.
 *
 * Lives in the rendering package (not `@capitalist-tree/content`) because
 * content is sim-coupled (`@capitalist-tree/simulation` depends on content);
 * the simulation must NEVER be able to import cosmetic data (DR-3). Rendering
 * is sim-safe — the sim does not depend on it. The catalog stores asset refs
 * as string IDs (not imported objects) so it stays pure data + decoupled from
 * the web app + audio assets.
 *
 * No real storefront / payment / entitlement verification at this stage
 * (GAP-28 §B): the catalog supports the *concept* of paid cosmetics (unlock
 * type 'purchase') without processing purchases — `isUnlocked` treats
 * 'purchase' cosmetics as locked until a future storefront lands.
 */

/** Cosmetic category (GAP-28 §1–§9). */
export type CosmeticCategory =
  | 'tree'
  | 'currency'
  | 'environment'
  | 'ui'
  | 'audio'
  | 'particle'
  | 'decoration'
  | 'ending';

/** How a cosmetic is unlocked (GAP-28 §B). */
export type CosmeticUnlock =
  | { readonly type: 'default' }
  | { readonly type: 'achievement'; readonly achievementId: string }
  | { readonly type: 'free'; readonly packId: string }
  | { readonly type: 'purchase'; readonly productId: string };

/**
 * Asset references — string IDs the web app resolves via the existing
 * registries (`findCurrencyVisual`, `getSoundById`, the theme hook, the
 * particle-burst classifier). Kept as IDs (not imported objects) so the
 * catalog stays pure data + decoupled.
 */
export interface CosmeticAssets {
  /** `CurrencyVisual.id` (category 'currency'). */
  readonly currencyVisualId?: string;
  /** `SoundDefinition.id` (category 'audio'). */
  readonly soundId?: string;
  /** UI theme id (category 'ui') — applied via a `data-cosmetic-theme` attr. */
  readonly themeId?: string;
  /** Particle `BurstType` (category 'particle'). */
  readonly burstType?: string;
  /** Tree-skin palette descriptor id (category 'tree'). */
  readonly treeSkinId?: string;
  /** `EnvironmentSkin.id` (category 'environment', W92) — sky-palette mood +
   *  biome backdrop, resolved via `resolveEnvironmentSkin` + passed to the
   *  tree-scene renderer. */
  readonly environmentSkinId?: string;
}

/** A catalog entry for one cosmetic (GAP-28 §B). */
export interface CosmeticDefinition {
  /** Stable canonical id, e.g. `'cosmetic:currency-botanical-engraving'`. */
  readonly id: string;
  readonly category: CosmeticCategory;
  readonly name: string;
  readonly description: string;
  readonly unlock: CosmeticUnlock;
  readonly assets: CosmeticAssets;
  /** The pack this cosmetic belongs to (for grouping in the settings UI). */
  readonly packId: string;
  /** Accessibility metadata (GAP-28 §C — high-contrast + reduced-motion are
   * free accessibility options, not premium cosmetics). */
  readonly accessibility?: 'high-contrast' | 'reduced-motion' | 'standard';
}

/**
 * Player cosmetic state — one selection per category + the set of owned ids
 * (GAP-28 §A). Pure data; persisted as a UI preference (NOT part of the saved
 * `GameState` — cosmetics are presentation, never simulation). Selections are
 * stored as a `category → cosmeticId` map so adding a category needs no schema
 * change.
 */
export interface CosmeticState {
  /** Selected cosmetic id per category (at most one selection per category). */
  readonly selections: Readonly<Partial<Record<CosmeticCategory, string>>>;
  /** Cosmetics the player owns. `unlock: 'default'` cosmetics are always owned
   * (not duplicated here). */
  readonly ownedCosmeticIds: readonly string[];
}

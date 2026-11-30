/**
 * Cosmetic catalog logic — pure, total functions over {@link CosmeticState} +
 * the {@link COSMETIC_CATALOG} registry (GAP-28 / W67).
 *
 * All functions are pure + immutable: `selectCosmetic` / `ownCosmetic` return
 * NEW state objects (never mutate). None of this reaches the simulation —
 * cosmetics are presentation only (rule 6 / DR-3).
 */
import type { CosmeticCategory, CosmeticState, CosmeticDefinition } from './types.js';
import { COSMETIC_CATALOG } from './catalog.js';

/** Every cosmetic category, in display order. */
export const ALL_COSMETIC_CATEGORIES: readonly CosmeticCategory[] = [
  'tree',
  'currency',
  'environment',
  'ui',
  'audio',
  'particle',
  'decoration',
  'ending',
];

/** Look up a cosmetic by id. Returns `undefined` if unknown. Pure. */
export function getCosmeticById(id: string): CosmeticDefinition | undefined {
  return COSMETIC_CATALOG.find((c) => c.id === id);
}

/** All cosmetics in a category (display order = catalog order). Pure. */
export function getCosmeticsByCategory(
  category: CosmeticCategory,
): readonly CosmeticDefinition[] {
  return COSMETIC_CATALOG.filter((c) => c.category === category);
}

/** All cosmetics in a pack. Pure. */
export function getCosmeticsByPack(packId: string): readonly CosmeticDefinition[] {
  return COSMETIC_CATALOG.filter((c) => c.packId === packId);
}

/**
 * A cosmetic is owned if it is in the player's `ownedCosmeticIds` OR its
 * unlock is `'default'` (default cosmetics are always owned — never duplicated
 * in the owned list). Unknown ids are not owned.
 */
export function isOwned(state: CosmeticState, id: string): boolean {
  const def = getCosmeticById(id);
  if (!def) return false;
  if (def.unlock.type === 'default') return true;
  return state.ownedCosmeticIds.includes(id);
}

/**
 * A cosmetic is unlocked (selectable) if it is owned OR its unlock condition
 * is met:
 *   - `default` → always (the baseline experience).
 *   - `free` → always (free packs; no storefront — GAP-28 §B).
 *   - `achievement` → the named achievement is in `completedAchievements`.
 *   - `purchase` → locked (no storefront yet; treated as unavailable).
 *
 * @param completedAchievements the player's completed achievement ids
 *   (only relevant for `achievement`-unlocked cosmetics).
 */
export function isUnlocked(
  state: CosmeticState,
  id: string,
  completedAchievements: readonly string[] = [],
): boolean {
  if (isOwned(state, id)) return true;
  const def = getCosmeticById(id);
  if (!def) return false;
  switch (def.unlock.type) {
    case 'default':
      return true;
    case 'free':
      return true;
    case 'achievement':
      return completedAchievements.includes(def.unlock.achievementId);
    case 'purchase':
      return false; // No storefront at this stage (GAP-28 §B).
  }
}

/**
 * Select a cosmetic for a category. Pure — returns a NEW state with the
 * selection set. No-op (returns the same state reference) if the cosmetic is
 * not unlocked or unknown, so a locked selection never silently applies.
 *
 * @param completedAchievements passed through to {@link isUnlocked}.
 */
export function selectCosmetic(
  state: CosmeticState,
  category: CosmeticCategory,
  id: string,
  completedAchievements: readonly string[] = [],
): CosmeticState {
  if (!isUnlocked(state, id, completedAchievements)) return state;
  return {
    ...state,
    selections: { ...state.selections, [category]: id },
  };
}

/**
 * Clear the selection for a category (revert to the default experience).
 * Pure — returns a NEW state.
 */
export function clearCosmeticSelection(
  state: CosmeticState,
  category: CosmeticCategory,
): CosmeticState {
  if (!(category in state.selections)) return state;
  const next = { ...state.selections };
  delete next[category];
  return { ...state, selections: next };
}

/**
 * Grant ownership of a cosmetic (e.g. on achievement completion). Pure +
 * idempotent — returns the same reference if already owned.
 */
export function ownCosmetic(state: CosmeticState, id: string): CosmeticState {
  if (state.ownedCosmeticIds.includes(id)) return state;
  return { ...state, ownedCosmeticIds: [...state.ownedCosmeticIds, id] };
}

/** The selected cosmetic id for a category, or `undefined` if none selected. */
export function selectedCosmetic(
  state: CosmeticState,
  category: CosmeticCategory,
): string | undefined {
  return state.selections[category];
}

/** The default cosmetic state — nothing owned, nothing selected. */
export function defaultCosmeticState(): CosmeticState {
  return { selections: {}, ownedCosmeticIds: [] };
}

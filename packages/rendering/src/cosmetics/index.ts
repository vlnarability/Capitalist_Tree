/**
 * Cosmetic catalog barrel (GAP-28 / W67). Re-exports the types, registry, +
 * pure logic. The web app consumes this via `@capitalist-tree/rendering`.
 */
export type {
  CosmeticCategory,
  CosmeticUnlock,
  CosmeticAssets,
  CosmeticDefinition,
  CosmeticState,
} from './types.js';
export { COSMETIC_CATALOG, COSMETIC_PACK_IDS } from './catalog.js';
export {
  ALL_COSMETIC_CATEGORIES,
  getCosmeticById,
  getCosmeticsByCategory,
  getCosmeticsByPack,
  isOwned,
  isUnlocked,
  selectCosmetic,
  clearCosmeticSelection,
  ownCosmetic,
  selectedCosmetic,
  defaultCosmeticState,
} from './logic.js';

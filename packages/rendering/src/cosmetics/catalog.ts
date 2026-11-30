/**
 * The cosmetic catalog registry (GAP-28 / W67).
 *
 * Every cosmetic in the game, grouped by pack. Pack 1 (particle flourishes)
 * shipped in `1b7a0d1`; W67 adds the catalog infrastructure + Pack 2 (The
 * Forest Collection) + Pack 3 (Rare Materials). Add a cosmetic by appending
 * to the relevant pack array below — the catalog logic + settings UI pick it
 * up automatically.
 */
import type { CosmeticDefinition } from './types.js';

// ---------------------------------------------------------------------------
// Pack 1 — Particle Flourishes (shipped `1b7a0d1`).
//
// The three burst types fire on high-signal sim moments (leaf-fall on small
// harvest, coin-shower on large harvest, confetti on ending completion).
// Registered here so the catalog lists them; `unlock: 'default'` (always owned).
// ---------------------------------------------------------------------------
const PACK1_PARTICLE_FLOURISHES: readonly CosmeticDefinition[] = [
  {
    id: 'cosmetic:particle-leaf-fall',
    category: 'particle',
    name: 'Leaf Fall',
    description: 'Harvested leaves drift down on a small harvest.',
    unlock: { type: 'default' },
    assets: { burstType: 'leaf-fall' },
    packId: 'pack:particle-flourishes',
  },
  {
    id: 'cosmetic:particle-coin-shower',
    category: 'particle',
    name: 'Coin Shower',
    description: 'A coin burst on a large harvest (≥50 leaves at once).',
    unlock: { type: 'default' },
    assets: { burstType: 'coin-shower' },
    packId: 'pack:particle-flourishes',
  },
  {
    id: 'cosmetic:particle-confetti',
    category: 'particle',
    name: 'Confetti',
    description: 'Confetti when an ending newly completes.',
    unlock: { type: 'default' },
    assets: { burstType: 'confetti' },
    packId: 'pack:particle-flourishes',
  },
];

// ---------------------------------------------------------------------------
// Pack 2 — The Forest Collection (DR-12 approved first cosmetic pack).
//
// Three systems: currency (Botanical Engraving), UI (Woodland), audio (Forest
// Morning). Cosmetic-only, no sim dependencies. `unlock: 'free'` — the pack is
// a free collection (GAP-28 §B: no storefront yet; free packs are unlocked).
// ---------------------------------------------------------------------------
const PACK2_FOREST_COLLECTION: readonly CosmeticDefinition[] = [
  {
    id: 'cosmetic:currency-botanical-engraving',
    category: 'currency',
    name: 'Botanical Engraving',
    description:
      'Ornate engraved banknotes with botanical illustrations + leaf-pattern borders. Alternative denomination artwork.',
    unlock: { type: 'free', packId: 'pack:forest-collection' },
    assets: { currencyVisualId: 'currency:botanical-engraving' },
    packId: 'pack:forest-collection',
  },
  {
    id: 'cosmetic:ui-woodland',
    category: 'ui',
    name: 'Woodland',
    description:
      'Forest-green surfaces, warm amber accents, readable typography, restrained natural textures.',
    unlock: { type: 'free', packId: 'pack:forest-collection' },
    assets: { themeId: 'woodland' },
    packId: 'pack:forest-collection',
  },
  {
    id: 'cosmetic:audio-forest-morning',
    category: 'audio',
    name: 'Forest Morning',
    description:
      'Birdsong, light wind, leaves moving — a morning forest ambience. Replaces the default ambient loop.',
    unlock: { type: 'free', packId: 'pack:forest-collection' },
    assets: { soundId: 'ambient:forest-morning' },
    packId: 'pack:forest-collection',
  },
];

// ---------------------------------------------------------------------------
// Pack 3 — Rare Materials (tree skins, GAP-28 §1 rare-material trees).
//
// Palette-swap descriptors for rare-material trees (golden bark, crystalline
// leaves). `unlock: 'achievement'` — granted when the player completes the
// named achievement. The catalog entry + selection works; renderer palette
// application is a future increment (the tree-skin id is stored for the
// renderer to read).
// ---------------------------------------------------------------------------
const PACK3_RARE_MATERIALS: readonly CosmeticDefinition[] = [
  {
    id: 'cosmetic:tree-golden-bark',
    category: 'tree',
    name: 'Golden Bark',
    description: 'A rare-material tree with luminous golden bark.',
    unlock: { type: 'achievement', achievementId: 'achievement:golden-harvest' },
    assets: { treeSkinId: 'tree-skin:golden-bark' },
    packId: 'pack:rare-materials',
  },
  {
    id: 'cosmetic:tree-crystalline-leaves',
    category: 'tree',
    name: 'Crystalline Leaves',
    description: 'Translucent crystalline leaves that catch the light.',
    unlock: { type: 'achievement', achievementId: 'achievement:crystal-canopy' },
    assets: { treeSkinId: 'tree-skin:crystalline-leaves' },
    packId: 'pack:rare-materials',
  },
];

/**
 * The full cosmetic catalog — every shipped cosmetic, flat. Add a cosmetic by
 * appending to its pack array above. Frozen so the registry is immutable at
 * runtime.
 */
export const COSMETIC_CATALOG: readonly CosmeticDefinition[] = Object.freeze([
  ...PACK1_PARTICLE_FLOURISHES,
  ...PACK2_FOREST_COLLECTION,
  ...PACK3_RARE_MATERIALS,
]);

/** All pack ids in the catalog (display order). */
export const COSMETIC_PACK_IDS: readonly string[] = Object.freeze([
  'pack:particle-flourishes',
  'pack:forest-collection',
  'pack:rare-materials',
]);

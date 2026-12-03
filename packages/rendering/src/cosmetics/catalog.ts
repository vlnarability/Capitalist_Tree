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

// ---------------------------------------------------------------------------
// Pack 4 — Environment Skins (W92 / Q4.1 — time-of-day moods + biome backdrops).
//
// Cosmetic-only sky-palette overrides + biome backdrop silhouettes. Each entry's
// `environmentSkinId` resolves (via `resolveEnvironmentSkin`) to an
// `EnvironmentSkin` the tree-scene renderer consumes. The default skin
// (`cosmetic:env-classic`) reproduces the launch scene exactly (`unlock:
// 'default'` — always owned); the rest are `unlock: 'free'` (no storefront —
// DECISIONS Q4.2 gates paid cosmetics on commercial release). The skin is
// presentation only — it never reaches the sim (DR-3 / rule 6).
// ---------------------------------------------------------------------------
const PACK4_ENVIRONMENT_SKINS: readonly CosmeticDefinition[] = [
  {
    id: 'cosmetic:env-classic',
    category: 'environment',
    name: 'Classic',
    description:
      'The default sky + day/night cycle. No overrides, no backdrop — the launch scene as shipped.',
    unlock: { type: 'default' },
    assets: { environmentSkinId: 'env-skin:classic' },
    packId: 'pack:environment-skins',
  },
  {
    id: 'cosmetic:env-golden-hour',
    category: 'environment',
    name: 'Golden Hour',
    description:
      'Warm amber + rose dawn + dusk — the photographer’s golden hour. Day + night keep their default anchors.',
    unlock: { type: 'free', packId: 'pack:environment-skins' },
    assets: { environmentSkinId: 'env-skin:golden-hour' },
    packId: 'pack:environment-skins',
  },
  {
    id: 'cosmetic:env-twilight',
    category: 'environment',
    name: 'Twilight',
    description:
      'Deep indigo + violet dusk + night for a cooler, later-evening mood. Dawn + day stay warm.',
    unlock: { type: 'free', packId: 'pack:environment-skins' },
    assets: { environmentSkinId: 'env-skin:twilight' },
    packId: 'pack:environment-skins',
  },
  {
    id: 'cosmetic:env-misty-mountains',
    category: 'environment',
    name: 'Misty Mountains',
    description:
      'Layered alpine peaks along the horizon in cool blue-grey. An alpine biome backdrop.',
    unlock: { type: 'free', packId: 'pack:environment-skins' },
    assets: { environmentSkinId: 'env-skin:misty-mountains' },
    packId: 'pack:environment-skins',
  },
  {
    id: 'cosmetic:env-desert-dunes',
    category: 'environment',
    name: 'Desert Dunes',
    description:
      'Rolling sand curves along the horizon in warm sand tint. Pairs naturally with the date palm.',
    unlock: { type: 'free', packId: 'pack:environment-skins' },
    assets: { environmentSkinId: 'env-skin:desert-dunes' },
    packId: 'pack:environment-skins',
  },
  {
    id: 'cosmetic:env-northern-lights',
    category: 'environment',
    name: 'Northern Lights',
    description:
      'Translucent green-cyan aurora bands that brighten at night + fade by day. A polar biome backdrop.',
    unlock: { type: 'free', packId: 'pack:environment-skins' },
    assets: { environmentSkinId: 'env-skin:northern-lights' },
    packId: 'pack:environment-skins',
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
  ...PACK4_ENVIRONMENT_SKINS,
]);

/** All pack ids in the catalog (display order). */
export const COSMETIC_PACK_IDS: readonly string[] = Object.freeze([
  'pack:particle-flourishes',
  'pack:forest-collection',
  'pack:rare-materials',
  'pack:environment-skins',
]);

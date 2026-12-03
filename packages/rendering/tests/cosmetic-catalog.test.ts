/**
 * Cosmetic catalog tests (W67 — GAP-28).
 *
 * Pins the catalog registry + the pure logic over `CosmeticState`. Also
 * verifies cross-registry resolution: every catalog entry that references
 * another registry (currency visuals, audio sounds) points at a real id, so a
 * cosmetic selection never dangles.
 */
import { describe, it, expect } from 'vitest';
import {
  COSMETIC_CATALOG,
  COSMETIC_PACK_IDS,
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
  findCurrencyVisual,
  findEnvironmentSkin,
  ALL_CURRENCY_VISUALS,
  ENVIRONMENT_SKINS,
} from '../src/index.js';
import { getSoundById, SOUNDS } from '@capitalist-tree/content';
import type { CosmeticState } from '../src/index.js';

// The valid particle BurstType values (apps/web/components/cosmetics/
// particle-bursts.ts). Asserted as a literal here so the catalog's particle
// entries point at real burst types without importing the web app.
const VALID_BURST_TYPES = new Set(['leaf-fall', 'coin-shower', 'confetti']);

describe('W67 — cosmetic catalog registry', () => {
  it('ships the four packs (particle flourishes, forest collection, rare materials, environment skins)', () => {
    expect(COSMETIC_PACK_IDS).toEqual([
      'pack:particle-flourishes',
      'pack:forest-collection',
      'pack:rare-materials',
      'pack:environment-skins',
    ]);
    expect(getCosmeticsByPack('pack:particle-flourishes')).toHaveLength(3);
    expect(getCosmeticsByPack('pack:forest-collection')).toHaveLength(3);
    expect(getCosmeticsByPack('pack:rare-materials')).toHaveLength(2);
    expect(getCosmeticsByPack('pack:environment-skins')).toHaveLength(6);
    expect(COSMETIC_CATALOG).toHaveLength(14);
  });

  it('every entry has a stable id, category, name, description, unlock, assets, + packId', () => {
    for (const c of COSMETIC_CATALOG) {
      expect(c.id, `${c.id} missing id`).toMatch(/^cosmetic:/);
      expect(c.name).toBeTruthy();
      expect(c.description.length).toBeGreaterThan(20);
      expect(ALL_COSMETIC_CATEGORIES).toContain(c.category);
      expect(c.unlock).toBeDefined();
      expect(c.assets).toBeDefined();
      expect(c.packId).toMatch(/^pack:/);
    }
  });

  it('every catalog id is unique', () => {
    const ids = COSMETIC_CATALOG.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('getCosmeticsByCategory returns the right entries per category', () => {
    expect(getCosmeticsByCategory('particle').map((c) => c.id)).toEqual([
      'cosmetic:particle-leaf-fall',
      'cosmetic:particle-coin-shower',
      'cosmetic:particle-confetti',
    ]);
    expect(getCosmeticsByCategory('currency').map((c) => c.id)).toEqual([
      'cosmetic:currency-botanical-engraving',
    ]);
    expect(getCosmeticsByCategory('ui').map((c) => c.id)).toEqual(['cosmetic:ui-woodland']);
    expect(getCosmeticsByCategory('audio').map((c) => c.id)).toEqual([
      'cosmetic:audio-forest-morning',
    ]);
    expect(getCosmeticsByCategory('tree').map((c) => c.id)).toEqual([
      'cosmetic:tree-golden-bark',
      'cosmetic:tree-crystalline-leaves',
    ]);
    // W92 — Pack 4 environment skins (classic default + 5 free).
    expect(getCosmeticsByCategory('environment').map((c) => c.id)).toEqual([
      'cosmetic:env-classic',
      'cosmetic:env-golden-hour',
      'cosmetic:env-twilight',
      'cosmetic:env-misty-mountains',
      'cosmetic:env-desert-dunes',
      'cosmetic:env-northern-lights',
    ]);
    // Categories with no shipped cosmetics return empty (no throw).
    expect(getCosmeticsByCategory('decoration')).toEqual([]);
  });

  it('getCosmeticById resolves known ids + returns undefined for unknown', () => {
    expect(getCosmeticById('cosmetic:ui-woodland')?.name).toBe('Woodland');
    expect(getCosmeticById('cosmetic:nope')).toBeUndefined();
  });

  it('Pack 1 particles are default-unlocked + reference valid burst types', () => {
    for (const c of getCosmeticsByCategory('particle')) {
      expect(c.unlock.type).toBe('default');
      expect(c.assets.burstType, `${c.id} burstType`).toBeDefined();
      expect(VALID_BURST_TYPES.has(c.assets.burstType!), `${c.id} bad burstType`).toBe(true);
    }
  });

  it('Pack 2 (Forest Collection) entries are free-unlocked', () => {
    for (const c of getCosmeticsByPack('pack:forest-collection')) {
      expect(c.unlock.type).toBe('free');
      expect((c.unlock as { packId: string }).packId).toBe('pack:forest-collection');
    }
  });

  it('Pack 3 (Rare Materials) entries are achievement-unlocked', () => {
    for (const c of getCosmeticsByPack('pack:rare-materials')) {
      expect(c.unlock.type).toBe('achievement');
      expect((c.unlock as { achievementId: string }).achievementId).toMatch(/^achievement:/);
    }
  });

  it('W92 — Pack 4 (Environment Skins): classic is default-unlocked; the rest are free', () => {
    const env = getCosmeticsByPack('pack:environment-skins');
    expect(env).toHaveLength(6);
    const classic = getCosmeticById('cosmetic:env-classic')!;
    expect(classic.unlock.type).toBe('default');
    for (const c of env.filter((c) => c.id !== 'cosmetic:env-classic')) {
      expect(c.unlock.type, `${c.id} unlock`).toBe('free');
      expect((c.unlock as { packId: string }).packId).toBe('pack:environment-skins');
    }
  });
});

describe('W67 — catalog cross-registry resolution (no dangling asset refs)', () => {
  it('every currency catalog entry points at a real CurrencyVisual', () => {
    for (const c of getCosmeticsByCategory('currency')) {
      const visualId = c.assets.currencyVisualId;
      expect(visualId, `${c.id} missing currencyVisualId`).toBeDefined();
      expect(findCurrencyVisual(visualId!), `${c.id} → unknown ${visualId}`).toBeDefined();
    }
  });

  it('every audio catalog entry points at a real SoundDefinition', () => {
    for (const c of getCosmeticsByCategory('audio')) {
      const soundId = c.assets.soundId;
      expect(soundId, `${c.id} missing soundId`).toBeDefined();
      expect(() => getSoundById(soundId!), `${c.id} → unknown ${soundId}`).not.toThrow();
    }
  });

  it('W92 — every environment catalog entry points at a real EnvironmentSkin', () => {
    for (const c of getCosmeticsByCategory('environment')) {
      const skinId = c.assets.environmentSkinId;
      expect(skinId, `${c.id} missing environmentSkinId`).toBeDefined();
      expect(
        findEnvironmentSkin(skinId!),
        `${c.id} → unknown environment skin ${skinId}`,
      ).toBeDefined();
    }
    // The registry ships exactly the skins the catalog references (no orphans
    // either way): every env-skin id in the registry is referenced by a catalog
    // entry.
    const catalogSkinIds = new Set(
      getCosmeticsByCategory('environment').map((c) => c.assets.environmentSkinId!),
    );
    for (const skin of ENVIRONMENT_SKINS) {
      expect(catalogSkinIds.has(skin.id), `orphan skin ${skin.id}`).toBe(true);
    }
  });

  it('the Botanical Engraving currency visual + Forest Morning sound are registered', () => {
    // Currency visual (rendering package).
    expect(ALL_CURRENCY_VISUALS.map((v) => v.id)).toContain('currency:botanical-engraving');
    const engraving = findCurrencyVisual('currency:botanical-engraving');
    expect(engraving?.name).toBe('Botanical Engraving');
    expect(engraving?.banknoteTheme).toBe('botanical-engraving');
    // Ambient sound (content package).
    expect(SOUNDS.map((s) => s.id)).toContain('ambient:forest-morning');
    expect(getSoundById('ambient:forest-morning').name).toBe('Forest Morning');
    expect(getSoundById('ambient:forest-morning').kind).toBe('ambient');
  });
});

describe('W67 — cosmetic state logic (pure + immutable)', () => {
  const empty = defaultCosmeticState();

  it('defaultCosmeticState has no selections + no owned ids', () => {
    expect(empty.selections).toEqual({});
    expect(empty.ownedCosmeticIds).toEqual([]);
  });

  it('isOwned: default cosmetics always owned; others only if in ownedCosmeticIds', () => {
    // Particle cosmetics are default → always owned.
    expect(isOwned(empty, 'cosmetic:particle-leaf-fall')).toBe(true);
    // Forest Collection cosmetics are free-unlocked but NOT owned until granted.
    expect(isOwned(empty, 'cosmetic:currency-botanical-engraving')).toBe(false);
    const owned: CosmeticState = { ...empty, ownedCosmeticIds: ['cosmetic:currency-botanical-engraving'] };
    expect(isOwned(owned, 'cosmetic:currency-botanical-engraving')).toBe(true);
    // Unknown id → not owned.
    expect(isOwned(empty, 'cosmetic:nope')).toBe(false);
  });

  it('isUnlocked: default + free always unlocked; achievement needs the achievement; purchase locked', () => {
    expect(isUnlocked(empty, 'cosmetic:particle-leaf-fall')).toBe(true); // default
    expect(isUnlocked(empty, 'cosmetic:ui-woodland')).toBe(true); // free
    // Achievement-locked: locked without the achievement, unlocked with it.
    expect(isUnlocked(empty, 'cosmetic:tree-golden-bark')).toBe(false);
    expect(
      isUnlocked(empty, 'cosmetic:tree-golden-bark', ['achievement:golden-harvest']),
    ).toBe(true);
    // Owned cosmetics are unlocked regardless of unlock type.
    const owned: CosmeticState = { ...empty, ownedCosmeticIds: ['cosmetic:tree-golden-bark'] };
    expect(isUnlocked(owned, 'cosmetic:tree-golden-bark')).toBe(true);
  });

  it('selectCosmetic is pure + only applies when unlocked', () => {
    // Default cosmetic → selectable, returns a new state (immutable).
    const s1 = selectCosmetic(empty, 'particle', 'cosmetic:particle-confetti');
    expect(s1).not.toBe(empty); // new reference
    expect(selectedCosmetic(s1, 'particle')).toBe('cosmetic:particle-confetti');
    // empty state is unchanged (pure).
    expect(selectedCosmetic(empty, 'particle')).toBeUndefined();

    // Locked cosmetic (achievement, no achievement completed) → no-op, same ref.
    const s2 = selectCosmetic(empty, 'tree', 'cosmetic:tree-golden-bark');
    expect(s2).toBe(empty); // same reference — no-op
    expect(selectedCosmetic(s2, 'tree')).toBeUndefined();

    // Achievement cosmetic selectable once the achievement is completed.
    const s3 = selectCosmetic(empty, 'tree', 'cosmetic:tree-golden-bark', [
      'achievement:golden-harvest',
    ]);
    expect(selectedCosmetic(s3, 'tree')).toBe('cosmetic:tree-golden-bark');

    // Re-selecting the same category replaces the prior selection.
    const s4 = selectCosmetic(s1, 'particle', 'cosmetic:particle-leaf-fall');
    expect(selectedCosmetic(s4, 'particle')).toBe('cosmetic:particle-leaf-fall');
  });

  it('clearCosmeticSelection removes a selection (pure, idempotent)', () => {
    const s = selectCosmetic(empty, 'ui', 'cosmetic:ui-woodland');
    const cleared = clearCosmeticSelection(s, 'ui');
    expect(selectedCosmetic(cleared, 'ui')).toBeUndefined();
    // Clearing a category with no selection is a no-op (same ref).
    expect(clearCosmeticSelection(empty, 'ui')).toBe(empty);
  });

  it('ownCosmetic grants ownership + is idempotent + pure', () => {
    const s1 = ownCosmetic(empty, 'cosmetic:currency-botanical-engraving');
    expect(s1).not.toBe(empty);
    expect(isOwned(s1, 'cosmetic:currency-botanical-engraving')).toBe(true);
    // Owning again → same reference (idempotent).
    const s2 = ownCosmetic(s1, 'cosmetic:currency-botanical-engraving');
    expect(s2).toBe(s1);
    // Original state unchanged (pure).
    expect(isOwned(empty, 'cosmetic:currency-botanical-engraving')).toBe(false);
    // Owning makes an achievement cosmetic selectable without the achievement.
    const s3 = ownCosmetic(empty, 'cosmetic:tree-crystalline-leaves');
    const selected = selectCosmetic(s3, 'tree', 'cosmetic:tree-crystalline-leaves');
    expect(selectedCosmetic(selected, 'tree')).toBe('cosmetic:tree-crystalline-leaves');
  });
});

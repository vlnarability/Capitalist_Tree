/**
 * W67 (GAP-28) — cosmetic store slice + catalog panel integration tests.
 *
 * Covers the web-side wiring the catalog logic (tested in the rendering
 * package) plugs into: the `selectCosmetic` / `ownCosmetic` store mutators
 * (currency delegation, persistence, locked-no-op, ownership grants
 * selectability) + the `CosmeticCatalogPanel` render (categories, locked vs
 * selectable cosmetics) + click-to-select dispatching back through the store.
 */
// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, render, fireEvent } from '@testing-library/react';
import { __resetGameStoreForTests, useGameStore } from '../../../stores/game-store';
import { CosmeticCatalogPanel } from '../../../components/cosmetics/CosmeticCatalogPanel';

describe('W67 — cosmetic store mutators', () => {
  beforeEach(() => {
    __resetGameStoreForTests();
    if (typeof window !== 'undefined') window.localStorage.clear();
  });
  afterEach(() => cleanup());

  it('selectCosmetic(currency) resolves the catalog id to the CurrencyVisual id', () => {
    useGameStore.getState().selectCosmetic('currency', 'cosmetic:currency-botanical-engraving');
    const ui = useGameStore.getState().ui;
    expect(ui.selectedCurrencyId).toBe('currency:botanical-engraving'); // visual id, not catalog id
    // Currency selection does NOT also land in the cosmetic.selections map.
    expect(ui.cosmetic.selections.currency).toBeUndefined();
  });

  it('selectCosmetic(ui) updates cosmetic.selections + persists to localStorage', () => {
    useGameStore.getState().selectCosmetic('ui', 'cosmetic:ui-woodland');
    const ui = useGameStore.getState().ui;
    expect(ui.cosmetic.selections.ui).toBe('cosmetic:ui-woodland');
    const raw = window.localStorage.getItem('ct-cosmetic');
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!).selections.ui).toBe('cosmetic:ui-woodland');
  });

  it('selectCosmetic on a locked (achievement) cosmetic is a no-op (same ref)', () => {
    const before = useGameStore.getState().ui.cosmetic;
    useGameStore.getState().selectCosmetic('tree', 'cosmetic:tree-golden-bark');
    const after = useGameStore.getState().ui.cosmetic;
    expect(after).toBe(before); // same reference — no-op
    expect(after.selections.tree).toBeUndefined();
  });

  it('ownCosmetic grants ownership + makes an achievement cosmetic selectable', () => {
    const store = useGameStore.getState();
    store.ownCosmetic('cosmetic:tree-golden-bark');
    expect(useGameStore.getState().ui.cosmetic.ownedCosmeticIds).toContain(
      'cosmetic:tree-golden-bark',
    );
    // Now owned → unlocked → selectable without the achievement.
    store.selectCosmetic('tree', 'cosmetic:tree-golden-bark');
    expect(useGameStore.getState().ui.cosmetic.selections.tree).toBe(
      'cosmetic:tree-golden-bark',
    );
  });

  it('setCurrencyCosmetic persists selectedCurrencyId to localStorage', () => {
    useGameStore.getState().setCurrencyCosmetic('currency:gold-leaf');
    expect(window.localStorage.getItem('ct-currency')).toBe('currency:gold-leaf');
  });

  it('selectCosmetic on an unknown id is a no-op (same ref, no persist)', () => {
    const before = useGameStore.getState().ui.cosmetic;
    useGameStore.getState().selectCosmetic('ui', 'cosmetic:does-not-exist');
    expect(useGameStore.getState().ui.cosmetic).toBe(before);
    expect(window.localStorage.getItem('ct-cosmetic')).toBeNull();
  });
});

describe('W67 — CosmeticCatalogPanel render + click-to-select', () => {
  beforeEach(() => {
    __resetGameStoreForTests();
    if (typeof window !== 'undefined') window.localStorage.clear();
  });
  afterEach(() => cleanup());

  it('renders every shipped category + hides empty categories', () => {
    const { getByTestId, queryByTestId } = render(<CosmeticCatalogPanel />);
    // Categories with shipped cosmetics.
    expect(getByTestId('cosmetic-category-particle')).toBeTruthy();
    expect(getByTestId('cosmetic-category-currency')).toBeTruthy();
    expect(getByTestId('cosmetic-category-ui')).toBeTruthy();
    expect(getByTestId('cosmetic-category-audio')).toBeTruthy();
    expect(getByTestId('cosmetic-category-tree')).toBeTruthy();
    // W92 — environment skins (Pack 4) now ship, so the category is shown.
    expect(getByTestId('cosmetic-category-environment')).toBeTruthy();
    // Empty categories (no shipped cosmetics) are hidden.
    expect(queryByTestId('cosmetic-category-decoration')).toBeNull();
  });

  it('free cosmetics show a Select button; achievement-locked show a Locked badge', () => {
    const { getByTestId, queryByTestId } = render(<CosmeticCatalogPanel />);
    // Woodland is free-unlocked → Select button present.
    expect(getByTestId('cosmetic-select-cosmetic:ui-woodland')).toBeTruthy();
    // Golden Bark is achievement-locked (no achievement completed) → no Select
    // button, a Locked badge instead.
    expect(queryByTestId('cosmetic-select-cosmetic:tree-golden-bark')).toBeNull();
    expect(getByTestId('cosmetic-locked-cosmetic:tree-golden-bark')).toBeTruthy();
  });

  it('clicking Select on a currency cosmetic updates selectedCurrencyId', () => {
    const { getByTestId } = render(<CosmeticCatalogPanel />);
    fireEvent.click(getByTestId('cosmetic-select-cosmetic:currency-botanical-engraving'));
    expect(useGameStore.getState().ui.selectedCurrencyId).toBe(
      'currency:botanical-engraving',
    );
  });

  it('clicking Select on the Woodland UI theme updates cosmetic.selections.ui', () => {
    const { getByTestId } = render(<CosmeticCatalogPanel />);
    fireEvent.click(getByTestId('cosmetic-select-cosmetic:ui-woodland'));
    expect(useGameStore.getState().ui.cosmetic.selections.ui).toBe('cosmetic:ui-woodland');
  });

  it('W92 — clicking Select on a Golden Hour environment skin updates cosmetic.selections.environment', () => {
    const { getByTestId } = render(<CosmeticCatalogPanel />);
    fireEvent.click(getByTestId('cosmetic-select-cosmetic:env-golden-hour'));
    expect(useGameStore.getState().ui.cosmetic.selections.environment).toBe(
      'cosmetic:env-golden-hour',
    );
  });

  it('the selected currency cosmetic shows as Selected (aria-pressed)', () => {
    useGameStore.getState().setCurrencyCosmetic('currency:botanical-engraving');
    const { getByTestId } = render(<CosmeticCatalogPanel />);
    const btn = getByTestId('cosmetic-select-cosmetic:currency-botanical-engraving');
    expect(btn.getAttribute('aria-pressed')).toBe('true');
  });
});

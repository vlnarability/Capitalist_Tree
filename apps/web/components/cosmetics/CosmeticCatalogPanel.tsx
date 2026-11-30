/**
 * CosmeticCatalogPanel — the GAP-28 / W67 cosmetic catalog browser.
 *
 * Renders the full {@link COSMETIC_CATALOG} grouped by category, with one row
 * per cosmetic: name + description + a Select button (or a "Locked" badge for
 * achievement-gated cosmetics the player hasn't earned). The selected cosmetic
 * per category gets `tone="active"`. Selection dispatches through the store's
 * `selectCosmetic(category, id)` mutator (currency delegates to
 * `setCurrencyCosmetic`; others update `ui.cosmetic.selections`).
 *
 * Rule 6 (UI reads state, never writes sim): every control routes through the
 * ergonomic store mutators — `simState` is referentially unchanged. Cosmetic
 * only — never affects gameplay (DR-3).
 *
 * Rendered inside `SettingsModal` as the "Cosmetics" section.
 */
'use client';

import { type ReactElement } from 'react';
import {
  ALL_COSMETIC_CATEGORIES,
  getCosmeticsByCategory,
  isOwned,
  isUnlocked,
  type CosmeticCategory,
} from '@capitalist-tree/rendering';
import { useGameStore } from '../../stores/game-store';
import { Button } from '../common/Button';

/** Human-readable category labels (UI chrome only — these are not localized
 * yet; the i18n table (W69) covers gameplay chrome, not catalog labels). */
const CATEGORY_LABELS: Readonly<Record<CosmeticCategory, string>> = {
  tree: 'Tree',
  currency: 'Currency',
  environment: 'Environment',
  ui: 'UI Theme',
  audio: 'Audio',
  particle: 'Particles',
  decoration: 'Decorations',
  ending: 'Ending',
};

/** Categories that have at least one shipped cosmetic (skip the empty ones). */
const VISIBLE_CATEGORIES: readonly CosmeticCategory[] = ALL_COSMETIC_CATEGORIES.filter(
  (c) => getCosmeticsByCategory(c).length > 0,
);

export function CosmeticCatalogPanel(): ReactElement {
  const cosmetic = useGameStore((s) => s.ui.cosmetic);
  const selectedCurrencyId = useGameStore((s) => s.ui.selectedCurrencyId);
  const selectCosmetic = useGameStore((s) => s.selectCosmetic);

  // The selected id for a category. Currency lives in `selectedCurrencyId`
  // (predates the catalog) as a CurrencyVisual id; map it back to the catalog
  // id so the matching row highlights as Selected. The default currency
  // (leaf-dollar) isn't in the catalog → no currency row selected (correct).
  const selectedFor = (category: CosmeticCategory): string | undefined => {
    if (category === 'currency') {
      const entry = getCosmeticsByCategory('currency').find(
        (c) => c.assets.currencyVisualId === selectedCurrencyId,
      );
      return entry?.id;
    }
    return cosmetic.selections[category];
  };

  return (
    <section className="flex flex-col gap-3" data-testid="settings-section-cosmetics">
      <span className="text-[10px] uppercase tracking-wider text-ink-soft">Cosmetics</span>
      <p className="text-[11px] text-ink-soft">
        Cosmetic only — never affects gameplay. Alternatives, not upgrades.
      </p>
      {VISIBLE_CATEGORIES.map((category) => {
        const entries = getCosmeticsByCategory(category);
        const selectedId = selectedFor(category);
        return (
          <div
            key={category}
            className="flex flex-col gap-1.5"
            data-testid={`cosmetic-category-${category}`}
          >
            <span className="text-xs font-serif italic text-ink">
              {CATEGORY_LABELS[category]}
            </span>
            {entries.map((c) => {
              const owned = isOwned(cosmetic, c.id);
              const unlocked = isUnlocked(cosmetic, c.id);
              const selected = selectedId === c.id;
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2"
                  data-testid={`cosmetic-row-${c.id}`}
                >
                  <div className="flex flex-col">
                    <span className="text-sm text-ink">{c.name}</span>
                    <span className="text-[10px] text-ink-soft">{c.description}</span>
                  </div>
                  {unlocked ? (
                    <Button
                      tone={selected ? 'active' : 'default'}
                      aria-pressed={selected}
                      onClick={() => selectCosmetic(category, c.id)}
                      data-testid={`cosmetic-select-${c.id}`}
                      className="shrink-0 text-xs"
                    >
                      {selected ? 'Selected' : 'Select'}
                    </Button>
                  ) : (
                    <span
                      className="shrink-0 rounded-sm border border-ink/20 px-2 py-1 text-[10px] text-ink-soft"
                      data-testid={`cosmetic-locked-${c.id}`}
                    >
                      Locked
                    </span>
                  )}
                  {/* owned badge (hidden for default cosmetics — always owned). */}
                  {owned && c.unlock.type !== 'default' && (
                    <span className="sr-only">owned</span>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}

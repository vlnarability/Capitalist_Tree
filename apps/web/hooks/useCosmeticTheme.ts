'use client';
import { useEffect } from 'react';
import { useGameStore } from '../stores/game-store';
import { getCosmeticById } from '@capitalist-tree/rendering';

/**
 * W67 (GAP-28) — apply the selected UI cosmetic theme.
 *
 * Mount once at the page root. Reads `ui.cosmetic.selections.ui` (the selected
 * UI-theme cosmetic id), resolves the theme id from the catalog entry's
 * `assets.themeId`, + stamps `data-cosmetic-theme="<themeId>"` on `<html>` (or
 * removes the attribute when no UI theme is selected). `globals.css` keys
 * `[data-cosmetic-theme="woodland"]` overrides off this attribute.
 *
 * Composes with (does not fight) `useAestheticTheme`: the aesthetic hook writes
 * the score-driven `--ct-*` palette vars INLINE on `<html>`; this hook only
 * toggles a DISCRETE attribute, so the Woodland overlay adds a stylistic layer
 * (a warm forest-tinted background) WITHOUT overriding the score-driven
 * palette. An alternative, not an upgrade (DR-3 / GAP-28 §C).
 *
 * SSR-safe (no-op on the server). Pre-boot (no selection) the attribute is
 * absent → the default look renders.
 */
export function useCosmeticTheme(): void {
  const selectedUiThemeId = useGameStore((s) => s.ui.cosmetic.selections.ui);
  useEffect(() => {
    const root = document.documentElement;
    if (!selectedUiThemeId) {
      root.removeAttribute('data-cosmetic-theme');
      return;
    }
    const def = getCosmeticById(selectedUiThemeId);
    const themeId = def?.assets.themeId;
    if (themeId) {
      root.setAttribute('data-cosmetic-theme', themeId);
    } else {
      root.removeAttribute('data-cosmetic-theme');
    }
  }, [selectedUiThemeId]);
}

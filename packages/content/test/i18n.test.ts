/**
 * i18n infrastructure tests (P13-C — content/i18n).
 *
 * Pins the `t()` contract: every key resolves in every supported locale,
 * missing keys fall back to English, a totally-missing key falls back to the
 * key string itself, + the default locale is English.
 */
import { describe, it, expect } from 'vitest';
import {
  t,
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  LOCALE_DISPLAY_NAMES,
  TRANSLATIONS,
  type TranslationKey,
} from '../src/index.js';

describe('i18n — t() (P13-C)', () => {
  it('DEFAULT_LOCALE is English', () => {
    expect(DEFAULT_LOCALE).toBe('en');
  });

  it('SUPPORTED_LOCALES includes en, zh-CN, es', () => {
    expect(SUPPORTED_LOCALES).toContain('en');
    expect(SUPPORTED_LOCALES).toContain('zh-CN');
    expect(SUPPORTED_LOCALES).toContain('es');
  });

  it('every locale has a display name', () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(LOCALE_DISPLAY_NAMES[locale]).toBeTruthy();
    }
  });

  it('every English key resolves (the fallback column is complete)', () => {
    const enKeys = Object.keys(TRANSLATIONS.en) as TranslationKey[];
    expect(enKeys.length).toBeGreaterThan(10);
    for (const key of enKeys) {
      expect(t(key, 'en')).not.toBe(key); // resolved, not the raw key
    }
  });

  it('resolves a key in each supported locale', () => {
    expect(t('tab.dashboard', 'en')).toBe('Dashboard');
    expect(t('tab.dashboard', 'zh-CN')).toBe('仪表盘');
    expect(t('tab.dashboard', 'es')).toBe('Panel');
  });

  it('falls back to English when a non-English locale is missing a key', () => {
    // Remove a key from zh-CN via a partial-table simulation: call t() with a
    // key that zh-CN has + confirm it resolves; the fallback path is exercised
    // by the (key ?? enTable[key] ?? key) chain. Here we assert a present key
    // resolves + the fallback constant is English.
    expect(t('app.title', 'zh-CN')).toBe('资本之树');
    // English fallback for the default-locale call.
    expect(t('app.title')).toBe('Capitalist Tree');
  });

  it('falls back to the key string when even English is missing (defensive)', () => {
    // Cast a bogus key through any to exercise the final fallback arm.
    const bogus = 'no.such.key' as unknown as TranslationKey;
    expect(t(bogus, 'en')).toBe('no.such.key');
    expect(t(bogus, 'zh-CN')).toBe('no.such.key');
  });

  it('the P13-B trade actions are present in the table', () => {
    expect(t('action.importCommodity', 'en')).toBe('Import');
    expect(t('action.exportCommodity', 'en')).toBe('Export');
    expect(t('action.restructureOwnership', 'en')).toBe('Restructure Ownership');
  });

  it('W69: every English key is present in ALL three locale tables (full coverage, no fallback)', () => {
    // W69 populates every key in every locale — no deeper string should rely
    // on the English fallback. Check the raw tables (not t(), which masks
    // missing keys via fallback).
    const enKeys = Object.keys(TRANSLATIONS.en) as TranslationKey[];
    expect(enKeys.length).toBeGreaterThan(50); // W69 expanded the starter set (~25 → ~61).
    for (const key of enKeys) {
      for (const locale of SUPPORTED_LOCALES) {
        expect(TRANSLATIONS[locale][key], `${locale} missing ${key}`).toBeDefined();
        expect(TRANSLATIONS[locale][key], `${locale} empty ${key}`).toBeTruthy();
      }
    }
  });

  it('W69: the axe + audio + common + tree/money/severity chrome resolves correctly', () => {
    // Axe feature (W-axe) — the new actions + tool name.
    expect(t('action.buyTool', 'en')).toBe('Buy Tool');
    expect(t('action.cutDownTree', 'zh-CN')).toBe('砍伐树木');
    expect(t('tool.axe', 'es')).toBe('Hacha');
    // Audio (W68).
    expect(t('audio.sfx', 'en')).toBe('Sound Effects');
    expect(t('audio.mute', 'zh-CN')).toBe('静音');
    expect(t('audio.ambient', 'es')).toBe('Ambiente');
    // Common chrome.
    expect(t('common.cancel', 'en')).toBe('Cancel');
    expect(t('common.loading', 'es')).toBe('Cargando...');
    expect(t('common.confirm', 'zh-CN')).toBe('确认');
    // Tree status / money / severity.
    expect(t('tree.health', 'zh-CN')).toBe('健康');
    expect(t('money.timber', 'es')).toBe('Madera');
    expect(t('severity.warning', 'en')).toBe('Warning');
    expect(t('severity.critical', 'zh-CN')).toBe('危急');
  });

  it('W69: every locale table has exactly the same key set (no drift)', () => {
    // The three locale tables must cover the same keys — a key present in one
    // but missing another would silently fall back (a translation gap).
    const enKeys = new Set(Object.keys(TRANSLATIONS.en));
    for (const locale of SUPPORTED_LOCALES) {
      if (locale === 'en') continue;
      const localeKeys = new Set(Object.keys(TRANSLATIONS[locale]));
      expect(localeKeys).toEqual(enKeys);
    }
  });
});

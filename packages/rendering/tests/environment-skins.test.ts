/**
 * Environment skins (W92 — Q4.1 environment/background skins) unit tests.
 *
 * Pins the registry + resolvers: every shipped skin is frozen + has a stable
 * id; the default (Classic) reproduces the launch scene (no overrides, no
 * backdrop); `resolveEnvironmentSkin` falls back to Classic for unknown / null
 * ids; `skinSkyColor` reads per-phase overrides; `resolveFlatSkyColor` picks
 * the nearest day/night phase anchor for the flat-fill backends (SVG/WebGL).
 */
import { describe, it, expect } from 'vitest';
import {
  ENVIRONMENT_SKINS,
  findEnvironmentSkin,
  getDefaultEnvironmentSkin,
  resolveEnvironmentSkin,
  skinSkyColor,
  resolveFlatSkyColor,
} from '../src/environment-skins.js';

describe('W92 — environment-skins registry', () => {
  it('ships six skins in catalog/display order', () => {
    expect(ENVIRONMENT_SKINS.map((s) => s.id)).toEqual([
      'env-skin:classic',
      'env-skin:golden-hour',
      'env-skin:twilight',
      'env-skin:misty-mountains',
      'env-skin:desert-dunes',
      'env-skin:northern-lights',
    ]);
  });

  it('every skin id is unique + every skin has a name + a backdrop kind', () => {
    const ids = ENVIRONMENT_SKINS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of ENVIRONMENT_SKINS) {
      expect(s.name.length).toBeGreaterThan(0);
      expect(['none', 'mountains', 'dunes', 'aurora']).toContain(s.backdrop);
    }
  });

  it('the Classic skin is the default + reproduces the launch scene (no overrides, no backdrop)', () => {
    const def = getDefaultEnvironmentSkin();
    expect(def.id).toBe('env-skin:classic');
    expect(def.backdrop).toBe('none');
    // No sky overrides → the renderer's default anchors apply unmodified.
    expect(def.skyOverrides).toEqual({});
  });

  it('mood skins override only their target phases (Golden Hour warms dawn+dusk only)', () => {
    const gh = findEnvironmentSkin('env-skin:golden-hour')!;
    expect(skinSkyColor(gh, 'dawn', 'top')).toBe('#ff7e3d');
    expect(skinSkyColor(gh, 'dusk', 'top')).toBe('#ff6b3d');
    // Day + night left at the default → undefined (renderer uses its constant).
    expect(skinSkyColor(gh, 'day', 'top')).toBeUndefined();
    expect(skinSkyColor(gh, 'night', 'top')).toBeUndefined();
  });

  it('biome backdrop skins declare their silhouette kind + tint', () => {
    expect(findEnvironmentSkin('env-skin:misty-mountains')!.backdrop).toBe('mountains');
    expect(findEnvironmentSkin('env-skin:desert-dunes')!.backdrop).toBe('dunes');
    expect(findEnvironmentSkin('env-skin:northern-lights')!.backdrop).toBe('aurora');
  });
});

describe('W92 — environment-skin resolvers', () => {
  it('findEnvironmentSkin resolves known ids + returns undefined for unknown', () => {
    expect(findEnvironmentSkin('env-skin:twilight')?.name).toBe('Twilight');
    expect(findEnvironmentSkin('env-skin:nope')).toBeUndefined();
  });

  it('resolveEnvironmentSkin falls back to Classic for null/undefined/unknown ids', () => {
    expect(resolveEnvironmentSkin(null).id).toBe('env-skin:classic');
    expect(resolveEnvironmentSkin(undefined).id).toBe('env-skin:classic');
    expect(resolveEnvironmentSkin('env-skin:does-not-exist').id).toBe('env-skin:classic');
    // Known id resolves to that skin (not the default).
    expect(resolveEnvironmentSkin('env-skin:golden-hour').id).toBe('env-skin:golden-hour');
  });
});

describe('W92 — resolveFlatSkyColor (nearest-phase pick for flat-fill backends)', () => {
  const classic = resolveEnvironmentSkin('env-skin:classic');
  const goldenHour = resolveEnvironmentSkin('env-skin:golden-hour');
  const DEFAULT = '#deadbe'; // sentinel default — never overridden by Classic

  it('Classic skin never overrides → always the default, any time of day', () => {
    for (const tod of [0, 0.1, 0.25, 0.5, 0.75, 0.9]) {
      expect(resolveFlatSkyColor(classic, tod, DEFAULT)).toBe(DEFAULT);
    }
  });

  it('Golden Hour overrides dawn + dusk windows; day + night stay default', () => {
    // Dawn window (tod ∈ [0.125, 0.375)) → golden-hour dawn top override.
    expect(resolveFlatSkyColor(goldenHour, 0.25, DEFAULT)).toBe('#ff7e3d');
    // Dusk window (tod ∈ [0.625, 0.875)) → golden-hour dusk top override.
    expect(resolveFlatSkyColor(goldenHour, 0.75, DEFAULT)).toBe('#ff6b3d');
    // Day (tod ∈ [0.375, 0.625)) → default (no override).
    expect(resolveFlatSkyColor(goldenHour, 0.5, DEFAULT)).toBe(DEFAULT);
    // Night (tod < 0.125 or ≥ 0.875) → default.
    expect(resolveFlatSkyColor(goldenHour, 0.0, DEFAULT)).toBe(DEFAULT);
    expect(resolveFlatSkyColor(goldenHour, 0.9, DEFAULT)).toBe(DEFAULT);
  });

  it('wraps night across midnight (tod 0.99 + tod 0.01 both resolve to night)', () => {
    const twilight = resolveEnvironmentSkin('env-skin:twilight');
    // Twilight overrides night top → '#0d0a2a'.
    expect(resolveFlatSkyColor(twilight, 0.0, DEFAULT)).toBe('#0d0a2a');
    expect(resolveFlatSkyColor(twilight, 0.99, DEFAULT)).toBe('#0d0a2a');
    expect(resolveFlatSkyColor(twilight, 0.01, DEFAULT)).toBe('#0d0a2a');
  });
});

/**
 * Environment skins (W92 — Tier 2 cosmetic line, Q4.1 environment/background skins).
 *
 * An `EnvironmentSkin` is a pure-data descriptor that the tree-scene renderers
 * consume to alter the sky palette + draw a backdrop silhouette behind the
 * tree. It is the "time-of-day moods + biome backdrops" cosmetic line: the
 * player picks a skin in the cosmetics panel + the renderer repaints the scene
 * accordingly. Cosmetic-only — the skin NEVER reaches the simulation
 * (rule 6 / TDD §15.1 / DR-3); it is presentation, not state.
 *
 * Lives in the rendering package next to `currency-visuals.ts` (same pattern):
 * a frozen registry + `findEnvironmentSkin` / `getDefaultEnvironmentSkin` /
 * `resolveEnvironmentSkin` resolvers. The cosmetic catalog (`cosmetics/`)
 * stores a skin id string in `CosmeticAssets.environmentSkinId`; the web app
 * resolves the selected cosmetic's id → an `EnvironmentSkin` + passes it to
 * `<TreeView>` (mirroring the currency-cosmetic path).
 *
 * Design:
 *   - `skyOverrides`: per-phase (night/dawn/day/dusk) top + bottom hex colours.
 *     `undefined` fields fall back to the renderer's default anchor colours
 *     (`PROVISIONAL_RENDER_SKY_*`), so a skin can override just one phase
 *     (e.g. Golden Hour only warms dawn + dusk) without redefining the whole
 *     palette. This keeps the default day/night cycle intact where the skin
 *     doesn't speak.
 *   - `backdrop`: an optional silhouette layer drawn behind the tree
 *     (mountains / dunes / aurora). `'none'` = no backdrop. The renderer draws
 *     it over the sky but under the ground + tree.
 */
import type { SeasonalAppearance } from './types.js';

// ============================================================================
// Types.
// ============================================================================

/** Which day/night phase a sky-override targets (mirrors the renderer anchors). */
export type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk';

/** A per-phase sky-colour override. Omitted fields keep the renderer default. */
export interface SkyPhaseOverride {
  /** Top-of-gradient hex (e.g. `'#1a2540'`). */
  readonly top?: string;
  /** Bottom-of-gradient hex. */
  readonly bottom?: string;
}

/**
 * Backdrop silhouette type drawn behind the tree (over the sky, under the
 * ground + tree). `'none'` skips the backdrop layer entirely.
 *
 *   - `'mountains'`  — layered triangular peaks along the horizon (alpine biome).
 *   - `'dunes'`      — rolling sand curves along the horizon (arid biome).
 *   - `'aurora'`     — translucent vertical light bands, visible only at night
 *                      (polar biome). Drawn faintly by day so it doesn't clash.
 */
export type BackdropKind = 'none' | 'mountains' | 'dunes' | 'aurora';

/**
 * A full environment-skin descriptor. Pure data — the renderers read it each
 * frame; changing the skin (via `renderer.setEnvironmentSkin`) repaints the
 * next frame with no state migration.
 */
export interface EnvironmentSkin {
  /** Stable canonical id, e.g. `'env-skin:golden-hour'`. */
  readonly id: string;
  /** Display name (cosmetics panel). */
  readonly name: string;
  /** Per-phase sky-colour overrides. Omitted phases + fields keep the default. */
  readonly skyOverrides?: Readonly<Partial<Record<SkyPhase, SkyPhaseOverride>>>;
  /** Backdrop silhouette kind (`'none'` = no backdrop). */
  readonly backdrop: BackdropKind;
  /**
   * Optional backdrop tint hex. Mountains/dunes use this for the silhouette
   * fill; aurora uses it as the dominant light-band hue. Defaults are picked
   * by the renderer when omitted.
   */
  readonly backdropTint?: string;
}

// ============================================================================
// Registry — every shipped environment skin.
//
// Skins are `unlock: 'default'` (always owned) or `'free'` (pack-granted) per
// the cosmetic catalog; there is no paid storefront (DECISIONS Q4.2 — paid
// cosmetics gate on commercial release). The default skin reproduces the
// classic scene exactly (no overrides, no backdrop) so the launch look is
// unchanged until the player opts in.
// ============================================================================

/**
 * The classic scene — no sky overrides, no backdrop. The renderer's default
 * `PROVISIONAL_RENDER_SKY_*` anchors + day/night cycle apply unmodified.
 * Always owned (the fallback for an unknown / unselected skin).
 */
const CLASSIC_SKIN: EnvironmentSkin = Object.freeze({
  id: 'env-skin:classic',
  name: 'Classic',
  skyOverrides: {},
  backdrop: 'none',
});

/**
 * Golden Hour — warms dawn + dusk toward saturated amber/rose (the photographer's
 * "golden hour"). Day + night keep the default anchors so the midday sky stays
 * blue + the night stays dark. The most player-visible mood shift with the
 * smallest palette footprint.
 */
const GOLDEN_HOUR_SKIN: EnvironmentSkin = Object.freeze({
  id: 'env-skin:golden-hour',
  name: 'Golden Hour',
  skyOverrides: {
    dawn: { top: '#ff7e3d', bottom: '#ffd9a0' },
    dusk: { top: '#ff6b3d', bottom: '#ffc080' },
  },
  backdrop: 'none',
});

/**
 * Twilight — deepens dusk + night toward indigo/violet for a cooler, later
 * evening mood. Dawn + day keep the default so mornings still warm up.
 */
const TWILIGHT_SKIN: EnvironmentSkin = Object.freeze({
  id: 'env-skin:twilight',
  name: 'Twilight',
  skyOverrides: {
    night: { top: '#0d0a2a', bottom: '#1e1640' },
    dusk: { top: '#3d2a5a', bottom: '#7a5a8a' },
  },
  backdrop: 'none',
});

/**
 * Misty Mountains — alpine biome backdrop: layered triangular peaks along the
 * horizon in a cool blue-grey tint. No sky overrides (the peaks read against
 * the default sky); the silhouette sells the biome.
 */
const MISTY_MOUNTAINS_SKIN: EnvironmentSkin = Object.freeze({
  id: 'env-skin:misty-mountains',
  name: 'Misty Mountains',
  skyOverrides: {},
  backdrop: 'mountains',
  backdropTint: '#6a7a8c',
});

/**
 * Desert Dunes — arid biome backdrop: rolling sand curves along the horizon in
 * a warm sand tint. Pairs naturally with the date-palm species.
 */
const DESERT_DUNES_SKIN: EnvironmentSkin = Object.freeze({
  id: 'env-skin:desert-dunes',
  name: 'Desert Dunes',
  skyOverrides: {},
  backdrop: 'dunes',
  backdropTint: '#c9a76a',
});

/**
 * Northern Lights — polar biome backdrop: translucent vertical aurora bands
 * (green-cyan) that brighten at night + fade by day. The aurora is drawn over
 * the sky but under the tree; at night it reads vividly against the dark sky.
 */
const NORTHERN_LIGHTS_SKIN: EnvironmentSkin = Object.freeze({
  id: 'env-skin:northern-lights',
  name: 'Northern Lights',
  skyOverrides: {},
  backdrop: 'aurora',
  backdropTint: '#4dffa0',
});

/** Every shipped environment skin, in catalog/display order. Frozen at runtime. */
export const ENVIRONMENT_SKINS: readonly EnvironmentSkin[] = Object.freeze([
  CLASSIC_SKIN,
  GOLDEN_HOUR_SKIN,
  TWILIGHT_SKIN,
  MISTY_MOUNTAINS_SKIN,
  DESERT_DUNES_SKIN,
  NORTHERN_LIGHTS_SKIN,
]);

/** id → skin lookup map (built once). */
const ENVIRONMENT_SKIN_MAP: Readonly<Record<string, EnvironmentSkin>> = Object.freeze(
  Object.fromEntries(ENVIRONMENT_SKINS.map((s) => [s.id, s])),
);

// ============================================================================
// Resolvers (mirror currency-visuals.ts).
// ============================================================================

/**
 * Find an environment skin by id. Returns `undefined` if the id is unknown —
 * callers fall back to `getDefaultEnvironmentSkin()`.
 */
export function findEnvironmentSkin(skinId: string): EnvironmentSkin | undefined {
  return ENVIRONMENT_SKIN_MAP[skinId];
}

/** The default environment skin (Classic — reproduces the launch scene). */
export function getDefaultEnvironmentSkin(): EnvironmentSkin {
  return CLASSIC_SKIN;
}

/**
 * Resolve a skin id to an `EnvironmentSkin`, falling back to the default
 * (Classic) when the id is unknown or undefined. Convenience wrapper around
 * `findEnvironmentSkin` + `getDefaultEnvironmentSkin`.
 */
export function resolveEnvironmentSkin(
  skinId: string | undefined | null,
): EnvironmentSkin {
  if (skinId) {
    const found = findEnvironmentSkin(skinId);
    if (found) return found;
  }
  return getDefaultEnvironmentSkin();
}

/**
 * Resolve a sky phase's override for a skin, or `undefined` if the skin leaves
 * that phase at the default. Pure helper the renderers use to pick anchor
 * colours: `skinSkyColor(skin, 'dawn', 'top') ?? PROVISIONAL_RENDER_SKY_DAWN_TOP`.
 */
export function skinSkyColor(
  skin: EnvironmentSkin,
  phase: SkyPhase,
  edge: 'top' | 'bottom',
): string | undefined {
  return skin.skyOverrides?.[phase]?.[edge];
}

/**
 * Resolve a flat sky-fill colour for a given `timeOfDay` + skin, for backends
 * that paint the sky as a single flat fill (SVG `<rect>`, WebGL `clearColor`)
 * rather than an interpolated gradient. Picks the anchor phase nearest to
 * `tod` (night/dawn/day/dusk) + returns its `top` override if the skin speaks
 * for that phase, else `defaultColor`. A mood skin that overrides only dawn +
 * dusk therefore still changes the flat sky near sunrise/sunset, + leaves it at
 * the default through midday + deep night.
 *
 * `tod` ∈ [0, 1): 0 = midnight, 0.25 = 06:00, 0.5 = noon, 0.75 = 18:00.
 */
export function resolveFlatSkyColor(
  skin: EnvironmentSkin,
  tod: number,
  defaultColor: string,
): string {
  // Nearest phase: midpoint boundaries at 0.125 / 0.375 / 0.625 / 0.875
  // (between the four anchors at 0.0 / 0.25 / 0.5 / 0.75). Wrap night across 0.
  const t = ((tod % 1) + 1) % 1; // normalise to [0,1)
  let phase: SkyPhase;
  if (t < 0.125 || t >= 0.875) phase = 'night';
  else if (t < 0.375) phase = 'dawn';
  else if (t < 0.625) phase = 'day';
  else phase = 'dusk';
  return skinSkyColor(skin, phase, 'top') ?? defaultColor;
}

// Re-exported so callers that need the seasonal appearance type can avoid a
// second import (cosmetic-only; the skin itself does not consume season).
export type { SeasonalAppearance };

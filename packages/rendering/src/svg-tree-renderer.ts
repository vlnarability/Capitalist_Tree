/**
 * W64 — SvgTreeRenderer: paints the tree as SVG markup into a container.
 *
 * Implements the same `TreeRenderer` interface as Canvas / Headless (TDD §15.3
 * — replaceable rendering). SVG is CSS-styleable + accessible (each
 * branch/leaf is a DOM node) but slower than Canvas for hundreds of animated
 * leaves, so the layout is cached (rebuilt only when the structural signature
 * changes) + the SVG markup is regenerated per render.
 *
 * Intended for the deferred / post-launch backend slot; the production
 * renderer stays Canvas. Shares the exact layout (`buildTreeLayout`) with
 * Canvas + WebGL so every backend paints the same geometry — no drift.
 *
 * Mutability contract (rule 6): render() does NOT mutate `tree` or `env`.
 */
import type {
  TreeRenderer,
  TreeRenderData,
  EnvironmentRenderData,
} from './types.js';
import { buildTreeLayout, treeStructureSignature } from './tree-layout.js';
import type { TreeLayout } from './tree-layout.js';
import {
  getDefaultEnvironmentSkin,
  resolveFlatSkyColor,
} from './environment-skins.js';
import type { EnvironmentSkin } from './environment-skins.js';
import {
  seasonalFoliageColorHex,
  leafSizeForTier,
  TRUNK_COLOR,
  FROND_COLOR,
  SKY_COLOR,
  GROUND_COLOR,
} from './render-colors.js';
import {
  PROVISIONAL_RENDER_SVG_TARGET_KIND,
  PROVISIONAL_RENDER_CANVAS_DEFAULT_WIDTH_PX,
  PROVISIONAL_RENDER_CANVAS_DEFAULT_HEIGHT_PX,
  PROVISIONAL_RENDER_TREE_BASELINE_FRACTION,
} from './constants/rendering.js';

/** A DOM-like container with a settable `innerHTML` (real HTMLElement satisfies
 * this structurally; tests pass a plain object). */
export interface SvgContainer {
  innerHTML: string;
}

/** Constructor options for {@link SvgTreeRenderer}. */
export interface SvgTreeRendererOptions {
  readonly container: SvgContainer;
  readonly width?: number;
  readonly height?: number;
  /**
   * W92 (Q4.1) — environment/background skin driving the sky fill + backdrop
   * silhouette. Cosmetic-only; defaults to Classic (default sky, no backdrop).
   * Swap at runtime via `setEnvironmentSkin`. Never reaches the sim.
   */
  readonly environmentSkin?: EnvironmentSkin;
}

/**
 * SVG TreeRenderer implementation (W64). Renders the tree as an inline `<svg>`
 * document fragment set on the container's `innerHTML`.
 *
 * - `render()` rebuilds the cached `TreeLayout` only when the structural
 *   signature changes, then regenerates the SVG markup (sky, ground, branches,
 *   leaves, damage markers) + assigns it to `container.innerHTML`.
 * - `resize()` updates the viewport + invalidates the cache.
 * - `dispose()` marks the renderer disposed; further renders are no-ops.
 *
 * NEVER throws inside `render()` for malformed input — defensive guards match
 * the Canvas renderer's contract (TDD §15.3: render never throws).
 */
export class SvgTreeRenderer implements TreeRenderer {
  public readonly targetKind: 'svg' = PROVISIONAL_RENDER_SVG_TARGET_KIND;

  private readonly _container: SvgContainer;
  private _width: number;
  private _height: number;
  private _disposed = false;
  private _cachedLayout: TreeLayout | null = null;
  private _cachedSignature: string | null = null;
  // W92 — environment skin driving the sky fill + backdrop silhouette.
  private _environmentSkin: EnvironmentSkin;

  constructor(options: SvgTreeRendererOptions) {
    this._container = options.container;
    this._width = options.width ?? PROVISIONAL_RENDER_CANVAS_DEFAULT_WIDTH_PX;
    this._height = options.height ?? PROVISIONAL_RENDER_CANVAS_DEFAULT_HEIGHT_PX;
    this._environmentSkin = options.environmentSkin ?? getDefaultEnvironmentSkin();
  }

  /** Replace the EnvironmentSkin (W92); the next render repaints with it. */
  setEnvironmentSkin(skin: EnvironmentSkin): void {
    if (this._disposed) return;
    this._environmentSkin = skin;
  }
  /** The EnvironmentSkin currently driving the sky + backdrop (W92). */
  get environmentSkin(): EnvironmentSkin {
    return this._environmentSkin;
  }

  render(
    tree: TreeRenderData,
    env: EnvironmentRenderData,
    frameTimeMs: number,
  ): void {
    if (this._disposed) return;
    if (!Number.isFinite(frameTimeMs) || frameTimeMs < 0) return; // Defensive.

    // Rebuild the cached layout only when the structural signature changes.
    const sig = treeStructureSignature(tree, this._width, this._height);
    if (!this._cachedLayout || this._cachedSignature !== sig) {
      this._cachedLayout = buildTreeLayout(tree, this._width, this._height, sig);
      this._cachedSignature = sig;
    }

    // Defensive: if the container has no settable innerHTML, no-op (render
    // never throws — TDD §15.3).
    const container = this._container as { innerHTML?: string };
    if (container === null || typeof container !== 'object') return;
    try {
      container.innerHTML = this._buildSvgMarkup(tree, env, this._cachedLayout);
    } catch {
      // A malformed tree/env could produce NaN coordinates — silently no-op
      // rather than crash the frame loop.
    }
  }

  resize(width: number, height: number): void {
    if (this._disposed) return;
    if (!Number.isFinite(width) || !Number.isFinite(height)) return;
    if (width < 0 || height < 0) return;
    this._width = Math.round(width);
    this._height = Math.round(height);
    // Layout depends on viewport size — invalidate the cache.
    this._cachedLayout = null;
    this._cachedSignature = null;
  }

  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    this._cachedLayout = null;
    this._cachedSignature = null;
  }

  // --- SvgTreeRenderer-specific inspection API (not part of TreeRenderer) ---

  /** Current viewport width (px). */
  get width(): number {
    return this._width;
  }

  /** Current viewport height (px). */
  get height(): number {
    return this._height;
  }

  /** True after dispose() has been called. */
  get disposed(): boolean {
    return this._disposed;
  }

  // -------------------------------------------------------------------------
  // SVG markup generation.
  // -------------------------------------------------------------------------

  /**
   * Build the SVG markup string for one frame. Pure (given the layout + env).
   * The SVG uses a `viewBox` so it scales to the container size responsively.
   */
  private _buildSvgMarkup(
    tree: TreeRenderData,
    env: EnvironmentRenderData,
    layout: TreeLayout,
  ): string {
    const w = this._width;
    const h = this._height;
    const groundY = layout.baseY;
    const parts: string[] = [];

    // Root <svg> — viewBox scales the drawing to the container.
    parts.push(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" height="100%">`,
    );

    // Sky background — flat fill resolved from the environment skin (W92): the
    // skin may override the nearest day/night phase anchor's top colour, else
    // the default SKY_COLOR. (The Canvas backend interpolates a per-phase
    // gradient; SVG uses a single flat fill as the deferred/post-launch backend.)
    const skyFill = resolveFlatSkyColor(this._environmentSkin, env.timeOfDay, SKY_COLOR);
    parts.push(`<rect x="0" y="0" width="${w}" height="${h}" fill="${skyFill}"/>`);

    // Backdrop silhouette (W92) — mountains/dunes along the horizon (aurora is
    // a Canvas-only increment for now; the deferred SVG backend skips it).
    this._pushBackdropParts(parts, layout.baseY);

    // Ground (from the tree's base down).
    parts.push(
      `<rect x="0" y="${groundY}" width="${w}" height="${Math.max(0, h - groundY)}" fill="${GROUND_COLOR}"/>`,
    );

    // Branches — each segment is a <line> with stroke-width = diameter (scaled
    // up for visibility; SVG strokes are thinner than canvas fills at the same
    // width). Stumps (dead trees) have a single trunk segment.
    for (const b of layout.branches) {
      const sw = Math.max(1, b.diameter * 0.8);
      parts.push(
        `<line x1="${fmt(b.x0)}" y1="${fmt(b.y0)}" x2="${fmt(b.x1)}" y2="${fmt(b.y1)}" stroke="${TRUNK_COLOR}" stroke-width="${fmt(sw)}" stroke-linecap="round"/>`,
      );
    }

    // Palm fronds (W66) — radiating stems from the trunk apex to each frond-tip
    // leaf slot. Only palms have fronds (broadleaf/conifer fronds=[]); drawn
    // under the leaf circles so the tips sit on top, giving the palm its
    // distinct silhouette vs the broadleaf/conifer leaf-blob.
    for (const f of layout.fronds) {
      const sw = Math.max(0.8, f.diameter * 0.8);
      parts.push(
        `<line x1="${fmt(f.x0)}" y1="${fmt(f.y0)}" x2="${fmt(f.x1)}" y2="${fmt(f.y1)}" stroke="${FROND_COLOR}" stroke-width="${fmt(sw)}" stroke-linecap="round"/>`,
      );
    }

    // Leaves — winter-bare (deciduous dormancy) trees have no foliage at all.
    // Otherwise draw exactly `tree.leafCount` leaves (one leaf = one banknote,
    // GDD §13.4): the layout pre-generates a fixed slot pool + we draw the first
    // `leafCount` of them, so the SVG count always matches the sim's stated
    // count. (Canvas does the same; WebGL's vertex buffer mirrors this.)
    if (tree.seasonalAppearance !== 'winter-bare') {
      const foliageColor = seasonalFoliageColorHex(tree.seasonalAppearance);
      const leafCount = Math.min(layout.leafSlots.length, Math.max(0, tree.leafCount));
      for (let i = 0; i < leafCount; i++) {
        const slot = layout.leafSlots[i]!;
        const r = leafSizeForTier(slot.tier) * slot.sizeJitter;
        if (!(r > 0)) continue; // Defensive — skip degenerate slots.
        parts.push(
          `<circle cx="${fmt(slot.x)}" cy="${fmt(slot.y)}" r="${fmt(r)}" fill="${foliageColor}"/>`,
        );
      }
    }

    // Damage markers — small red circles on the trunk.
    for (const d of layout.damageMarkers) {
      parts.push(
        `<circle cx="${fmt(d.x)}" cy="${fmt(d.y)}" r="4" fill="#b22222" opacity="${fmt(0.4 + d.severity * 0.5)}"/>`,
      );
    }

    parts.push('</svg>');
    return parts.join('');
  }

  /**
   * Append backdrop-silhouette `<path>` parts (W92) for the active skin.
   * Mountains = layered triangular peaks; dunes = rolling sand curves; aurora
   * is skipped in the SVG backend (Canvas-only increment for now). Both sit on
   * the horizon (just above the ground band), behind the tree. Deterministic
   * geometry — a pure function of (width, horizonY, layer) so the silhouette is
   * stable frame-to-frame (mirrors the Canvas backend's `_renderBackdrop`).
   */
  private _pushBackdropParts(parts: string[], horizonY: number): void {
    const skin = this._environmentSkin;
    const kind = skin.backdrop;
    if (kind === 'none' || kind === 'aurora') return; // aurora: SVG skip (Canvas-only for now)
    const w = this._width;
    const h = this._height;

    if (kind === 'mountains') {
      const tint = skin.backdropTint ?? '#6a7a8c';
      const layers: ReadonlyArray<{ peakCount: number; height: number; alpha: number }> = [
        { peakCount: 5, height: h * 0.22, alpha: 0.45 },
        { peakCount: 7, height: h * 0.14, alpha: 0.7 },
      ];
      for (const layer of layers) {
        const step = w / layer.peakCount;
        let d = `M 0 ${fmt(horizonY)}`;
        for (let i = 0; i <= layer.peakCount; i++) {
          const peakFactor = 0.55 + 0.45 * Math.sin(i * 1.7 + layer.peakCount);
          const px = i * step;
          const py = horizonY - layer.height * peakFactor;
          d += ` L ${fmt(px)} ${fmt(py)}`;
        }
        d += ` L ${w} ${fmt(horizonY)} Z`;
        parts.push(
          `<path d="${d}" fill="${tint}" fill-opacity="${fmt(layer.alpha)}"/>`,
        );
      }
    } else if (kind === 'dunes') {
      const tint = skin.backdropTint ?? '#c9a76a';
      const samples = 32;
      let d = `M 0 ${fmt(horizonY)}`;
      for (let i = 0; i <= samples; i++) {
        const x = (i / samples) * w;
        const y =
          horizonY -
          h * 0.07 * (0.5 + 0.5 * Math.sin((x / w) * Math.PI * 3)) -
          h * 0.04 * (0.5 + 0.5 * Math.sin((x / w) * Math.PI * 5 + 1.2));
        d += ` L ${fmt(x)} ${fmt(y)}`;
      }
      d += ` L ${w} ${fmt(horizonY)} Z`;
      parts.push(`<path d="${d}" fill="${tint}" fill-opacity="0.7"/>`);
    }
  }
}

/** Format a number for SVG attribute output — 2 dp, no trailing zeros. */
function fmt(n: number): string {
  if (!Number.isFinite(n)) return '0';
  // Round to 2 dp + trim trailing zeros (keeps the markup compact).
  return (Math.round(n * 100) / 100).toString();
}

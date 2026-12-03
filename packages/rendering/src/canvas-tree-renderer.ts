/**
 * CanvasTreeRenderer — procedural Canvas 2D TreeRenderer (P4b, TDD §15.3).
 *
 * Renders a procedural tree to an HTMLCanvasElement's 2D context. Implements
 * the full `TreeRenderer` interface so consumers (P4d React wrapper) can swap
 * it with the headless stub (P4a) without changing call sites.
 *
 * Architecture (10 Capitalist Tree rules — see docs/GDD.txt §16):
 *
 *   - Rule 6 (TDD §15.1): rendering reads state, NEVER writes. The renderer
 *     does not mutate `tree` or `env`. Every biological / economic value was
 *     already decided by the simulation before this method runs.
 *   - Procedural tree (TDD §15.3 — "procedural tree structure"): a recursive
 *     branch generator seeded by a deterministic LCG. The seed is derived
 *     from the tree's structural signature (species + height + trunkDiameter
 *     + branchDevelopment + alive + ageDays). The same TreeRenderData always
 *     produces the same branch layout — a sapling doesn't jitter frame-to-frame.
 *   - Animation (TDD §15.3 — "leaf harvesting animations", "weather effects"):
 *     branch sway is a sine of `frameTimeMs × frequency`, NOT an LCG advance,
 *     so the structure stays deterministic while the canopy gently moves.
 *     Weather + falling-leaf particles live in pre-allocated fixed-size pools
 *     (no per-frame allocation). Particle init positions use Math.random per
 *     spec ("Math.random OK for particle init positions only").
 *   - Environment (TDD §15.2 — soil, weather, pollution, time-of-day, season):
 *     sky gradient interpolated across night/dawn/day/dusk anchors by
 *     `env.timeOfDay`; ground band tinted by `env.soilCondition` + contamination;
 *     weather particles (rain / snow) driven by `env.weatherCondition` +
 *     `env.weatherIntensity`; pollution haze alpha by `env.pollutionLevel`;
 *     day/night brightness overlay by `env.timeOfDay`.
 *   - Money-leaf visuals (TDD §15.4, GDD §14): each leaf draws as a small
 *     banknote-coloured rectangle. The CurrencyVisual's `banknoteTheme`
 *     resolves to a per-tier colour triplet via the theme registry. Higher
 *     tiers are drawn larger so high-denomination leaves read at a glance.
 *   - Seasonal state (GDD §4.4): spring draws small + sparse budding leaves;
 *     summer draws the full vibrant canopy; autumn draws orange-shifted
 *     leaves (with a falling-leaf particle animation); winter draws no
 *     leaves for deciduous species (White Oak in P1). Dead trees render as
 *     a bare stump.
 *   - Damage markers (GDD §13.4 — physical damage): small dark-red circles
 *     placed along the trunk, one per `tree.damage[]` entry. Marker radius
 *     scales with severity; position along the trunk is derived from
 *     `appliedAt` so distinct damage events sit at distinct heights.
 *
 * The renderer NEVER throws inside `render()` for malformed input — it
 * clamps, no-ops, or skips. The TreeRenderer contract (TDD §15.3) requires
 * a stable frame loop, and a thrown exception in render() would crash the
 * animation frame. Construction can throw (canvas must exist); render()
 * cannot.
 */
import type {
  TreeRenderData,
  EnvironmentRenderData,
  TreeRenderer,
  CurrencyVisual,
  SeasonalAppearance,
  LeafHit,
} from './types.js';
import { getDefaultCurrencyVisual } from './currency-visuals.js';
import {
  getDefaultEnvironmentSkin,
  skinSkyColor,
} from './environment-skins.js';
import type { EnvironmentSkin, SkyPhase } from './environment-skins.js';
import { buildTreeLayout, treeStructureSignature } from './tree-layout.js';
import type { TreeLayout } from './tree-layout.js';
import {
  // Layout + scaling.
  PROVISIONAL_RENDER_TREE_HEIGHT_SCALE_PX_PER_M,
  PROVISIONAL_RENDER_TRUNK_DIAMETER_SCALE_PX_PER_M,
  PROVISIONAL_RENDER_MIN_TREE_HEIGHT_PX,
  PROVISIONAL_RENDER_MAX_TREE_HEIGHT_PX,
  PROVISIONAL_RENDER_DAMAGE_MARKER_RADIUS_PX,
  PROVISIONAL_RENDER_FOLIAGE_HEALTHY_THRESHOLD,
  PROVISIONAL_RENDER_FOLIAGE_STRESSED_THRESHOLD,
  PROVISIONAL_RENDER_SOIL_HEALTHY_COLOR,
  PROVISIONAL_RENDER_SOIL_DEGRADED_COLOR,
  PROVISIONAL_RENDER_SOIL_CONTAMINATION_TINT,
  PROVISIONAL_RENDER_POLLUTION_HAZE_MAX_OPACITY,
  PROVISIONAL_RENDER_RAIN_OPACITY_MAX,
  PROVISIONAL_RENDER_CLOUD_OPACITY_MAX,
  PROVISIONAL_RENDER_SNOW_OPACITY_MAX,
  PROVISIONAL_RENDER_NIGHT_LIGHT_LEVEL,
  PROVISIONAL_RENDER_DAWN_DUSK_LIGHT_LEVEL,
  PROVISIONAL_RENDER_DAY_LIGHT_LEVEL,
  // Canvas-specific.
  PROVISIONAL_RENDER_CANVAS_TARGET_KIND,
  PROVISIONAL_RENDER_CANVAS_DEFAULT_WIDTH_PX,
  PROVISIONAL_RENDER_CANVAS_DEFAULT_HEIGHT_PX,
  PROVISIONAL_RENDER_GROUND_HEIGHT_FRACTION,
  PROVISIONAL_RENDER_TREE_BASELINE_FRACTION,
  PROVISIONAL_RENDER_TRUNK_COLOR,
  PROVISIONAL_RENDER_FROND_COLOR,
  PROVISIONAL_RENDER_TRUNK_DEAD_COLOR,
  PROVISIONAL_RENDER_BRANCH_COLOR,
  PROVISIONAL_RENDER_DAMAGE_MARKER_COLOR,
  PROVISIONAL_RENDER_FOLIAGE_SPRING_COLOR,
  PROVISIONAL_RENDER_FOLIAGE_SUMMER_COLOR,
  PROVISIONAL_RENDER_FOLIAGE_AUTUMN_COLOR,
  PROVISIONAL_RENDER_FOLIAGE_WINTER_COLOR,
  PROVISIONAL_RENDER_FOLIAGE_STRESSED_TINT,
  PROVISIONAL_RENDER_SKY_NIGHT_TOP,
  PROVISIONAL_RENDER_SKY_NIGHT_BOTTOM,
  PROVISIONAL_RENDER_SKY_DAWN_TOP,
  PROVISIONAL_RENDER_SKY_DAWN_BOTTOM,
  PROVISIONAL_RENDER_SKY_DAY_TOP,
  PROVISIONAL_RENDER_SKY_DAY_BOTTOM,
  PROVISIONAL_RENDER_SKY_DUSK_TOP,
  PROVISIONAL_RENDER_SKY_DUSK_BOTTOM,
  PROVISIONAL_RENDER_CLOUD_COLOR,
  PROVISIONAL_RENDER_GRASS_COLOR,
  PROVISIONAL_RENDER_RAIN_PARTICLE_POOL_SIZE,
  PROVISIONAL_RENDER_SNOW_PARTICLE_POOL_SIZE,
  PROVISIONAL_RENDER_FALLING_LEAF_POOL_SIZE,
  PROVISIONAL_RENDER_WIND_SWAY_AMPLITUDE_PX,
  PROVISIONAL_RENDER_WIND_SWAY_FREQUENCY_HZ,
  PROVISIONAL_RENDER_MAX_BRANCH_DEPTH,
  PROVISIONAL_RENDER_BRANCH_ANGLE_SPREAD_DEG,
  PROVISIONAL_RENDER_BRANCH_LENGTH_DECAY,
  PROVISIONAL_RENDER_BRANCH_DIAMETER_DECAY,
  PROVISIONAL_RENDER_BRANCH_CHILD_COUNT,
  PROVISIONAL_RENDER_LEAF_TIER0_SIZE_PX,
  PROVISIONAL_RENDER_LEAF_TIER1_SIZE_PX,
  PROVISIONAL_RENDER_LEAF_TIER2_SIZE_PX,
  PROVISIONAL_RENDER_LEAF_OUTLINE_WIDTH_PX,
  PROVISIONAL_RENDER_LEAF_HIT_TOLERANCE_PX,
  PROVISIONAL_RENDER_BANKNOTE_THEME_US_GREENBACK,
  PROVISIONAL_RENDER_BANKNOTE_THEME_GOLD_FOIL,
  PROVISIONAL_RENDER_BANKNOTE_THEME_EURO_VIOLET,
  PROVISIONAL_RENDER_BANKNOTE_THEME_FALLBACK,
  PROVISIONAL_RENDER_DAY_PHASE_NIGHT_TOD,
  PROVISIONAL_RENDER_DAY_PHASE_DAWN_TOD,
  PROVISIONAL_RENDER_DAY_PHASE_DAY_TOD,
  PROVISIONAL_RENDER_DAY_PHASE_DUSK_TOD,
  // Q5.2 — sun disk + smokestacks (visible sustainability feedback).
  PROVISIONAL_RENDER_SUN_RADIUS_PX,
  PROVISIONAL_RENDER_SUN_CLEAN_COLOR,
  PROVISIONAL_RENDER_SUN_POLLUTED_COLOR,
  PROVISIONAL_RENDER_SUN_POLLUTION_MIN_OPACITY,
  PROVISIONAL_RENDER_SUN_APEX_Y_FRACTION,
  PROVISIONAL_RENDER_SMOKESTACK_MAX_COUNT,
  PROVISIONAL_RENDER_SMOKESTACK_COLOR,
  PROVISIONAL_RENDER_SMOKESTACK_MAX_HEIGHT_FRACTION,
  PROVISIONAL_RENDER_SMOKESTACK_MAX_OPACITY,
  PROVISIONAL_RENDER_SMOKESTACK_MIN_POLLUTION,
  PROVISIONAL_RENDER_SMOKESTACK_PLUME_RADIUS_PX,
  PROVISIONAL_RENDER_SMOKESTACK_PLUMES_PER_STACK,
} from './constants/rendering.js';

// ============================================================================
// Duck-typed canvas / context surface types.
//
// Decoupling the renderer from the full `HTMLCanvasElement` /
// `CanvasRenderingContext2D` types lets unit tests pass mock objects cast
// through `unknown`. The real DOM types are still allowed at runtime — they
// satisfy these structural shapes automatically.
// ============================================================================

/**
 * Minimal canvas-like surface the renderer needs. Real HTMLCanvasElement
 * satisfies this structurally; tests pass a mock that satisfies the same
 * shape.
 */
export interface CanvasLike {
  width: number;
  height: number;
  getContext(
    contextId: '2d',
    options?: CanvasRenderingContext2DSettings,
  ): CanvasRenderingContext2D | null;
}

/**
 * Constructor options for `CanvasTreeRenderer`.
 *
 * `canvas` is the DOM canvas (or mock) the renderer draws to. The renderer
 * acquires the 2D context once at construction; if `getContext('2d')`
 * returns null (e.g. context-lost, or a non-canvas element), `render()` is
 * a silent no-op rather than throwing — this keeps the animation frame loop
 * stable (TDD §15.3 contract: render() never throws).
 *
 * `currency` overrides the default CurrencyVisual (TDD §15.4). Defaults to
 * `LEAF_BANKNOTE` (US-dollar-style green banknote leaves).
 *
 * `width` / `height` set the initial viewport; if omitted, the renderer
 * reads them from the canvas (or falls back to the provisional defaults).
 */
export interface CanvasTreeRendererOptions {
  readonly canvas: CanvasLike;
  readonly currency?: CurrencyVisual;
  /**
   * W92 (Q4.1) — environment/background skin: sky-palette mood overrides +
   * biome backdrop silhouette. Cosmetic-only; defaults to the Classic skin
   * (no overrides, no backdrop — the launch scene). Swap at runtime via
   * `setEnvironmentSkin`. Never reaches the sim (DR-3 / rule 6).
   */
  readonly environmentSkin?: EnvironmentSkin;
  readonly width?: number;
  readonly height?: number;
}

// ============================================================================
// Internal data shapes (layout cache + particle pools).
// ============================================================================

// Layout types (BranchSegment, LeafSlot, DamageMarkerPlacement, TreeLayout) +
// the pure layout function buildTreeLayout + canopyGeometryForShape now live
// in tree-layout.ts — shared with the SVG (W64) + WebGL (W65) renderers so
// every backend paints the same geometry. The canvas keeps a TreeLayout cache.

/** A particle in any of the pools (rain / snow / falling leaf). */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Remaining lifetime in ms (falling leaves only). */
  life: number;
  /** Max lifetime in ms (falling leaves only). */
  maxLife: number;
  /** Visual size in px. */
  size: number;
  /** Active flag — slot is in use this frame. */
  active: boolean;
  /** Rotation (radians, falling leaves only). */
  rotation: number;
  /** Rotation speed (rad/ms, falling leaves only). */
  rotationSpeed: number;
  /** Currency tier (falling leaves only — drives colour). */
  tier: number;
  /** Per-particle phase offset (radians, snow drift only). */
  phaseOffset: number;
}

// ============================================================================
// LCG — deterministic pseudo-random for tree structure.
//
// Per spec ("Math.random OK for particle init positions only; tree structure
// uses deterministic LCG"), the procedural tree layout is driven by this LCG
// seeded from the tree's structural signature. Math.random is reserved for
// particle pool init (which is non-deterministic but cosmetic).
// ============================================================================

// Deterministic RNG (createLcg, hashStringToSeed) moved to tree-layout.ts —
// the canvas no longer computes the layout itself (buildTreeLayout does).

// ============================================================================
// Colour helpers — hex → rgb + lerp. Tiny and pure.
// ============================================================================

interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** Parse a `#rrggbb` hex string into an {r, g, b} triple. Defensive: returns
 * black on unparseable input (so a typo in a constant can't crash render). */
function parseHex(hex: string): Rgb {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return { r: 0, g: 0, b: 0 };
  const v = parseInt(m[1]!, 16);
  return { r: (v >> 16) & 0xff, g: (v >> 8) & 0xff, b: v & 0xff };
}

/** Linear-interpolate two {r,g,b} triples. t=0 → a, t=1 → b. */
function lerpRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const u = Math.min(1, Math.max(0, t));
  return {
    r: a.r + (b.r - a.r) * u,
    g: a.g + (b.g - a.g) * u,
    b: a.b + (b.b - a.b) * u,
  };
}

/** Convert an {r,g,b} triple back to a `#rrggbb` string. */
function rgbToHex(c: Rgb): string {
  const r = Math.round(c.r).toString(16).padStart(2, '0');
  const g = Math.round(c.g).toString(16).padStart(2, '0');
  const b = Math.round(c.b).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

/** Linear-interpolate two hex colours, returning a `#rrggbb` string. */
function lerpHex(a: string, b: string, t: number): string {
  return rgbToHex(lerpRgb(parseHex(a), parseHex(b), t));
}

// treeStructureSignature moved to tree-layout.ts — shared with SVG (W64) +
// WebGL (W65) so every backend caches the layout on the same key.

// ============================================================================
// Theme registry — banknote theme name → per-tier colour triplet.
// ============================================================================

const BANKNOTE_THEME_MAP: Readonly<Record<string, Readonly<{ tier0: string; tier1: string; tier2: string }>>> =
  Object.freeze({
    'us-greenback': PROVISIONAL_RENDER_BANKNOTE_THEME_US_GREENBACK,
    'gold-foil': PROVISIONAL_RENDER_BANKNOTE_THEME_GOLD_FOIL,
    'euro-violet': PROVISIONAL_RENDER_BANKNOTE_THEME_EURO_VIOLET,
  });

/** Resolve a CurrencyVisual's banknoteTheme to a per-tier colour triplet. */
function resolveBanknoteTheme(theme: string): Readonly<{ tier0: string; tier1: string; tier2: string }> {
  return BANKNOTE_THEME_MAP[theme] ?? PROVISIONAL_RENDER_BANKNOTE_THEME_FALLBACK;
}

/** Pick the leaf size (half-extent, px) for a given tier. */
function leafSizeForTier(tier: number): number {
  switch (tier) {
    case 0:
      return PROVISIONAL_RENDER_LEAF_TIER0_SIZE_PX;
    case 1:
      return PROVISIONAL_RENDER_LEAF_TIER1_SIZE_PX;
    case 2:
      return PROVISIONAL_RENDER_LEAF_TIER2_SIZE_PX;
    default:
      return PROVISIONAL_RENDER_LEAF_TIER0_SIZE_PX;
  }
}

// ============================================================================
// Seasonal helpers.
// ============================================================================
// (The seasonal canopy-DENSITY multiplier that used to live here was removed:
// it double-counted the seasonal drop the sim already applies to currentLeaves
// — leafCount is now the authoritative visible+clickable count. Winter-bare is
// the one seasonal state that still forces 0 leaves, handled inline in
// _renderLeaves. Evergreens (P6+) never hit 'winter-bare'.)

/** Foliage base colour for a seasonal appearance (used for leaf tinting). */
function seasonalFoliageColor(seasonal: SeasonalAppearance): string {
  switch (seasonal) {
    case 'spring-buds':
      return PROVISIONAL_RENDER_FOLIAGE_SPRING_COLOR;
    case 'summer-green':
      return PROVISIONAL_RENDER_FOLIAGE_SUMMER_COLOR;
    case 'autumn-color':
      return PROVISIONAL_RENDER_FOLIAGE_AUTUMN_COLOR;
    case 'winter-bare':
      return PROVISIONAL_RENDER_FOLIAGE_WINTER_COLOR;
  }
}

// ============================================================================
// Particle pool factory.
// ============================================================================

/** Allocate a particle pool of `n` inactive particles. */
function makePool(n: number): Particle[] {
  const pool: Particle[] = [];
  for (let i = 0; i < n; i++) {
    pool.push({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 1,
      active: false,
      rotation: 0,
      rotationSpeed: 0,
      tier: 0,
      phaseOffset: 0,
    });
  }
  return pool;
}

/** Find the first inactive slot in a pool, or null if all are busy. */
function findInactiveSlot(pool: Particle[]): Particle | null {
  for (let i = 0; i < pool.length; i++) {
    if (!pool[i]!.active) return pool[i]!;
  }
  return null;
}

// ============================================================================
// CanvasTreeRenderer — the main P4b implementation.
// ============================================================================

/**
 * Canvas TreeRenderer implementation (P4b — TDD §15.3, GDD §13.4).
 *
 * Renders a procedural tree + environment to a 2D canvas context. See the
 * file header for the full architecture writeup.
 *
 * Lifecycle:
 *   - constructor: acquires the 2D context, allocates particle pools.
 *   - render: reads TreeRenderData + EnvironmentRenderData, draws one frame.
 *   - resize: updates canvas dimensions, invalidates the layout cache.
 *   - dispose: clears the cache + pools; further renders are no-ops.
 *
 * Mutability contract (rule 6): render() does NOT mutate `tree` or `env`.
 * The renderer holds internal mutable state (layout cache, particle pools,
 * time accumulator) — but never writes back to the inputs.
 */
export class CanvasTreeRenderer implements TreeRenderer {
  public readonly targetKind: 'canvas' = PROVISIONAL_RENDER_CANVAS_TARGET_KIND;

  private readonly _canvas: CanvasLike;
  private readonly _ctx: CanvasRenderingContext2D | null;
  private _width: number;
  private _height: number;
  private _disposed = false;
  private _currency: CurrencyVisual;
  // W92 — environment skin driving sky-palette overrides + backdrop silhouette.
  // Defaults to Classic (no overrides); swapped via setEnvironmentSkin().
  private _environmentSkin: EnvironmentSkin;

  // Cached structure — recomputed only when the structural signature changes.
  private _cachedStructure: TreeLayout | null = null;

  // Cached count of leaves actually drawn in the last _renderLeaves pass.
  // Reflects canopyFactor × density × conditionFactor rounding — the set of
  // slots the player can click. Reset to 0 when the structure is invalidated
  // (resize) or the renderer is disposed. Read by hitTestLeaf().
  private _cachedActiveLeafCount = 0;

  // Particle pools — pre-allocated, reused across frames (no per-frame alloc).
  private readonly _rainPool: Particle[];
  private readonly _snowPool: Particle[];
  private readonly _leafPool: Particle[];

  // Animation time accumulator (ms). Advanced by frameTimeMs each render.
  private _timeAccumMs = 0;

  // Track last weather condition to spin particle pools up/down cleanly.
  private _lastWeatherCondition: string | null = null;

  constructor(options: CanvasTreeRendererOptions) {
    this._canvas = options.canvas;
    this._ctx = this._canvas.getContext('2d');

    // Initial viewport: explicit option > canvas.width > default.
    this._width =
      options.width ??
      (this._canvas.width > 0 ? this._canvas.width : PROVISIONAL_RENDER_CANVAS_DEFAULT_WIDTH_PX);
    this._height =
      options.height ??
      (this._canvas.height > 0 ? this._canvas.height : PROVISIONAL_RENDER_CANVAS_DEFAULT_HEIGHT_PX);

    // Sync the canvas backing store to our viewport if it's still zero.
    if (this._canvas.width === 0) this._canvas.width = this._width;
    if (this._canvas.height === 0) this._canvas.height = this._height;

    this._currency = options.currency ?? getDefaultCurrencyVisual();
    this._environmentSkin = options.environmentSkin ?? getDefaultEnvironmentSkin();

    this._rainPool = makePool(PROVISIONAL_RENDER_RAIN_PARTICLE_POOL_SIZE);
    this._snowPool = makePool(PROVISIONAL_RENDER_SNOW_PARTICLE_POOL_SIZE);
    this._leafPool = makePool(PROVISIONAL_RENDER_FALLING_LEAF_POOL_SIZE);
  }

  // -------------------------------------------------------------------------
  // TreeRenderer interface.
  // -------------------------------------------------------------------------

  render(tree: TreeRenderData, env: EnvironmentRenderData, frameTimeMs: number): void {
    if (this._disposed) return;
    if (!this._ctx) return; // No 2D context — silent no-op (TDD §15.3: render never throws).
    if (!Number.isFinite(frameTimeMs) || frameTimeMs < 0) return; // Defensive.

    const ctx = this._ctx;
    this._timeAccumMs += frameTimeMs;

    // Update cached structure if signature changed.
    const sig = treeStructureSignature(tree, this._width, this._height);
    if (!this._cachedStructure || this._cachedStructure.signature !== sig) {
      this._cachedStructure = this._buildStructure(tree, sig);
    }
    const struct = this._cachedStructure;

    // 1. Environment: sky (gradient + sun + clouds) + ground. Drawn first so
    //    the tree sits on top. The sun is painted inside _renderSky between
    //    the gradient + the cloud overlay so clouds correctly occlude it.
    this._renderSky(ctx, env);
    // 1b. Smokestacks (Q5.2) — back-layer industrial silhouette drawn over the
    //    sky but behind the ground + tree. Scales with pollutionLevel: absent
    //    at low pollution, grows to a full skyline at max pollution.
    this._renderSmokestacks(ctx, env);
    this._renderGround(ctx, env);

    // 2. Tree: branches, leaves, damage markers.
    this._renderTree(ctx, tree, struct, env);

    // 3. Weather particles (rain / snow) — drawn on top of the tree.
    this._renderWeatherParticles(ctx, env, frameTimeMs);

    // 4. Pollution haze — semi-transparent overlay.
    this._renderPollutionHaze(ctx, env);

    // 5. Day/night lighting overlay — multiplies the scene by brightness.
    this._renderLightingOverlay(ctx, env);

    this._lastWeatherCondition = env.weatherCondition;
  }

  resize(width: number, height: number): void {
    if (this._disposed) return;
    if (!Number.isFinite(width) || !Number.isFinite(height)) return;
    if (width < 0 || height < 0) return; // Defensive — ignore negative sizes.
    this._width = Math.round(width);
    this._height = Math.round(height);
    this._canvas.width = this._width;
    this._canvas.height = this._height;
    // Layout depends on canvas size — invalidate the cache + the active-leaf
    // count (a stale count would let hitTestLeaf test slots that no longer
    // exist after the rebuild).
    this._cachedStructure = null;
    this._cachedActiveLeafCount = 0;
  }

  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    this._cachedStructure = null;
    this._cachedActiveLeafCount = 0;
    // Pools are plain-object arrays — drop references so GC can reclaim them.
    this._rainPool.length = 0;
    this._snowPool.length = 0;
    this._leafPool.length = 0;
  }

  // -------------------------------------------------------------------------
  // Inspection helpers (NOT part of TreeRenderer — for tests + P4d debugging).
  // -------------------------------------------------------------------------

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
  /** The CurrencyVisual currently driving money-leaf cosmetics. */
  get currency(): CurrencyVisual {
    return this._currency;
  }
  /** The EnvironmentSkin currently driving sky palette + backdrop (W92). */
  get environmentSkin(): EnvironmentSkin {
    return this._environmentSkin;
  }
  /** The cached structure signature, or null if no render has occurred. */
  get cachedSignature(): string | null {
    return this._cachedStructure?.signature ?? null;
  }
  /** Number of branch segments in the cached layout (0 if no render yet). */
  get cachedBranchCount(): number {
    return this._cachedStructure?.branches.length ?? 0;
  }
  /** Number of leaf slots in the cached layout (0 if no render yet). */
  get cachedLeafSlotCount(): number {
    return this._cachedStructure?.leafSlots.length ?? 0;
  }
  /**
   * Number of leaves actually drawn (and thus hit-testable) in the last render
   * pass — the first `cachedActiveLeafCount` slots of the cached layout. Equals
   * `min(cachedLeafSlotCount, tree.leafCount)` for a non-winter-bare living
   * tree, or 0 for a stump / winter-bare canopy / leafCount 0. Exposed so the
   * React layer can report the clickable-leaf count (a11y: "20 leaves on the
   * tree, all selectable") + so tests can assert the visible == stated count.
   */
  get cachedActiveLeafCount(): number {
    return this._cachedActiveLeafCount;
  }
  /** True if the cached layout is a stump (dead tree). */
  get cachedIsStump(): boolean {
    return this._cachedStructure?.stump ?? false;
  }
  /**
   * Hit-test a pointer position against the drawn canopy (P4d-leaf-targeting /
   * GDD §5.4). Returns the first leaf slot whose hit radius contains the
   * point, or null if the point missed every drawn leaf (trunk / sky / ground
   * / winter-bare canopy).
   *
   * Coordinates are in canvas backing-store pixels (the slot layout's space),
   * NOT CSS pixels — the caller (TreeView) translates DOM click coords to
   * backing-store coords before calling.
   *
   * The hit radius is each slot's draw size (leafSizeForTier × sizeJitter)
   * plus PROVISIONAL_RENDER_LEAF_HIT_TOLERANCE_PX so small (3-6px) leaves are
   * realistically clickable. The per-frame sway offset (±1.5px) is ignored —
   * the tolerance absorbs it.
   *
   * Tests only the first `_cachedActiveLeafCount` slots (exactly the set drawn
   * by _renderLeaves). Returns null if no render has occurred yet, the tree is
   * a stump, or the canopy is bare (activeCount 0).
   */
  hitTestLeaf(x: number, y: number): LeafHit | null {
    if (this._disposed) return null;
    const struct = this._cachedStructure;
    if (!struct || struct.stump) return null;
    const activeCount = this._cachedActiveLeafCount;
    if (activeCount <= 0) return null;
    const slots = struct.leafSlots;
    const tolerance = PROVISIONAL_RENDER_LEAF_HIT_TOLERANCE_PX;
    for (let i = 0; i < activeCount; i++) {
      const slot = slots[i];
      if (!slot) break;
      const dx = x - slot.x;
      const dy = y - slot.y;
      const size = leafSizeForTier(slot.tier) * slot.sizeJitter;
      const radius = size + tolerance;
      // Squared distance vs squared radius — avoids a sqrt per slot.
      if (dx * dx + dy * dy < radius * radius) {
        return { slotIndex: i, tier: slot.tier };
      }
    }
    return null;
  }
  /**
   * Replace the CurrencyVisual. Useful for P4d's currency-picker UI — the
   * player can swap cosmetics at runtime without re-creating the renderer.
   * Cosmetic selection MUST NOT modify the underlying monetary value
   * (TDD §15.4) — this method only changes how the renderer paints leaves.
   */
  setCurrency(c: CurrencyVisual): void {
    if (this._disposed) return;
    this._currency = c;
  }
  /**
   * Replace the EnvironmentSkin (W92). Useful for the cosmetics panel — the
   * player can swap sky palette + backdrop at runtime without re-creating the
   * renderer. The next render repaints with the new skin's overrides + backdrop.
   * Cosmetic-only — MUST NOT modify any simulation value (DR-3 / rule 6).
   */
  setEnvironmentSkin(skin: EnvironmentSkin): void {
    if (this._disposed) return;
    this._environmentSkin = skin;
  }

  // -------------------------------------------------------------------------
  // Layout — build / cache the procedural tree structure.
  // -------------------------------------------------------------------------

  /**
   * Build (or rebuild) the cached procedural structure for `tree`. Delegates to
   * the shared `buildTreeLayout` (tree-layout.ts) so Canvas / SVG / WebGL all
   * paint the same geometry. Deterministic: seeded from `signature` so the
   * same tree always produces the same layout.
   */
  private _buildStructure(tree: TreeRenderData, signature: string): TreeLayout {
    return buildTreeLayout(tree, this._width, this._height, signature);
  }

  // -------------------------------------------------------------------------
  // Sky rendering — gradient by timeOfDay (TDD §15.2, GDD §4.1).
  // -------------------------------------------------------------------------

  private _renderSky(ctx: CanvasRenderingContext2D, env: EnvironmentRenderData): void {
    const tod = env.timeOfDay;
    // Per-phase sky colours: the environment skin (W92) may override each
    // anchor's top/bottom hex; omitted fields fall back to the renderer default
    // (`PROVISIONAL_RENDER_SKY_*`). A skin that only warms dawn+dusk leaves the
    // day + night anchors at the classic values, so the default day/night cycle
    // is intact where the skin doesn't speak.
    const skin = this._environmentSkin;
    const skyTop = (p: SkyPhase) => skinSkyColor(skin, p, 'top');
    const skyBottom = (p: SkyPhase) => skinSkyColor(skin, p, 'bottom');
    // Pick the two anchor phases to interpolate between.
    // Anchor order (wrapping): NIGHT(0) → DAWN(0.25) → DAY(0.5) → DUSK(0.75) → NIGHT(1.0)
    const phases: ReadonlyArray<{ tod: number; top: string; bottom: string }> = [
      { tod: PROVISIONAL_RENDER_DAY_PHASE_NIGHT_TOD, top: skyTop('night') ?? PROVISIONAL_RENDER_SKY_NIGHT_TOP, bottom: skyBottom('night') ?? PROVISIONAL_RENDER_SKY_NIGHT_BOTTOM },
      { tod: PROVISIONAL_RENDER_DAY_PHASE_DAWN_TOD, top: skyTop('dawn') ?? PROVISIONAL_RENDER_SKY_DAWN_TOP, bottom: skyBottom('dawn') ?? PROVISIONAL_RENDER_SKY_DAWN_BOTTOM },
      { tod: PROVISIONAL_RENDER_DAY_PHASE_DAY_TOD, top: skyTop('day') ?? PROVISIONAL_RENDER_SKY_DAY_TOP, bottom: skyBottom('day') ?? PROVISIONAL_RENDER_SKY_DAY_BOTTOM },
      { tod: PROVISIONAL_RENDER_DAY_PHASE_DUSK_TOD, top: skyTop('dusk') ?? PROVISIONAL_RENDER_SKY_DUSK_TOP, bottom: skyBottom('dusk') ?? PROVISIONAL_RENDER_SKY_DUSK_BOTTOM },
      // Wrap: dusk → next-night.
      { tod: 1.0, top: skyTop('night') ?? PROVISIONAL_RENDER_SKY_NIGHT_TOP, bottom: skyBottom('night') ?? PROVISIONAL_RENDER_SKY_NIGHT_BOTTOM },
    ];
    // Find the segment tod falls into.
    let a = phases[0]!;
    let b = phases[phases.length - 1]!;
    for (let i = 0; i < phases.length - 1; i++) {
      const p0 = phases[i]!;
      const p1 = phases[i + 1]!;
      if (tod >= p0.tod && tod <= p1.tod) {
        a = p0;
        b = p1;
        break;
      }
    }
    const span = b.tod - a.tod || 1;
    const t = Math.min(1, Math.max(0, (tod - a.tod) / span));
    const top = lerpHex(a.top, b.top, t);
    const bottom = lerpHex(a.bottom, b.bottom, t);

    const grad = ctx.createLinearGradient(0, 0, 0, this._height);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this._width, this._height);
    ctx.restore();

    // Backdrop silhouette (W92) — biome backdrop painted over the sky gradient
    // but under the sun + clouds: distant mountains/dunes along the horizon, or
    // a faint aurora in the upper sky. Drawn before the sun so the sun (when
    // present at dawn/dusk) sits in front of the horizon silhouette.
    this._renderBackdrop(ctx, env);

    // Sun disk (Q5.2) — painted over the sky gradient + backdrop but under the
    // cloud overlay so clouds occlude it. Arcs across the sky with timeOfDay
    // (rise at dawn, peak at noon, set at dusk, absent at night) + dims/reddens
    // with pollutionLevel.
    this._renderSun(ctx, env);

    // Cloud overlay: alpha by weatherIntensity for cloudy / rainy / stormy.
    if (this._isCloudy(env.weatherCondition)) {
      const cloudAlpha = env.weatherIntensity * PROVISIONAL_RENDER_CLOUD_OPACITY_MAX;
      if (cloudAlpha > 0.001) {
        ctx.save();
        ctx.globalAlpha = cloudAlpha;
        ctx.fillStyle = PROVISIONAL_RENDER_CLOUD_COLOR;
        ctx.fillRect(0, 0, this._width, this._height * (1 - PROVISIONAL_RENDER_GROUND_HEIGHT_FRACTION));
        ctx.restore();
      }
    }
  }

  /** True for weather conditions that produce a cloud overlay. */
  private _isCloudy(condition: EnvironmentRenderData['weatherCondition']): boolean {
    return (
      condition === 'cloudy' ||
      condition === 'rain' ||
      condition === 'heavy-rain' ||
      condition === 'severe-storm'
    );
  }

  // -------------------------------------------------------------------------
  // Backdrop silhouette (W92 — biome backdrops, Q4.1).
  //
  // Drawn inside _renderSky between the gradient + the sun, so it sits over the
  // sky but behind the sun + clouds + (further) the smokestacks / ground / tree.
  // The kind comes from the active EnvironmentSkin (`this._environmentSkin`):
  //   - 'mountains' — layered triangular peaks along the horizon (alpine biome).
  //   - 'dunes'     — rolling sand curves along the horizon (arid biome).
  //   - 'aurora'    — translucent vertical light bands in the upper sky (polar
  //                   biome); brightens at night (brightness from the lighting
  //                   curve), fades by day so it doesn't clash with the blue sky.
  //   - 'none'      — no backdrop (Classic skin / default).
  // Deterministic geometry (no Math.random) so the silhouette is cache-stable
  // frame-to-frame; peaks/curves are a pure function of (width, height, index).
  // -------------------------------------------------------------------------

  private _renderBackdrop(ctx: CanvasRenderingContext2D, env: EnvironmentRenderData): void {
    const kind = this._environmentSkin.backdrop;
    if (kind === 'none') return;

    // Horizon = top of the ground band. Backdrop peaks/curves sit just above it.
    const horizonY = this._height * (1 - PROVISIONAL_RENDER_GROUND_HEIGHT_FRACTION);
    const w = this._width;

    if (kind === 'mountains') {
      this._renderMountainBackdrop(ctx, w, horizonY);
    } else if (kind === 'dunes') {
      this._renderDuneBackdrop(ctx, w, horizonY);
    } else if (kind === 'aurora') {
      this._renderAuroraBackdrop(ctx, env, w, horizonY);
    }
  }

  /** Layered triangular mountain peaks along the horizon (alpine biome). */
  private _renderMountainBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    horizonY: number,
  ): void {
    const tint = this._environmentSkin.backdropTint ?? '#6a7a8c';
    // Two layers: a back ridge (lighter, taller) + a front ridge (darker,
    // shorter) for depth. Peaks are evenly spaced with deterministic heights
    // (a pure function of index) so the silhouette is stable frame-to-frame.
    const layers: ReadonlyArray<{ peakCount: number; height: number; alpha: number }> = [
      { peakCount: 5, height: this._height * 0.22, alpha: 0.45 },
      { peakCount: 7, height: this._height * 0.14, alpha: 0.7 },
    ];
    for (const layer of layers) {
      ctx.save();
      ctx.globalAlpha = layer.alpha;
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      const step = w / layer.peakCount;
      for (let i = 0; i <= layer.peakCount; i++) {
        // Alternating peak/valley height — deterministic via a sine so no rng.
        const peakFactor = 0.55 + 0.45 * Math.sin(i * 1.7 + layer.peakCount);
        const px = i * step;
        const py = horizonY - layer.height * peakFactor;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /** Rolling sand-dune curves along the horizon (arid biome). */
  private _renderDuneBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    horizonY: number,
  ): void {
    const tint = this._environmentSkin.backdropTint ?? '#c9a76a';
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    // Smooth rolling dunes: a sum of two sines across the width, sampled at a
    // fixed resolution. Deterministic (no rng) → stable silhouette.
    const samples = 32;
    for (let i = 0; i <= samples; i++) {
      const x = (i / samples) * w;
      const y =
        horizonY -
        this._height * 0.07 * (0.5 + 0.5 * Math.sin((x / w) * Math.PI * 3)) -
        this._height * 0.04 * (0.5 + 0.5 * Math.sin((x / w) * Math.PI * 5 + 1.2));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, horizonY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * Translucent vertical aurora bands in the upper sky (polar biome).
   * Brightens at night (low brightness) + fades by day so it doesn't clash
   * with the daytime sky. Each band is a soft vertical gradient streak.
   */
  private _renderAuroraBackdrop(
    ctx: CanvasRenderingContext2D,
    env: EnvironmentRenderData,
    w: number,
    horizonY: number,
  ): void {
    // Day/night brightness (mirrors _brightnessForTimeOfDay): 1 at noon, ~0.7 at
    // night. Aurora visibility ramps up as the sky darkens — invisible by day,
    // vivid by night. nightAlpha is the peak opacity at full dark.
    const brightness = this._brightnessForTimeOfDay(env.timeOfDay);
    const nightAlpha = Math.max(0, 1 - brightness); // 0 by day, ~0.3 at midnight
    if (nightAlpha <= 0.01) return;
    const tint = this._environmentSkin.backdropTint ?? '#4dffa0';
    // 4 vertical bands spread across the upper sky (above the horizon), each a
    // soft left-right gradient streak. Deterministic positions (no rng).
    const bandCount = 4;
    const topY = this._height * 0.05;
    const bandHeight = horizonY - topY;
    for (let i = 0; i < bandCount; i++) {
      const cx = ((i + 0.5) / bandCount) * w;
      const bandW = w / bandCount;
      const grad = ctx.createLinearGradient(cx - bandW / 2, 0, cx + bandW / 2, 0);
      // Fade in/out horizontally so the band reads as a soft streak, not a bar.
      grad.addColorStop(0, this._withAlpha(tint, 0));
      grad.addColorStop(0.5, this._withAlpha(tint, nightAlpha * 0.5));
      grad.addColorStop(1, this._withAlpha(tint, 0));
      ctx.save();
      ctx.fillStyle = grad;
      // Slight vertical taper (taller in the centre) via a path.
      ctx.beginPath();
      ctx.moveTo(cx - bandW / 2, horizonY);
      ctx.quadraticCurveTo(cx, topY, cx + bandW / 2, horizonY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /** Convert a #rrggbb hex + 0..1 alpha into an `rgba(r,g,b,a)` string. */
  private _withAlpha(hex: string, alpha: number): string {
    const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
    if (!m) return `rgba(77,255,160,${alpha})`; // fallback to the aurora default
    const n = parseInt(m[1]!, 16);
    const r = (n >> 16) & 0xff;
    const g = (n >> 8) & 0xff;
    const b = n & 0xff;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  // -------------------------------------------------------------------------
  // Sun disk (Q5.2 — visible sustainability feedback).
  //
  // A celestial marker that arcs across the sky with `timeOfDay`: rises at
  // dawn (0.25), peaks at noon (0.5), sets at dusk (0.75), and is absent at
  // night (outside [0.25, 0.75]). The horizontal position sweeps linearly
  // left → right across the day window; the vertical position follows a
  // parabola so the sun is lowest (highest on screen, smallest y) at noon.
  //
  // Sustainability read: the sun's fill lerps clean pale-yellow → polluted
  // orange-red with `pollutionLevel`, and its opacity drops toward
  // SUN_POLLUTION_MIN_OPACITY — a smoggy atmosphere literally dims + reddens
  // the sun, mirroring real-world smog sunsets. This gives the player an
  // at-a-glance atmospheric-degradation signal alongside the haze overlay.
  // -------------------------------------------------------------------------

  private _renderSun(ctx: CanvasRenderingContext2D, env: EnvironmentRenderData): void {
    const tod = env.timeOfDay;
    // Day window: [DAWN, DUSK]. Outside this the sun is below the horizon —
    // draw nothing (the night sky + lighting overlay handle the dark scene).
    const dawn = PROVISIONAL_RENDER_DAY_PHASE_DAWN_TOD;
    const dusk = PROVISIONAL_RENDER_DAY_PHASE_DUSK_TOD;
    if (tod < dawn || tod > dusk) return;

    // Normalised day-progress ∈ [0, 1] across [dawn, dusk].
    const daySpan = dusk - dawn || 1;
    const progress = Math.min(1, Math.max(0, (tod - dawn) / daySpan));

    // Horizontal: sweep left (0) → right (1) across the canvas, with a small
    // margin so the sun disk enters/exits fully visible rather than clipping
    // at the canvas edge.
    const margin = PROVISIONAL_RENDER_SUN_RADIUS_PX + 4;
    const cx = margin + progress * (this._width - 2 * margin);

    // Vertical: parabola. At progress 0 (dawn) + 1 (dusk) the sun sits at the
    // horizon (groundTop); at progress 0.5 (noon) it sits at the apex (top of
    // sky). y = horizon - 4*rise*progress*(1-progress), peaking at progress 0.5.
    const groundTop = this._height * (1 - PROVISIONAL_RENDER_GROUND_HEIGHT_FRACTION);
    const apexY = this._height * PROVISIONAL_RENDER_SUN_APEX_Y_FRACTION;
    const rise = groundTop - apexY;
    const cy = groundTop - 4 * rise * progress * (1 - progress);

    // Pollution drives tint (clean → polluted) + opacity (1 → min).
    const pollution = Math.min(1, Math.max(0, env.pollutionLevel));
    const color = lerpHex(
      PROVISIONAL_RENDER_SUN_CLEAN_COLOR,
      PROVISIONAL_RENDER_SUN_POLLUTED_COLOR,
      pollution,
    );
    const opacity =
      1 - pollution * (1 - PROVISIONAL_RENDER_SUN_POLLUTION_MIN_OPACITY);

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, PROVISIONAL_RENDER_SUN_RADIUS_PX, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Smokestacks / industrial skyline (Q5.2 — visible sustainability feedback).
  //
  // A back-layer industrial silhouette drawn over the sky but behind the
  // ground + tree. The number of stacks, their height, and their opacity all
  // scale with `pollutionLevel`: a pristine sky (pollution below
  // SMOKESTACK_MIN_POLLUTION) shows a clean horizon; as pollution rises,
  // stacks emerge one by one, grow taller, and emit drifting smoke plumes.
  //
  // This is the most direct sustainability read in the scene — the player
  // sees their emissions literally build a smog-belching skyline behind
  // their tree. Plume positions are derived purely from `_timeAccumMs` +
  // stack/puff indices (no Math.random) so rendering stays deterministic +
  // test-stable.
  // -------------------------------------------------------------------------

  private _renderSmokestacks(ctx: CanvasRenderingContext2D, env: EnvironmentRenderData): void {
    const pollution = Math.min(1, Math.max(0, env.pollutionLevel));
    if (pollution < PROVISIONAL_RENDER_SMOKESTACK_MIN_POLLUTION) return;

    const groundTop = this._height * (1 - PROVISIONAL_RENDER_GROUND_HEIGHT_FRACTION);
    const maxStackHeight = this._height * PROVISIONAL_RENDER_SMOKESTACK_MAX_HEIGHT_FRACTION;

    // Stack count: scale pollution [MIN..1] → [1..MAX_COUNT]. At the threshold
    // exactly 1 stack shows; at full pollution all MAX_COUNT stacks are up.
    const pollutionRange = 1 - PROVISIONAL_RENDER_SMOKESTACK_MIN_POLLUTION;
    const effectivePollution = Math.min(
      1,
      Math.max(0, (pollution - PROVISIONAL_RENDER_SMOKESTACK_MIN_POLLUTION) / pollutionRange),
    );
    const stackCount = Math.max(
      1,
      Math.min(
        PROVISIONAL_RENDER_SMOKESTACK_MAX_COUNT,
        Math.ceil(effectivePollution * PROVISIONAL_RENDER_SMOKESTACK_MAX_COUNT),
      ),
    );

    // Each stack: a rectangular silhouette rooted at groundTop, height + width
    // scaled by pollution. Stacks are distributed across the canvas width,
    // flanking the tree (which sits near the horizontal centre). We avoid the
    // dead-centre band so stacks read as a distant skyline, not a wall.
    const opacity = effectivePollution * PROVISIONAL_RENDER_SMOKESTACK_MAX_OPACITY;
    const stackColor = PROVISIONAL_RENDER_SMOKESTACK_COLOR;

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = stackColor;

    // Layout: distribute `stackCount` stacks across the canvas, leaving a
    // centre gap (≈20% of width) so the tree trunk isn't obscured. Stacks are
    // split between the left + right bands (ceil to left, floor to right) and
    // evenly spaced within each band. x-centres are a pure function of
    // (stackCount, index) → stable frame-to-frame (no Math.random).
    const centreGap = this._width * 0.2;
    const bandWidth = (this._width - centreGap) / 2;
    const leftCount = Math.ceil(stackCount / 2);
    const rightCount = stackCount - leftCount;
    const stackCentres: number[] = [];
    for (let i = 0; i < leftCount; i++) {
      const frac = leftCount > 1 ? i / (leftCount - 1) : 0.5;
      stackCentres.push(frac * bandWidth);
    }
    for (let i = 0; i < rightCount; i++) {
      const frac = rightCount > 1 ? i / (rightCount - 1) : 0.5;
      stackCentres.push(this._width - bandWidth + frac * bandWidth);
    }

    const stackWidth = Math.max(8, this._width * 0.025);

    for (let s = 0; s < stackCentres.length; s++) {
      const cx = stackCentres[s]!;
      // Height scales with pollution (short stubs at low pollution → full
      // height at max). Add a small per-stack variation so the skyline isn't
      // uniform: deterministic via sin(s).
      const heightFactor = effectivePollution * (0.7 + 0.3 * (0.5 + 0.5 * Math.sin(s * 1.7)));
      const stackHeight = Math.max(4, heightFactor * maxStackHeight);
      const stackLeft = cx - stackWidth / 2;
      const stackTop = groundTop - stackHeight;

      // Stack body (rectangular silhouette).
      ctx.fillRect(stackLeft, stackTop, stackWidth, stackHeight);

      // Smoke plumes: PLUMES_PER_STACK puffs drifting upward from the stack
      // top, animated by _timeAccumMs. Each puff rises + drifts right, fading
      // as it ascends. Positions are purely a function of time + indices —
      // deterministic, no Math.random.
      const plumeRadius = PROVISIONAL_RENDER_SMOKESTACK_PLUME_RADIUS_PX;
      const plumeCount = PROVISIONAL_RENDER_SMOKESTACK_PLUMES_PER_STACK;
      // One full plume cycle every ~2.5s; puffs are staggered within the cycle.
      const cycleMs = 2500;
      for (let p = 0; p < plumeCount; p++) {
        const phase = ((this._timeAccumMs / cycleMs) + p / plumeCount) % 1;
        // Puff rises from stackTop upward; drift x by a fraction of stackHeight.
        const puffX = cx + phase * stackHeight * 0.4;
        const puffY = stackTop - phase * stackHeight * 0.9;
        // Puff grows + fades as it rises.
        const puffR = plumeRadius * (1 + phase * 0.8);
        const puffAlpha = (1 - phase) * 0.6 * effectivePollution;
        ctx.save();
        ctx.globalAlpha = puffAlpha;
        ctx.beginPath();
        ctx.arc(puffX, puffY, puffR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Ground rendering — soil colour + contamination tint (TDD §15.2, GDD §13.4).
  // -------------------------------------------------------------------------

  private _renderGround(ctx: CanvasRenderingContext2D, env: EnvironmentRenderData): void {
    const groundTop = this._height * (1 - PROVISIONAL_RENDER_GROUND_HEIGHT_FRACTION);
    const soilCondition = Math.min(1, Math.max(0, env.soilCondition));
    const soilColor = lerpHex(
      PROVISIONAL_RENDER_SOIL_DEGRADED_COLOR,
      PROVISIONAL_RENDER_SOIL_HEALTHY_COLOR,
      soilCondition,
    );

    ctx.save();
    ctx.fillStyle = soilColor;
    ctx.fillRect(0, groundTop, this._width, this._height - groundTop);

    // Grass strip at the soil/air boundary (subtle).
    ctx.fillStyle = PROVISIONAL_RENDER_GRASS_COLOR;
    ctx.globalAlpha = 0.35 + soilCondition * 0.4;
    ctx.fillRect(0, groundTop, this._width, 3);
    ctx.globalAlpha = 1;

    // Contamination tint (rusty red-brown) blended over the soil.
    const contamination = Math.min(1, Math.max(0, env.soilContamination));
    if (contamination > 0.001) {
      ctx.globalAlpha = contamination * 0.6;
      ctx.fillStyle = PROVISIONAL_RENDER_SOIL_CONTAMINATION_TINT;
      ctx.fillRect(0, groundTop, this._width, this._height - groundTop);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Tree rendering — branches, leaves, damage markers (TDD §15.3, GDD §13.4).
  // -------------------------------------------------------------------------

  private _renderTree(
    ctx: CanvasRenderingContext2D,
    tree: TreeRenderData,
    struct: TreeLayout,
    env: EnvironmentRenderData,
  ): void {
    // Wind sway: sinusoidal, scaled by branch depth (tips sway more).
    const swayAmplitude =
      PROVISIONAL_RENDER_WIND_SWAY_AMPLITUDE_PX *
      (tree.branchDevelopment / 100) *
      // Stormy weather amplifies sway; still air dampens it.
      (env.weatherCondition === 'wind' || env.weatherCondition === 'severe-storm' ? 1.6 : 1.0);
    const swayPhase = this._timeAccumMs * 0.001 * PROVISIONAL_RENDER_WIND_SWAY_FREQUENCY_HZ * Math.PI * 2;

    // ----- Branches -----
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const seg of struct.branches) {
      // Sway offset scales with depth (0 at trunk base, max at tips).
      const depthFactor = seg.depth / Math.max(1, PROVISIONAL_RENDER_MAX_BRANCH_DEPTH);
      const swayX = Math.sin(swayPhase + seg.depth * 0.5) * swayAmplitude * depthFactor;
      // Stump segments don't sway.
      const offsetX = struct.stump ? 0 : swayX;
      ctx.lineWidth = seg.diameter;
      ctx.strokeStyle = struct.stump ? PROVISIONAL_RENDER_TRUNK_DEAD_COLOR : PROVISIONAL_RENDER_BRANCH_COLOR;
      // Trunk (depth 0) gets a slightly darker, thicker stroke.
      if (seg.depth === 0 && !struct.stump) {
        ctx.strokeStyle = PROVISIONAL_RENDER_TRUNK_COLOR;
      }
      ctx.beginPath();
      ctx.moveTo(seg.x0, seg.y0);
      ctx.lineTo(seg.x1 + offsetX, seg.y1);
      ctx.stroke();
    }

    // ----- Palm fronds (W66) -----
    // Radiating stems from the trunk apex to each frond-tip leaf slot. Only
    // palms have fronds (struct.fronds is empty otherwise); drawn under the
    // leaves. Fronds sway at canopy amplitude (palms sway conspicuously in the
    // wind) — a single canopy-level sway applied to every frond tip.
    if (struct.fronds.length > 0) {
      const frondSwayX = struct.stump ? 0 : Math.sin(swayPhase + 1) * swayAmplitude;
      ctx.strokeStyle = PROVISIONAL_RENDER_FROND_COLOR;
      for (const f of struct.fronds) {
        ctx.lineWidth = f.diameter;
        ctx.beginPath();
        ctx.moveTo(f.x0, f.y0);
        ctx.lineTo(f.x1 + frondSwayX, f.y1);
        ctx.stroke();
      }
    }
    ctx.restore();

    // ----- Leaves -----
    // Skip for stumps (dead trees) and winter-bare deciduous.
    if (!struct.stump && tree.alive) {
      this._renderLeaves(ctx, tree, struct, swayPhase, env);
    }

    // ----- Damage markers (only for living trees with damage) -----
    if (!struct.stump && struct.damageMarkers.length > 0) {
      this._renderDamageMarkers(ctx, struct);
    }
  }

  private _renderLeaves(
    ctx: CanvasRenderingContext2D,
    tree: TreeRenderData,
    struct: TreeLayout,
    swayPhase: number,
    env: EnvironmentRenderData,
  ): void {
    const seasonal = tree.seasonalAppearance;

    // Winter-bare (deciduous dormancy): no foliage at all. The sim drops
    // currentLeaves to ~0 for winter-bare species anyway, so leafCount is
    // already ~0 — this guard is a safety net for inconsistent fixtures + keeps
    // the silhouette unambiguously bare. Evergreens never hit 'winter-bare'.
    if (seasonal === 'winter-bare') {
      this._cachedActiveLeafCount = 0;
      return;
    }

    // Active leaf count = tree.leafCount (one leaf = one banknote, GDD §13.4),
    // clamped to the pre-generated slot pool. The sim's currentLeaves already
    // reflects seasonalCondition + stress, so leafCount is the authoritative
    // count — the player sees exactly as many leaves as the sim says the tree
    // has, and every one is hit-testable. foliageDensity / canopyFactor /
    // conditionFactor no longer shrink the COUNT (they double-counted the
    // seasonal drop the sim already applied); stress is still communicated via
    // the yellowing tint below.
    const activeCount = Math.min(struct.leafSlots.length, Math.max(0, tree.leafCount));
    // Cache the active count so hitTestLeaf() can test exactly the slots that
    // are currently drawn (the first `activeCount` of the cached layout).
    // Updated every render pass — includes 0 (winter-bare / leafCount 0).
    this._cachedActiveLeafCount = activeCount;
    if (activeCount <= 0) return;

    // Resolve banknote theme + per-tier colours.
    const theme = resolveBanknoteTheme(this._currency.banknoteTheme);
    const tierColors: readonly string[] = [theme.tier0, theme.tier1, theme.tier2];
    const seasonalColor = seasonalFoliageColor(seasonal);

    // Stress tint: blend toward stressed tint when condition < STRESSED.
    // This yellows the leaves WITHOUT hiding them — the count stays leafCount;
    // the player still sees + can click every leaf, just discoloured.
    const condition = Math.min(1, Math.max(0, tree.foliageCondition));
    const stressT = condition < PROVISIONAL_RENDER_FOLIAGE_HEALTHY_THRESHOLD
      ? 1 - condition / Math.max(0.01, PROVISIONAL_RENDER_FOLIAGE_HEALTHY_THRESHOLD)
      : 0;
    const stressTint = PROVISIONAL_RENDER_FOLIAGE_STRESSED_TINT;

    ctx.save();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = PROVISIONAL_RENDER_LEAF_OUTLINE_WIDTH_PX;

    // Deterministic iteration order over the cached slots — same frame-to-frame.
    for (let i = 0; i < activeCount; i++) {
      const slot = struct.leafSlots[i];
      if (!slot) break;

      // Per-slot sway: small sinusoidal offset.
      const swayX = Math.sin(swayPhase + slot.phaseOffset) * 1.5;
      const swayY = Math.cos(swayPhase * 0.7 + slot.phaseOffset) * 1.0;

      // Banknote-tier colour, blended with seasonal foliage colour.
      const baseColor = tierColors[slot.tier] ?? tierColors[0]!;
      const blended = lerpHex(baseColor, seasonalColor, 0.35);
      // Apply stress tint (yellowing) when condition drops.
      const finalColor = stressT > 0 ? lerpHex(blended, stressTint, stressT * 0.4) : blended;

      const size = leafSizeForTier(slot.tier) * slot.sizeJitter;

      ctx.fillStyle = finalColor;
      ctx.save();
      ctx.translate(slot.x + swayX, slot.y + swayY);
      ctx.rotate(slot.phaseOffset + swayPhase * 0.1);
      // Draw an ellipse — the banknote/leaf shape.
      ctx.beginPath();
      ctx.ellipse(0, 0, size, size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Subtle outline so individual leaves read against the canopy.
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // ----- Falling leaves (autumn only) -----
    // Spawn falling-leaf particles from the canopy for the autumn-color state.
    if (seasonal === 'autumn-color' && env.weatherCondition !== 'frost') {
      this._updateFallingLeaves(ctx, struct, swayPhase);
    } else {
      // Decay any existing falling leaves so they finish their fall.
      this._decayFallingLeaves(ctx);
    }
  }

  // -------------------------------------------------------------------------
  // Damage markers — small dark-red circles on the trunk (GDD §13.4 physical damage).
  // -------------------------------------------------------------------------

  private _renderDamageMarkers(ctx: CanvasRenderingContext2D, struct: TreeLayout): void {
    ctx.save();
    for (const m of struct.damageMarkers) {
      const radius =
        PROVISIONAL_RENDER_DAMAGE_MARKER_RADIUS_PX * (0.5 + 0.5 * m.severity);
      ctx.fillStyle = PROVISIONAL_RENDER_DAMAGE_MARKER_COLOR;
      ctx.globalAlpha = 0.5 + 0.5 * m.severity;
      ctx.beginPath();
      ctx.arc(m.x, m.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Weather particle overlays — rain + snow (TDD §15.3 weather effects).
  // -------------------------------------------------------------------------

  private _renderWeatherParticles(
    ctx: CanvasRenderingContext2D,
    env: EnvironmentRenderData,
    frameTimeMs: number,
  ): void {
    const intensity = Math.min(1, Math.max(0, env.weatherIntensity));
    if (intensity <= 0) {
      // No weather — decay any active particles.
      this._decayAllParticles(frameTimeMs);
      return;
    }

    const condition = env.weatherCondition;
    if (condition === 'rain' || condition === 'heavy-rain' || condition === 'severe-storm') {
      this._updateRain(ctx, intensity, frameTimeMs);
    } else {
      // Not raining — decay rain particles.
      this._decayPool(this._rainPool, frameTimeMs);
    }

    if (condition === 'frost' || (condition === 'severe-storm' && env.season === 'winter')) {
      this._updateSnow(ctx, intensity, frameTimeMs);
    } else {
      this._decayPool(this._snowPool, frameTimeMs);
    }
  }

  /** Update + draw rain particles. Spawn from inactive slots up to a target count. */
  private _updateRain(ctx: CanvasRenderingContext2D, intensity: number, frameTimeMs: number): void {
    const targetActive = Math.round(this._rainPool.length * intensity * 0.6);
    let activeCount = 0;
    for (const p of this._rainPool) {
      if (p.active) activeCount++;
    }
    // Spawn new particles if below target.
    while (activeCount < targetActive) {
      const slot = findInactiveSlot(this._rainPool);
      if (!slot) break;
      slot.active = true;
      // Init position uses Math.random (per spec) — non-deterministic but cosmetic.
      slot.x = Math.random() * this._width;
      slot.y = Math.random() * this._height * 0.5;
      slot.vx = 0.5; // slight horizontal drift
      slot.vy = 4 + Math.random() * 3; // 4-7 px/frame
      slot.size = 1 + Math.random() * 1.5;
      activeCount++;
    }

    ctx.save();
    ctx.strokeStyle = '#a0c0e0';
    ctx.lineWidth = 1;
    for (const p of this._rainPool) {
      if (!p.active) continue;
      p.x += p.vx * (frameTimeMs / 16);
      p.y += p.vy * (frameTimeMs / 16);
      // Recycle when off-screen.
      if (p.y > this._height) {
        p.active = false;
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2);
      ctx.globalAlpha = PROVISIONAL_RENDER_RAIN_OPACITY_MAX * intensity;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /** Update + draw snow particles. */
  private _updateSnow(ctx: CanvasRenderingContext2D, intensity: number, frameTimeMs: number): void {
    const targetActive = Math.round(this._snowPool.length * intensity * 0.5);
    let activeCount = 0;
    for (const p of this._snowPool) {
      if (p.active) activeCount++;
    }
    while (activeCount < targetActive) {
      const slot = findInactiveSlot(this._snowPool);
      if (!slot) break;
      slot.active = true;
      slot.x = Math.random() * this._width;
      slot.y = Math.random() * this._height * 0.3;
      slot.vx = (Math.random() - 0.5) * 0.6;
      slot.vy = 0.6 + Math.random() * 0.8;
      slot.size = 1.5 + Math.random() * 1.5;
      slot.phaseOffset = Math.random() * Math.PI * 2;
      activeCount++;
    }

    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (const p of this._snowPool) {
      if (!p.active) continue;
      p.x += p.vx * (frameTimeMs / 16);
      p.y += p.vy * (frameTimeMs / 16);
      // Lateral drift (sine wave).
      p.x += Math.sin((p.y + p.phaseOffset) * 0.05) * 0.3;
      if (p.y > this._height) {
        p.active = false;
        continue;
      }
      ctx.globalAlpha = PROVISIONAL_RENDER_SNOW_OPACITY_MAX * intensity;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /** Update + draw falling leaves (autumn only). */
  private _updateFallingLeaves(
    ctx: CanvasRenderingContext2D,
    struct: TreeLayout,
    swayPhase: number,
  ): void {
    // Spawn one new leaf every few frames from a random canopy slot.
    // Use a low spawn rate (one per ~6 frames) so the canopy doesn't drain.
    const spawn = this._timeAccumMs % 100 < 16; // roughly 1/6 frames at 60fps
    if (spawn && struct.leafSlots.length > 0) {
      const slot = findInactiveSlot(this._leafPool);
      if (slot) {
        const idx = Math.floor(Math.random() * struct.leafSlots.length);
        const sourceSlot = struct.leafSlots[idx]!;
        slot.active = true;
        slot.x = sourceSlot.x;
        slot.y = sourceSlot.y;
        slot.vx = (Math.random() - 0.5) * 0.8;
        slot.vy = 0.3 + Math.random() * 0.6;
        slot.size = leafSizeForTier(sourceSlot.tier) * sourceSlot.sizeJitter;
        slot.rotation = Math.random() * Math.PI * 2;
        slot.rotationSpeed = (Math.random() - 0.5) * 0.005;
        slot.tier = sourceSlot.tier;
        slot.maxLife = 8000 + Math.random() * 4000; // 8-12 seconds
        slot.life = slot.maxLife;
      }
    }

    const theme = resolveBanknoteTheme(this._currency.banknoteTheme);
    const tierColors: readonly string[] = [theme.tier0, theme.tier1, theme.tier2];
    const autumnTint = PROVISIONAL_RENDER_FOLIAGE_AUTUMN_COLOR;

    ctx.save();
    for (const p of this._leafPool) {
      if (!p.active) continue;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotationSpeed * 16;
      p.life -= 16;
      if (p.life <= 0 || p.y > this._height) {
        p.active = false;
        continue;
      }
      const baseColor = tierColors[p.tier] ?? tierColors[0]!;
      const color = lerpHex(baseColor, autumnTint, 0.6);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = color;
      ctx.globalAlpha = Math.min(1, p.life / 1000);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Silence unused-variable warning for swayPhase — kept on signature so
    // future per-leaf sway can reuse the canopy's sway timing.
    void swayPhase;
  }

  /** Decay (fade out) falling leaves without spawning new ones. */
  private _decayFallingLeaves(ctx: CanvasRenderingContext2D): void {
    if (!this._leafPool.some((p) => p.active)) return;
    const theme = resolveBanknoteTheme(this._currency.banknoteTheme);
    const tierColors: readonly string[] = [theme.tier0, theme.tier1, theme.tier2];
    ctx.save();
    for (const p of this._leafPool) {
      if (!p.active) continue;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotationSpeed * 16;
      p.life -= 16;
      if (p.life <= 0 || p.y > this._height) {
        p.active = false;
        continue;
      }
      const baseColor = tierColors[p.tier] ?? tierColors[0]!;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = baseColor;
      ctx.globalAlpha = Math.min(1, p.life / 1000);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /** Decay all particle pools (no new spawns). Used when intensity = 0. */
  private _decayAllParticles(frameTimeMs: number): void {
    this._decayPool(this._rainPool, frameTimeMs);
    this._decayPool(this._snowPool, frameTimeMs);
    // Falling leaves decay on their own (life-based).
    // Re-render them via _decayFallingLeaves if any are still active — but
    // we can't draw here because we'd need the ctx. Skip: the next autumn
    // frame will redraw them. In non-autumn states they'll be drained
    // naturally over their lifetime.
  }

  /** Drain a particle pool: advance positions, recycle off-screen ones, no spawns. */
  private _decayPool(pool: Particle[], _frameTimeMs: number): void {
    for (const p of pool) {
      if (!p.active) continue;
      p.x += p.vx;
      p.y += p.vy;
      if (p.y > this._height || p.x < -10 || p.x > this._width + 10) {
        p.active = false;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Pollution haze overlay (TDD §15.2, GDD §13.4 pollution).
  // -------------------------------------------------------------------------

  private _renderPollutionHaze(ctx: CanvasRenderingContext2D, env: EnvironmentRenderData): void {
    const pollution = Math.min(1, Math.max(0, env.pollutionLevel));
    if (pollution <= 0.001) return;
    const alpha = pollution * PROVISIONAL_RENDER_POLLUTION_HAZE_MAX_OPACITY;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#a09060'; // warm haze tint
    ctx.fillRect(0, 0, this._width, this._height);
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Day/night lighting overlay (TDD §15.2, GDD §4.1).
  // -------------------------------------------------------------------------

  private _renderLightingOverlay(ctx: CanvasRenderingContext2D, env: EnvironmentRenderData): void {
    const brightness = this._brightnessForTimeOfDay(env.timeOfDay);
    // Darken the scene by (1 - brightness) using a multiply-equivalent overlay.
    const dimAlpha = 1 - brightness;
    if (dimAlpha <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = dimAlpha;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, this._width, this._height);
    ctx.restore();
  }

  /**
   * Compute the scene brightness multiplier for a timeOfDay ∈ [0, 1).
   * Interpolates across the four phase anchors: night → dawn → day → dusk → night.
   */
  private _brightnessForTimeOfDay(tod: number): number {
    // Anchor table: (tod, brightness).
    const anchors: ReadonlyArray<{ tod: number; brightness: number }> = [
      { tod: PROVISIONAL_RENDER_DAY_PHASE_NIGHT_TOD, brightness: PROVISIONAL_RENDER_NIGHT_LIGHT_LEVEL },
      { tod: PROVISIONAL_RENDER_DAY_PHASE_DAWN_TOD, brightness: PROVISIONAL_RENDER_DAWN_DUSK_LIGHT_LEVEL },
      { tod: PROVISIONAL_RENDER_DAY_PHASE_DAY_TOD, brightness: PROVISIONAL_RENDER_DAY_LIGHT_LEVEL },
      { tod: PROVISIONAL_RENDER_DAY_PHASE_DUSK_TOD, brightness: PROVISIONAL_RENDER_DAWN_DUSK_LIGHT_LEVEL },
      { tod: 1.0, brightness: PROVISIONAL_RENDER_NIGHT_LIGHT_LEVEL },
    ];
    let a = anchors[0]!;
    let b = anchors[anchors.length - 1]!;
    for (let i = 0; i < anchors.length - 1; i++) {
      const p0 = anchors[i]!;
      const p1 = anchors[i + 1]!;
      if (tod >= p0.tod && tod <= p1.tod) {
        a = p0;
        b = p1;
        break;
      }
    }
    const span = b.tod - a.tod || 1;
    const t = Math.min(1, Math.max(0, (tod - a.tod) / span));
    return a.brightness + (b.brightness - a.brightness) * t;
  }
}

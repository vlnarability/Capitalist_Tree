/**
 * P4b unit tests — CanvasTreeRenderer (TDD §15.3, GDD §13.4).
 *
 * Covers:
 *   - Interface conformance: CanvasTreeRenderer satisfies TreeRenderer; the
 *     factory returns it for `kind: 'canvas'` instead of throwing P4b.
 *   - No-throw rendering for representative tree + environment states
 *     (sapling, mature, dead, defoliated, damaged; all four seasons; all
 *     weather conditions; day/dawn/night; pollution; contamination).
 *   - resize() updates dimensions + invalidates the cached structure.
 *   - dispose() is idempotent; subsequent render/resize are no-ops.
 *   - Mock canvas context snapshots: render a known state and assert the
 *     recorded canvas calls include sky fillRect + branch strokes + leaf
 *     ellipses + (for damaged trees) damage-marker arcs. Deterministic
 *     tree structure → stable call counts across renders.
 *   - Determinism: the same TreeRenderData yields the same cached signature
 *     + branch count + leaf-slot count across renders.
 *   - Rule 6 (TDD §15.1): render() never mutates `tree` or `env`.
 *
 * Mocks: a Proxy-based mock context records every property-set and method
 * call into a `calls` array. The mock canvas wraps it and exposes
 * `getContext('2d')`. Real HTMLCanvasElement would satisfy the same shape;
 * tests don't need a real DOM (vitest runs in node).
 *
 * Math.random: the renderer uses Math.random for particle-init positions
 * only (per spec). To keep snapshots deterministic, the snapshot tests use
 * sunny weather (no rain/snow particles) and summer season (no falling
 * leaves) — so no Math.random code paths execute.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  buildTreeRenderData,
  buildEnvironmentRenderData,
  createTreeRenderer,
  CanvasTreeRenderer,
  LEAF_BANKNOTE,
  GOLD_LEAF,
  resolveEnvironmentSkin,
} from '../src/index.js';
import type {
  TreeRenderer,
  TreeRenderData,
  EnvironmentRenderData,
  CurrencyVisual,
  CreateTreeRendererTarget,
} from '../src/index.js';
import { baseTree, baseWorld, baseClock } from './_helpers.js';

// ----------------------------------------------------------------------------
// Mock canvas + 2D context (Proxy-based recorders).
// ----------------------------------------------------------------------------

interface RecordedCall {
  readonly op: string;
  readonly args: readonly unknown[];
}

/**
 * Mock 2D context — extends `CanvasRenderingContext2D` so the renderer's
 * typed calls type-check, AND exposes `calls` + `state` for assertions.
 *
 * Implemented as a Proxy: every property access returns a recording
 * function (for method calls), every property assignment records a
 * `set:<prop>` entry, and `createLinearGradient` / `createRadialGradient`
 * return gradient-like objects with their own recording `addColorStop`.
 *
 * The Proxy target is a plain object holding the `calls` array + `state`
 * record so both `proxy.calls` and `proxy.fillStyle = ...` work through
 * the traps. Spreading a Proxy enumerates only its target's own keys —
 * that's why earlier implementations that returned `{ ...ctx }` lost the
 * method-returning trap.
 */
interface MockContext extends CanvasRenderingContext2D {
  readonly calls: RecordedCall[];
  readonly state: Record<string, unknown>;
}

interface MockCanvas {
  width: number;
  height: number;
  getContext(
    contextId: '2d',
    options?: CanvasRenderingContext2DSettings,
  ): MockContext | null;
  readonly _mockContext: MockContext;
}

function createMockContext(): MockContext {
  const calls: RecordedCall[] = [];
  const state: Record<string, unknown> = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '10px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
  };

  const ctx = new Proxy(
    // Target — holds `calls` + `state` so they're accessible through both
    // direct access (`proxy.calls`) and the get trap.
    { calls, state },
    {
      get(target, prop) {
        if (prop === 'calls') return target.calls;
        if (prop === 'state') return target.state;
        if (typeof prop !== 'string') return undefined;
        if (prop in state) return state[prop];

        // Gradient factories return an object with a recording addColorStop.
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
          return (...args: unknown[]) => {
            calls.push({ op: prop, args });
            return {
              addColorStop: (stop: number, color: string) => {
                calls.push({ op: 'addColorStop', args: [stop, color] });
              },
            };
          };
        }
        // measureText returns a TextMetrics-like shape.
        if (prop === 'measureText') {
          return (...args: unknown[]) => {
            calls.push({ op: prop, args });
            return { width: 10 };
          };
        }
        // Generic method — record and return undefined.
        return (...args: unknown[]) => {
          calls.push({ op: prop, args });
        };
      },
      set(_t, prop, value) {
        if (typeof prop === 'string') {
          state[prop] = value;
          calls.push({ op: `set:${prop}`, args: [value] });
        }
        return true;
      },
    },
  );

  return ctx as unknown as MockContext;
}

/** Create a mock canvas wrapping a mock 2D context. */
function createMockCanvas(width = 600, height = 480): MockCanvas {
  const ctx = createMockContext();
  return {
    width,
    height,
    getContext: () => ctx,
    _mockContext: ctx,
  };
}

/** Summarise a calls array into { op → count } for compact snapshot asserts. */
function summariseCalls(calls: readonly RecordedCall[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of calls) {
    out[c.op] = (out[c.op] ?? 0) + 1;
  }
  // Sort keys for stable snapshot output.
  const sorted: Record<string, number> = {};
  for (const k of Object.keys(out).sort()) sorted[k] = out[k];
  return sorted;
}

// ----------------------------------------------------------------------------
// Fixtures — minimal TreeRenderData + EnvironmentRenderData for tests.
// ----------------------------------------------------------------------------

function summerMiddayEnv(): EnvironmentRenderData {
  return buildEnvironmentRenderData(baseWorld(), baseClock({ season: 'summer', timeOfDay: 0.5 }));
}

function matureSummerTree(): TreeRenderData {
  return buildTreeRenderData(baseTree(), { season: 'summer' });
}

// ----------------------------------------------------------------------------
// 1. Interface conformance + factory (TDD §15.3).
// ----------------------------------------------------------------------------

describe('CanvasTreeRenderer — interface conformance', () => {
  it('satisfies the TreeRenderer interface', () => {
    const canvas = createMockCanvas();
    const r: TreeRenderer = new CanvasTreeRenderer({ canvas });
    expect(r.targetKind).toBe('canvas');
    expect(typeof r.render).toBe('function');
    expect(typeof r.resize).toBe('function');
    expect(typeof r.dispose).toBe('function');
  });

  it('exposes inspection getters (width, height, disposed, currency)', () => {
    const canvas = createMockCanvas(640, 480);
    const r = new CanvasTreeRenderer({ canvas });
    expect(r.width).toBe(640);
    expect(r.height).toBe(480);
    expect(r.disposed).toBe(false);
    expect(r.currency.id).toBe('currency:leaf-dollar'); // default
  });

  it('accepts a currency override at construction', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas, currency: GOLD_LEAF });
    expect(r.currency.id).toBe('currency:gold-leaf');
  });

  it('createTreeRenderer({ kind: "canvas" }) returns a CanvasTreeRenderer (P4b lands)', () => {
    const canvas = createMockCanvas();
    const target: CreateTreeRendererTarget = { kind: 'canvas', canvas };
    const r = createTreeRenderer(target);
    expect(r).toBeInstanceOf(CanvasTreeRenderer);
    expect(r.targetKind).toBe('canvas');
  });

  it('createTreeRenderer({ kind: "canvas" }) throws if canvas is missing getContext', () => {
    // An empty object doesn't satisfy CanvasLike — factory should refuse it.
    const target: CreateTreeRendererTarget = { kind: 'canvas', canvas: {} };
    expect(() => createTreeRenderer(target)).toThrowError(/getContext/);
  });

  it('createTreeRenderer({ kind: "canvas" }) still throws for null canvas', () => {
    const target: CreateTreeRendererTarget = { kind: 'canvas', canvas: null };
    expect(() => createTreeRenderer(target)).toThrowError(/getContext/);
  });

  it('createTreeRenderer({ kind: "svg" }) returns an SVG renderer (W64 — no longer throws)', () => {
    const target: CreateTreeRendererTarget = { kind: 'svg', container: { innerHTML: '' } };
    const r = createTreeRenderer(target);
    expect(r.targetKind).toBe('svg');
    expect(typeof r.render).toBe('function');
    r.dispose();
  });
});

// ----------------------------------------------------------------------------
// 2. render() does not throw for representative states (TDD §15.3 contract).
//
// The TreeRenderer contract requires render() to never throw — a thrown
// exception would crash the animation frame loop. We exercise a wide matrix
// of tree + environment states to make sure defensive clamping + null-guards
// hold up.
// ----------------------------------------------------------------------------

describe('CanvasTreeRenderer.render — does not throw (representative states)', () => {
  const cases: ReadonlyArray<{
    name: string;
    tree: () => TreeRenderData;
    env: () => EnvironmentRenderData;
  }> = [
    { name: 'mature summer sunny midday', tree: matureSummerTree, env: summerMiddayEnv },
    {
      name: 'sapling spring sunny dawn',
      tree: () =>
        buildTreeRenderData(
          baseTree({
            ageDays: 1,
            structure: {
              height: 0.5,
              trunkDiameter: 0.01,
              branchDevelopment: 0,
              structuralIntegrity: 1,
            },
            foliage: {
              currentLeaves: 50,
              leafCapacity: 200,
              activeLeafArea: 0.25,
              seasonalCondition: 0.6,
              leafGrowthProgress: 0,
            },
          }),
          { season: 'spring' },
        ),
      env: () =>
        buildEnvironmentRenderData(baseWorld(), baseClock({ season: 'spring', timeOfDay: 0.25 })),
    },
    {
      name: 'dead tree (alive=false) — stump only',
      tree: () =>
        buildTreeRenderData(
          baseTree({ alive: false, stress: 1, health: 0 }),
          { season: 'winter' },
        ),
      env: summerMiddayEnv,
    },
    {
      name: 'defoliated summer tree (zero leaves)',
      tree: () =>
        buildTreeRenderData(
          baseTree({
            foliage: {
              currentLeaves: 0,
              leafCapacity: 2050,
              activeLeafArea: 0,
              seasonalCondition: 1,
              leafGrowthProgress: 0,
            },
          }),
          { season: 'summer' },
        ),
      env: summerMiddayEnv,
    },
    {
      name: 'damaged tree with two damage markers',
      tree: () =>
        buildTreeRenderData(
          baseTree({
            damage: [
              { type: 'severe-defoliation', severity: 0.7, appliedAt: 100 },
              { type: 'wind-storm', severity: 0.3, appliedAt: 250 },
            ],
          }),
          { season: 'summer' },
        ),
      env: summerMiddayEnv,
    },
    {
      name: 'autumn tree (falling leaves spawn path)',
      tree: () => buildTreeRenderData(baseTree(), { season: 'autumn' }),
      env: () =>
        buildEnvironmentRenderData(baseWorld(), baseClock({ season: 'autumn', timeOfDay: 0.5 })),
    },
    {
      name: 'winter bare tree (deciduous)',
      tree: () => buildTreeRenderData(baseTree(), { season: 'winter' }),
      env: () =>
        buildEnvironmentRenderData(baseWorld(), baseClock({ season: 'winter', timeOfDay: 0.5 })),
    },
    {
      name: 'midnight winter storm (low light, severe weather)',
      tree: () => buildTreeRenderData(baseTree(), { season: 'winter' }),
      env: () =>
        buildEnvironmentRenderData(
          baseWorld({
            weather: {
              condition: 'severe-storm',
              temperature: 2,
              intensity: 0.9,
              prevCondition: 'heavy-rain',
              daysInCondition: 1,
            },
          }),
          baseClock({ season: 'winter', timeOfDay: 0.0 }),
        ),
    },
    {
      name: 'rainy autumn dusk with heavy pollution',
      tree: () => buildTreeRenderData(baseTree(), { season: 'autumn' }),
      env: () =>
        buildEnvironmentRenderData(
          baseWorld({
            environment: {
              ...baseWorld().environment,
              atmosphere: {
                ...baseWorld().environment.atmosphere,
                co2Concentration: 700,
                emissions: 80,
              },
              soil: { ...baseWorld().environment.soil, contamination: 60 },
            },
            weather: {
              condition: 'heavy-rain',
              temperature: 12,
              intensity: 0.8,
              prevCondition: 'rain',
              daysInCondition: 3,
            },
          }),
          baseClock({ season: 'autumn', timeOfDay: 0.75 }),
        ),
    },
    {
      name: 'frost winter (snow particles)',
      tree: () => buildTreeRenderData(baseTree(), { season: 'winter' }),
      env: () =>
        buildEnvironmentRenderData(
          baseWorld({
            weather: {
              condition: 'frost',
              temperature: -5,
              intensity: 0.7,
              prevCondition: 'sunny',
              daysInCondition: 1,
            },
          }),
          baseClock({ season: 'winter', timeOfDay: 0.3 }),
        ),
    },
    {
      name: 'all-weather-conditions sweep (no-throw)',
      tree: matureSummerTree,
      env: () => {
        // Use any single env; the sweep is below.
        return summerMiddayEnv();
      },
    },
  ];

  for (const c of cases) {
    it(`does not throw for: ${c.name}`, () => {
      const canvas = createMockCanvas();
      const r = new CanvasTreeRenderer({ canvas });
      expect(() => r.render(c.tree(), c.env(), 16)).not.toThrow();
      r.dispose();
    });
  }

  it('does not throw for every WeatherCondition value', () => {
    const conditions = [
      'sunny',
      'cloudy',
      'rain',
      'heavy-rain',
      'drought',
      'frost',
      'heat-wave',
      'wind',
      'severe-storm',
    ] as const;
    for (const cond of conditions) {
      const canvas = createMockCanvas();
      const r = new CanvasTreeRenderer({ canvas });
      const env = buildEnvironmentRenderData(
        baseWorld({
          weather: { ...baseWorld().weather, condition: cond, intensity: 0.7 },
        }),
        baseClock({ season: 'summer', timeOfDay: 0.5 }),
      );
      expect(() => r.render(matureSummerTree(), env, 16)).not.toThrow();
      r.dispose();
    }
  });

  it('does not throw when frameTimeMs is 0 (first frame)', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    expect(() => r.render(matureSummerTree(), summerMiddayEnv(), 0)).not.toThrow();
    r.dispose();
  });

  it('does not throw when canvas has no 2D context (silent no-op)', () => {
    // Canvas whose getContext returns null.
    const canvas: MockCanvas = {
      width: 600,
      height: 480,
      getContext: () => null,
      _mockContext: null as unknown as MockContext,
    };
    const r = new CanvasTreeRenderer({ canvas });
    expect(() => r.render(matureSummerTree(), summerMiddayEnv(), 16)).not.toThrow();
    r.dispose();
  });

  it('does not throw when tree height = 0 (defensive)', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const tree = buildTreeRenderData(
      baseTree({
        structure: {
          height: 0,
          trunkDiameter: 0,
          branchDevelopment: 0,
          structuralIntegrity: 1,
        },
      }),
      { season: 'summer' },
    );
    expect(() => r.render(tree, summerMiddayEnv(), 16)).not.toThrow();
    r.dispose();
  });

  it('does not throw when env has NaN-safe edge values (timeOfDay boundaries)', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    for (const tod of [0, 0.25, 0.5, 0.75, 0.999]) {
      const env = buildEnvironmentRenderData(baseWorld(), baseClock({ timeOfDay: tod }));
      expect(() => r.render(matureSummerTree(), env, 16)).not.toThrow();
    }
    r.dispose();
  });
});

// ----------------------------------------------------------------------------
// 3. resize() (TDD §15.3 — viewport changes).
// ----------------------------------------------------------------------------

describe('CanvasTreeRenderer.resize', () => {
  it('updates the viewport dimensions', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    expect(r.width).toBe(600);
    expect(r.height).toBe(480);
    r.resize(800, 600);
    expect(r.width).toBe(800);
    expect(r.height).toBe(600);
    // Canvas backing store was synced.
    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
  });

  it('invalidates the cached structure (signature depends on canvas size)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const sigBefore = r.cachedSignature;
    const branchCountBefore = r.cachedBranchCount;
    expect(sigBefore).not.toBeNull();
    r.resize(1024, 768);
    // Signature cleared; next render rebuilds.
    expect(r.cachedSignature).toBeNull();
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    expect(r.cachedSignature).not.toBeNull();
    // Layout may differ because of new viewport — at minimum, the signature
    // embeds the new width/height.
    expect(r.cachedSignature).not.toBe(sigBefore);
    // Branch count shouldn't be zero (tree still has structure).
    expect(r.cachedBranchCount).toBeGreaterThan(0);
    // Branch count may or may not equal the previous (depends on layout) —
    // we just assert it's positive.
    expect(branchCountBefore).toBeGreaterThan(0);
  });

  it('ignores negative dimensions (defensive)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.resize(-1, -1);
    expect(r.width).toBe(600);
    expect(r.height).toBe(480);
  });

  it('ignores NaN dimensions (defensive)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.resize(Number.NaN, Number.NaN);
    expect(r.width).toBe(600);
    expect(r.height).toBe(480);
  });

  it('is a no-op after dispose()', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.dispose();
    r.resize(1024, 768);
    expect(r.width).toBe(600); // unchanged
    expect(canvas.width).toBe(600);
  });

  it('is safe to call before render()', () => {
    const canvas = createMockCanvas(0, 0);
    const r = new CanvasTreeRenderer({ canvas, width: 100, height: 100 });
    r.resize(800, 600);
    expect(() => r.render(matureSummerTree(), summerMiddayEnv(), 16)).not.toThrow();
    r.dispose();
  });
});

// ----------------------------------------------------------------------------
// 4. dispose() (TDD §15.3 — resource release, idempotent).
// ----------------------------------------------------------------------------

describe('CanvasTreeRenderer.dispose', () => {
  it('is idempotent', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    expect(() => r.dispose()).not.toThrow();
    expect(() => r.dispose()).not.toThrow();
    expect(() => r.dispose()).not.toThrow();
    expect(r.disposed).toBe(true);
  });

  it('stops further renders (render is a silent no-op)', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const callsBefore = canvas._mockContext.calls.length;
    expect(callsBefore).toBeGreaterThan(0);
    r.dispose();
    // Clear the recorder to confirm no further calls land.
    canvas._mockContext.calls.length = 0;
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    expect(canvas._mockContext.calls.length).toBe(0);
  });

  it('clears the cached structure', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    expect(r.cachedSignature).not.toBeNull();
    r.dispose();
    expect(r.cachedSignature).toBeNull();
    expect(r.cachedBranchCount).toBe(0);
    expect(r.cachedLeafSlotCount).toBe(0);
  });

  it('setCurrency is a no-op after dispose', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    r.dispose();
    r.setCurrency(GOLD_LEAF);
    expect(r.currency.id).toBe('currency:leaf-dollar'); // unchanged
  });
});

// ----------------------------------------------------------------------------
// 5. Mock context snapshots (representative states).
//
// Uses sunny summer midday weather to keep Math.random code paths dormant
// (no rain / snow / falling-leaf particles) — so the snapshot is deterministic
// across runs.
// ----------------------------------------------------------------------------

describe('CanvasTreeRenderer — mock context snapshot', () => {
  it('draws sky (fillRect over the full canvas) + ground band + tree (stroke branches + fill leaves)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    const summary = summariseCalls(calls);

    // Sky: at least one fillRect spanning the full canvas (or close to it).
    const fillRects = calls.filter((c) => c.op === 'fillRect');
    expect(fillRects.length).toBeGreaterThanOrEqual(2); // sky + ground + maybe damage
    // Sky fillRect should be full-width.
    const skyRect = fillRects.find((c) => {
      const [x, y, w, h] = c.args as [number, number, number, number];
      return x === 0 && y === 0 && w === 600 && h === 480;
    });
    expect(skyRect).toBeDefined();

    // Branches: at least one stroke (trunk) — moveTo + lineTo + stroke.
    expect(summary['beginPath'] ?? 0).toBeGreaterThan(0);
    expect(summary['moveTo'] ?? 0).toBeGreaterThan(0);
    expect(summary['lineTo'] ?? 0).toBeGreaterThan(0);
    expect(summary['stroke'] ?? 0).toBeGreaterThan(0);

    // Leaves: at least one ellipse + fill.
    expect(summary['ellipse'] ?? 0).toBeGreaterThan(0);
    expect(summary['fill'] ?? 0).toBeGreaterThan(0);

    // Sky gradient: createLinearGradient + at least 2 addColorStop calls.
    expect(summary['createLinearGradient'] ?? 0).toBeGreaterThan(0);
    expect(summary['addColorStop'] ?? 0).toBeGreaterThanOrEqual(2);

    // save/restore pairs.
    expect(summary['save'] ?? 0).toBe(summary['restore'] ?? 0);
    expect(summary['save']).toBeGreaterThan(0);

    r.dispose();
  });

  it('does NOT draw leaves for a dead tree (stump only)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const deadTree = buildTreeRenderData(
      baseTree({ alive: false, stress: 1, health: 0 }),
      { season: 'winter' },
    );
    // Render at midnight (timeOfDay 0) so the Q5.2 sun disk (drawn only in the
    // dawn–dusk day window) doesn't add an arc — the assertion below expects
    // zero arcs (no damage markers on a stump). The stump's lack of leaves +
    // damage is independent of time-of-day.
    const midnightEnv = buildEnvironmentRenderData(baseWorld(), baseClock({ timeOfDay: 0.0 }));
    r.render(deadTree, midnightEnv, 16);
    const calls = canvas._mockContext.calls;
    const summary = summariseCalls(calls);

    // Stump should have one beginPath + moveTo + lineTo + stroke (no leaves).
    expect(summary['ellipse'] ?? 0).toBe(0); // no leaves
    expect(summary['arc'] ?? 0).toBe(0); // no damage markers on stump (and no sun at midnight)
    expect(summary['beginPath'] ?? 0).toBeGreaterThan(0); // sky gradient doesn't use beginPath; stump stroke does
    expect(summary['stroke'] ?? 0).toBeGreaterThan(0); // stump outline

    expect(r.cachedIsStump).toBe(true);
    expect(r.cachedLeafSlotCount).toBe(0);
    r.dispose();
  });

  it('draws damage markers as arcs for a damaged living tree', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const damagedTree = buildTreeRenderData(
      baseTree({
        damage: [
          { type: 'severe-defoliation', severity: 0.7, appliedAt: 100 },
          { type: 'wind-storm', severity: 0.3, appliedAt: 250 },
        ],
      }),
      { season: 'summer' },
    );
    r.render(damagedTree, summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    const arcCount = calls.filter((c) => c.op === 'arc').length;
    // At least 2 arcs (one per damage marker). Leaves use ellipse, not arc.
    expect(arcCount).toBeGreaterThanOrEqual(2);
    r.dispose();
  });

  it('does not draw leaves in winter-bare deciduous state', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const winterTree = buildTreeRenderData(baseTree(), { season: 'winter' });
    r.render(winterTree, summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    const summary = summariseCalls(calls);
    // No leaves → no ellipse calls. Branches still drawn.
    expect(summary['ellipse'] ?? 0).toBe(0);
    expect(summary['stroke'] ?? 0).toBeGreaterThan(0); // branches
    r.dispose();
  });

  it('draws a pollution haze overlay when pollutionLevel > 0', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const pollutedEnv = buildEnvironmentRenderData(
      baseWorld({
        environment: {
          ...baseWorld().environment,
          atmosphere: {
            ...baseWorld().environment.atmosphere,
            co2Concentration: 800,
            emissions: 50,
          },
        },
      }),
      baseClock({ season: 'summer', timeOfDay: 0.5 }),
    );
    expect(pollutedEnv.pollutionLevel).toBeGreaterThan(0.5);
    r.render(matureSummerTree(), pollutedEnv, 16);
    const calls = canvas._mockContext.calls;

    // Pollution haze draws a fillRect with globalAlpha < 1. Find at least
    // one fillRect preceded by a `set:globalAlpha` to a value < 1.
    let foundHaze = false;
    for (let i = 1; i < calls.length; i++) {
      const prev = calls[i - 1]!;
      const cur = calls[i]!;
      if (prev.op === 'set:globalAlpha' && typeof prev.args[0] === 'number' && prev.args[0] < 1 && cur.op === 'fillRect') {
        foundHaze = true;
        break;
      }
    }
    expect(foundHaze).toBe(true);
    r.dispose();
  });

  it('draws a day/night brightness overlay at midnight (timeOfDay = 0)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const midnightEnv = buildEnvironmentRenderData(baseWorld(), baseClock({ timeOfDay: 0.0 }));
    r.render(matureSummerTree(), midnightEnv, 16);
    const calls = canvas._mockContext.calls;
    // At midnight, brightness = NIGHT_LIGHT_LEVEL (0.7). dimAlpha = 0.3.
    // The lighting overlay records: save → set:globalAlpha 0.3 → set:fillStyle
    // '#000000' → fillRect. We look for that exact 4-call sequence.
    const lightingFillRect = calls.find((c, i) => {
      if (c.op !== 'fillRect') return false;
      const prev = calls[i - 1]; // set:fillStyle
      const prev2 = calls[i - 2]; // set:globalAlpha
      return (
        prev?.op === 'set:fillStyle' &&
        prev.args[0] === '#000000' &&
        prev2?.op === 'set:globalAlpha' &&
        typeof prev2.args[0] === 'number' &&
        Math.abs((prev2.args[0] as number) - 0.3) < 0.01
      );
    });
    expect(lightingFillRect).toBeDefined();
    r.dispose();
  });

  it('does not draw a brightness overlay at noon (brightness = 1)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    // Noon — brightness = 1.0 → dimAlpha = 0 → no overlay.
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    // No fillRect with fillStyle #000000 + globalAlpha 0.75 should appear.
    const midnightOverlay = calls.find((c, i) => {
      if (c.op !== 'fillRect') return false;
      const prev = calls[i - 1]; // set:fillStyle
      const prev2 = calls[i - 2]; // set:globalAlpha
      return (
        prev?.op === 'set:fillStyle' &&
        prev.args[0] === '#000000' &&
        prev2?.op === 'set:globalAlpha' &&
        typeof prev2.args[0] === 'number' &&
        Math.abs((prev2.args[0] as number) - 0.75) < 0.01
      );
    });
    expect(midnightOverlay).toBeUndefined();
    r.dispose();
  });

  it('uses the banknote theme colour for leaves (us-greenback by default)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas }); // default = LEAF_BANKNOTE
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    // Find all set:fillStyle calls. Leaf fillStyle should be a hex colour
    // derived from the us-greenback theme (greens). At least one of #a3c98f,
    // #7eb463, #5a8f3a should appear after the first strokeStyle (which is
    // the branch colour, not a leaf).
    const fillStyles = calls
      .filter((c) => c.op === 'set:fillStyle')
      .map((c) => String(c.args[0]));
    // The theme colours should be blended with summer-green #3a8b3a — so the
    // exact hex won't match exactly. But we can check that green-ish hexes
    // appear (start with #5.., #6.., #7.., #8.., #9.., #a..).
    const greenishCount = fillStyles.filter((h) => /^#[5-9aA][0-9a-fA-F]{5}$|^#[0-9a-fA-F]{2}[6-9aA][0-9a-fA-F]{3}$/.test(h)).length;
    expect(greenishCount).toBeGreaterThan(0);
    r.dispose();
  });

  it('uses gold-foil theme colours when currency = GOLD_LEAF', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas, currency: GOLD_LEAF });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    const fillStyles = calls
      .filter((c) => c.op === 'set:fillStyle')
      .map((c) => String(c.args[0]));
    // Gold-foil tiers: #f5d76e, #e6b94e, #c69a3a (yellow/gold). After
    // blending with summer-green, leaves should be yellowish — first hex
    // char in {b..f}.
    const goldishCount = fillStyles.filter((h) => /^#[b-fB-F][0-9a-fA-F]{5}$/.test(h)).length;
    expect(goldishCount).toBeGreaterThan(0);
    r.dispose();
  });
});

// ----------------------------------------------------------------------------
// 5b. Sun disk + smokestacks (Q5.2 — visible sustainability feedback).
//
// The sun is a celestial disk arcing across the sky with timeOfDay (drawn only
// in the dawn–dusk day window) whose tint + opacity respond to pollutionLevel.
// Smokestacks are a back-layer industrial silhouette whose count + height +
// opacity scale with pollutionLevel (absent below the visibility threshold).
// Plume positions are a pure function of _timeAccumMs (no Math.random) so the
// drift is deterministic + test-stable.
//
// These tests assert the call-shape contract (arcs for the sun/plumes,
// fillRects for the stack bodies, fillStyle = the smokestack color when
// stacks are drawn) rather than exact pixels — the mock context records ops,
// not a raster. A healthy tree (no damage) + sunny weather is used throughout
// so the only arcs are the sun + (when polluted) smokestack plumes.
// ----------------------------------------------------------------------------

describe('CanvasTreeRenderer — Q5.2 sun disk + smokestacks', () => {
  /** Find the first `arc` op in the call list, or undefined. */
  function firstArc(calls: readonly RecordedCall[]): RecordedCall | undefined {
    return calls.find((c) => c.op === 'arc');
  }

  /** Find the set:globalAlpha value immediately preceding a given call index. */
  function globalAlphaBefore(calls: readonly RecordedCall[], idx: number): number | undefined {
    for (let i = idx - 1; i >= 0; i--) {
      const c = calls[i]!;
      if (c.op === 'set:globalAlpha' && typeof c.args[0] === 'number') return c.args[0];
      if (c.op === 'save' || c.op === 'restore') break;
    }
    return undefined;
  }

  it('draws the sun disk at noon (an arc call appears)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    // summerMiddayEnv: timeOfDay 0.5, pollution 0, sunny. Healthy tree (no
    // damage) → the only arc is the sun.
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    const sunArc = firstArc(calls);
    expect(sunArc).toBeDefined();
    // arc args: (cx, cy, radius, startAngle, endAngle). Radius = SUN_RADIUS_PX (18).
    expect(sunArc!.args[2]).toBe(18);
    r.dispose();
  });

  it('does NOT draw the sun at midnight (no arc for a healthy tree)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const midnightEnv = buildEnvironmentRenderData(baseWorld(), baseClock({ timeOfDay: 0.0 }));
    r.render(matureSummerTree(), midnightEnv, 16);
    const calls = canvas._mockContext.calls;
    // Healthy tree (no damage) + midnight (no sun) + pollution 0 (no plumes)
    // → zero arcs.
    expect(firstArc(calls)).toBeUndefined();
    r.dispose();
  });

  it('arcs the sun across the sky: dawn x < noon x < dusk x', () => {
    // A fresh canvas + renderer per time-of-day: the mock context accumulates
    // calls across renders on the same renderer, so reusing one would make
    // firstArc() return the earliest sun (dawn) for all three lookups.
    const dawnEnv = buildEnvironmentRenderData(baseWorld(), baseClock({ timeOfDay: 0.25 }));
    const noonEnv = buildEnvironmentRenderData(baseWorld(), baseClock({ timeOfDay: 0.5 }));
    const duskEnv = buildEnvironmentRenderData(baseWorld(), baseClock({ timeOfDay: 0.75 }));

    function sunXFor(env: EnvironmentRenderData): number {
      const canvas = createMockCanvas(600, 480);
      const r = new CanvasTreeRenderer({ canvas });
      r.render(matureSummerTree(), env, 16);
      const x = firstArc(canvas._mockContext.calls)!.args[0] as number;
      r.dispose();
      return x;
    }

    const dawnX = sunXFor(dawnEnv);
    const noonX = sunXFor(noonEnv);
    const duskX = sunXFor(duskEnv);

    expect(dawnX).toBeLessThan(noonX);
    expect(noonX).toBeLessThan(duskX);
  });

  it('dims the sun (lower globalAlpha) under high pollution', () => {
    // Fresh canvas + renderer per scenario (mock calls accumulate otherwise).
    const pollutedEnv = buildEnvironmentRenderData(
      baseWorld({
        environment: {
          ...baseWorld().environment,
          atmosphere: {
            ...baseWorld().environment.atmosphere,
            co2Concentration: 800,
            emissions: 50,
          },
        },
      }),
      baseClock({ season: 'summer', timeOfDay: 0.5 }),
    );
    expect(pollutedEnv.pollutionLevel).toBeGreaterThan(0.5);

    // Clean noon (pollution 0): sun opacity = 1.0.
    const cleanCanvas = createMockCanvas(600, 480);
    const cleanR = new CanvasTreeRenderer({ canvas: cleanCanvas });
    cleanR.render(matureSummerTree(), summerMiddayEnv(), 16);
    const cleanCalls = cleanCanvas._mockContext.calls;
    const cleanArcIdx = cleanCalls.findIndex((c) => c.op === 'arc');
    const cleanAlpha = globalAlphaBefore(cleanCalls, cleanArcIdx);
    expect(cleanAlpha).toBeCloseTo(1.0, 2);
    cleanR.dispose();

    // Polluted noon: sun opacity drops toward SUN_POLLUTION_MIN_OPACITY (0.35).
    const pollutedCanvas = createMockCanvas(600, 480);
    const pollutedR = new CanvasTreeRenderer({ canvas: pollutedCanvas });
    pollutedR.render(matureSummerTree(), pollutedEnv, 16);
    const pollutedCalls = pollutedCanvas._mockContext.calls;
    // The sun is drawn inside _renderSky, BEFORE smokestacks/ground/tree — so
    // it is the first arc in the call list.
    const pollutedArcIdx = pollutedCalls.findIndex((c) => c.op === 'arc');
    const pollutedAlpha = globalAlphaBefore(pollutedCalls, pollutedArcIdx);
    expect(pollutedAlpha!).toBeLessThan(cleanAlpha!);
    expect(pollutedAlpha!).toBeGreaterThanOrEqual(0.35);
    pollutedR.dispose();
  });

  it('does NOT draw smokestacks at pollution 0 (no smokestack color fill)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    const fillStyles = calls
      .filter((c) => c.op === 'set:fillStyle')
      .map((c) => String(c.args[0]));
    // Smokestack color (#3a3530) must not appear when pollution is 0.
    expect(fillStyles).not.toContain('#3a3530');
    r.dispose();
  });

  it('draws smokestacks at high pollution (smokestack color + stack fillRects)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const pollutedEnv = buildEnvironmentRenderData(
      baseWorld({
        environment: {
          ...baseWorld().environment,
          atmosphere: {
            ...baseWorld().environment.atmosphere,
            co2Concentration: 800,
            emissions: 50,
          },
        },
      }),
      baseClock({ season: 'summer', timeOfDay: 0.5 }),
    );
    expect(pollutedEnv.pollutionLevel).toBeGreaterThan(0.5);
    r.render(matureSummerTree(), pollutedEnv, 16);
    const calls = canvas._mockContext.calls;

    // The smokestack color appears in the set:fillStyle stream.
    const fillStyles = calls
      .filter((c) => c.op === 'set:fillStyle')
      .map((c) => String(c.args[0]));
    expect(fillStyles).toContain('#3a3530');

    // At least one stack-body fillRect is drawn with the smokestack color set
    // + globalAlpha < 1 (the stack opacity). We find a fillRect whose
    // preceding set:fillStyle is #3a3530 + whose preceding set:globalAlpha
    // (within the same save scope) is < 1.
    let foundStackRect = false;
    for (let i = 1; i < calls.length; i++) {
      const cur = calls[i]!;
      if (cur.op !== 'fillRect') continue;
      // Scan back for the nearest set:fillStyle within this save scope.
      let fillStyle: string | undefined;
      let stackAlpha: number | undefined;
      for (let j = i - 1; j >= 0; j--) {
        const c = calls[j]!;
        if (c.op === 'set:fillStyle' && fillStyle === undefined) fillStyle = String(c.args[0]);
        if (c.op === 'set:globalAlpha' && typeof c.args[0] === 'number' && stackAlpha === undefined) {
          stackAlpha = c.args[0];
        }
        if (c.op === 'save' || c.op === 'restore') break;
      }
      if (fillStyle === '#3a3530' && stackAlpha !== undefined && stackAlpha < 1) {
        foundStackRect = true;
        break;
      }
    }
    expect(foundStackRect).toBe(true);
    r.dispose();
  });

  it('emits drifting smoke plumes (arc count rises with pollution; positions shift over time)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const pollutedEnv = buildEnvironmentRenderData(
      baseWorld({
        environment: {
          ...baseWorld().environment,
          atmosphere: {
            ...baseWorld().environment.atmosphere,
            co2Concentration: 800,
            emissions: 50,
          },
        },
      }),
      baseClock({ season: 'summer', timeOfDay: 0.5 }),
    );

    // First frame: plumes at their initial phase. _timeAccumMs = 16.
    r.render(matureSummerTree(), pollutedEnv, 16);
    const calls1 = canvas._mockContext.calls;
    const arcs1 = calls1.filter((c) => c.op === 'arc');
    // Sun (1) + plumes (up to MAX_COUNT × PLUMES_PER_STACK = 4×3 = 12).
    expect(arcs1.length).toBeGreaterThan(1); // more than just the sun

    // Capture the second arc's center y (the first arc is the sun; arcs1[1] is
    // the first smokestack plume).
    const firstPlumeY = arcs1[1]!.args[1] as number;

    // Clear the recorded calls WITHOUT resetting the renderer — the renderer's
    // _timeAccumMs persists across renders (it's a private field advanced by
    // frameTimeMs each call), so the second frame's plumes are at a later
    // phase. Truncating the calls array lets us read only frame-2 arcs.
    calls1.length = 0;

    // Advance time significantly + render again: _timeAccumMs = 16 + 1000.
    r.render(matureSummerTree(), pollutedEnv, 1000);
    const calls2 = canvas._mockContext.calls;
    const arcs2 = calls2.filter((c) => c.op === 'arc');
    const secondPlumeY = arcs2[1]!.args[1] as number;

    // The plume at index 1 should have moved (its phase advanced). Either up
    // or wrapped — but it should differ from the first frame's position.
    expect(secondPlumeY).not.toBeCloseTo(firstPlumeY, 1);
    r.dispose();
  });

  it('does not throw when rendering the full sustainability range (0 → 1 pollution, all day phases)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const tree = matureSummerTree();
    const pollutions = [0, 0.1, 0.25, 0.5, 0.75, 1.0];
    const tods = [0.0, 0.25, 0.35, 0.5, 0.65, 0.75, 0.9];
    for (const p of pollutions) {
      for (const tod of tods) {
        const env = buildEnvironmentRenderData(
          baseWorld({
            environment: {
              ...baseWorld().environment,
              atmosphere: {
                ...baseWorld().environment.atmosphere,
                // co2Floor=410, sat=600 → co2Pollution = clamp((co2-410)/190,0,1).
                // Solve for a target pollution p by setting co2 high enough.
                co2Concentration: 410 + p * 190,
                emissions: p * 100,
              },
            },
          }),
          baseClock({ season: 'summer', timeOfDay: tod }),
        );
        expect(() => r.render(tree, env, 16)).not.toThrow();
      }
    }
    r.dispose();
  });
});

// ----------------------------------------------------------------------------
// 5c. Environment skins (W92 — Q4.1 sky-palette mood overrides + biome backdrops).
//
// The renderer accepts an EnvironmentSkin via options / setEnvironmentSkin; the
// sky gradient anchors are overridden per-phase (a mood skin that warms dawn +
// dusk changes the dawn/dusk gradient stops), + a backdrop silhouette
// (mountains/dunes/aurora) is drawn over the sky. The Classic skin (default)
// reproduces the launch scene: no overrides, no backdrop.
// ----------------------------------------------------------------------------
describe('CanvasTreeRenderer — Q5.2/W92 environment skins', () => {
  it('the Classic skin (default) draws no backdrop (no path/beginPath beyond the sky gradient)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    // Classic backdrop = 'none' → _renderBackdrop returns early, no extra
    // beginPath/fill for a silhouette. The sky gradient still draws (its own
    // fillRect). Smokestacks at pollution 0 also skip. So the only fillRects
    // are sky + ground (+ leaves use ellipse, not fillRect).
    const calls = canvas._mockContext.calls;
    const fillRects = calls.filter((c) => c.op === 'fillRect');
    expect(fillRects.length).toBeGreaterThanOrEqual(2); // sky + ground
    expect(r.environmentSkin.id).toBe('env-skin:classic');
    r.dispose();
  });

  it('the Golden Hour skin overrides the dawn sky gradient stops', () => {
    const canvas = createMockCanvas(600, 480);
    const gh = resolveEnvironmentSkin('env-skin:golden-hour');
    const r = new CanvasTreeRenderer({ canvas, environmentSkin: gh });
    // Dawn tod (0.25) → the sky gradient's anchor picks the dawn override.
    const dawnEnv = buildEnvironmentRenderData(
      baseWorld(),
      baseClock({ season: 'summer', timeOfDay: 0.25 }),
    );
    r.render(matureSummerTree(), dawnEnv, 16);
    const calls = canvas._mockContext.calls;
    // The sky gradient addColorStop calls should include the golden-hour dawn
    // top override '#ff7e3d' (lerped slightly toward the night/dawn neighbor,
    // but at exactly tod=0.25 the dawn anchor is the segment start → t=0 → the
    // stop equals the dawn top exactly).
    const stops = calls
      .filter((c) => c.op === 'addColorStop')
      .map((c) => String(c.args[1]));
    expect(stops).toContain('#ff7e3d');
    r.dispose();
  });

  it('setEnvironmentSkin hot-swaps the skin; the next render uses the new sky stops', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    // Start on Classic → dawn gradient uses the default dawn top.
    const dawnEnv = buildEnvironmentRenderData(
      baseWorld(),
      baseClock({ season: 'summer', timeOfDay: 0.25 }),
    );
    r.render(matureSummerTree(), dawnEnv, 16);
    const stopsClassic = canvas._mockContext.calls
      .filter((c) => c.op === 'addColorStop')
      .map((c) => String(c.args[1]));
    expect(stopsClassic).not.toContain('#ff7e3d');
    // Swap to Golden Hour → next render's dawn stops include the override.
    r.setEnvironmentSkin(resolveEnvironmentSkin('env-skin:golden-hour'));
    const afterSwap = canvas._mockContext.calls.length;
    r.render(matureSummerTree(), dawnEnv, 16);
    const stopsGH = canvas._mockContext.calls
      .slice(afterSwap)
      .filter((c) => c.op === 'addColorStop')
      .map((c) => String(c.args[1]));
    expect(stopsGH).toContain('#ff7e3d');
    r.dispose();
  });

  it('the Misty Mountains skin draws a backdrop (path + fill in the mountain tint)', () => {
    const canvas = createMockCanvas(600, 480);
    const skin = resolveEnvironmentSkin('env-skin:misty-mountains');
    const r = new CanvasTreeRenderer({ canvas, environmentSkin: skin });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    // The backdrop draws two layered mountain ridges → at least 2 beginPath +
    // 2 fill calls whose fillStyle is the mountain tint '#6a7a8c'.
    const beginPaths = calls.filter((c) => c.op === 'beginPath').length;
    expect(beginPaths).toBeGreaterThanOrEqual(2);
    const mountainFills = calls.filter(
      (c) => c.op === 'set:fillStyle' && c.args[0] === '#6a7a8c',
    ).length;
    expect(mountainFills).toBeGreaterThanOrEqual(2);
    r.dispose();
  });

  it('the Desert Dunes skin draws a backdrop (path + fill in the sand tint)', () => {
    const canvas = createMockCanvas(600, 480);
    const skin = resolveEnvironmentSkin('env-skin:desert-dunes');
    const r = new CanvasTreeRenderer({ canvas, environmentSkin: skin });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    const duneFills = calls.filter(
      (c) => c.op === 'set:fillStyle' && c.args[0] === '#c9a76a',
    ).length;
    expect(duneFills).toBeGreaterThanOrEqual(1);
    r.dispose();
  });

  it('the Northern Lights skin draws an aurora only at night (midnight), not at noon', () => {
    const canvas = createMockCanvas(600, 480);
    const skin = resolveEnvironmentSkin('env-skin:northern-lights');
    const r = new CanvasTreeRenderer({ canvas, environmentSkin: skin });
    // Noon → brightness 1 → aurora nightAlpha 0 → no aurora draw.
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const noonCalls = canvas._mockContext.calls.length;
    // The aurora uses createLinearGradient for each band + a quadraticCurveTo
    // path. At noon none of that should fire (early return on nightAlpha ≤ 0.01).
    const noonAuroraGrad = canvas._mockContext.calls
      .slice(0, noonCalls)
      .filter((c) => c.op === 'quadraticCurveTo').length;
    expect(noonAuroraGrad).toBe(0);
    // Midnight → brightness ~0.7 → nightAlpha ~0.3 → aurora bands drawn.
    const midnightEnv = buildEnvironmentRenderData(
      baseWorld(),
      baseClock({ season: 'summer', timeOfDay: 0.0 }),
    );
    r.render(matureSummerTree(), midnightEnv, 16);
    const nightAuroraCurves = canvas._mockContext.calls
      .slice(noonCalls)
      .filter((c) => c.op === 'quadraticCurveTo').length;
    expect(nightAuroraCurves).toBeGreaterThan(0);
    r.dispose();
  });
});



describe('CanvasTreeRenderer — determinism', () => {
  it('produces the same cached signature across multiple renders of the same tree', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const sig1 = r.cachedSignature;
    const branchCount1 = r.cachedBranchCount;
    const leafSlotCount1 = r.cachedLeafSlotCount;
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const sig2 = r.cachedSignature;
    const branchCount2 = r.cachedBranchCount;
    const leafSlotCount2 = r.cachedLeafSlotCount;

    expect(sig1).toBe(sig2);
    expect(branchCount1).toBe(branchCount2);
    expect(leafSlotCount1).toBe(leafSlotCount2);
    r.dispose();
  });

  it('produces different signatures when speciesId changes', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const oak = buildTreeRenderData(baseTree({ speciesId: 'species:white-oak' }), { season: 'summer' });
    const other = buildTreeRenderData(baseTree({ speciesId: 'species:future-banyan' }), { season: 'summer' });
    r.render(oak, summerMiddayEnv(), 16);
    const sig1 = r.cachedSignature;
    r.render(other, summerMiddayEnv(), 16);
    const sig2 = r.cachedSignature;
    expect(sig1).not.toBe(sig2);
    r.dispose();
  });

  it('produces different signatures when height changes', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const small = buildTreeRenderData(baseTree({ structure: { ...baseTree().structure, height: 2 } }), { season: 'summer' });
    const tall = buildTreeRenderData(baseTree({ structure: { ...baseTree().structure, height: 25 } }), { season: 'summer' });
    r.render(small, summerMiddayEnv(), 16);
    const sig1 = r.cachedSignature;
    r.render(tall, summerMiddayEnv(), 16);
    const sig2 = r.cachedSignature;
    expect(sig1).not.toBe(sig2);
    // Tall tree should produce more branches (more depth).
    expect(r.cachedBranchCount).toBeGreaterThan(1);
    r.dispose();
  });

  it('produces a stump layout (1 branch, 0 leaf slots) when alive=false', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const dead = buildTreeRenderData(baseTree({ alive: false, stress: 1, health: 0 }), { season: 'summer' });
    r.render(dead, summerMiddayEnv(), 16);
    expect(r.cachedIsStump).toBe(true);
    expect(r.cachedBranchCount).toBe(1); // just the stump
    expect(r.cachedLeafSlotCount).toBe(0);
    r.dispose();
  });

  it('rebuilds the cached structure only when the signature changes (not every frame)', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const sig1 = r.cachedSignature;
    // Multiple renders with the same tree → same signature (no rebuild).
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    expect(r.cachedSignature).toBe(sig1);
    r.dispose();
  });

  it('does not advance the LCG between frames with the same tree (no jitter)', () => {
    // Render the same tree twice; assert that the recorded canvas call count
    // is identical (the layout is deterministic, and the only per-frame
    // variation is the sway phase — which we don't expect to change call
    // count, only call args).
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls1 = canvas._mockContext.calls.length;
    canvas._mockContext.calls.length = 0;
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    const calls2 = canvas._mockContext.calls.length;
    expect(calls1).toBe(calls2);
    r.dispose();
  });
});

// ----------------------------------------------------------------------------
// 7. Rule 6 — render() never mutates its inputs (TDD §15.1).
// ----------------------------------------------------------------------------

describe('CanvasTreeRenderer — rule 6 (render reads, never writes)', () => {
  it('does not mutate the TreeRenderData argument', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const tree = matureSummerTree();
    const before = JSON.stringify(tree);
    r.render(tree, summerMiddayEnv(), 16);
    expect(JSON.stringify(tree)).toBe(before);
    r.dispose();
  });

  it('does not mutate the EnvironmentRenderData argument', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const env = summerMiddayEnv();
    const before = JSON.stringify(env);
    r.render(matureSummerTree(), env, 16);
    expect(JSON.stringify(env)).toBe(before);
    r.dispose();
  });

  it('does not mutate the damage array on the TreeRenderData', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const tree = buildTreeRenderData(
      baseTree({
        damage: [
          { type: 'severe-defoliation', severity: 0.7, appliedAt: 100 },
          { type: 'wind-storm', severity: 0.3, appliedAt: 250 },
        ],
      }),
      { season: 'summer' },
    );
    const damageBefore = JSON.stringify(tree.damage);
    r.render(tree, summerMiddayEnv(), 16);
    expect(JSON.stringify(tree.damage)).toBe(damageBefore);
    r.dispose();
  });
});

// ----------------------------------------------------------------------------
// 8. Currency swap (TDD §15.4 — cosmetic selection).
// ----------------------------------------------------------------------------

describe('CanvasTreeRenderer — currency cosmetics', () => {
  it('setCurrency replaces the CurrencyVisual used for money-leaf visuals', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    expect(r.currency.id).toBe('currency:leaf-dollar');
    r.setCurrency(GOLD_LEAF);
    expect(r.currency.id).toBe('currency:gold-leaf');
    r.dispose();
  });

  it('does not throw when rendering with each shipped CurrencyVisual', () => {
    const visuals: readonly CurrencyVisual[] = [LEAF_BANKNOTE, GOLD_LEAF];
    for (const v of visuals) {
      const canvas = createMockCanvas();
      const r = new CanvasTreeRenderer({ canvas, currency: v });
      expect(() => r.render(matureSummerTree(), summerMiddayEnv(), 16)).not.toThrow();
      r.dispose();
    }
  });
});

// ----------------------------------------------------------------------------
// 9. Multi-frame animation (TDD §15.3 — animation).
// ----------------------------------------------------------------------------

describe('CanvasTreeRenderer — multi-frame animation', () => {
  beforeEach(() => {
    // Mock Math.random so particle-init tests are deterministic.
    let i = 0;
    const original = Math.random;
    Math.random = () => {
      // Cycle through a deterministic sequence.
      i = (i + 1) % 100;
      return i / 100;
    };
    // Stash the original for afterEach.
    (Math.random as unknown as { _orig: () => number })._orig = original;
  });

  afterEach(() => {
    Math.random = (Math.random as unknown as { _orig: () => number })._orig;
  });

  it('advances the time accumulator across frames without leaking state', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    // Render 10 frames — should not throw, no per-frame allocation errors.
    for (let i = 0; i < 10; i++) {
      expect(() => r.render(matureSummerTree(), summerMiddayEnv(), 16)).not.toThrow();
    }
    r.dispose();
  });

  it('renders rain particles across multiple rainy frames without exhausting the pool', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const rainyEnv = buildEnvironmentRenderData(
      baseWorld({
        weather: { ...baseWorld().weather, condition: 'heavy-rain', intensity: 1.0 },
      }),
      baseClock({ season: 'summer', timeOfDay: 0.5 }),
    );
    for (let i = 0; i < 30; i++) {
      expect(() => r.render(matureSummerTree(), rainyEnv, 16)).not.toThrow();
    }
    // The renderer should have drawn at least one line (rain streak).
    const calls = canvas._mockContext.calls;
    const strokeCount = calls.filter((c) => c.op === 'stroke').length;
    expect(strokeCount).toBeGreaterThan(0);
    r.dispose();
  });

  it('renders snow particles for frost weather', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const frostyEnv = buildEnvironmentRenderData(
      baseWorld({
        weather: { ...baseWorld().weather, condition: 'frost', intensity: 0.9 },
      }),
      baseClock({ season: 'winter', timeOfDay: 0.3 }),
    );
    for (let i = 0; i < 30; i++) {
      expect(() => r.render(matureSummerTree(), frostyEnv, 16)).not.toThrow();
    }
    // Snow particles use arc() (not ellipse), so we should see more arcs
    // than just the damage markers (which there are none of here since tree
    // has no damage).
    const calls = canvas._mockContext.calls;
    const arcCount = calls.filter((c) => c.op === 'arc').length;
    expect(arcCount).toBeGreaterThan(0);
    r.dispose();
  });
});

// ----------------------------------------------------------------------------
// Per-leaf visibility + clickability contract (Q5.2-fix: leafCount is
// authoritative — "if it says 20 leaves, I should see 20 + click all 20").
//
// The layout pre-generates a fixed slot pool (PROVISIONAL_RENDER_MAX_LEAF_SLOTS
// = 256); each render draws exactly the first `tree.leafCount` of them. So the
// visible ellipse count, the cachedActiveLeafCount, and the hit-testable slot
// count must all equal `tree.leafCount` (clamped to the pool ceiling for
// absurdly large counts; 0 for winter-bare / leafCount 0).
// ----------------------------------------------------------------------------
describe('CanvasTreeRenderer — every leaf is visible + clickable (leafCount contract)', () => {
  /** TreeRenderData with an explicit currentLeaves (= leafCount), summer, healthy. */
  function treeWithLeaves(currentLeaves: number): TreeRenderData {
    return buildTreeRenderData(
      baseTree({
        foliage: {
          currentLeaves,
          leafCapacity: Math.max(currentLeaves, 2050),
          activeLeafArea: 5,
          seasonalCondition: 1,
          leafGrowthProgress: 0,
        },
      }),
      { season: 'summer' },
    );
  }

  it('draws exactly `leafCount` ellipses + exposes that count as cachedActiveLeafCount', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const tree = treeWithLeaves(20);
    r.render(tree, summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    const ellipseCount = calls.filter((c) => c.op === 'ellipse').length;
    expect(ellipseCount).toBe(20); // visible count == stated count
    expect(r.cachedActiveLeafCount).toBe(20); // clickable count == stated count
    r.dispose();
  });

  it('draws 0 ellipses when leafCount is 0 (empty canopy)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.render(treeWithLeaves(0), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    expect(calls.filter((c) => c.op === 'ellipse').length).toBe(0);
    expect(r.cachedActiveLeafCount).toBe(0);
    r.dispose();
  });

  it('clamps the drawn count to the slot-pool ceiling when leafCount exceeds it', () => {
    // leafCapacity ceiling in content is 200; the pool is 256. A leafCount above
    // the pool draws exactly the pool size (every slot used), not more.
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.render(treeWithLeaves(1000), summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    const ellipseCount = calls.filter((c) => c.op === 'ellipse').length;
    expect(ellipseCount).toBe(r.cachedLeafSlotCount); // pool fully saturated
    expect(ellipseCount).toBeLessThanOrEqual(1000); // never exceeds leafCount
    expect(r.cachedActiveLeafCount).toBe(ellipseCount);
    r.dispose();
  });

  it('every drawn leaf position is hit-testable (visible ⟺ clickable)', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.render(treeWithLeaves(20), summerMiddayEnv(), 16);
    // Each leaf draw does a translate(slot.x + swayX, slot.y + swayY) before its
    // ellipse. The recorded translate args are the drawn leaf positions.
    const calls = canvas._mockContext.calls;
    const translates = calls.filter((c) => c.op === 'translate');
    expect(translates.length).toBe(20); // one translate per drawn leaf
    let hitCount = 0;
    for (const c of translates) {
      const [x, y] = c.args as [number, number];
      if (r.hitTestLeaf(x, y)) hitCount++;
    }
    // Every drawn leaf must be clickable — no orphan ellipses, no blind slots.
    expect(hitCount).toBe(20);
    r.dispose();
  });

  it('growing leaves reveals new slots without shuffling existing positions', () => {
    // Positions are LCG-deterministic per STRUCTURAL signature (which excludes
    // leafCount), so adding a leaf just reveals the next pre-generated slot —
    // the first 20 slots keep their positions when the count rises to 21.
    // Both renders use frameTimeMs=0 so _timeAccumMs stays 0 + the per-slot sway
    // offset (a pure function of phaseOffset) is identical across renders —
    // translate equality then implies underlying slot-position equality.
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.render(treeWithLeaves(20), summerMiddayEnv(), 0);
    const afterFirst = canvas._mockContext.calls.length;
    const first20 = canvas._mockContext.calls
      .slice(0, afterFirst)
      .filter((c) => c.op === 'translate')
      .map((c) => `${(c.args as number[])[0].toFixed(2)},${(c.args as number[])[1].toFixed(2)}`);
    r.render(treeWithLeaves(21), summerMiddayEnv(), 0);
    const secondCalls = canvas._mockContext.calls.slice(afterFirst);
    const first21 = secondCalls
      .filter((c) => c.op === 'translate')
      .map((c) => `${(c.args as number[])[0].toFixed(2)},${(c.args as number[])[1].toFixed(2)}`);
    expect(first21.length).toBe(21);
    // The first 20 positions are unchanged — growing a leaf reveals slot 21
    // without moving the existing 20 (click targets stay put as the canopy fills).
    expect(first21.slice(0, 20)).toEqual(first20);
    r.dispose();
  });

  it('stress yellows leaves but does NOT reduce the visible/clickable count', () => {
    // A stressed tree still shows every leaf (just tinted) — stress is
    // communicated by colour, not by hiding money-leaves the player owns.
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const stressedTree = buildTreeRenderData(
      baseTree({
        stress: 0.9, // foliageCondition = 0.1 → heavily stressed
        foliage: {
          currentLeaves: 20,
          leafCapacity: 2050,
          activeLeafArea: 5,
          seasonalCondition: 1,
          leafGrowthProgress: 0,
        },
      }),
      { season: 'summer' },
    );
    r.render(stressedTree, summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    expect(calls.filter((c) => c.op === 'ellipse').length).toBe(20);
    expect(r.cachedActiveLeafCount).toBe(20);
    r.dispose();
  });

  it('winter-bare draws 0 leaves even if leafCount > 0 (deciduous dormancy safety net)', () => {
    // The sim drops currentLeaves to ~0 for winter-bare species, so leafCount is
    // already ~0 in production. This guard covers inconsistent fixtures + keeps
    // the silhouette unambiguously bare.
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    const winterTree = buildTreeRenderData(
      baseTree({
        foliage: {
          currentLeaves: 20,
          leafCapacity: 2050,
          activeLeafArea: 5,
          seasonalCondition: 1,
          leafGrowthProgress: 0,
        },
      }),
      { season: 'winter' },
    );
    expect(winterTree.seasonalAppearance).toBe('winter-bare');
    r.render(winterTree, summerMiddayEnv(), 16);
    const calls = canvas._mockContext.calls;
    expect(calls.filter((c) => c.op === 'ellipse').length).toBe(0);
    expect(r.cachedActiveLeafCount).toBe(0);
    r.dispose();
  });
});

// ----------------------------------------------------------------------------
// Per-leaf hit testing (hitTestLeaf — P4d-leaf-targeting / GDD §5.4).
//
// The renderer caches the active leaf-slot layout each render; hitTestLeaf
// tests a pointer position (in canvas backing-store px) against the drawn
// canopy + returns the first struck slot, or null for a miss. These tests
// lock in the contract: null before render / after dispose / for a stump /
// for a winter-bare canopy, and a LeafHit at a real drawn leaf position.
// ----------------------------------------------------------------------------
describe('CanvasTreeRenderer — per-leaf hit testing (hitTestLeaf)', () => {
  it('returns null before any render (no cached structure)', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    expect(r.hitTestLeaf(300, 240)).toBeNull();
  });

  it('returns null after dispose', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    r.dispose();
    expect(r.hitTestLeaf(300, 240)).toBeNull();
  });

  it('returns null for a dead/stump tree', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const dead = buildTreeRenderData(
      baseTree({ alive: false, stress: 1, health: 0 }),
      { season: 'summer' },
    );
    r.render(dead, summerMiddayEnv(), 16);
    expect(r.cachedIsStump).toBe(true);
    expect(r.hitTestLeaf(300, 240)).toBeNull();
  });

  it('returns null for a winter-bare canopy (no active leaves)', () => {
    const canvas = createMockCanvas();
    const r = new CanvasTreeRenderer({ canvas });
    const winter = buildTreeRenderData(baseTree(), { season: 'winter' });
    r.render(winter, summerMiddayEnv(), 16);
    // Winter → canopyFactor 0 → activeCount 0 → nothing to hit.
    expect(r.hitTestLeaf(300, 240)).toBeNull();
  });

  it('returns a LeafHit at a drawn leaf position + null for a far miss', () => {
    const canvas = createMockCanvas(600, 480);
    const r = new CanvasTreeRenderer({ canvas });
    r.render(matureSummerTree(), summerMiddayEnv(), 16);
    expect(r.cachedLeafSlotCount).toBeGreaterThan(0);
    // The mock context records every translate() call. Each leaf draw does a
    // translate(slot.x + swayX, slot.y + swayY) before its ellipse, so the
    // recorded translate args are drawn leaf positions. For a sunny summer
    // tree (no rain/snow/falling-leaf particles) the only translate calls are
    // leaf positions. Hit-testing one of those positions must return a
    // LeafHit — the per-frame sway offset is ±1.5px, well within the
    // PROVISIONAL_RENDER_LEAF_HIT_TOLERANCE_PX (5px) + leaf size (3-6px).
    const calls = canvas._mockContext.calls;
    const translates = calls.filter((c) => c.op === 'translate');
    expect(translates.length).toBeGreaterThan(0);
    let firstHit: { slotIndex: number; tier: number } | null = null;
    let hitCount = 0;
    for (const c of translates) {
      const [x, y] = c.args as [number, number];
      const hit = r.hitTestLeaf(x, y);
      if (hit) {
        hitCount++;
        if (!firstHit) firstHit = hit;
      }
    }
    // At least one drawn leaf position must hit-test positive.
    expect(hitCount).toBeGreaterThan(0);
    expect(firstHit).not.toBeNull();
    expect(firstHit!.slotIndex).toBeGreaterThanOrEqual(0);
    expect(firstHit!.tier).toBeGreaterThanOrEqual(0);
    expect(firstHit!.tier).toBeLessThanOrEqual(2);
    // A point well outside the canvas must miss.
    expect(r.hitTestLeaf(-100, -100)).toBeNull();
    r.dispose();
  });
});

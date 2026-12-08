/**
 * StewardshipDelta — a transient floating "+N"/"−N" that appears next to the
 * AestheticMeter whenever the stewardship score changes.
 *
 * Playtest gap M5: the score changed silently (e.g. 5 → 4 after buying
 * fertilizer that elevated soil contamination) and the player had no model of
 * what helped or hurt. This component diffs the score across renders and
 * floats a signed delta near the meter for ~1.5s so the player sees the
 * immediate consequence of their actions (buying a solar panel → +0.2,
 * over-harvesting → −0.5, etc.).
 *
 * Architecture:
 *   - Subscribes to `selectSustainabilityScore` (the same selector the
 *     AestheticMeter reads). Keeps a ref of the previous value; on change,
 *     sets a `{ delta, at }` state + schedules a clear.
 *   - Pure UI: reads state only, never writes. The float is a CSS-animated
 *     absolutely-positioned span (no canvas, no rAF — lightweight).
 *   - Reduced-motion: the float still shows (text is informational) but the
 *     upward animation is disabled via the `motion-safe:` Tailwind variant.
 *
 * Rule 6: UI-only — reads the score, renders a float. Never touches simState.
 */
'use client';

import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useGameStore, selectSustainabilityScore } from '../../stores/game-store';

/** How long the delta float stays visible (ms). */
const DELTA_VISIBLE_MS = 1800;

interface DeltaFlash {
  readonly delta: number;
  readonly key: number;
}

export function StewardshipDelta(): ReactElement | null {
  const score = useGameStore(selectSustainabilityScore);
  const prevRef = useRef<number | null>(null);
  const [flash, setFlash] = useState<DeltaFlash | null>(null);
  const keyRef = useRef(0);

  useEffect(() => {
    if (score == null) return;
    const prev = prevRef.current;
    prevRef.current = score;
    if (prev == null) return; // first render — no delta to show
    if (score === prev) return;
    const delta = score - prev;
    if (delta === 0) return;
    keyRef.current += 1;
    setFlash({ delta, key: keyRef.current });
    const t = window.setTimeout(() => setFlash(null), DELTA_VISIBLE_MS);
    return () => window.clearTimeout(t);
  }, [score]);

  if (!flash) return null;

  const sign = flash.delta > 0 ? '+' : '';
  const colorClass = flash.delta > 0 ? 'text-leaf-dark' : 'text-accent-2';

  return (
    <span
      key={flash.key}
      aria-live="polite"
      data-testid="stewardship-delta"
      className={`pointer-events-none absolute -top-1 right-0 select-none text-sm font-bold tabular-nums ${colorClass} motion-safe:animate-stewardship-delta`}
    >
      {sign}
      {flash.delta}
    </span>
  );
}

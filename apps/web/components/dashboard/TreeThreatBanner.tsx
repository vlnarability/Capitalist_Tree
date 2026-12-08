/**
 * TreeThreatBanner — a top-level alert banner for the Tree tab.
 *
 * Playtest gap M6: when a pest outbreak / disease / blight fires, the only
 * signal was a one-line entry buried in the Stress Factors sub-panel of the
 * Biology card. A player scanning the Tree tab had no top-level cue that
 * something was actively wrong with the tree. This banner sits ABOVE the
 * Tree tab's panel grid so an active threat is impossible to miss.
 *
 * Sources:
 *   - `tree.damage[]` — recent damage records of type pest/disease/blight
 *     (within the last 7 sim days; older damage is historical, not active).
 *   - `simState.eventState.scheduler.active` — active pest-outbreak /
 *     disease-outbreak / blight events (the engine's event-driven path).
 *
 * Returns `null` when no active threats are present (the banner collapses
 * and the Tree tab renders as before).
 *
 * Rule 6: reads state only, never writes. Narrow selectors per slice.
 */
'use client';

import { useMemo, type ReactElement } from 'react';
import { useGameStore } from '../../stores/game-store';

const SECONDS_PER_DAY = 86_400;
/** Damage records older than this are historical, not an active threat. */
const ACTIVE_DAMAGE_WINDOW_SECONDS = 7 * SECONDS_PER_DAY;

/** Damage-record types that represent an active biological threat. */
const THREAT_DAMAGE_TYPES = new Set(['pest', 'disease', 'blight', 'infestation']);
/** Active-event type ids that represent an active biological threat. */
const THREAT_EVENT_TYPES = new Set([
  'event:pest-outbreak',
  'event:disease-outbreak',
  'event:blight',
  'event:invasive-species',
]);

interface Threat {
  readonly label: string;
  readonly severity: number; // 0..1
  readonly detail: string;
}

/** Human-readable label for a damage type / event id. */
function threatLabel(type: string): string {
  if (type.includes('pest')) return 'Pest outbreak';
  if (type.includes('disease')) return 'Disease outbreak';
  if (type.includes('blight')) return 'Blight';
  if (type.includes('invasive')) return 'Invasive species';
  return 'Active threat';
}

export function TreeThreatBanner(): ReactElement | null {
  const tree = useGameStore((s) => s.simState?.originalTree ?? null);
  const clock = useGameStore((s) => s.simState?.clock ?? null);
  const activeEvents = useGameStore(
    (s) => s.simState?.eventState.scheduler.active ?? null,
  );

  const threats = useMemo<Threat[]>(() => {
    if (!tree || !clock) return [];
    const now = clock.elapsedSeconds;
    const cutoff = now - ACTIVE_DAMAGE_WINDOW_SECONDS;
    const out: Threat[] = [];

    // Recent damage records (pest/disease/blight applied within the window).
    for (const d of tree.damage) {
      if (!THREAT_DAMAGE_TYPES.has(d.type)) continue;
      if (d.appliedAt < cutoff) continue;
      out.push({
        label: threatLabel(d.type),
        severity: d.severity,
        detail: `${Math.round(d.severity * 100)}% severity`,
      });
    }

    // Active scheduled events (pest-outbreak / disease-outbreak / blight).
    if (activeEvents) {
      for (const ev of activeEvents) {
        if (!THREAT_EVENT_TYPES.has(ev.type)) continue;
        out.push({
          label: threatLabel(ev.type),
          severity: 0.7,
          detail: `${Math.round(ev.remaining / SECONDS_PER_DAY * 10) / 10} sim days remaining`,
        });
      }
    }

    return out;
  }, [tree, clock, activeEvents]);

  if (threats.length === 0) return null;

  // De-duplicate by label (a pest damage record + a pest-outbreak event would
  // otherwise show two rows for the same threat).
  const seen = new Set<string>();
  const unique = threats.filter((t) => {
    if (seen.has(t.label)) return false;
    seen.add(t.label);
    return true;
  });

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="tree-threat-banner"
      className="mb-3 rounded-md border-2 border-accent/60 bg-accent/10 p-3"
    >
      <div className="flex items-start gap-2">
        <span className="text-lg leading-none">⚠️</span>
        <div className="flex-1">
          <p className="text-sm font-semibold text-accent-2">
            Active threat{unique.length > 1 ? 's' : ''} on the tree
          </p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {unique.map((t) => (
              <li key={t.label} className="text-xs text-ink-2">
                <span className="font-medium text-ink">{t.label}</span>
                {' — '}
                {t.detail}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[11px] text-ink-soft">
            See the Biology panel (Stress Factors) for details. Consider
            research like Pest-Resistance Breeding, or wait for the threat to
            pass — severe infestations raise mortality risk (GDD §5.6).
          </p>
        </div>
      </div>
    </div>
  );
}

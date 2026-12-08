/**
 * ReforestControls — the "Plant a second tree / restore habitat" action
 * (W68 / playtest M1 — GDD §10 environmental restoration).
 *
 * The ONLY player lever on forest coverage. Pre-fix forest coverage was purely
 * derived from the single tree's canopy (stuck at 0.3 for saplings), so the
 * Great Restoration ending (forest coverage > 0.8) was unreachable. This panel
 * costs $50 per planting + bumps the home region's forest coverage, biodiversity,
 * and soil health (via the `reforest` action → `applyPlayerEnvironmentalImpact`
 * with negative/restoration impacts).
 *
 * Architecture:
 *   - Rule 6: reads state only, dispatches through the store. The engine owns
 *     the cash debit + regional impact.
 *   - TDD §16 selective UI updates: narrow selectors (cash + clock).
 *   - Returns null until simState is published.
 */
'use client';

import { useCallback, type ReactElement } from 'react';
import { useGameStore } from '../../stores/game-store';
import { reforest } from '../../lib/actions';
import { formatMoneyFromStr } from '../../lib/format/money';
import { PROVISIONAL_REFOREST_COST_MINOR } from '@capitalist-tree/shared';
import { Button } from '../common/Button';

export interface ReforestControlsProps {
  readonly className?: string;
}

export function ReforestControls({
  className,
}: ReforestControlsProps = {}): ReactElement | null {
  const personalCash = useGameStore((s) => s.simState?.player.personalCash ?? null);
  const clock = useGameStore((s) => s.simState?.clock ?? null);
  const dispatch = useGameStore((s) => s.dispatch);

  const costStr = PROVISIONAL_REFOREST_COST_MINOR.toString(10);
  const costDisplay = formatMoneyFromStr(costStr);

  const canAfford =
    personalCash !== null && BigInt(personalCash) >= PROVISIONAL_REFOREST_COST_MINOR;

  const onReforest = useCallback(() => {
    if (!clock || !canAfford) return;
    dispatch(reforest(clock.elapsedSeconds));
  }, [clock, canAfford, dispatch]);

  if (personalCash === null || clock === null) return null;

  return (
    <div
      className={`flex flex-col gap-3 ${className ?? ''}`}
      data-testid="reforest-controls"
    >
      <div
        className="rounded border border-leaf/40 bg-leaf/10 p-3"
        data-testid="reforest-summary"
      >
        <span className="text-[10px] uppercase tracking-wider text-ink-soft">
          Reforest (GDD §10)
        </span>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-2xl font-bold tabular-nums text-leaf-dark" data-testid="reforest-cost">
            {costDisplay}
          </span>
          <span className="text-xs text-ink-soft">per planting</span>
        </div>
        <p className="mt-1 text-xs text-ink-2">
          Plant a tree + restore habitat on the home region. Raises forest
          coverage, biodiversity, and soil health — the only direct lever on
          forest coverage.
        </p>
      </div>

      <Button
        tone="active"
        icon="🌳"
        onClick={onReforest}
        disabled={!canAfford}
        data-testid="reforest-button"
      >
        Plant a tree
      </Button>

      {!canAfford ? (
        <p className="text-xs text-accent-2" data-testid="reforest-warning">
          Need {costDisplay} — not enough cash.
        </p>
      ) : null}

      <p className="text-xs text-ink-soft" data-testid="reforest-hint">
        Each planting adds ~5% forest coverage + ~3% biodiversity to the home
        region. Reaching the Great Restoration target (forest coverage &gt; 80%)
        takes many plantings — a long-term eco commitment.
      </p>
    </div>
  );
}

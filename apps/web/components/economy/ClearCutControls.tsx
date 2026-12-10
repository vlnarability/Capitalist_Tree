/**
 * ClearCutControls — the exploit-path "clear-cut forest for timber" action
 * (W71 / playtest 5).
 *
 * The counterpart to ReforestControls. Instead of planting trees, the player
 * cuts down the surrounding forest for a lump-sum timber payout. Each clear-cut:
 *   - Pays timber value proportional to forest coverage (more forest = more timber).
 *   - Reduces forest coverage by 10%.
 *   - Reduces biodiversity (habitat destruction).
 *   - Risks a fine if the player doesn't have a forestry license.
 *
 * The player can buy a forestry license ($500, one-time) to eliminate the fine
 * risk. Without a license, each clear-cut has a 30% chance of a fine = 2× the
 * timber revenue.
 *
 * Architecture:
 *   - Rule 6: reads state only, dispatches through the store.
 *   - TDD §16 selective UI updates: narrow selectors (cash + clock + forest coverage).
 *   - Returns null until simState is published.
 */
'use client';

import { useCallback, type ReactElement } from 'react';
import { useGameStore } from '../../stores/game-store';
import { clearCut, buyForestryLicense } from '../../lib/actions';
import { formatMoneyFromStr } from '../../lib/format/money';
import {
  PROVISIONAL_CLEAR_CUT_TIMBER_VALUE_MINOR,
  PROVISIONAL_CLEAR_CUT_FOREST_REMOVAL,
  PROVISIONAL_FORESTRY_LICENSE_COST_MINOR,
} from '@capitalist-tree/shared';
import { Button } from '../common/Button';

export interface ClearCutControlsProps {
  readonly className?: string;
}

export function ClearCutControls({
  className,
}: ClearCutControlsProps = {}): ReactElement | null {
  const personalCash = useGameStore((s) => s.simState?.player.personalCash ?? null);
  const clock = useGameStore((s) => s.simState?.clock ?? null);
  const forestCoverage = useGameStore((s) => s.simState?.world.environment.forestCoverage ?? null);
  const dispatch = useGameStore((s) => s.dispatch);

  const canAffordLicense =
    personalCash !== null && BigInt(personalCash) >= PROVISIONAL_FORESTRY_LICENSE_COST_MINOR;

  const onClearCut = useCallback(() => {
    if (!clock) return;
    dispatch(clearCut(clock.elapsedSeconds));
  }, [clock, dispatch]);

  const onBuyLicense = useCallback(() => {
    if (!clock || !canAffordLicense) return;
    dispatch(buyForestryLicense(clock.elapsedSeconds));
  }, [clock, canAffordLicense, dispatch]);

  if (personalCash === null || clock === null || forestCoverage === null) return null;

  // Estimate timber value = base × forestCoverage.
  const estimatedTimber = Math.floor(
    Number(PROVISIONAL_CLEAR_CUT_TIMBER_VALUE_MINOR) * forestCoverage,
  );
  const timberDisplay = formatMoneyFromStr(String(estimatedTimber));
  const licenseCostDisplay = formatMoneyFromStr(
    PROVISIONAL_FORESTRY_LICENSE_COST_MINOR.toString(10),
  );

  return (
    <div
      className={`flex flex-col gap-3 ${className ?? ''}`}
      data-testid="clear-cut-controls"
    >
      <div
        className="rounded border border-accent/40 bg-accent/10 p-3"
        data-testid="clear-cut-summary"
      >
        <span className="text-[10px] uppercase tracking-wider text-ink-soft">
          Clear-cut (exploit path)
        </span>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-2xl font-bold tabular-nums text-accent-2" data-testid="clear-cut-timber">
            {timberDisplay}
          </span>
          <span className="text-xs text-ink-soft">est. timber value</span>
        </div>
        <p className="mt-1 text-xs text-ink-2">
          Cut down the surrounding forest for a lump-sum timber payout. Each cut
          removes {(PROVISIONAL_CLEAR_CUT_FOREST_REMOVAL * 100).toFixed(0)}% forest
          coverage + reduces biodiversity. Without a forestry license, there&apos;s a
          30% chance of a fine = 2× the timber value.
        </p>
      </div>

      <Button
        tone="default"
        icon="🪓"
        onClick={onClearCut}
        data-testid="clear-cut-button"
      >
        Clear-cut forest
      </Button>

      <div
        className="rounded border border-ink/20 bg-parchment-2/40 p-3"
        data-testid="forestry-license"
      >
        <span className="text-[10px] uppercase tracking-wider text-ink-soft">
          Forestry license
        </span>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-lg font-bold tabular-nums text-ink" data-testid="license-cost">
            {licenseCostDisplay}
          </span>
          <span className="text-xs text-ink-soft">one-time purchase</span>
        </div>
        <p className="mt-1 text-xs text-ink-2">
          Eliminates the fine risk for all future clear-cuts. A wise investment
          for a committed logger.
        </p>
        <Button
          tone="default"
          onClick={onBuyLicense}
          disabled={!canAffordLicense}
          data-testid="buy-license-button"
          className="mt-2"
        >
          Buy forestry license
        </Button>
        {!canAffordLicense ? (
          <p className="mt-1 text-xs text-accent-2" data-testid="license-warning">
            Need {licenseCostDisplay} — not enough cash.
          </p>
        ) : null}
      </div>
    </div>
  );
}

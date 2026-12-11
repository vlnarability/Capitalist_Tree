/**
 * RegionMap — the 3×3 world map view (W71 / Phase 1B).
 *
 * Shows all 9 regions on a grid, color-coded by health (biodiversity +
 * forest coverage). Owned regions are highlighted; unowned adjacent regions
 * show a "Purchase" button.
 *
 * Rule 6: reads state only, dispatches through the store.
 */
'use client';

import { useCallback, type ReactElement } from 'react';
import { useGameStore } from '../../stores/game-store';
import { purchaseRegion } from '../../lib/actions';
import { formatMoneyFromStr } from '../../lib/format/money';
import { PROVISIONAL_REGION_PURCHASE_COST_MINOR } from '@capitalist-tree/shared';

export interface RegionMapProps {
  readonly className?: string;
}

export function RegionMap({ className }: RegionMapProps = {}): ReactElement | null {
  const regions = useGameStore((s) => s.simState?.eventState.global.regions ?? null);
  const clock = useGameStore((s) => s.simState?.clock ?? null);
  const personalCash = useGameStore((s) => s.simState?.player.personalCash ?? null);
  const dispatch = useGameStore((s) => s.dispatch);

  const onPurchase = useCallback(
    (regionId: string) => {
      if (!clock) return;
      dispatch(purchaseRegion(regionId, clock.elapsedSeconds));
    },
    [clock, dispatch],
  );

  if (regions === null || clock === null || personalCash === null) return null;

  const costDisplay = formatMoneyFromStr(PROVISIONAL_REGION_PURCHASE_COST_MINOR.toString(10));
  const canAfford = BigInt(personalCash) >= PROVISIONAL_REGION_PURCHASE_COST_MINOR;

  // Build a 3×3 grid from the regions array.
  const grid: (typeof regions[number] | null)[][] = [
    [null, null, null],
    [null, null, null],
    [null, null, null],
  ];
  for (const r of regions) {
    if (r.gridX >= 0 && r.gridX <= 2 && r.gridY >= 0 && r.gridY <= 2) {
      grid[r.gridY]![r.gridX] = r;
    }
  }

  // Check if a region is adjacent to any owned region.
  const isAdjacentToOwned = (r: typeof regions[number]): boolean => {
    const owned = regions.filter((o) => o.ownedByPlayer);
    return owned.some((o) => {
      const dx = Math.abs(o.gridX - r.gridX);
      const dy = Math.abs(o.gridY - r.gridY);
      return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
    });
  };

  return (
    <div
      className={`flex flex-col gap-3 ${className ?? ''}`}
      data-testid="region-map"
    >
      <span className="text-[10px] uppercase tracking-wider text-ink-soft">
        World Map (3×3 Grid)
      </span>
      <div className="grid grid-cols-3 gap-1.5" data-testid="region-grid">
        {grid.map((row, y) =>
          row.map((region, x) => {
            if (!region) {
              return (
                <div
                  key={`empty-${x}-${y}`}
                  className="aspect-square rounded border border-ink/10 bg-parchment-2/20"
                />
              );
            }
            const health = (region.biodiversity + region.forestCoverage) / 2;
            const healthColor =
              health > 0.6 ? 'border-leaf/50 bg-leaf/10' :
              health > 0.3 ? 'border-brass/50 bg-brass/10' :
              'border-accent/50 bg-accent/10';
            const owned = region.ownedByPlayer;
            const adjacent = !owned && isAdjacentToOwned(region);
            return (
              <div
                key={region.id}
                className={`aspect-square rounded border-2 p-1.5 text-center ${healthColor} ${owned ? 'ring-2 ring-leaf' : ''}`}
                data-testid={`region-cell-${x}-${y}`}
              >
                <p className="text-[10px] font-semibold text-ink-2 truncate">{region.name}</p>
                <p className="text-[9px] text-ink-soft">
                  Bio: {Math.round(region.biodiversity * 100)}%
                </p>
                <p className="text-[9px] text-ink-soft">
                  Forest: {Math.round(region.forestCoverage * 100)}%
                </p>
                {owned ? (
                  <p className="mt-0.5 text-[9px] font-bold text-leaf-dark">OWNED</p>
                ) : adjacent ? (
                  <button
                    onClick={() => onPurchase(region.id)}
                    disabled={!canAfford}
                    className="mt-0.5 rounded bg-leaf/20 px-1 py-0.5 text-[8px] font-medium text-leaf-dark hover:bg-leaf/30 disabled:opacity-40"
                    data-testid={`purchase-region-${region.id}`}
                  >
                    Buy {costDisplay}
                  </button>
                ) : (
                  <p className="mt-0.5 text-[8px] text-ink-soft/50">Locked</p>
                )}
              </div>
            );
          }),
        )}
      </div>
      <p className="text-xs text-ink-soft">
        Owned regions are highlighted. Adjacent regions can be purchased for {costDisplay}.
        Pollution drifts between adjacent regions.
      </p>
    </div>
  );
}

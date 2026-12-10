/**
 * Lumber market definition (W71 / playtest 5).
 *
 * Lumber is the processed output of the sawmill — raw timber from clear-cutting
 * is converted into lumber, which sells for a higher price. The player can sell
 * lumber directly into this market (via the sawmill's operate-business action)
 * or buy it for the equipment-factory supply chain.
 *
 * PROVISIONAL pricing per GDD §17. $25.00 / lumber unit = 2500 minor units.
 * This is ~2.5× the raw timber price ($10/unit), making sawmill processing
 * a profitable mid-game investment for the exploit path.
 */
import type { MarketDefinition } from './index.js';

export const LUMBER_MARKET: MarketDefinition = {
  id: 'market:lumber',
  commodityId: 'resource:lumber',
  basePrice: '2500', // $25.00 / unit (PROVISIONAL — ~2.5× raw timber)
  category: 'consumable',
  unit: 'unit',
  // Lumber is cheaper abroad (0.7×) — industrial regions have established
  // forestry operations, so importing lumber beats the domestic price.
  foreignPriceMultiplier: 0.7,
  description:
    'Processed lumber from the sawmill. Sells for ~2.5× the raw timber ' +
    'price, making sawmill processing a profitable mid-game investment ' +
    'for the exploit path. Also consumed by the equipment-factory supply ' +
    'chain (GDD §8.2).',
};

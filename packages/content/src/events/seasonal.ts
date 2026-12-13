/**
 * Seasonal event definitions (W71 / Phase 4A).
 *
 * Each season has 2-3 possible events — some positive, some negative, some
 * choice-driven. The EventSystem rolls which event fires at the start of
 * each season (deterministic from the RNG seed). Events are announced 5 days
 * in advance (visible on the World tab's event calendar).
 *
 * These events are pure data — the EventSystem reads them via the existing
 * `getEventDefinitionById` lookup. The seasonal scheduling logic lives in
 * the EventSystem (Phase 4A engine work).
 */
import type { EventDefinition } from '@capitalist-tree/shared';

// ============================================================================
// Spring events
// ============================================================================

export const BLOOM_FESTIVAL: EventDefinition = {
  id: 'event:bloom-festival',
  name: 'Bloom Festival',
  description:
    'The tree bursts into bloom, attracting visitors + pollinators. ' +
    'Harvest revenue increases by 10% for 5 days.',
  category: 'environmental',
  severityRange: ['minor', 'moderate'],
  durationRange: [5, 5],
  effects: {
    // The EventSystem applies a temporary revenue multiplier (engine-side).
    biodiversity: 0.02,
  },
  triggerConditions: ['season = spring'],
  probabilityWeight: 1.0,
};

export const LATE_FROST: EventDefinition = {
  id: 'event:late-frost',
  name: 'Late Frost',
  description:
    'An unexpected frost damages new growth. Photosynthesis drops by 15% ' +
    'for 3 days.',
  category: 'environmental',
  severityRange: ['minor', 'moderate'],
  durationRange: [3, 3],
  effects: {
    forestCoverage: -0.01,
  },
  triggerConditions: ['season = spring'],
  probabilityWeight: 0.8,
};

// ============================================================================
// Summer events
// ============================================================================

export const TOURIST_SEASON: EventDefinition = {
  id: 'event:tourist-season',
  name: 'Tourist Season',
  description:
    'Tourists flock to the region to see the ecosystem. If biodiversity ' +
    '> 50%, the player earns a $200 bonus from visitor spending.',
  category: 'economic',
  severityRange: ['minor', 'moderate'],
  durationRange: [7, 7],
  effects: {},
  triggerConditions: ['season = summer', 'biodiversity > 0.5'],
  probabilityWeight: 1.0,
};

export const HEAT_WAVE_SUMMER: EventDefinition = {
  id: 'event:summer-heat-wave',
  name: 'Summer Heat Wave',
  description:
    'A prolonged heat wave stresses the tree. Stress increases by 20% ' +
    'for the duration.',
  category: 'environmental',
  severityRange: ['moderate', 'severe'],
  durationRange: [5, 10],
  effects: {
    forestCoverage: -0.02,
  },
  triggerConditions: ['season = summer'],
  probabilityWeight: 0.9,
};

// ============================================================================
// Autumn events
// ============================================================================

export const HARVEST_PREMIUM: EventDefinition = {
  id: 'event:harvest-premium',
  name: 'Harvest Premium',
  description:
    'The autumn harvest yields premium-quality leaves. Leaf value ' +
    'increases by 50% for 5 days.',
  category: 'economic',
  severityRange: ['minor', 'moderate'],
  durationRange: [5, 5],
  effects: {},
  triggerConditions: ['season = autumn'],
  probabilityWeight: 1.0,
};

export const WILDFIRE_RISK: EventDefinition = {
  id: 'event:wildfire-risk',
  name: 'Wildfire Risk',
  description:
    'Dry conditions create a wildfire risk. If forest coverage < 30%, ' +
    'a wildfire ignites, destroying 20% of remaining forest.',
  category: 'environmental',
  severityRange: ['moderate', 'severe'],
  durationRange: [3, 7],
  effects: {
    forestCoverage: -0.1,
    biodiversity: -0.05,
  },
  triggerConditions: ['season = autumn', 'forestCoverage < 0.3'],
  probabilityWeight: 0.7,
};

// ============================================================================
// Winter events
// ============================================================================

export const WINTER_DORMANCY: EventDefinition = {
  id: 'event:winter-dormancy',
  name: 'Winter Dormancy',
  description:
    'The tree enters dormancy. Growth pauses, but stress decays 2× faster ' +
    '(the tree rests).',
  category: 'environmental',
  severityRange: ['minor', 'minor'],
  durationRange: [30, 30],
  effects: {},
  triggerConditions: ['season = winter'],
  probabilityWeight: 1.0,
};

export const WINTER_MARKET: EventDefinition = {
  id: 'event:winter-market',
  name: 'Winter Market',
  description:
    'Lumber prices rise 30% for the winter as construction demand peaks. ' +
    'A good time to sell lumber if you have a sawmill.',
  category: 'economic',
  severityRange: ['minor', 'moderate'],
  durationRange: [20, 30],
  effects: {},
  triggerConditions: ['season = winter'],
  probabilityWeight: 1.0,
};

// ============================================================================
// Dynamic market events (not season-tied)
// ============================================================================

export const LUMBER_BOOM: EventDefinition = {
  id: 'event:lumber-boom',
  name: 'Lumber Boom',
  description:
    'Lumber price triples for 10 days. Clear-cutters rush to exploit; ' +
    'eco-players can sell banked lumber at a premium.',
  category: 'economic',
  severityRange: ['moderate', 'moderate'],
  durationRange: [10, 10],
  effects: {},
  triggerConditions: [],
  probabilityWeight: 0.3,
};

export const FERTILIZER_SHORTAGE: EventDefinition = {
  id: 'event:fertilizer-shortage',
  name: 'Fertilizer Shortage',
  description:
    'Fertilizer price 5× for 15 days. Eco-players with composting ' +
    'facilities gain an advantage.',
  category: 'economic',
  severityRange: ['moderate', 'moderate'],
  durationRange: [15, 15],
  effects: {},
  triggerConditions: [],
  probabilityWeight: 0.3,
};

export const CARBON_TAX_HIKE: EventDefinition = {
  id: 'event:carbon-tax-hike',
  name: 'Carbon Tax Hike',
  description:
    'The carbon tax rate doubles for 20 days. Exploit-players pay more; ' +
    'eco-players with carbon credits profit.',
  category: 'policy',
  severityRange: ['moderate', 'severe'],
  durationRange: [20, 20],
  effects: {},
  triggerConditions: [],
  probabilityWeight: 0.3,
};

export const GREEN_SUBSIDY: EventDefinition = {
  id: 'event:green-subsidy',
  name: 'Green Subsidy',
  description:
    'The government pays $50/day for every active solar panel for 10 ' +
    'days. Eco-players get a windfall.',
  category: 'policy',
  severityRange: ['minor', 'moderate'],
  durationRange: [10, 10],
  effects: {},
  triggerConditions: [],
  probabilityWeight: 0.3,
};

export const TRADE_WAR: EventDefinition = {
  id: 'event:trade-war',
  name: 'Trade War',
  description:
    'Import/export tariffs double for 15 days. Self-sufficient players ' +
    'are unaffected; trade-dependent players suffer.',
  category: 'policy',
  severityRange: ['moderate', 'severe'],
  durationRange: [15, 15],
  effects: {},
  triggerConditions: [],
  probabilityWeight: 0.3,
};

// ============================================================================
// Seasonal + market event arrays
// ============================================================================

export const SEASONAL_EVENTS: readonly EventDefinition[] = Object.freeze([
  BLOOM_FESTIVAL,
  LATE_FROST,
  TOURIST_SEASON,
  HEAT_WAVE_SUMMER,
  HARVEST_PREMIUM,
  WILDFIRE_RISK,
  WINTER_DORMANCY,
  WINTER_MARKET,
]);

export const MARKET_EVENTS: readonly EventDefinition[] = Object.freeze([
  LUMBER_BOOM,
  FERTILIZER_SHORTAGE,
  CARBON_TAX_HIKE,
  GREEN_SUBSIDY,
  TRADE_WAR,
]);

export const ALL_NEW_EVENTS: readonly EventDefinition[] = Object.freeze([
  ...SEASONAL_EVENTS,
  ...MARKET_EVENTS,
]);

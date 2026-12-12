/**
 * Eco businesses — restorative enterprises (W71 / Phase 2A).
 *
 * These businesses follow the same BusinessTypeDefinition pattern as the
 * exploit-path businesses (sawmill, factory farm, etc.) but have POSITIVE
 * environmental impacts (negative carbonEmissions = sequestration, negative
 * soilDegradation = soil improvement, etc.). They generate revenue while
 * restoring the ecosystem — the eco-path's answer to the exploit economy.
 *
 * Each eco business is a supply-chain level 5 (application tier) — they
 * consume resources (water, seeds, organic waste) and produce sellable
 * goods (honey, biochar, food, tourism services) while passively improving
 * the environment.
 *
 * PROVISIONAL: every numeric field per GDD §17. Costs are bigint minor
 * units as string (TDD §10.1).
 */
import type { BusinessTypeDefinition } from '@capitalist-tree/shared';

// ============================================================================
// Seed Bank — stores genetic material, insurance against extinction events.
// ============================================================================
export const SEED_BANK: BusinessTypeDefinition = {
  id: 'business:seed-bank',
  name: 'Seed Bank',
  description:
    'A cryogenic storage facility that preserves genetic material from ' +
    'native species. Provides insurance against extinction events — if ' +
    'biodiversity would drop below 50%, the bank automatically restores ' +
    '10% (one-time per event). Each stored species adds +2% to the ' +
    'biodiversity ceiling.',
  category: 'application',
  supplyChainLevel: 5,
  defaultProduction: {
    inputResourceIds: [],
    outputResourceId: 'resource:seeds',
    rate: 1,
    efficiency: 1.0,
  },
  baseCost: '50000', // $500
  baseEmployees: 2,
  baseWageRate: '400', // $4.00
  baseEnvironmentalImpact: {
    carbonEmissions: -0.2, // sequestration via genetic preservation
    waterConsumption: 0,
    soilDegradation: 0,
    pollution: 0,
    landDisturbance: 0,
    biodiversityImpact: -0.05, // passive biodiversity recovery
  },
  baseValuation: '60000', // $600
  marketParticipation: ['market:seeds'],
  supportedActions: [
    'purchase-business', 'operate-business', 'sell-business',
    'take-loan', 'repay-loan', 'hire-employees', 'lay-off-employees',
    'set-business-status',
  ],
};

// ============================================================================
// Wetland Restoration — boosts water + biodiversity, reduces flood severity.
// ============================================================================
export const WETLAND_RESTORATION: BusinessTypeDefinition = {
  id: 'business:wetland-restoration',
  name: 'Wetland Restoration',
  description:
    'Converts degraded land into wetlands — a biodiversity multiplier + ' +
    'water filtration system. Boosts the home region\'s water availability ' +
    'by 20% and provides passive biodiversity recovery. Reduces flood ' +
    'event severity by 50%.',
  category: 'application',
  supplyChainLevel: 5,
  defaultProduction: {
    inputResourceIds: [],
    outputResourceId: 'resource:water',
    rate: 5,
    efficiency: 1.0,
  },
  baseCost: '20000', // $200
  baseEmployees: 1,
  baseWageRate: '350', // $3.50
  baseEnvironmentalImpact: {
    carbonEmissions: -0.3,
    waterConsumption: -5, // generates water (negative consumption = production)
    soilDegradation: -0.02,
    pollution: -0.1, // filtration
    landDisturbance: 0,
    biodiversityImpact: -0.08,
  },
  baseValuation: '30000', // $300
  marketParticipation: ['market:water'],
  supportedActions: [
    'purchase-business', 'operate-business', 'sell-business',
    'take-loan', 'repay-loan', 'hire-employees', 'lay-off-employees',
    'set-business-status',
  ],
};

// ============================================================================
// Pollinator Sanctuary — boosts photosynthesis 15%, requires bio > 60%.
// ============================================================================
export const POLLINATOR_SANCTUARY: BusinessTypeDefinition = {
  id: 'business:pollinator-sanctuary',
  name: 'Pollinator Sanctuary',
  description:
    'A dedicated habitat for bees, butterflies, and other pollinators ' +
    'that boosts the original tree\'s photosynthesis rate by 15%. ' +
    'Requires biodiversity > 60% to function (pollinators need diverse ' +
    'habitat). If biodiversity drops below 60%, the sanctuary goes ' +
    'dormant until biodiversity recovers.',
  category: 'application',
  supplyChainLevel: 5,
  defaultProduction: {
    inputResourceIds: [],
    outputResourceId: 'resource:food',
    rate: 2,
    efficiency: 1.0,
  },
  baseCost: '15000', // $150
  baseEmployees: 1,
  baseWageRate: '350', // $3.50
  baseEnvironmentalImpact: {
    carbonEmissions: -0.1,
    waterConsumption: 0,
    soilDegradation: 0,
    pollution: 0,
    landDisturbance: 0,
    biodiversityImpact: -0.03,
  },
  baseValuation: '20000', // $200
  marketParticipation: ['market:food'],
  supportedActions: [
    'purchase-business', 'operate-business', 'sell-business',
    'take-loan', 'repay-loan', 'hire-employees', 'lay-off-employees',
    'set-business-status',
  ],
};

// ============================================================================
// Eco-Tourism Lodge — revenue scales with bio + forest coverage.
// ============================================================================
export const ECO_TOURISM_LODGE: BusinessTypeDefinition = {
  id: 'business:eco-tourism-lodge',
  name: 'Eco-Tourism Lodge',
  description:
    'A business that generates passive income from tourists who visit ' +
    'to see the pristine ecosystem. Revenue scales with biodiversity + ' +
    'forest coverage: at 80%/80% it generates $100/day; at 50%/50% ' +
    '$30/day; below 30% biodiversity it generates nothing. Creates 3 ' +
    'jobs. The bridge between eco and economy.',
  category: 'application',
  supplyChainLevel: 5,
  defaultProduction: {
    inputResourceIds: [],
    outputResourceId: 'resource:food',
    rate: 8,
    efficiency: 1.0,
  },
  baseCost: '80000', // $800
  baseEmployees: 3,
  baseWageRate: '450', // $4.50
  baseEnvironmentalImpact: {
    carbonEmissions: -0.1,
    waterConsumption: 1,
    soilDegradation: 0,
    pollution: 0,
    landDisturbance: 0.01,
    biodiversityImpact: -0.01,
  },
  baseValuation: '120000', // $1200
  marketParticipation: ['market:food'],
  supportedActions: [
    'purchase-business', 'operate-business', 'sell-business',
    'take-loan', 'repay-loan', 'hire-employees', 'lay-off-employees',
    'set-business-status',
  ],
};

// ============================================================================
// Riparian Buffer — reduces runoff 80%, boosts aquatic biodiversity.
// ============================================================================
export const RIPARIAN_BUFFER: BusinessTypeDefinition = {
  id: 'business:riparian-buffer',
  name: 'Riparian Buffer',
  description:
    'Vegetated strips along waterways that filter runoff + protect water ' +
    'quality. Reduces nutrient runoff by 80% + boosts aquatic biodiversity ' +
    'by 0.3%/day. Provides a natural flood barrier — flood events are ' +
    '40% less severe in regions with riparian buffers.',
  category: 'application',
  supplyChainLevel: 5,
  defaultProduction: {
    inputResourceIds: [],
    outputResourceId: 'resource:water',
    rate: 3,
    efficiency: 1.0,
  },
  baseCost: '6000', // $60
  baseEmployees: 0,
  baseWageRate: '0',
  baseEnvironmentalImpact: {
    carbonEmissions: -0.15,
    waterConsumption: -2,
    soilDegradation: -0.01,
    pollution: -0.08, // filtration
    landDisturbance: 0,
    biodiversityImpact: -0.04,
  },
  baseValuation: '8000', // $80
  marketParticipation: ['market:water'],
  supportedActions: [
    'purchase-business', 'operate-business', 'sell-business',
    'set-business-status',
  ],
};

// ============================================================================
// Biochar Facility — waste → permanent soil health + carbon sequestration.
// ============================================================================
export const BIOCHAR_FACILITY: BusinessTypeDefinition = {
  id: 'business:biochar-facility',
  name: 'Biochar Facility',
  description:
    'A kiln that converts dead organic matter (fallen branches, harvested ' +
    'foliage, pest-damaged leaves) into biochar — a stable carbon-' +
    'sequestration soil amendment. Each batch permanently increases soil ' +
    'health by 2% + sequesters 0.1 tons CO₂.',
  category: 'application',
  supplyChainLevel: 5,
  defaultProduction: {
    inputResourceIds: [],
    outputResourceId: 'resource:fertilizer',
    rate: 3,
    efficiency: 1.0,
  },
  baseCost: '40000', // $400
  baseEmployees: 2,
  baseWageRate: '400', // $4.00
  baseEnvironmentalImpact: {
    carbonEmissions: -0.5, // strong sequestration
    waterConsumption: 1,
    soilDegradation: -0.05, // permanent soil improvement
    pollution: 0,
    landDisturbance: 0,
    biodiversityImpact: 0,
  },
  baseValuation: '50000', // $500
  marketParticipation: ['market:fertilizer'],
  supportedActions: [
    'purchase-business', 'operate-business', 'sell-business',
    'take-loan', 'repay-loan', 'hire-employees', 'lay-off-employees',
    'set-business-status',
  ],
};

// ============================================================================
// Beekeeping Apiary — honey revenue + pollination, requires bio > 40%.
// ============================================================================
export const BEEKEEPING_APIARY: BusinessTypeDefinition = {
  id: 'business:beekeeping-apiary',
  name: 'Beekeeping Apiary',
  description:
    'A modular apiary system that produces honey (sellable at $15/unit) ' +
    '+ boosts crop yields by 25% (pollination services). Requires ' +
    'biodiversity > 40% to survive — below that, the bees lack forage ' +
    'and the hive collapses.',
  category: 'application',
  supplyChainLevel: 5,
  defaultProduction: {
    inputResourceIds: [],
    outputResourceId: 'resource:food',
    rate: 5,
    efficiency: 1.0,
  },
  baseCost: '12000', // $120
  baseEmployees: 1,
  baseWageRate: '350', // $3.50
  baseEnvironmentalImpact: {
    carbonEmissions: -0.05,
    waterConsumption: 0,
    soilDegradation: 0,
    pollution: 0,
    landDisturbance: 0,
    biodiversityImpact: -0.02,
  },
  baseValuation: '15000', // $150
  marketParticipation: ['market:food'],
  supportedActions: [
    'purchase-business', 'operate-business', 'sell-business',
    'take-loan', 'repay-loan', 'hire-employees', 'lay-off-employees',
    'set-business-status',
  ],
};

// ============================================================================
// Permaculture Food Forest — self-sustaining income + food + biodiversity.
// ============================================================================
export const PERMACULTURE_FOOD_FOREST: BusinessTypeDefinition = {
  id: 'business:permaculture-food-forest',
  name: 'Permaculture Food Forest',
  description:
    'A self-sustaining multi-story food production system that mimics a ' +
    'natural forest ecosystem. Combines canopy trees, understory fruit ' +
    'trees, shrubs, ground cover, and root crops. Generates $40/day in ' +
    'diverse food products with zero maintenance. Requires biodiversity ' +
    '> 50% + soil health > 60% to establish.',
  category: 'application',
  supplyChainLevel: 5,
  defaultProduction: {
    inputResourceIds: [],
    outputResourceId: 'resource:food',
    rate: 10,
    efficiency: 1.0,
  },
  baseCost: '50000', // $500
  baseEmployees: 0, // self-sustaining
  baseWageRate: '0',
  baseEnvironmentalImpact: {
    carbonEmissions: -0.4,
    waterConsumption: -3, // self-watering via root system
    soilDegradation: -0.03,
    pollution: 0,
    landDisturbance: 0,
    biodiversityImpact: -0.06,
  },
  baseValuation: '70000', // $700
  marketParticipation: ['market:food'],
  supportedActions: [
    'purchase-business', 'operate-business', 'sell-business',
    'set-business-status',
  ],
};

// ============================================================================
// Eco business registry.
// ============================================================================
export const ECO_BUSINESSES: readonly BusinessTypeDefinition[] = Object.freeze([
  SEED_BANK,
  WETLAND_RESTORATION,
  POLLINATOR_SANCTUARY,
  ECO_TOURISM_LODGE,
  RIPARIAN_BUFFER,
  BIOCHAR_FACILITY,
  BEEKEEPING_APIARY,
  PERMACULTURE_FOOD_FOREST,
]);

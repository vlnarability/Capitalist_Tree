/**
 * Eco gap-closer events (W71 / Phase 5).
 *
 * These events make the eco path a fight against forces that want to destroy
 * what the player has built. They add tension (currently rated 7/10 → target 10/10).
 *
 * Pure data — the EventSystem reads these via getEventDefinitionById.
 */
import type { EventDefinition } from '@capitalist-tree/shared';

// ============================================================================
// Eco-T1: Invasive Species Invasion
// ============================================================================

export const INVASIVE_SPECIES_INVASION: EventDefinition = {
  id: 'event:invasive-species-invasion',
  name: 'Invasive Species Invasion',
  description:
    'An invasive species arrives in the region, targeting the player\'s ' +
    'highest-value eco asset. The player has 10 days to respond via a ' +
    'Biosecurity Response action ($100 + requires biodiversity > 50%). ' +
    'If they fail to respond, the targeted asset is destroyed + ' +
    'biodiversity drops 10%.',
  category: 'biological',
  severityRange: ['moderate', 'severe'],
  durationRange: [10, 10],
  effects: {
    biodiversity: -0.05,
  },
  triggerConditions: ['biodiversity > 0.5'],
  probabilityWeight: 0.6,
};

// ============================================================================
// Eco-T2: Climate Tipping Points (irreversible thresholds)
// ============================================================================

export const PERMAFROST_RELEASE: EventDefinition = {
  id: 'event:permafrost-release',
  name: 'Permafrost Methane Release',
  description:
    'The global temperature anomaly has exceeded 2°C. Permafrost melts, ' +
    'releasing methane — temperature jumps +0.5°C PERMANENTLY. This ' +
    'tipping point is irreversible.',
  category: 'environmental',
  severityRange: ['severe', 'catastrophic'],
  durationRange: [1, 1],
  effects: {
    // The engine applies a permanent +0.5°C to globalTemperature.
  },
  triggerConditions: ['globalTemperatureAnomaly > 2.0'],
  probabilityWeight: 1.0,
};

export const CARBON_SINK_COLLAPSE: EventDefinition = {
  id: 'event:carbon-sink-collapse',
  name: 'Forest Carbon Sink Collapse',
  description:
    'Warming has pushed the forest past its tipping point — it shifts ' +
    'from carbon sink to carbon source. Forest coverage declines 1%/day ' +
    'GLOBALLY until reversed. The Great Restoration ending becomes ' +
    'harder to reach.',
  category: 'environmental',
  severityRange: ['severe', 'catastrophic'],
  durationRange: [30, 60],
  effects: {
    forestCoverage: -0.05,
  },
  triggerConditions: ['globalTemperatureAnomaly > 2.5'],
  probabilityWeight: 0.8,
};

// ============================================================================
// Eco-T3: Political Backlash (Industrial Lobby)
// ============================================================================

export const INDUSTRIAL_LOBBY_BACKLASH: EventDefinition = {
  id: 'event:industrial-lobby-backlash',
  name: 'Industrial Lobby Backlash',
  description:
    'The Industrial Lobby has gained enough influence to push back ' +
    'against eco policies. Environmental regulations are weakened (-10%) ' +
    'and a misinformation campaign temporarily reduces stewardship by 1.',
  category: 'policy',
  severityRange: ['moderate', 'severe'],
  durationRange: [15, 30],
  effects: {},
  triggerConditions: ['faction:industrial-lobby > 0.5'],
  probabilityWeight: 0.7,
};

export const ZONING_REFORM_THREAT: EventDefinition = {
  id: 'event:zoning-reform',
  name: 'Zoning Reform',
  description:
    'The Industrial Lobby\'s influence exceeds 70%. They trigger a ' +
    'Zoning Reform that converts one of the player\'s eco assets into ' +
    'a developable parcel. The asset is destroyed (player gets $200 ' +
    'compensation).',
  category: 'policy',
  severityRange: ['severe', 'severe'],
  durationRange: [1, 1],
  effects: {},
  triggerConditions: ['faction:industrial-lobby > 0.7'],
  probabilityWeight: 1.0,
};

// ============================================================================
// Eco-T4: Ecosystem Collapse Cascade
// ============================================================================

export const COLLAPSE_CASCADE: EventDefinition = {
  id: 'event:collapse-cascade',
  name: 'Ecosystem Collapse Cascade',
  description:
    'A critical indicator has dropped below 30%, triggering a cascade. ' +
    'The low indicator drags down the others: biodiversity < 30% → ' +
    'forest declines (no seed dispersal); forest < 30% → soil declines ' +
    '(erosion); soil < 30% → biodiversity declines (nutrient loss). ' +
    'Emergency actions cost 2× normal. Break the cascade by investing ' +
    'heavily in the weakest indicator.',
  category: 'environmental',
  severityRange: ['severe', 'catastrophic'],
  durationRange: [10, 30],
  effects: {
    biodiversity: -0.03,
    forestCoverage: -0.03,
  },
  triggerConditions: ['biodiversity < 0.3 OR forestCoverage < 0.3 OR soilHealth < 0.3'],
  probabilityWeight: 0.5,
};

// ============================================================================
// Eco gap-closer events array
// ============================================================================

export const ECO_GAP_CLOSER_EVENTS: readonly EventDefinition[] = Object.freeze([
  INVASIVE_SPECIES_INVASION,
  PERMAFROST_RELEASE,
  CARBON_SINK_COLLAPSE,
  INDUSTRIAL_LOBBY_BACKLASH,
  ZONING_REFORM_THREAT,
  COLLAPSE_CASCADE,
]);

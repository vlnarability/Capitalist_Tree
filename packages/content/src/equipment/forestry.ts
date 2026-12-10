/**
 * Forestry equipment — logging automation tiers 1–3 (W71 / playtest 5).
 *
 * The exploit-path counterpart to harvesting equipment. Each tier automates
 * the `clear-cut` action when its policy fires (typically a `threshold` on
 * forest coverage, or a `schedule` policy). Higher tiers clear-cut more
 * forest per run and are more fuel-efficient — the pillar-4 exploitation
 * efficiency vs environmental damage trade-off.
 *
 *   Tier 1 — Chainsaw: manual, low throughput, low cost. Entry-level logging.
 *   Tier 2 — Mechanical Harvester: vehicle-mounted, medium throughput, gas-powered.
 *   Tier 3 — Industrial Forwarder: automated, high throughput, diesel-powered.
 *
 * Forestry equipment produces timber (credited via the clear-cut handler's
 * authority → player transfer) rather than consuming resources; a policy
 * that fires with no forest coverage is skipped (`condition-not-met`).
 *
 * PROVISIONAL: every numeric field per GDD §17. Costs are bigint minor units
 * as string (TDD §10.1).
 */
import type { EquipmentDefinition } from '@capitalist-tree/shared';

export const LOGGER_T1: EquipmentDefinition = {
  id: 'equipment:logger-t1',
  name: 'Chainsaw',
  description:
    'A gas-powered chainsaw for felling trees. Entry-level logging ' +
    'automation — fires the clear-cut action when forest coverage is ' +
    'above a threshold. Low throughput, low cost, mild pollution.',
  category: 'harvesting',
  tier: 1,
  cost: '5000', // $50.00
  baseEnergyConsumption: 0.5, // gas-powered (kWh/day)
  baseMaintenanceCost: '5', // $0.05 / sim day
  baseEnvironmentalImpact: {
    carbonEmissions: 0.3, // gas exhaust
    waterConsumption: 0,
    soilDegradation: 0.02, // soil compaction from felling
    pollution: 0.05, // oil/fuel runoff
    landDisturbance: 0.05, // forest removal (scaled by clear-cut action)
    biodiversityImpact: 0.03, // habitat disruption
  },
  supportedActions: ['clear-cut'],
  supportedPolicies: ['threshold', 'schedule'],
};

export const LOGGER_T2: EquipmentDefinition = {
  id: 'equipment:logger-t2',
  name: 'Mechanical Harvester',
  description:
    'A tractor-mounted harvester that fells, delimbs, and bucks trees ' +
    'in one pass. Medium throughput, gas-powered. Requires ' +
    'Autonomous Harvesting research.',
  category: 'harvesting',
  tier: 2,
  cost: '20000', // $200.00
  baseEnergyConsumption: 2.0, // larger engine
  baseMaintenanceCost: '15', // $0.15 / sim day
  baseEnvironmentalImpact: {
    carbonEmissions: 0.8,
    waterConsumption: 0,
    soilDegradation: 0.05,
    pollution: 0.1,
    landDisturbance: 0.1,
    biodiversityImpact: 0.05,
  },
  supportedActions: ['clear-cut'],
  supportedPolicies: ['threshold', 'schedule'],
  requiredResearch: 'research:autonomous-harvesting',
};

export const LOGGER_T3: EquipmentDefinition = {
  id: 'equipment:logger-t3',
  name: 'Industrial Forwarder',
  description:
    'A diesel-powered forwarder that hauls felled logs from the forest ' +
    'to the processing facility. Highest throughput, fully automated. ' +
    'Requires Autonomous Harvesting research.',
  category: 'harvesting',
  tier: 3,
  cost: '80000', // $800.00
  baseEnergyConsumption: 5.0, // diesel engine
  baseMaintenanceCost: '40', // $0.40 / sim day
  baseEnvironmentalImpact: {
    carbonEmissions: 2.0,
    waterConsumption: 0,
    soilDegradation: 0.1,
    pollution: 0.2,
    landDisturbance: 0.2,
    biodiversityImpact: 0.1,
  },
  supportedActions: ['clear-cut'],
  supportedPolicies: ['threshold', 'schedule'],
  requiredResearch: 'research:autonomous-harvesting',
};

export const FORESTRY_EQUIPMENT: readonly EquipmentDefinition[] = Object.freeze([
  LOGGER_T1,
  LOGGER_T2,
  LOGGER_T3,
]);

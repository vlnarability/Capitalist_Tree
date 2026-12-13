/**
 * Universal gap-closer systems (W71 / Phase 8).
 *
 * The Living World Chronicle + the Echo System. These are data definitions
 * for systems that will be implemented in the engine.
 *
 * The Chronicle listens to all SimulationEvents and generates narrative
 * paragraphs. The Echo System reads the previous generation's final state
 * at prestige time and applies starting modifiers.
 */

// ============================================================================
// Chronicle: event-to-narrative templates
// ============================================================================

export interface ChronicleTemplate {
  readonly eventType: string;
  readonly template: string;
  readonly condition?: string;
}

export const CHRONICLE_TEMPLATES: readonly ChronicleTemplate[] = Object.freeze([
  {
    eventType: 'reforest',
    template: 'Day {day}: The player planted a tree. The forest coverage rose to {forestCoverage}%. A robin was spotted in the new branches.',
  },
  {
    eventType: 'clear-cut',
    template: 'Day {day}: The player clear-cut the forest. The timber sold for ${timberValue}. The stewardship score fell to {stewardship}. A fox left the area.',
  },
  {
    eventType: 'harvest-leaves',
    template: 'Day {day}: The player harvested {leavesHarvested} leaves. The canopy thinned. The cash register rang.',
  },
  {
    eventType: 'perform-labor',
    template: 'Day {day}: The player worked a {shiftLength}-hour shift. The exhaustion lingered, but the wages were welcome.',
  },
  {
    eventType: 'purchase-equipment',
    template: 'Day {day}: The player purchased a {equipmentName}. It hummed quietly in the field.',
  },
  {
    eventType: 'tree-died',
    template: 'Day {day}: The tree died. {cause}. The land fell silent. The player stood alone in the clearing.',
  },
  {
    eventType: 'generation-established',
    template: 'Day {day}: A new generation began. Generation {generationNumber}. The previous steward left behind {legacyDescription}.',
  },
  {
    eventType: 'research-unlocked',
    template: 'Day {day}: The player unlocked {researchName}. The knowledge would change everything — or nothing.',
  },
  {
    eventType: 'purchase-business',
    template: 'Day {day}: The player acquired a {businessName}. The sign went up. The machine began to turn.',
  },
  {
    eventType: 'region-purchased',
    template: 'Day {day}: The player expanded their territory. {regionName} was now theirs — for better or worse.',
  },
  {
    eventType: 'the-reckoning',
    template: 'Day {day}: The Reckoning arrived. The inspector. The court order. The tree was Terminal. The ultimate choice.',
  },
  {
    eventType: 'bloom-festival',
    template: 'Day {day}: The tree burst into bloom. Visitors came from miles around. The air smelled of pollen and possibility.',
  },
]);

// ============================================================================
// Echo System: previous-generation → next-generation effects
// ============================================================================

export interface EchoDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly triggerCondition: string;
  readonly modifications: {
    readonly startingBiodiversity?: number;
    readonly startingForestCoverage?: number;
    readonly startingSoilHealth?: number;
    readonly startingStewardship?: number;
    readonly startingCashBonus?: string;
    readonly treeGrowthRateMultiplier?: number;
    readonly description: string;
  };
}

export const ECHO_DEFINITIONS: readonly EchoDefinition[] = Object.freeze([
  {
    id: 'echo:haunted-forest',
    name: 'Haunted Forest',
    description:
      'The previous generation clear-cut heavily. A patch of dead trees ' +
      'haunts the new land — can\'t be reforested until a Memorial Planting ($200).',
    triggerCondition: 'previousGeneration.clearCutCount > 10',
    modifications: {
      startingForestCoverage: -0.05,
      description: 'A patch of dead, un-plantable trees. The ghost of what was.',
    },
  },
  {
    id: 'echo:blessed-soil',
    name: 'Blessed Soil',
    description:
      'The previous generation reached the Great Restoration. Soil retains ' +
      'its health + a rare species is already planted.',
    triggerCondition: 'previousGeneration.ending = "great-restoration"',
    modifications: {
      startingSoilHealth: 0.8,
      startingBiodiversity: 0.75,
      description: 'The land remembers restoration. The soil is rich. A seed from the past has already sprouted.',
    },
  },
  {
    id: 'echo:cursed-stump',
    name: 'Cursed Stump',
    description:
      'The previous generation killed the old-growth tree. The new tree\'s ' +
      'growth rate is 20% slower until a Memorial Grove is built.',
    triggerCondition: 'previousGeneration.killedOldGrowth = true',
    modifications: {
      treeGrowthRateMultiplier: 0.8,
      description: 'The stump remains. The new tree grows slowly, as if mourning.',
    },
  },
  {
    id: 'echo:old-money',
    name: 'Old Money',
    description:
      'The previous generation was wealthy. +$2000 starting cash + free forestry license.',
    triggerCondition: 'previousGeneration.netWorth > 10000',
    modifications: {
      startingCashBonus: '200000',
      description: 'The previous generation left a fortune.',
    },
  },
  {
    id: 'echo:broken-land',
    name: 'Broken Land',
    description:
      'The previous generation drove the land to ruin. Starting bio -10%, ' +
      'soil -5%, forest -20%.',
    triggerCondition: 'previousGeneration.ending = "last-tree-standing" OR previousGeneration.ending = "tragic-end"',
    modifications: {
      startingBiodiversity: -0.1,
      startingSoilHealth: -0.05,
      startingForestCoverage: -0.2,
      description: 'The land is broken. The scars run deep.',
    },
  },
  {
    id: 'echo:eco-legacy',
    name: 'Eco Legacy',
    description:
      'The previous generation maintained high stewardship. +5% bio + +1 stewardship.',
    triggerCondition: 'previousGeneration.stewardship > 7',
    modifications: {
      startingBiodiversity: 0.75,
      startingStewardship: 1,
      description: 'The land remembers stewardship. The community trusts you.',
    },
  },
  {
    id: 'echo:exploit-legacy',
    name: 'Exploit Legacy',
    description:
      'The previous generation was an exploiter. -1 stewardship + +$1000 ' +
      'from "underground connections."',
    triggerCondition: 'previousGeneration.stewardship < 3',
    modifications: {
      startingStewardship: -1,
      startingCashBonus: '100000',
      description: 'The community remembers what your family did. But they can\'t deny the money.',
    },
  },
]);

export function getEchoById(id: string): EchoDefinition | undefined {
  return ECHO_DEFINITIONS.find((e) => e.id === id);
}

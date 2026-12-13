/**
 * New Game+ mode definitions (W71 / Phase 4C).
 *
 * After prestiging, the player can choose from several modifiers that
 * change the rules. Each modifier is pure data — the engine reads it
 * when initializing a new game.
 */

export interface NewGamePlusMode {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: string;
  readonly modifications: {
    readonly startingCash?: string;
    readonly startingStewardship?: number;
    readonly startingBiodiversity?: number;
    readonly startingForestCoverage?: number;
    readonly startingSoilHealth?: number;
    readonly timeLimitDays?: number;
    readonly stewardshipMin?: number;
    readonly stewardshipMax?: number;
    readonly eventFrequencyMultiplier?: number;
    readonly marketVolatilityMultiplier?: number;
    readonly oneLife?: boolean;
  };
}

export const NEW_GAME_PLUS_MODES: readonly NewGamePlusMode[] = Object.freeze([
  {
    id: 'ngp:normal',
    name: 'Normal',
    description: 'Standard play — no modifiers.',
    icon: '🎮',
    modifications: {},
  },
  {
    id: 'ngp:hardcore',
    name: 'Hardcore Mode',
    description: 'One life — if the tree dies, the save is deleted.',
    icon: '💀',
    modifications: { oneLife: true },
  },
  {
    id: 'ngp:speed-run',
    name: 'Speed Run',
    description: '100-sim-day timer. Reach an ending before time runs out.',
    icon: '⏱️',
    modifications: { timeLimitDays: 100 },
  },
  {
    id: 'ngp:eco-challenge',
    name: 'Eco Challenge',
    description: 'Start with 0% bio + 0% forest. Restore to 80%+ in 50 days.',
    icon: '🌱',
    modifications: {
      startingBiodiversity: 0,
      startingForestCoverage: 0,
      startingSoilHealth: 0.2,
      timeLimitDays: 50,
    },
  },
  {
    id: 'ngp:exploit-challenge',
    name: 'Exploit Challenge',
    description: 'Start with 90% bio + 90% forest. Drive both below 20% in 50 days.',
    icon: '🪓',
    modifications: {
      startingBiodiversity: 0.9,
      startingForestCoverage: 0.9,
      timeLimitDays: 50,
    },
  },
  {
    id: 'ngp:balanced-challenge',
    name: 'Balanced Challenge',
    description: 'Stewardship must stay between 4 and 6 for the entire run.',
    icon: '⚖️',
    modifications: { stewardshipMin: 4, stewardshipMax: 6 },
  },
  {
    id: 'ngp:chaos',
    name: 'Chaos Mode',
    description: 'Events 3× more frequent. Market volatility 5× higher.',
    icon: '🌪️',
    modifications: { eventFrequencyMultiplier: 3, marketVolatilityMultiplier: 5 },
  },
]);

export function getNewGamePlusMode(id: string): NewGamePlusMode | undefined {
  return NEW_GAME_PLUS_MODES.find((m) => m.id === id);
}

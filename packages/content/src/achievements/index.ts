/**
 * Achievement definitions (W71 / Phase 1C).
 *
 * Each achievement is a pure data object — the AchievementSystem checks
 * conditions each tick and unlocks achievements when conditions are met.
 * Achievements persist across save/load + prestige resets (they're permanent
 * records of the player's accomplishments across all generations).
 *
 * Achievements grant Legacy Points (1 per achievement, 3 for major achievements)
 * that can be spent on start-of-game bonuses in the Legacy Shop.
 *
 * Content authors add achievements by appending to the ACHIEVEMENTS array.
 */

/** Achievement category — used for filtering + display. */
export type AchievementCategory = 'eco' | 'exploit' | 'universal' | 'meta';

/** Achievement definition — pure data. */
export interface AchievementDefinition {
  /** Canonical id (e.g. 'achievement:first-reforest'). */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** Description shown to the player. */
  readonly description: string;
  /** Category for grouping + the "Renaissance" meta-achievement. */
  readonly category: AchievementCategory;
  /** Legacy Points awarded (1 = normal, 3 = major). */
  readonly legacyPoints: number;
  /** Icon (emoji) for display. */
  readonly icon: string;
}

/**
 * The initial set of achievements. More will be added as features are
 * implemented in Phases 2-9. Each FUTURE.md idea that ships should have a
 * corresponding achievement here.
 */
export const ACHIEVEMENTS: readonly AchievementDefinition[] = Object.freeze([
  // === Eco achievements ===
  {
    id: 'achievement:first-reforest',
    name: 'First Planting',
    description: 'Plant your first tree via the reforest action.',
    category: 'eco',
    legacyPoints: 1,
    icon: '🌱',
  },
  {
    id: 'achievement:forest-50',
    name: 'Forest Steward',
    description: 'Plant 50 trees across all generations.',
    category: 'eco',
    legacyPoints: 3,
    icon: '🌳',
  },
  {
    id: 'achievement:great-restoration',
    name: 'The Great Restoration',
    description: 'Reach the Great Restoration ending (bio + forest + resilience all > 80%).',
    category: 'eco',
    legacyPoints: 3,
    icon: '🌍',
  },
  {
    id: 'achievement:stewardship-10',
    name: 'Perfect Steward',
    description: 'Reach stewardship score 10/10 (SUSTAINABILITY).',
    category: 'eco',
    legacyPoints: 3,
    icon: '⭐',
  },
  // === Exploit achievements ===
  {
    id: 'achievement:first-clearcut',
    name: 'First Cut',
    description: 'Clear-cut the forest for the first time.',
    category: 'exploit',
    legacyPoints: 1,
    icon: '🪓',
  },
  {
    id: 'achievement:last-tree-standing',
    name: 'The Last Tree Standing',
    description: 'Reach the Last Tree Standing ending (bio + forest both < 20%).',
    category: 'exploit',
    legacyPoints: 3,
    icon: '💀',
  },
  {
    id: 'achievement:industrial-empire',
    name: 'Industrial Empire',
    description: 'Own all 6 supply chain levels + reach $100,000 net worth.',
    category: 'exploit',
    legacyPoints: 3,
    icon: '🏭',
  },
  // === Universal achievements ===
  {
    id: 'achievement:first-prestige',
    name: 'New Generation',
    description: 'Prestige for the first time (start a new generation).',
    category: 'universal',
    legacyPoints: 1,
    icon: '🔄',
  },
  {
    id: 'achievement:balanced-path',
    name: 'The Balanced Path',
    description: 'Reach the Balanced Path ending (stewardship 4-6 for 100 days).',
    category: 'universal',
    legacyPoints: 3,
    icon: '⚖️',
  },
  // === Meta achievements ===
  {
    id: 'achievement:renaissance',
    name: 'Renaissance',
    description: 'Earn at least one achievement from each play style (eco + exploit + universal).',
    category: 'meta',
    legacyPoints: 5,
    icon: '🏆',
  },
  {
    id: 'achievement:dynasty',
    name: 'Dynasty',
    description: 'Reach 10 generations in the genealogy family tree.',
    category: 'meta',
    legacyPoints: 5,
    icon: '👪',
  },
]);

/** Look up an achievement by id. Returns the definition or undefined. */
export function getAchievementById(id: string): AchievementDefinition | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

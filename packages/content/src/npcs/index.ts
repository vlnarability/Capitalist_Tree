/**
 * NPC definitions (W71 / Phase 4B).
 *
 * Non-player characters that exist in the world and create dynamic events.
 * Each NPC has a visit cadence, a behavior function (described here as data;
 * the NPC system reads it), and a relationship meter that shifts based on
 * the player's actions.
 *
 * The NPC system (slot #14, to be implemented in Phase 4B engine work) will:
 *   1. Check each NPC's `visitCadenceDays` — if enough sim-days have passed
 *      since the last visit, the NPC "visits" (triggers their `onVisit` event).
 *   2. Apply the NPC's effect (fine, subsidy, quest, poaching, etc.).
 *   3. Update the relationship meter based on the player's recent actions.
 *
 * Pure data — the engine reads this via `getNpcById`.
 */

/** NPC category. */
export type NpcCategory = 'authority' | 'merchant' | 'activist' | 'criminal';

/** NPC definition — pure data. */
export interface NpcDefinition {
  /** Canonical id (e.g. 'npc:environmental-inspector'). */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** Description shown to the player. */
  readonly description: string;
  /** Category for grouping + behavior. */
  readonly category: NpcCategory;
  /** Icon (emoji) for display. */
  readonly icon: string;
  /** Visit cadence in sim-days (how often the NPC visits). */
  readonly visitCadenceDays: number;
  /** The event id that fires when the NPC visits (looked up via
   *  getEventDefinitionById). Empty = no event, just the NPC's
   *  scripted behavior runs in the NPC system. */
  readonly visitEventId: string;
  /** Initial relationship (0 = neutral, -1 = hostile, +1 = friendly). */
  readonly initialRelationship: number;
  /** How the relationship shifts based on player actions.
   *  Each entry is { trigger, delta } — when the player performs
   *  the trigger action, the relationship changes by delta. */
  readonly relationshipTriggers: readonly {
    readonly trigger: string;
    readonly delta: number;
    readonly description: string;
  }[];
}

/**
 * The initial set of NPCs. More can be added as the game expands.
 */
export const NPCS: readonly NpcDefinition[] = Object.freeze([
  {
    id: 'npc:environmental-inspector',
    name: 'Environmental Inspector',
    description:
      'A government official who visits periodically to inspect the ' +
      'ecosystem. If stewardship < 4, issues a fine proportional to the ' +
      'biodiversity deficit. If stewardship > 7, grants an eco subsidy ' +
      '($200-500). The player can bribe the inspector ($300, 30% success).',
    category: 'authority',
    icon: '🔍',
    visitCadenceDays: 60,
    visitEventId: '',
    initialRelationship: 0,
    relationshipTriggers: [
      { trigger: 'reforest', delta: 0.1, description: '+0.1 per reforest' },
      { trigger: 'clear-cut', delta: -0.2, description: '-0.2 per clear-cut' },
      { trigger: 'purchase-equipment:solar-panel', delta: 0.05, description: '+0.05 per solar panel' },
    ],
  },
  {
    id: 'npc:timber-broker',
    name: 'Timber Broker',
    description:
      'A traveling merchant who offers bulk timber contracts — "I\'ll ' +
      'buy all your lumber for 10 days at 1.5× market price, but you ' +
      'must deliver at least 50 units/day." Creates a time-pressure ' +
      'mini-game.',
    category: 'merchant',
    icon: '🤝',
    visitCadenceDays: 45,
    visitEventId: '',
    initialRelationship: 0,
    relationshipTriggers: [
      { trigger: 'sell-business', delta: 0.05, description: '+0.05 per business sold' },
      { trigger: 'operate-business', delta: 0.02, description: '+0.02 per business operated' },
    ],
  },
  {
    id: 'npc:conservationist',
    name: 'The Conservationist',
    description:
      'An NPC who offers bounties for ecological milestones — "$500 if ' +
      'you raise biodiversity to 80% within 20 days." Creates optional ' +
      'timed challenges for the eco path.',
    category: 'activist',
    icon: '🌿',
    visitCadenceDays: 50,
    visitEventId: '',
    initialRelationship: 0.5,
    relationshipTriggers: [
      { trigger: 'reforest', delta: 0.05, description: '+0.05 per reforest' },
      { trigger: 'clear-cut', delta: -0.3, description: '-0.3 per clear-cut' },
      { trigger: 'buy-forestry-license', delta: -0.1, description: '-0.1 for buying a forestry license' },
    ],
  },
  {
    id: 'npc:poacher',
    name: 'The Poacher',
    description:
      'A criminal who appears when biodiversity > 60% and forest ' +
      'coverage > 50%. If not dealt with within 5 days (via "Report ' +
      'Poacher" for $50 or "Ignore Poacher" for +$100 but -5% bio), ' +
      'they reduce biodiversity by 10%.',
    category: 'criminal',
    icon: '🗡️',
    visitCadenceDays: 0, // event-driven, not cadence-driven
    visitEventId: '',
    initialRelationship: -0.5,
    relationshipTriggers: [],
  },
]);

/** Look up an NPC by id. Returns the definition or undefined. */
export function getNpcById(id: string): NpcDefinition | undefined {
  return NPCS.find((n) => n.id === id);
}

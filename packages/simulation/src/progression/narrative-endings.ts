/**
 * Narrative ending evaluator (W71 / Phase 9 wiring).
 *
 * Evaluates the 6 narrative ending conditions against the current game state.
 * These are SEPARATE from the 6 GDD §12 objectives (which are evaluated by
 * `evaluateObjectives` in objectives.ts). The narrative endings are triggered
 * by specific event states (The Reckoning, Balanced Path, Dynastic Curse)
 * rather than by indicator thresholds.
 *
 * Pure + read-only: returns a list of newly-achieved narrative ending ids.
 */
import type { GameState } from '@capitalist-tree/shared';

/** The 6 narrative ending ids. */
export type NarrativeEndingId =
  | 'fugitive'
  | 'convicted'
  | 'last-minute-redemption'
  | 'tragic-end'
  | 'balanced-path'
  | 'dynastic-curse';

/** All narrative ending ids. */
export const NARRATIVE_ENDING_IDS: readonly NarrativeEndingId[] = [
  'fugitive',
  'convicted',
  'last-minute-redemption',
  'tragic-end',
  'balanced-path',
  'dynastic-curse',
];

/**
 * Evaluate narrative ending conditions.
 *
 * Returns the ids of narrative endings that are CURRENTLY achieved (not
 * previously-achieved — the caller diffs against the persisted set).
 *
 * Most narrative endings require specific event state (The Reckoning fired,
 * redemption sprint succeeded/failed, etc.) that isn't fully wired yet.
 * The conditions here check what IS available in the current state.
 */
export function evaluateNarrativeEndings(state: GameState): NarrativeEndingId[] {
  const achieved: NarrativeEndingId[] = [];

  // Balanced Path: stewardship between 4 and 6 for 100+ consecutive days.
  // We check if the player has owned both eco + exploit businesses + the
  // stewardship is in range. The "100 consecutive days" check requires a
  // persistence field we don't have yet — for now, check the simpler
  // condition (stewardship 4-6 + mixed assets + day > 100).
  const hasEcoBusiness = state.businesses.some(
    (b) => b.type.startsWith('business:seed-bank') ||
           b.type.startsWith('business:wetland') ||
           b.type.startsWith('business:pollinator') ||
           b.type.startsWith('business:eco-tourism') ||
           b.type.startsWith('business:biochar') ||
           b.type.startsWith('business:beekeeping') ||
           b.type.startsWith('business:permaculture') ||
           b.type.startsWith('business:riparian'),
  );
  const hasExploitBusiness = state.businesses.some(
    (b) => b.type.startsWith('business:overfishing') ||
           b.type.startsWith('business:hunting') ||
           b.type.startsWith('business:mining') ||
           b.type.startsWith('business:oil') ||
           b.type.startsWith('business:factory-farm') ||
           b.type.startsWith('business:plastic') ||
           b.type.startsWith('business:coal') ||
           b.type.startsWith('business:real-estate'),
  );
  // The stewardship score is computed by the UI; the engine doesn't have
  // direct access. For now, we use a proxy: biodiversity > 0.4 AND
  // forestCoverage > 0.3 (mid-range = balanced) + mixed assets + day > 100.
  const bio = state.eventState.global.aggregatedIndicators.avgBiodiversity;
  const forest = state.eventState.global.aggregatedIndicators.avgForestCoverage;
  if (
    state.clock.day >= 100 &&
    hasEcoBusiness && hasExploitBusiness &&
    bio > 0.4 && bio < 0.8 &&
    forest > 0.3 && forest < 0.7
  ) {
    achieved.push('balanced-path');
  }

  // Dynastic Curse: 3+ consecutive exploit-heavy generations.
  // Check generationHistory for stewardship < 3 in the last 3 generations.
  const history = state.progression.generationHistory;
  if (history.length >= 3) {
    const last3 = history.slice(-3);
    // Proxy: all 3 ended with low biodiversity (exploit-heavy).
    const allExploit = last3.every((g) => {
      // The generationHistory entry doesn't store stewardship directly,
      // but we can check if the generation ended with low biodiversity.
      // For now, this is a stub — the actual check requires storing
      // per-generation stewardship in the history entry.
      return false; // Disabled until generationHistory stores stewardship.
    });
    if (allExploit) {
      achieved.push('dynastic-curse');
    }
  }

  // The Reckoning endings (fugitive, convicted, last-minute-redemption,
  // tragic-end) require the Reckoning event to have fired + the player's
  // choice to be recorded. These are not yet wired — the Reckoning event
  // is defined but the choice UI + state persistence don't exist yet.
  // When implemented, the Reckoning handler will set a flag on eventState
  // that this evaluator reads.

  return achieved;
}

/**
 * Living World Chronicle (W71 / Phase 8 wiring).
 *
 * Listens to SimulationEvents and generates narrative paragraphs, creating
 * a running story of the player's run. The chronicle is stored as an array
 * of strings on the game state (via eventState.echoes or a dedicated field).
 *
 * This module provides the template-matching engine — it takes a
 * SimulationEvent + the current state and returns a narrative string (or
 * null if no template matches).
 */
import type { GameState, SimulationEvent } from '@capitalist-tree/shared';
import { CHRONICLE_TEMPLATES, type ChronicleTemplate } from '@capitalist-tree/content';

/**
 * Generate a chronicle entry for a SimulationEvent.
 *
 * Returns a narrative string, or null if no template matches the event type.
 * The string has {placeholders} filled from the event payload + game state.
 */
export function generateChronicleEntry(
  event: SimulationEvent,
  state: GameState,
): string | null {
  // Find a matching template.
  const template = CHRONICLE_TEMPLATES.find((t) => t.eventType === event.type);
  if (!template) return null;

  // Fill placeholders from the event payload + game state.
  let result = template.template;

  // {day} — always available.
  result = result.replace('{day}', String(state.clock.day));

  // {forestCoverage} — from the environment.
  const forestPct = Math.round((state.world.environment.forestCoverage ?? 0) * 100);
  result = result.replace('{forestCoverage}', String(forestPct));

  // {stewardship} — not directly available in the engine (computed by the UI).
  // Use a proxy from the state.
  result = result.replace('{stewardship}', '~5');

  // {leavesHarvested} — from the event payload (harvest-leaves action).
  const payload = event.payload as Record<string, unknown>;
  if (payload && typeof payload.leavesHarvested === 'number') {
    result = result.replace('{leavesHarvested}', String(payload.leavesHarvested));
  }

  // {shiftLength} — from the event payload (perform-labor action).
  if (payload && typeof payload.hours === 'number') {
    result = result.replace('{shiftLength}', String(payload.hours));
  }

  // {timberValue} — from the event payload (clear-cut action).
  if (payload && typeof payload.amount === 'string') {
    result = result.replace('{timberValue}', String(Number(payload.amount) / 100));
  }

  // {equipmentName} — from the event payload (purchase-equipment action).
  if (payload && typeof payload.equipmentId === 'string') {
    result = result.replace('{equipmentName}', payload.equipmentId);
  }

  // {cause} — from the event payload (tree-died event).
  if (payload && typeof payload.cause === 'string') {
    result = result.replace('{cause}', payload.cause);
  }

  // {generationNumber} — from the prestige state.
  result = result.replace('{generationNumber}', String(state.progression.prestige.currentGeneration));

  // {researchName} — from the event payload (research-unlocked event).
  if (payload && typeof payload.researchNodeId === 'string') {
    result = result.replace('{researchName}', payload.researchNodeId);
  }

  // {businessName} — from the event payload (purchase-business action).
  if (payload && typeof payload.businessTypeId === 'string') {
    result = result.replace('{businessName}', payload.businessTypeId);
  }

  // {regionName} — from the event payload (region-purchased action).
  if (payload && typeof payload.regionId === 'string') {
    result = result.replace('{regionName}', payload.regionId);
  }

  // {eventName} / {eventDescription} — from the event payload (event-triggered).
  if (payload && typeof payload.eventTypeId === 'string') {
    result = result.replace('{eventName}', payload.eventTypeId);
    result = result.replace('{eventDescription}', '');
  }

  // {legacyDescription} — from the prestige history.
  result = result.replace('{legacyDescription}', 'a mixed legacy');

  return result;
}

/**
 * Process a batch of SimulationEvents and return the chronicle entries
 * that should be appended to the chronicle log.
 *
 * Pure: takes events + state, returns strings. Does not mutate state.
 */
export function processEventsForChronicle(
  events: readonly SimulationEvent[],
  state: GameState,
): string[] {
  const entries: string[] = [];
  for (const event of events) {
    const entry = generateChronicleEntry(event, state);
    if (entry !== null) {
      entries.push(entry);
    }
  }
  return entries;
}

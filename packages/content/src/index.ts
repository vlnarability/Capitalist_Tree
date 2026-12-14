// @capitalist-tree/content — content package.
//
// P0 shipped an empty placeholder with subfolder placeholders for each
// content category. P1 populates the species/ subfolder with the White Oak
// (Quercus alba) — the first playable tree species. P2 populates weather/
// (climate baselines, transition matrices, event definitions) and
// fertilizers/ (NPK compositions). P3a populates monetary-policy/ (initial
// issuance policy). P3b populates markets/ (5 commodity market definitions
// for water, fertilizer, seeds, food, energy). Later phases populate the
// remaining categories:
//
//   - species/          : TreeSpecies definitions (GDD §5, TDD §7.7)      [P1]
//   - fertilizers/       : Fertilizer compositions (TDD §8.2)              [P2]
//   - monetary-policy/   : Issuance policy + caps (TDD §10.3, GDD §6.2)    [P3a]
//   - markets/           : Commodity market definitions (GDD §8.5)          [P3b]
//   - equipment/         : Equipment definitions (TDD §12)                [P6b1]
//   - businesses/        : Business type definitions (TDD §5.7/§11, GDD §8) [P8a]
//   - weather/           : Weather event definitions (GDD §4.3, TDD §9)     [P2]
//   - upgrades/          : Upgrade definitions (GDD §11)                    [P6+]
//   - progression/       : Research / genetics / achievement definitions    [P9a]
//                         (GDD §11 Progression & Generations, §12 Objectives)
//   - events/            : EventSystem event definitions (GDD §10.3, §8, §6, [P10a]
//                         §5; TDD §6.4 Event Scheduling)
//
// All content lives here — never hardcoded in engine logic (rule 5).
export * from './species/index.js';
export * from './weather/index.js';
export * from './fertilizers/index.js';
export * from './monetary-policy/index.js';
export * from './markets/index.js';
export * from './equipment/index.js';
export * from './tools/index.js';
export * from './audio/index.js';
export * from './businesses/index.js';
export * from './progression/index.js';
export * from './events/index.js';
export * from './government/subsidies.js';
export * from './i18n/index.js';
export * from './credits/index.js';
export * from './endings/index.js';
export * from './explanations/index.js';
export * from './tutorial/index.js';
// W71 (Phase 8): gap-closer content (chronicle templates, echo definitions).
export * from './gap-closers/index.js';
// W71 (Phase 4B): NPC definitions.
export * from './npcs/index.js';
// W71 (Phase 4C): New Game+ mode definitions.
export * from './newgame-plus/index.js';
// W71 (Phase 1C): achievement definitions (avoid duplicate export with progression).
export { ACHIEVEMENTS as CONTENT_ACHIEVEMENTS, getAchievementById as getContentAchievementById, type AchievementCategory as ContentAchievementCategory, type AchievementDefinition as ContentAchievementDefinition } from './achievements/index.js';

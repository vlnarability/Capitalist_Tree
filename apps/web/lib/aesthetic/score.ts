/**
 * W72 — Stewardship score re-export.
 *
 * The canonical implementation now lives in
 * `@capitalist-tree/simulation` (`progression/stewardship-score.ts`) so the
 * engine can enforce New Game+ mode bounds (Balanced Challenge's
 * stewardshipMin/stewardshipMax) via `checkModeLossConditions`. This file
 * re-exports it so existing UI imports (`apps/web/components/dashboard/
 * AestheticMeter.tsx`, etc.) continue to work without changes.
 */
export { computeStewardshipScore as computeSustainabilityScore } from '@capitalist-tree/simulation';

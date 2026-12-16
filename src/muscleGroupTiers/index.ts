/**
 * The muscle group tiers module: the tier math, the views that draw it, the
 * drill-in, and the calibration coverage summary and sheet. Screens and
 * other code outside this folder import from here only, so the files inside
 * can move or change without touching their callers. See
 * `openspec/specs/muscle-group-tiers/spec.md`.
 */
export { computeExerciseDelta, computeMuscleGroupTiers, computeTierProgress, MUSCLE_GROUPS, tierLabel } from './tiers';
export type { MuscleGroup, MuscleGroupTier, ProposedDelta, Tier, WeeklySets } from './tiers';
export { drillInRows } from './drillIn';
export type { DrillInRow, DrillInSource } from './drillIn';
export { coverageRows } from './coverage';
export type { CoverageExercise, CoverageRow } from './coverage';
export { TierBar } from './TierBar';
export { MuscleGroupTierSummary } from './MuscleGroupTierSummary';
export { MuscleGroupTierDetail } from './MuscleGroupTierDetail';
export { MuscleGroupDrillIn } from './MuscleGroupDrillIn';
export { TappableTierSummary } from './TappableTierSummary';
export { CoverageSheet } from './CoverageSheet';
export { CalibrationCoverage } from './CalibrationCoverage';

/**
 * The muscle group tiers module: the tier math and the views that draw it.
 * Screens and other code outside this folder import from here only, so the
 * files inside can move or change without touching their callers. See
 * `openspec/specs/muscle-group-tiers/spec.md`.
 */
export { computeExerciseDelta, computeMuscleGroupTiers, computeTierProgress, MUSCLE_GROUPS } from './tiers';
export type { MuscleGroup, MuscleGroupTier, ProposedDelta } from './tiers';
export { TierBar } from './TierBar';
export { MuscleGroupTierSummary } from './MuscleGroupTierSummary';
export { MuscleGroupTierDetail } from './MuscleGroupTierDetail';

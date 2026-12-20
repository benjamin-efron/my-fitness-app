/**
 * The muscle group tiers module: the tier math, the bar, what the tiers mean,
 * and how many calibrated exercises work each group. Screens and
 * other code outside this folder import from here only, so the files inside
 * can move or change without touching their callers. See
 * `openspec/specs/muscle-group-tiers/spec.md`.
 */
export { computeMuscleGroupTiers, MUSCLE_GROUPS, tierBenefit, tierLabel, tierName } from './tiers';
export type { MuscleGroup, MuscleGroupTier, Tier, WeeklySets } from './tiers';
export { effectiveLine, groupRows, setsLine } from './groupRows';
export type { GroupRow, GroupSource } from './groupRows';
export { coverageRows } from './coverage';
export type { CoverageRow } from './coverage';
export { TierBar } from './TierBar';
export { TiersExplained } from './TiersExplained';

/**
 * The exercise filters module: what narrows a list of exercises, and the
 * controls for it. Screens and other code outside this folder import from here
 * only, so the files inside can change without touching their callers. See
 * `openspec/specs/exercise-filters/spec.md`.
 */
export { applyFilters, NO_FILTERS, searchByName, works, worksDirectly } from './filters';
export type { ExerciseFilters } from './filters';
export { createEquipmentMemory, useExerciseFilters } from './useExerciseFilters';
export { FilterBar } from './FilterBar';
export { SearchField } from './SearchField';

import ProgramPage from '@/app/program';
import TargetScreen from '@/app/program/exercise/[id]';
import GroupScreen from '@/app/program/group/[group]';
import PickScreen from '@/app/program/pick';
import WarmupScreen from '@/app/program/warmups';
import type { Exercise } from '@/data/exercises';
import { getProgram } from '@/data/programStorage';
import type { Program, ProgramExerciseTarget } from '@/data/programStorage';

import { openOnTop, startAt } from './navigation';
import { saveData } from './savedData';
import type { SavedData } from './savedData';

/**
 * Runs the Program screens together, with the real router and the real
 * storage code over an in-memory database, so tests can follow the user from
 * screen to screen. Each test file still has to mock `@/data/exercises`
 * itself, since Jest only allows that in the test file.
 */

export const EXERCISES: Exercise[] = [
  { id: 'bench-press', name: 'Bench Press', primaryMuscles: ['chest'], secondaryMuscles: ['triceps'], equipment: ['barbell'] },
  { id: 'squat', name: 'Squat', primaryMuscles: ['quads'], secondaryMuscles: ['glutes'], equipment: ['barbell'] },
  { id: 'pull-up', name: 'Pull-Up', primaryMuscles: ['lats'], secondaryMuscles: ['chest'], equipment: ['pull_up_bar'] },
  { id: 'jump-rope', name: 'Jump Rope', primaryMuscles: ['quads'], secondaryMuscles: ['calves'], equipment: ['rope'] },
  { id: 'calf-raise', name: 'Calf Raise', primaryMuscles: ['calves'], secondaryMuscles: [], equipment: ['none'] },
];

export function target(exerciseId: string, overrides: Partial<ProgramExerciseTarget> = {}): ProgramExerciseTarget {
  return { exerciseId, weeklySets: 4, reps: 10, weight: 100, restSeconds: 90, ...overrides };
}

export function program(exercises: ProgramExerciseTarget[], overrides: Partial<Program> = {}): Program {
  return { exercises, days: [], warmupExerciseIds: [], updatedAt: '2026-01-01T00:00:00.000Z', ...overrides };
}

/** The program as it's saved right now, or null with none. */
export function savedProgram(): Promise<Program | null> {
  return getProgram();
}

const SCREENS = {
  'program/index': ProgramPage,
  'program/group/[group]': GroupScreen,
  'program/pick': PickScreen,
  'program/exercise/[id]': TargetScreen,
  'program/warmups': WarmupScreen,
};

/** Opens `paths` one on top of the other, starting from `first`, with `data` already saved. */
export async function openProgram(paths: string[], data: SavedData = {}, first = '/') {
  await saveData(data);
  await startAt(first, SCREENS);
  for (const path of paths) {
    await openOnTop(path);
  }
}

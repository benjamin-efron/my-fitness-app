import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import RootLayout from '@/app/_layout';
import ProgramPage from '@/app/program';
import TargetScreen from '@/app/program/exercise/[id]';
import GroupScreen from '@/app/program/group/[group]';
import PickScreen from '@/app/program/pick';
import WarmupScreen from '@/app/program/warmups';
import type { Exercise } from '@/data/exercises';
import type { Program, ProgramExerciseTarget } from '@/data/programStorage';

/**
 * Runs the Program screens together, with the real router and the real
 * storage code over an in-memory AsyncStorage, so tests can follow the user
 * from screen to screen. Each test file still has to mock AsyncStorage and
 * `@/data/exercises` itself, since Jest only allows that in the test file.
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
export async function savedProgram(): Promise<Program | null> {
  const raw = await AsyncStorage.getItem('program');
  return raw === null ? null : JSON.parse(raw);
}

/** Opens `paths` one on top of the other, starting from `first`, with `data` already saved. */
export async function openProgram(paths: string[], data: Record<string, unknown> = {}, first = '/') {
  for (const [key, value] of Object.entries(data)) {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  }
  await renderRouter(
    {
      _layout: RootLayout,
      index: () => <Text>Home</Text>,
      'program/index': ProgramPage,
      'program/group/[group]': GroupScreen,
      'program/pick': PickScreen,
      'program/exercise/[id]': TargetScreen,
      'program/warmups': WarmupScreen,
    },
    { initialUrl: first }
  );
  for (const path of paths) {
    await act(async () => router.push(path as never));
  }
}

export async function goBack() {
  await act(async () => router.back());
}

/** The address of the screen showing, such as `/program/pick?group=calves`. */
export function address(): string {
  return (screen as unknown as { getPathnameWithParams: () => string }).getPathnameWithParams();
}

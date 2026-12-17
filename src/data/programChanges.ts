import { withoutUnknownExercises } from './dayPlan';
import type { Program, ProgramExerciseTarget } from './programStorage';

/** What a program is before anything has been added to it. */
export const EMPTY_PROGRAM: Program = { exercises: [], days: [], warmupExerciseIds: [], updatedAt: '' };

/** Adds an exercise's target, or replaces the one it already has, keeping its place. */
export function withTarget(program: Program, target: ProgramExerciseTarget): Program {
  const isThere = program.exercises.some((existing) => existing.exerciseId === target.exerciseId);
  return {
    ...program,
    exercises: isThere
      ? program.exercises.map((existing) => (existing.exerciseId === target.exerciseId ? target : existing))
      : [...program.exercises, target],
  };
}

/** Takes an exercise out of the program and off every day. */
export function withoutExercise(program: Program, exerciseId: string): Program {
  const exercises = program.exercises.filter((target) => target.exerciseId !== exerciseId);
  return { ...program, exercises, days: withoutUnknownExercises(program.days, exercises) };
}

/** Something just removed, and the program from before, to put back if the user undoes it. */
export type Removal = {
  /** What was removed, as the user knows it: "Bench Press" or "Day 2". */
  name: string;
  before: Program;
};

let handedOver: Removal | null = null;

/** Leaves a removal for the next Program screen to offer undoing, for a screen that closes as it removes. */
export function handOverRemoval(removal: Removal) {
  handedOver = removal;
}

/** Takes the removal left by the screen that just closed, if there is one. */
export function takeRemoval(): Removal | null {
  const removal = handedOver;
  handedOver = null;
  return removal;
}

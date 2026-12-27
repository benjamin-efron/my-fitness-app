import type { CalibrationResult } from './calibrationStorage';
import type { Exercise } from './exercises';

/**
 * How happy the user would be doing an exercise every week. The value is what's
 * saved, as a calibration's `effort`, the name it had before. The words are for
 * VoiceOver, which would otherwise read out each emoji's name.
 */
export const ENJOYMENT = [
  { value: 1, label: '👎👎', words: 'two thumbs down' },
  { value: 2, label: '👎', words: 'thumbs down' },
  { value: 3, label: '😐', words: 'neutral' },
  { value: 4, label: '👍', words: 'thumbs up' },
  { value: 5, label: '👍👍', words: 'two thumbs up' },
] as const;

/** Equipment that has no weight of its own, so there may be none to record. */
const WITHOUT_WEIGHT = ['bodyweight', 'none', 'band', 'suspension'];

export function weightIsOptional(exercise: Exercise): boolean {
  return exercise.equipment.every((type) => WITHOUT_WEIGHT.includes(type));
}

/** A calibration in one line, such as "12 reps at 135 lbs 👍", and the same for VoiceOver. */
export function calibrationLine({ repsCompleted, weightUsed, effort }: CalibrationResult) {
  const enjoyment = ENJOYMENT.find(({ value }) => value === effort);
  const set =
    `${repsCompleted} ${repsCompleted === 1 ? 'rep' : 'reps'}` + (weightUsed === null ? '' : ` at ${weightUsed} lbs`);
  return {
    text: enjoyment ? `${set} ${enjoyment.label}` : set,
    words: enjoyment ? `${set}, ${enjoyment.words}` : set,
  };
}

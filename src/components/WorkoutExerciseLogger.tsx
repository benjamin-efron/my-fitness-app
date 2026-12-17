import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { WorkoutSetControls } from '@/components/WorkoutSetControls';
import type { TypingKind } from '@/components/WorkoutSetControls';
import { colors, typography } from '@/constants/theme';
import {
  formatSet,
  nextSetIndex,
  parseTypedReps,
  parseTypedWeight,
  steppedWeight,
  withReps,
  withSetAdded,
  withSetCompleted,
  withSetTakenBack,
  withWeight,
} from '@/data/workout';
import type { WorkoutExercise } from '@/data/workout';

type Props = {
  exercise: WorkoutExercise;
  onChange: (exercise: WorkoutExercise) => void;
  /** A set was just completed. */
  onComplete: (exercise: WorkoutExercise) => void;
  /** Runs what a tap does, unless it's the second half of a double tap. Say whether it `moves` the buttons. */
  onTap: (action: () => void, moves: boolean) => void;
};

const INVALID_MESSAGE: Record<TypingKind, string> = {
  weight: 'Type a weight of 0 or more, or leave it empty for no weight.',
  reps: 'Type a whole number of reps, 1 or more.',
};

/**
 * The open exercise on the workout page: its sets in order, one of them with
 * controls and the rest as rows. The one with controls is the set the user
 * tapped, or else the first still to do. Nothing is logged until Complete is
 * tapped, and a logged set can be tapped to correct it or take it back.
 *
 * Tapping the weight, or Other, opens a number field for the rare value the
 * buttons don't offer; nothing else opens the keyboard. The next tap in the
 * exercise first uses what's typed and closes the field, so typed text is
 * never dropped and never put back over a later tap. Text that isn't a value
 * stops the tap and says why. A field left untouched, or an empty reps
 * field, is nothing typed; a weight field emptied by the user means no weight.
 *
 * The page mounts one of these per open exercise, so a half-typed value is
 * dropped when another exercise is opened.
 */
export function WorkoutExerciseLogger({ exercise, onChange, onComplete, onTap }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [typing, setTyping] = useState<TypingKind | null>(null);
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);
  // Only text the user changed counts as typed.
  const [edited, setEdited] = useState(false);
  const { exerciseId, name, sets } = exercise;
  const current = picked ?? nextSetIndex(exercise);

  function changeText(next: string) {
    setText(next);
    setInvalid(false);
    setEdited(true);
  }

  /** The exercise with what's typed used, or `null` when that isn't a value. */
  function withTyped(): WorkoutExercise | null {
    if (typing === null || current === null || !edited) {
      return exercise;
    }
    if (typing === 'weight') {
      const typed = parseTypedWeight(text);
      return typed.valid ? withWeight(exercise, current, typed.weight) : null;
    }
    if (text.trim() === '') {
      return exercise;
    }
    const reps = parseTypedReps(text);
    return reps === null ? null : withReps(exercise, current, reps);
  }

  /** Handles a tap: uses what's typed first, or stops and says why when it isn't a value. */
  function tap(action: (latest: WorkoutExercise) => void, moves = false) {
    onTap(() => {
      const latest = withTyped();
      if (latest === null) {
        setInvalid(true);
        return;
      }
      setTyping(null);
      action(latest);
    }, moves);
  }

  /** Shows the controls on another set, or goes back to the first still to do. */
  function pick(index: number | null) {
    tap((latest) => {
      if (latest !== exercise) {
        onChange(latest);
      }
      setPicked(index);
    }, true);
  }

  function openTyping(kind: TypingKind) {
    if (typing === kind) {
      return;
    }
    tap((latest) => {
      if (latest !== exercise) {
        onChange(latest);
      }
      const weight = current === null ? null : latest.sets[current].weight;
      setText(kind === 'weight' && weight !== null ? String(weight) : '');
      setInvalid(false);
      setEdited(false);
      setTyping(kind);
    });
  }

  /** Set, or the keyboard's Done: the same as any tap, except that setting empty reps is a mistake worth explaining. */
  function setTyped() {
    if (typing === 'reps' && edited && text.trim() === '') {
      setInvalid(true);
      return;
    }
    tap(onChange);
  }

  return (
    <View>
      {sets.map((set, index) => {
        const number = index + 1;
        if (index === current) {
          return (
            <WorkoutSetControls
              key={index}
              exercise={exercise}
              index={index}
              typing={typing}
              text={text}
              invalidMessage={typing && invalid ? INVALID_MESSAGE[typing] : null}
              onChangeText={changeText}
              onOpenTyping={openTyping}
              onSetTyped={setTyped}
              onReps={(reps) => tap((latest) => onChange(withReps(latest, index, reps)))}
              onStepWeight={(direction) =>
                tap((latest) => onChange(withWeight(latest, index, steppedWeight(latest.sets[index].weight, direction))))
              }
              onComplete={() =>
                tap((latest) => {
                  setPicked(null);
                  onComplete(withSetCompleted(latest, index));
                }, true)
              }
              onTakeBack={() =>
                tap((latest) => {
                  // Stays on the set just taken back, even if an earlier one is still to do.
                  setPicked(index);
                  onChange(withSetTakenBack(latest, index));
                }, true)
              }
              onClose={() => pick(null)}
            />
          );
        }
        return (
          <Pressable
            key={index}
            onPress={() => pick(index)}
            accessibilityRole="button"
            accessibilityLabel={`${set.done ? 'Change' : 'Go to'} set ${number} of ${name}, ${formatSet(set)}`}
            style={styles.row}
            testID={`workout-set-${exerciseId}-${number}`}
          >
            <View style={[styles.mark, set.done && styles.markDone]}>{set.done && <Text style={styles.tick}>✓</Text>}</View>
            <Text style={styles.number}>{`Set ${number}`}</Text>
            <Text style={set.done ? styles.logged : styles.toDo}>{formatSet(set)}</Text>
            {set.done && <Text style={styles.change}>Change</Text>}
          </Pressable>
        );
      })}

      <Pressable
        onPress={() =>
          tap((latest) => {
            setPicked(null);
            onChange(withSetAdded(latest));
          }, true)
        }
        accessibilityRole="button"
        accessibilityLabel={`Add a set of ${name}`}
        style={styles.row}
      >
        <Text style={styles.add}>+ Add set</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: colors.background,
  },
  mark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.filterChip.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markDone: {
    backgroundColor: colors.done.text,
    borderColor: colors.done.text,
  },
  tick: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.cardBackground,
  },
  number: {
    fontSize: 15,
    color: colors.textMuted,
    minWidth: 44,
  },
  logged: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  toDo: {
    flex: 1,
    fontSize: 15,
    color: colors.textMuted,
  },
  change: {
    ...typography.label,
    color: colors.textMuted,
  },
  add: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
});

import { useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';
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

/** What the page asks of the open exercise when the user is leaving it. */
export type WorkoutExerciseLoggerHandle = {
  /** Closes the field if one is open. When its text isn't a value, says why and returns false. */
  closeField: () => boolean;
  /** How far down the exercise's card the controls start. */
  controlsTop: () => number;
};

type Props = {
  ref?: Ref<WorkoutExerciseLoggerHandle>;
  exercise: WorkoutExercise;
  onChange: (exercise: WorkoutExercise) => void;
  /** A set was just completed. */
  onComplete: (exercise: WorkoutExercise) => void;
  /** Runs what a tap does, unless it's the second half of a double tap. Say whether it `moves` the buttons. */
  onTap: (action: () => void, moves: boolean) => void;
  /** Scrolls to the controls, where the message is, when a tap that may be far from them is stopped. */
  onStopped: () => void;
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
 * buttons don't offer; nothing else opens the keyboard. What's typed is used
 * and saved as it's typed, so nothing the user does next can lose it, and
 * Set only closes the field. Any other tap in the exercise closes it too.
 * Text that isn't a value leaves the set as it was before typing, and stops
 * the next tap to say why, including one that would leave the exercise, which
 * the page asks about through `ref`. A field left untouched, or an empty reps
 * field, is nothing typed; a weight field emptied by the user means no weight.
 */
export function WorkoutExerciseLogger({ ref, exercise, onChange, onComplete, onTap, onStopped }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [typing, setTyping] = useState<TypingKind | null>(null);
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);
  // Only text the user changed counts as typed.
  const [edited, setEdited] = useState(false);
  // The exercise when the field opened. Each change of the text starts from it
  // again, so typing 125 leaves nothing behind from the 1 and the 12.
  const [before, setBefore] = useState(exercise);
  // Where this is in its card, and where the controls are in this.
  const top = useRef(0);
  const controlsTop = useRef(0);
  const { exerciseId, name, sets } = exercise;
  const current = picked ?? nextSetIndex(exercise);

  /** The exercise as it was before typing with `typed` used, or `null` when that isn't a value. */
  function withTyped(typed: string): WorkoutExercise | null {
    if (current === null) {
      return before;
    }
    if (typing === 'weight') {
      const parsed = parseTypedWeight(typed);
      if (!parsed.valid) {
        return null;
      }
      // Typing the weight it already had isn't a change to carry to the later sets.
      return parsed.weight === before.sets[current].weight ? before : withWeight(before, current, parsed.weight);
    }
    if (typed.trim() === '') {
      return before;
    }
    const reps = parseTypedReps(typed);
    return reps === null ? null : withReps(before, current, reps);
  }

  function changeText(next: string) {
    setText(next);
    setInvalid(false);
    setEdited(true);
    onChange(withTyped(next) ?? before);
  }

  // Whether the open field's text isn't a value, which stops the next tap.
  const typedInvalid = typing !== null && edited && withTyped(text) === null;

  /** Closes the field, whose value is already used. When its text isn't a value, says why and returns false. */
  function closeField(): boolean {
    if (typedInvalid) {
      setInvalid(true);
      return false;
    }
    setTyping(null);
    return true;
  }

  useImperativeHandle(ref, () => ({ closeField, controlsTop: () => top.current + controlsTop.current }));

  /** Handles a tap: closes the field first, or stops when its text isn't a value. */
  function tap(action: () => void, moves = false) {
    onTap(() => {
      if (closeField()) {
        action();
      } else if (moves) {
        onStopped();
      }
    }, moves);
  }

  /** Shows the controls on another set, or goes back to the first still to do. */
  function pick(index: number | null) {
    tap(() => setPicked(index), true);
  }

  function openTyping(kind: TypingKind) {
    if (typing === kind) {
      return;
    }
    tap(() => {
      const weight = current === null ? null : sets[current].weight;
      setText(kind === 'weight' && weight !== null ? String(weight) : '');
      setInvalid(false);
      setEdited(false);
      setBefore(exercise);
      setTyping(kind);
    });
  }

  /**
   * Set, or the keyboard's Done: closes the field, except that setting empty
   * reps is a mistake worth explaining. Closing the field or the keyboard puts
   * another button under the finger, so a tap right after it is ignored. Never
   * scrolls, since the message is right here.
   */
  function setTyped() {
    onTap(() => {
      if (typing === 'reps' && edited && text.trim() === '') {
        setInvalid(true);
      } else {
        closeField();
      }
    }, true);
  }

  return (
    <View
      testID={`workout-sets-${exerciseId}`}
      onLayout={(event) => {
        top.current = event.nativeEvent.layout.y;
      }}
    >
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
              typedInvalid={typedInvalid}
              invalidMessage={typing && invalid ? INVALID_MESSAGE[typing] : null}
              onChangeText={changeText}
              onOpenTyping={openTyping}
              onSetTyped={setTyped}
              onReps={(reps) => tap(() => onChange(withReps(exercise, index, reps)))}
              onStepWeight={(direction) =>
                tap(() => onChange(withWeight(exercise, index, steppedWeight(set.weight, direction))))
              }
              onComplete={() =>
                tap(() => {
                  setPicked(null);
                  onComplete(withSetCompleted(exercise, index));
                }, true)
              }
              onTakeBack={() =>
                tap(() => {
                  // Stays on the set just taken back, even if an earlier one is still to do.
                  setPicked(index);
                  onChange(withSetTakenBack(exercise, index));
                }, true)
              }
              onClose={() => pick(null)}
              onLayout={(event) => {
                controlsTop.current = event.nativeEvent.layout.y;
              }}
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
          tap(() => {
            setPicked(null);
            onChange(withSetAdded(exercise));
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

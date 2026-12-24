import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';

import { WorkoutExerciseLogger } from '@/components/WorkoutExerciseLogger';
import type { WorkoutExerciseLoggerHandle } from '@/components/WorkoutExerciseLogger';
import { DOUBLE_TAP } from '@/constants/doubleTap';
import { colors, typography } from '@/constants/theme';
import {
  countSets,
  firstUnfinishedExerciseId,
  formatPlan,
  formatSets,
  isExerciseDone,
  loggedSets,
  nextExerciseId,
  nextSetIndex,
  withExercise,
  workoutProgress,
} from '@/data/workout';
import type { Workout, WorkoutExercise } from '@/data/workout';

type Props = {
  workout: Workout;
  onChange: (workout: Workout) => void;
  /** Saves the workout as finished. */
  onSave: () => void;
  /** Throws the workout away. The user has already confirmed. */
  onDiscard: () => void;
};

const PADDING = 16;

// Outside the component because lint takes Date.now() in `handleTap` for one made while rendering.
const readClock = () => Date.now();

/**
 * The page for logging a workout: every exercise in a list, with one open
 * at a time (see `WorkoutExerciseLogger`). Completing an exercise's last set
 * opens the next one that isn't done and scrolls to it, or to Finish once
 * they all are. Finishing, or leaving the open exercise, waits while a typed
 * value in it isn't valid, and scrolls to the field, which says why.
 */
export function WorkoutLog({ workout, onChange, onSave, onDiscard }: Props) {
  const [openId, setOpenId] = useState(() => firstUnfinishedExerciseId(workout));
  const [question, setQuestion] = useState<'nothing' | 'discard' | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  // What to scroll to once it has been laid out: an exercise, or the buttons at the end.
  const scrollTo = useRef<string | null>(null);
  const movedAt = useRef(-Infinity);
  const logger = useRef<WorkoutExerciseLoggerHandle>(null);
  // How far down the page each exercise, and the buttons at the end, were laid out.
  const tops = useRef(new Map<string, number>());

  const progress = workoutProgress(workout);
  const allDone = progress.exercisesDone === progress.exerciseCount;

  /**
   * Runs what a tap does. One that `moves` the buttons puts a different one
   * under the finger, so any tap right after it is ignored: the second half
   * of a double tap could log a set, or confirm discarding the workout.
   */
  function handleTap(action: () => void, moves: boolean) {
    const now = readClock();
    if (now - movedAt.current < DOUBLE_TAP) {
      return;
    }
    if (moves) {
      movedAt.current = now;
    }
    action();
  }

  function ask(next: 'nothing' | 'discard' | null) {
    handleTap(() => setQuestion(next), true);
  }

  function complete(exercise: WorkoutExercise) {
    const next = withExercise(workout, exercise);
    onChange(next);
    // An added set still to do keeps the exercise open, even past its plan.
    if (nextSetIndex(exercise) === null) {
      const nextId = nextExerciseId(next, exercise.exerciseId);
      scrollTo.current = nextId ?? 'end';
      setOpenId(nextId);
    }
  }

  /**
   * Handles a tap that leaves the open exercise. When what's typed there isn't
   * a value, it stays instead, and scrolls to it, since it can be off screen.
   */
  function leave(action: () => void) {
    handleTap(() => {
      if (logger.current === null || logger.current.closeField()) {
        action();
      } else {
        scrollToControls();
      }
    }, true);
  }

  /** Scrolls to the controls of the open exercise. */
  function scrollToControls() {
    if (openId !== null && logger.current !== null) {
      scrollToTop((tops.current.get(openId) ?? 0) + logger.current.controlsTop());
    }
  }

  /** Saves without asking, since the user can already finish early or discard. With nothing logged, there's nothing to save. */
  function finish() {
    if (progress.loggedSets > 0) {
      leave(onSave);
    } else {
      ask('nothing');
    }
  }

  function scrollToTop(y: number) {
    scroll.current?.scrollTo({ y: Math.max(0, y - PADDING), animated: true });
  }

  function laidOut(what: string, y: number) {
    tops.current.set(what, y);
    if (scrollTo.current === what) {
      scrollTo.current = null;
      scrollToTop(y);
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.progress} testID="workout-progress">
        {`${progress.loggedSets} of ${countSets(progress.plannedSets)} · ${progress.exercisesDone} of ${progress.exerciseCount} exercises done`}
      </Text>
      {/* Buttons take a tap even while a typed value has the keyboard open,
          dragging closes the keyboard, and the keyboard's height is added to
          the scroll area so the field can be scrolled above it. */}
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {workout.exercises.map((exercise) => {
          const { exerciseId, name } = exercise;
          const isOpen = exerciseId === openId;
          const done = isExerciseDone(exercise);
          const logged = loggedSets(exercise);
          const status = `${done ? 'Done · ' : ''}${logged.length} of ${countSets(exercise.plannedSets)}`;
          return (
            <View
              key={exerciseId}
              style={styles.card}
              testID={`workout-exercise-${exerciseId}`}
              onLayout={(event) => laidOut(exerciseId, event.nativeEvent.layout.y)}
            >
              <Pressable
                onPress={() => leave(() => setOpenId(isOpen ? null : exerciseId))}
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${status}`}
                accessibilityState={{ expanded: isOpen }}
                style={styles.cardHeader}
              >
                <View style={styles.cardTitle}>
                  <Text style={styles.exerciseName}>{name}</Text>
                  <Text style={styles.muted}>{isOpen || logged.length === 0 ? formatPlan(exercise) : formatSets(logged)}</Text>
                </View>
                <Text style={done ? styles.statusDone : styles.muted} testID={`workout-status-${exerciseId}`}>
                  {status}
                </Text>
              </Pressable>
              {isOpen && (
                <WorkoutExerciseLogger
                  ref={logger}
                  exercise={exercise}
                  onChange={(changed) => onChange(withExercise(workout, changed))}
                  onComplete={complete}
                  onTap={handleTap}
                  onStopped={scrollToControls}
                />
              )}
            </View>
          );
        })}

        <View testID="workout-end" onLayout={(event) => laidOut('end', event.nativeEvent.layout.y)}>
          {question === null && (
            <View style={styles.actions}>
              {allDone && <Text style={styles.body}>{"That's every exercise done."}</Text>}
              <Button label="Finish workout" primary={allDone} onPress={finish} />
              <Pressable
                onPress={() => ask('discard')}
                accessibilityRole="button"
                accessibilityLabel="Discard workout"
                style={styles.discard}
              >
                <Text style={styles.discardText}>Discard workout</Text>
              </Pressable>
            </View>
          )}
          {question === 'nothing' && (
            <Question
              text="No sets logged yet, so there's nothing to save."
              confirm="Discard workout"
              onConfirm={() => handleTap(onDiscard, false)}
              onCancel={() => ask(null)}
            />
          )}
          {question === 'discard' && (
            <Question
              text="Discard this workout? Its logged sets won't be saved."
              confirm="Discard"
              onConfirm={() => handleTap(onDiscard, false)}
              onCancel={() => ask(null)}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

type QuestionProps = { text: string; confirm: string; onConfirm: () => void; onCancel: () => void };

function Question({ text, confirm, onConfirm, onCancel }: QuestionProps) {
  return (
    <View style={[styles.card, styles.question]}>
      <Text style={styles.body}>{text}</Text>
      <View style={styles.questionButtons}>
        <View style={styles.questionButton}>
          <Button label="Keep going" onPress={onCancel} />
        </View>
        <View style={styles.questionButton}>
          <Button label={confirm} primary onPress={onConfirm} />
        </View>
      </View>
    </View>
  );
}

function Button({ label, primary = false, onPress }: { label: string; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.button, primary && styles.buttonPrimary]}
    >
      <Text style={[styles.buttonText, primary && styles.buttonTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: PADDING,
    gap: 12,
  },
  progress: {
    ...typography.label,
    color: colors.textMuted,
    fontWeight: '600',
    paddingHorizontal: PADDING,
    paddingTop: 12,
  },
  body: {
    ...typography.label,
    color: colors.text,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: 16,
  },
  cardTitle: {
    flex: 1,
    gap: 2,
  },
  exerciseName: {
    ...typography.cardTitle,
    color: colors.text,
  },
  statusDone: {
    ...typography.label,
    color: colors.done.text,
    fontWeight: '600',
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
  question: {
    padding: 16,
    gap: 10,
  },
  questionButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  questionButton: {
    flex: 1,
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingVertical: 14,
  },
  buttonPrimary: {
    backgroundColor: colors.text,
  },
  buttonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  buttonTextPrimary: {
    color: colors.cardBackground,
  },
  discard: {
    alignSelf: 'center',
    padding: 12,
  },
  discardText: {
    ...typography.label,
    color: colors.danger,
  },
});

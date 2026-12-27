import { useEffect, useMemo, useRef, useState } from 'react';
import { router, Stack, useLocalSearchParams, useNavigation } from 'expo-router';
import { InputAccessoryView, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { ENJOYMENT, weightIsOptional } from '@/data/calibration';
import { getCalibration, saveCalibration, type TimeTaken } from '@/data/calibrationStorage';
import { displayNames } from '@/data/displayNames';
import { loadExercises } from '@/data/exercises';

/**
 * Coarse duration buckets for the "approximate" time mode. Order here also drives the on-screen order
 * of the bucket buttons.
 */
const TIME_BUCKETS = ['short', 'moderate', 'long'] as const;

/** Whole seconds since the stopwatch started, and at least 1, since a set can't take none. */
function secondsSince(startedAt: number): number {
  return Math.max(1, Math.round((Date.now() - startedAt) / 1000));
}

type TimeBucket = Extract<TimeTaken, { kind: 'approximate' }>['bucket'];

/**
 * The Done toolbar for the notes field, where return adds a new line.
 * Only notes uses it: on the New Architecture an InputAccessoryView
 * attaches to just one text field, so sharing it left the other fields
 * without a Done button (issue #5). The number fields get React Native's
 * own Done toolbar from `returnKeyType="done"` instead, as in
 * `WeeklyTargetForm`.
 */
const NOTES_DONE_ACCESSORY_VIEW_ID = 'calibration-notes-done';

/**
 * `/calibrate/[id]`: records one set of an exercise taken to failure. An
 * exercise that's already calibrated starts from its last result, and saving
 * replaces it. Time is either exact, timed here or typed, or a rough short,
 * moderate or long (see `TimeTaken`).
 */
export default function CalibrationForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const exercise = useMemo(() => loadExercises().find((candidate) => candidate.id === id), [id]);

  const [reps, setReps] = useState('');
  const [weight, setWeight] = useState('');
  const [effort, setEffort] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [seconds, setSeconds] = useState('');
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [stopwatchStartedAt, setStopwatchStartedAt] = useState<number | null>(null);
  const [elapsedDisplay, setElapsedDisplay] = useState(0);
  const [timeMode, setTimeMode] = useState<'precise' | 'approximate'>('precise');
  const [bucket, setBucket] = useState<TimeBucket | null>(null);
  // A second tap on Save would save twice and go back twice.
  const saving = useRef(false);

  // Ticks the on-screen elapsed display once a second while the
  // stopwatch is running. The value actually written to the time
  // field on stop, or saved, is computed fresh from Date.now() at that
  // moment (see `secondsSince`), not from this display state — this
  // effect exists purely for the live readout, so a missed/late tick
  // can't skew the recorded time.
  useEffect(() => {
    if (!stopwatchRunning || stopwatchStartedAt === null) {
      return;
    }

    const intervalId = setInterval(() => {
      setElapsedDisplay(secondsSince(stopwatchStartedAt));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [stopwatchRunning, stopwatchStartedAt]);

  // Re-calibration pre-fill: load any
  // existing result for this exercise and seed the form with it once
  // it's been read. `cancelled` guards against
  // setting state after the id changes (or the component unmounts)
  // mid-fetch, which would otherwise clobber a newer render's state
  // with a stale lookup's result.
  useEffect(() => {
    if (!exercise) {
      return;
    }

    let cancelled = false;

    (async () => {
      const stored = await getCalibration(exercise.id);
      if (cancelled || !stored) {
        return;
      }

      setReps(String(stored.repsCompleted));
      // A weight of 0 is saved as none. Where a weight is needed, it has to
      // come back as 0, or nothing could be saved until it's typed again.
      setWeight(stored.weightUsed === null ? (weightIsOptional(exercise) ? '' : '0') : String(stored.weightUsed));
      setEffort(stored.effort);
      setNotes(stored.notes);

      if (stored.time.kind === 'precise') {
        setTimeMode('precise');
        setSeconds(String(stored.time.seconds));
      } else {
        setTimeMode('approximate');
        setBucket(stored.time.bucket);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [exercise]);

  if (!exercise) {
    return (
      <View style={styles.container}>
        <Text style={styles.notFound}>Exercise not found.</Text>
      </View>
    );
  }

  const repsValue = parseInt(reps, 10);
  const noWeight = weight.trim() === '';
  const weightValue = parseFloat(weight);
  const weightOptional = weightIsOptional(exercise);
  const secondsValue = parseFloat(seconds);

  // A given calibration stores exactly one time representation (see
  // `TimeTaken`), so which half of the form satisfies the
  // save requirement depends on the selected mode — a leftover value
  // in the other mode's field never counts. A running stopwatch counts as a
  // time, since saving uses the time so far.
  const timeValid =
    timeMode === 'precise'
      ? stopwatchRunning || (seconds.trim() !== '' && !Number.isNaN(secondsValue))
      : bucket !== null;

  const canSave =
    reps.trim() !== '' &&
    !Number.isNaN(repsValue) &&
    (noWeight ? weightOptional : !Number.isNaN(weightValue)) &&
    effort !== null &&
    timeValid;

  function handleStartStopwatch() {
    setElapsedDisplay(0);
    setStopwatchStartedAt(Date.now());
    setStopwatchRunning(true);
  }

  function handleStopStopwatch() {
    if (stopwatchStartedAt === null) {
      return;
    }

    setSeconds(String(secondsSince(stopwatchStartedAt)));
    setStopwatchRunning(false);
    setStopwatchStartedAt(null);
  }

  async function handleSave() {
    if (saving.current || !canSave || !exercise || effort === null) {
      return;
    }
    saving.current = true;

    // canSave already guarantees the field for the active mode is
    // filled in (numeric seconds for precise, a picked bucket for
    // approximate), so this narrowing can't throw in practice.
    const time: TimeTaken =
      timeMode === 'precise'
        ? { kind: 'precise', seconds: stopwatchStartedAt === null ? secondsValue : secondsSince(stopwatchStartedAt) }
        : { kind: 'approximate', bucket: bucket! };

    try {
      await saveCalibration({
        exerciseId: exercise.id,
        repsCompleted: repsValue,
        weightUsed: noWeight ? null : weightValue,
        time,
        effort,
        notes,
        // Overwritten by saveCalibration itself, which always stamps the
        // current time on save — see src/data/calibrationStorage.ts.
        calibratedAt: '',
      });
    } catch {
      // Nothing was saved, and the form stays open to try again.
      saving.current = false;
      return;
    }

    // The user may have gone back already, while it was saving.
    if (!navigation.isFocused()) {
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/calibrate');
    }
  }

  // `automaticallyAdjustKeyboardInsets` shrinks the scrollable area by the
  // keyboard's height while it's up, so the fields near the bottom (notes,
  // then Save) can be scrolled above it instead of sitting underneath.
  // Dragging the form down also dismisses the keyboard. The notes Done
  // toolbar sits beside the scroll view.
  return (
    <>
    <Stack.Screen options={{ title: 'Calibrate' }} />
    <ScrollView
      testID="calibration-form"
      style={styles.container}
      contentContainerStyle={styles.content}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
    >
      {/*
       * INVARIANT — this header follows the same primary/secondary
       * muscle highlighting convention as `ExerciseCard`'s list card.
       * Nothing shares styling
       * between the two, so keep any color changes here in sync with
       * `src/components/ExerciseCard.tsx` by hand.
       */}
      <View style={styles.header}>
        <Text style={styles.name}>{exercise.name}</Text>
        {exercise.primaryMuscles.length > 0 && (
          <Text style={styles.primaryMuscles}>{displayNames(exercise.primaryMuscles)}</Text>
        )}
        {exercise.secondaryMuscles.length > 0 && (
          <Text style={styles.secondaryMuscles}>{displayNames(exercise.secondaryMuscles)}</Text>
        )}
        <Text style={styles.equipment}>{displayNames(exercise.equipment)}</Text>
      </View>

      <Text style={styles.help}>{"Do one set until you can't finish another rep."}</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Time taken</Text>
        <View style={styles.timeModeRow}>
          {(['precise', 'approximate'] as const).map((mode) => {
            const selected = timeMode === mode;
            const label = mode === 'precise' ? 'Precise' : 'Approximate';
            return (
              <Pressable
                key={mode}
                onPress={() => setTimeMode(mode)}
                accessibilityRole="button"
                accessibilityLabel={`Time mode: ${label}`}
                accessibilityState={{ selected }}
                style={[styles.timeModeButton, selected && styles.timeModeButtonSelected]}
              >
                <Text
                  style={[styles.timeModeText, selected && styles.timeModeTextSelected]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {timeMode === 'precise' ? (
          <>
            <View style={styles.stopwatchRow}>
              <Pressable
                onPress={stopwatchRunning ? handleStopStopwatch : handleStartStopwatch}
                accessibilityRole="button"
                accessibilityLabel={stopwatchRunning ? 'Stop stopwatch' : 'Start stopwatch'}
                style={styles.stopwatchButton}
              >
                <Text style={styles.stopwatchButtonText}>
                  {stopwatchRunning ? 'Stop' : 'Start stopwatch'}
                </Text>
              </Pressable>
            <TextInput
              style={[styles.input, styles.secondsInput]}
              keyboardType="decimal-pad"
              value={stopwatchRunning ? String(elapsedDisplay) : seconds}
              onChangeText={setSeconds}
              editable={!stopwatchRunning}
              placeholder="Seconds"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              accessibilityLabel="Time taken (seconds)"
            />
            </View>
          </>
        ) : (
          <View style={styles.bucketRow}>
            {TIME_BUCKETS.map((candidate) => {
              const selected = bucket === candidate;
              return (
                <Pressable
                  key={candidate}
                  onPress={() => setBucket(candidate)}
                  accessibilityRole="button"
                  accessibilityLabel={`Time bucket: ${candidate}`}
                  accessibilityState={{ selected }}
                  style={[styles.bucketButton, selected && styles.bucketButtonSelected]}
                >
                  <Text style={[styles.bucketText, selected && styles.bucketTextSelected]}>
                    {candidate[0].toUpperCase() + candidate.slice(1)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Reps completed</Text>
        <TextInput
          style={styles.input}
          keyboardType="number-pad"
          value={reps}
          onChangeText={setReps}
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          returnKeyType="done"
          accessibilityLabel="Reps completed"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{weightOptional ? 'Weight used (lbs, optional)' : 'Weight used (lbs)'}</Text>
        <TextInput
          style={styles.input}
          keyboardType="decimal-pad"
          value={weight}
          onChangeText={setWeight}
          placeholder={weightOptional ? 'None' : '0'}
          placeholderTextColor={colors.textMuted}
          returnKeyType="done"
          accessibilityLabel="Weight used (lbs)"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Enjoyment</Text>
        <Text style={styles.help}>{"How happy you'd be doing this exercise every week"}</Text>
        <View style={styles.effortRow}>
          {ENJOYMENT.map((level) => {
            const selected = effort === level.value;
            return (
              <Pressable
                key={level.value}
                onPress={() => setEffort(level.value)}
                accessibilityRole="button"
                accessibilityLabel={`Enjoyment: ${level.words}`}
                accessibilityState={{ selected }}
                style={[styles.effortButton, selected && styles.effortButtonSelected]}
              >
                <Text style={styles.effortText}>{level.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Notes (optional)</Text>
        <TextInput
          style={[styles.input, styles.notesInput]}
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder="Anything else worth remembering"
          placeholderTextColor={colors.textMuted}
          inputAccessoryViewID={NOTES_DONE_ACCESSORY_VIEW_ID}
          accessibilityLabel="Notes (optional)"
        />
      </View>

      <Pressable
        onPress={handleSave}
        disabled={!canSave}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSave }}
        style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
      >
        <Text style={styles.saveButtonText}>Save</Text>
      </Pressable>
    </ScrollView>

    <InputAccessoryView nativeID={NOTES_DONE_ACCESSORY_VIEW_ID}>
      <View style={styles.accessoryToolbar}>
        <Pressable onPress={() => Keyboard.dismiss()} accessibilityRole="button" accessibilityLabel="Done">
          <Text style={styles.accessoryDoneText}>Done</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 20,
  },
  notFound: {
    ...typography.cardTitle,
    color: colors.text,
    textAlign: 'center',
    marginTop: 24,
  },
  header: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 4,
  },
  name: {
    ...typography.cardTitle,
    color: colors.text,
  },
  primaryMuscles: {
    ...typography.label,
    color: colors.primaryMuscle.text,
    fontWeight: '600',
  },
  secondaryMuscles: {
    ...typography.label,
    color: colors.secondaryMuscle.text,
  },
  equipment: {
    ...typography.label,
    color: colors.equipment,
    marginTop: 4,
  },
  help: {
    ...typography.label,
    color: colors.textMuted,
  },
  field: {
    gap: 6,
  },
  label: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  notesInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  effortRow: {
    flexDirection: 'row',
    gap: 8,
  },
  effortButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingVertical: 10,
  },
  effortButtonSelected: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  effortText: {
    fontSize: 20,
  },
  stopwatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stopwatchButton: {
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  stopwatchButtonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  secondsInput: {
    flex: 1,
  },
  timeModeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  timeModeButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingVertical: 8,
  },
  timeModeButtonSelected: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  timeModeText: {
    ...typography.label,
    color: colors.filterChip.text,
    fontWeight: '600',
  },
  timeModeTextSelected: {
    color: colors.filterChip.textSelected,
  },
  bucketRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bucketButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingVertical: 10,
  },
  bucketButtonSelected: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  bucketText: {
    ...typography.label,
    color: colors.filterChip.text,
    fontWeight: '600',
  },
  bucketTextSelected: {
    color: colors.filterChip.textSelected,
  },
  saveButton: {
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: colors.textMuted,
  },
  saveButtonText: {
    ...typography.cardTitle,
    color: colors.cardBackground,
  },
  accessoryToolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    backgroundColor: colors.cardBackground,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  accessoryDoneText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
});

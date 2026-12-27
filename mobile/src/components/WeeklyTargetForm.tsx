import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SetStepper } from '@/components/SetStepper';
import { TargetEffect } from '@/components/TargetEffect';
import { colors, typography } from '@/constants/theme';
import { getCalibration } from '@/data/calibrationStorage';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

type Props = {
  exercise: Exercise;
  /** The target the exercise already has. Without one, it starts from the calibration. */
  initialTarget?: ProgramExerciseTarget;
  /** Every target in the program as saved, to show what this one does for the muscle groups it works. */
  programTargets: ProgramExerciseTarget[];
  exercises: Exercise[];
  onSave: (target: ProgramExerciseTarget) => void;
  /** Offers removing the exercise from the program. */
  onRemove?: () => void;
};

/** The weekly sets a new exercise starts with. */
const STARTING_SETS = 3;

/** Reps and weight left blank are `null`, meaning not set, and not 0. */
function parseOptionalNumber(text: string): number | null {
  if (text.trim() === '') {
    return null;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * One exercise's weekly target: sets, reps, weight and rest. Sets are tapped
 * and the rest is typed. What the sets do is right under them, where the
 * keyboard doesn't cover it.
 *
 * It reads its starting values once, so show a new one (with a `key`) for
 * another exercise.
 */
export function WeeklyTargetForm({ exercise, initialTarget, programTargets, exercises, onSave, onRemove }: Props) {
  const [weeklySets, setWeeklySets] = useState(initialTarget?.weeklySets ?? STARTING_SETS);
  const [repsText, setRepsText] = useState(initialTarget?.reps != null ? String(initialTarget.reps) : '');
  const [weightText, setWeightText] = useState(initialTarget?.weight != null ? String(initialTarget.weight) : '');
  const [restText, setRestText] = useState(initialTarget ? String(initialTarget.restSeconds) : '90');

  useEffect(() => {
    if (initialTarget) {
      return;
    }

    let cancelled = false;

    async function loadCalibrationPrefill() {
      const calibration = await getCalibration(exercise.id);
      if (!cancelled && calibration) {
        setRepsText(String(Math.round(calibration.repsCompleted * 0.725)));
        setWeightText(calibration.weightUsed === null ? '' : String(calibration.weightUsed));
      }
    }

    loadCalibrationPrefill();

    return () => {
      cancelled = true;
    };
  }, [exercise.id, initialTarget]);

  function handleSave() {
    onSave({
      exerciseId: exercise.id,
      weeklySets,
      reps: parseOptionalNumber(repsText),
      weight: parseOptionalNumber(weightText),
      restSeconds: parseOptionalNumber(restText) ?? 90,
    });
  }

  // iOS's number and decimal pads have no return key. With returnKeyType
  // set, React Native gives each of these fields its own native toolbar
  // with a Done button that closes the keyboard. A shared
  // InputAccessoryView doesn't work here: on the New Architecture it
  // attaches to only one text field (issue #5).
  return (
    <View style={styles.container} testID={`weekly-target-form-${exercise.id}`}>
      <Text style={styles.name}>{exercise.name}</Text>

      <View style={styles.card}>
        <View style={styles.field}>
          <Text style={styles.label}>Sets a week</Text>
          <SetStepper
            sets={weeklySets}
            onChange={(change) => setWeeklySets((sets) => Math.max(0, sets + change))}
            of="set a week"
            testID="weekly-sets"
          />
        </View>
        <TargetEffect exercise={exercise} weeklySets={weeklySets} programTargets={programTargets} exercises={exercises} />
      </View>

      <View style={styles.card}>
        <View style={styles.field}>
          <Text style={styles.label}>Reps</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={repsText}
            onChangeText={setRepsText}
            placeholder="Not set"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Reps"
            returnKeyType="done"
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Weight (lbs)</Text>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            value={weightText}
            onChangeText={setWeightText}
            placeholder="Not set"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Weight (lbs)"
            returnKeyType="done"
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Rest (seconds)</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={restText}
            onChangeText={setRestText}
            placeholder="90"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Rest (seconds)"
            returnKeyType="done"
          />
        </View>
      </View>

      <Pressable
        onPress={handleSave}
        disabled={weeklySets === 0}
        accessibilityRole="button"
        accessibilityState={{ disabled: weeklySets === 0 }}
        style={[styles.saveButton, weeklySets === 0 && styles.disabled]}
      >
        <Text style={styles.saveText}>{initialTarget ? 'Save' : 'Add to program'}</Text>
      </Pressable>
      {onRemove && (
        <Pressable onPress={onRemove} accessibilityRole="button" style={styles.removeButton}>
          <Text style={styles.removeText}>Remove from program</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  name: {
    ...typography.cardTitle,
    color: colors.text,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 14,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    width: 110,
    textAlign: 'right',
    fontSize: 15,
    color: colors.text,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
  },
  disabled: {
    opacity: 0.4,
  },
  saveText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
  removeButton: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  removeText: {
    ...typography.label,
    color: colors.danger,
    fontWeight: '600',
  },
});

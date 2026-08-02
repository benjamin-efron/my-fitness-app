import { useEffect, useState } from 'react';
import { InputAccessoryView, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { getCalibration } from '@/data/calibrationStorage';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

type Props = {
  exercise: Exercise;
  /** Pre-fills every field from an already-confirmed pool entry instead of calibration (`spec.md` section 2a, "Edit an already-confirmed exercise's weekly target") — takes precedence over the calibration lookup below when present, since an edit's own values are more authoritative than a fresh calibration guess. */
  initialTarget?: ProgramExerciseTarget;
  /** Notified on every weekly-sets keystroke with the parsed number (0 while blank/invalid) — the only field the live tier-proposal overlay (`spec.md` section 2a step 3) needs, since reps/weight/rest don't feed muscle-group tiers. */
  onWeeklySetsChange?: (weeklySets: number) => void;
  onConfirm: (target: ProgramExerciseTarget) => void;
  onCancel: () => void;
};

/** Blank text stays `null` (spec.md's "left blank, not zero" for reps/weight); anything else parses to a number or falls back to `null` for non-numeric input. */
function parseOptionalNumber(text: string): number | null {
  if (text.trim() === '') {
    return null;
  }
  const parsed = Number(text);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * The add/edit weekly-target form from `spec.md` section 2a steps 2-4
 * — weekly set target, reps, weight, and rest for one `Exercise`, with
 * calibration pre-fill for reps/weight (rest always starts at 90,
 * calibrated or not) when adding a brand-new target, or `initialTarget`
 * pre-fill when editing one already confirmed. Confirm is a no-op until
 * a valid weekly-set target has been entered, since
 * `ProgramExerciseTarget.weeklySets` is a required number with no
 * sensible zero default; reps/weight are genuinely optional and persist
 * as `null` when left blank.
 *
 * Mounts fresh per exercise, same constraint as `ExercisePicker`'s own
 * doc comment: its calibration lookup is a plain mount effect, so a
 * caller must present a new instance (e.g. keyed by `exercise.id`)
 * rather than swap `exercise` (or `initialTarget`) on an already-mounted
 * one.
 */
export function WeeklyTargetForm({ exercise, initialTarget, onWeeklySetsChange, onConfirm, onCancel }: Props) {
  // iOS's number-pad/decimal-pad keyboards have no native "Done" key, so
  // returnKeyType/onSubmitEditing can't dismiss them; an InputAccessoryView
  // toolbar is the standard iOS workaround.
  const doneAccessoryViewID = `weekly-target-form-done-${exercise.id}`;

  const [weeklySetsText, setWeeklySetsText] = useState(initialTarget ? String(initialTarget.weeklySets) : '');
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
        setWeightText(String(calibration.weightUsed));
      }
    }

    loadCalibrationPrefill();

    return () => {
      cancelled = true;
    };
  }, [exercise.id, initialTarget]);

  function handleWeeklySetsChange(text: string) {
    setWeeklySetsText(text);
    onWeeklySetsChange?.(parseOptionalNumber(text) ?? 0);
  }

  function handleConfirm() {
    const weeklySets = parseOptionalNumber(weeklySetsText);
    if (weeklySets === null || weeklySets <= 0) {
      return;
    }

    onConfirm({
      exerciseId: exercise.id,
      weeklySets,
      reps: parseOptionalNumber(repsText),
      weight: parseOptionalNumber(weightText),
      restSeconds: parseOptionalNumber(restText) ?? 90,
    });
  }

  return (
    <View style={styles.container} testID={`weekly-target-form-${exercise.id}`}>
      <Text style={styles.name}>{exercise.name}</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Weekly sets</Text>
        <TextInput
          style={styles.input}
          keyboardType="number-pad"
          value={weeklySetsText}
          onChangeText={handleWeeklySetsChange}
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Weekly sets"
          inputAccessoryViewID={doneAccessoryViewID}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Reps</Text>
        <TextInput
          style={styles.input}
          keyboardType="number-pad"
          value={repsText}
          onChangeText={setRepsText}
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Reps"
          inputAccessoryViewID={doneAccessoryViewID}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Weight (lbs)</Text>
        <TextInput
          style={styles.input}
          keyboardType="decimal-pad"
          value={weightText}
          onChangeText={setWeightText}
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Weight (lbs)"
          inputAccessoryViewID={doneAccessoryViewID}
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
          inputAccessoryViewID={doneAccessoryViewID}
        />
      </View>

      <View style={styles.actions}>
        <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel" style={styles.cancelButton}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Pressable onPress={handleConfirm} accessibilityRole="button" accessibilityLabel="Confirm" style={styles.confirmButton}>
          <Text style={styles.confirmText}>Confirm</Text>
        </Pressable>
      </View>

      <InputAccessoryView nativeID={doneAccessoryViewID}>
        <View style={styles.accessoryToolbar}>
          <Pressable onPress={() => Keyboard.dismiss()} accessibilityRole="button" accessibilityLabel="Done">
            <Text style={styles.accessoryDoneText}>Done</Text>
          </Pressable>
        </View>
      </InputAccessoryView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  name: {
    ...typography.cardTitle,
    color: colors.text,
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
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  cancelButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingVertical: 12,
  },
  cancelText: {
    ...typography.label,
    color: colors.filterChip.text,
    fontWeight: '600',
  },
  confirmButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 12,
  },
  confirmText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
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

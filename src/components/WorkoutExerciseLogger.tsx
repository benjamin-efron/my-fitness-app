import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import {
  formatPlan,
  formatSets,
  formatWeight,
  parseTypedReps,
  parseTypedWeight,
  repOptions,
  steppedWeight,
} from '@/data/workout';
import type { WorkoutExercise } from '@/data/workout';

type Props = {
  exercise: WorkoutExercise;
  /** Logs one set of `reps` at the exercise's current weight. */
  onLogSet: (reps: number) => void;
  onUndo: () => void;
  onWeightChange: (weight: number | null) => void;
};

/**
 * The open exercise on the workout screen: its plan, the sets logged so
 * far, the weight the next set is logged at, and a button for each likely
 * rep count. One tap on a rep count logs a set, so a whole exercise is
 * logged without the keyboard. "Type" and "Other" open a number field for
 * the rare value the buttons don't offer; nothing else opens the keyboard.
 *
 * The screen mounts one of these per open exercise, so a half-typed value
 * is dropped when another exercise is opened.
 */
export function WorkoutExerciseLogger({ exercise, onLogSet, onUndo, onWeightChange }: Props) {
  const [typing, setTyping] = useState<'weight' | 'reps' | null>(null);
  const [text, setText] = useState('');
  const { exerciseId, name, weight, plannedReps, sets } = exercise;
  const canLower = weight !== null && weight > 0;

  function openTyping(kind: 'weight' | 'reps') {
    setText(kind === 'weight' && weight !== null ? String(weight) : '');
    setTyping(kind);
  }

  function commitWeight() {
    const typed = parseTypedWeight(text);
    if (!typed.valid) {
      return;
    }
    onWeightChange(typed.weight);
    setTyping(null);
  }

  function commitReps() {
    const reps = parseTypedReps(text);
    if (reps === null) {
      return;
    }
    onLogSet(reps);
    setTyping(null);
  }

  // As in the weekly target form, returnKeyType gives each number pad its
  // own Done toolbar, which submits the field.
  return (
    <View style={styles.container}>
      <Text style={styles.muted}>{formatPlan(exercise)}</Text>
      <Text style={styles.sets} testID={`workout-sets-${exerciseId}`}>
        {sets.length === 0 ? 'No sets logged yet.' : `Sets: ${formatSets(sets)}`}
      </Text>

      <Text style={styles.label}>Weight</Text>
      <View style={styles.row}>
        <Pressable
          onPress={() => onWeightChange(steppedWeight(weight, -1))}
          disabled={!canLower}
          accessibilityRole="button"
          accessibilityLabel={`Less weight for ${name}`}
          accessibilityState={{ disabled: !canLower }}
          style={[styles.stepButton, !canLower && styles.disabled]}
          hitSlop={6}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.weight} testID={`workout-weight-${exerciseId}`}>
          {formatWeight(weight)}
        </Text>
        <Pressable
          onPress={() => onWeightChange(steppedWeight(weight, 1))}
          accessibilityRole="button"
          accessibilityLabel={`More weight for ${name}`}
          style={styles.stepButton}
          hitSlop={6}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
        <Pressable
          onPress={() => openTyping('weight')}
          accessibilityRole="button"
          accessibilityLabel={`Type weight for ${name}`}
          style={styles.smallButton}
          hitSlop={6}
        >
          <Text style={styles.smallButtonText}>Type</Text>
        </Pressable>
      </View>
      {typing === 'weight' && (
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            onSubmitEditing={commitWeight}
            keyboardType="decimal-pad"
            returnKeyType="done"
            autoFocus
            placeholder="No weight"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={`Weight for ${name}`}
          />
          <Pressable
            onPress={commitWeight}
            accessibilityRole="button"
            accessibilityLabel={`Set weight for ${name}`}
            style={styles.smallButton}
            hitSlop={6}
          >
            <Text style={styles.smallButtonText}>Set</Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.label}>Tap the reps you did</Text>
      <View style={styles.repRow}>
        {repOptions(plannedReps).map((reps) => {
          const isPlanned = reps === plannedReps;
          return (
            <Pressable
              key={reps}
              onPress={() => onLogSet(reps)}
              accessibilityRole="button"
              accessibilityLabel={`Log ${reps} ${reps === 1 ? 'rep' : 'reps'} of ${name}`}
              accessibilityState={{ selected: isPlanned }}
              style={[styles.repButton, isPlanned && styles.repButtonPlanned]}
            >
              <Text style={[styles.repText, isPlanned && styles.repTextPlanned]}>{reps}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => openTyping('reps')}
          accessibilityRole="button"
          accessibilityLabel={`Type reps for ${name}`}
          style={[styles.repButton, styles.otherButton]}
        >
          <Text style={styles.smallButtonText}>Other</Text>
        </Pressable>
      </View>
      {typing === 'reps' && (
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            onSubmitEditing={commitReps}
            keyboardType="number-pad"
            returnKeyType="done"
            autoFocus
            placeholder="Reps"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={`Reps for ${name}`}
          />
          <Pressable
            onPress={commitReps}
            accessibilityRole="button"
            accessibilityLabel={`Log typed reps of ${name}`}
            style={styles.smallButton}
            hitSlop={6}
          >
            <Text style={styles.smallButtonText}>Log</Text>
          </Pressable>
        </View>
      )}

      {sets.length > 0 && (
        <Pressable
          onPress={onUndo}
          accessibilityRole="button"
          accessibilityLabel={`Undo last set of ${name}`}
          style={styles.undoButton}
          hitSlop={6}
        >
          <Text style={styles.smallButtonText}>Undo last set</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
    paddingTop: 4,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  sets: {
    ...typography.label,
    color: colors.text,
  },
  label: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
  },
  stepText: {
    fontSize: 22,
    fontWeight: '600',
    color: colors.text,
  },
  disabled: {
    opacity: 0.4,
  },
  weight: {
    ...typography.cardTitle,
    color: colors.text,
    minWidth: 90,
    textAlign: 'center',
  },
  smallButton: {
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  smallButtonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  input: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  repRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  repButton: {
    minWidth: 44,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
    paddingHorizontal: 8,
  },
  repButtonPlanned: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  repText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.filterChip.text,
  },
  repTextPlanned: {
    color: colors.filterChip.textSelected,
  },
  otherButton: {
    paddingHorizontal: 12,
  },
  undoButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});

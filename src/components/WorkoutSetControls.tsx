import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { formatWeight, setRepOptions } from '@/data/workout';
import type { WorkoutExercise } from '@/data/workout';

export type TypingKind = 'weight' | 'reps';

type Props = {
  exercise: WorkoutExercise;
  /** Which of its sets these controls are for. */
  index: number;
  /** Which field is open, if any. */
  typing: TypingKind | null;
  text: string;
  /** Whether the open field's text isn't a value, so the next tap is stopped to say why. */
  typedInvalid: boolean;
  /** Why the open field's text wasn't used, once a tap was tried. */
  invalidMessage: string | null;
  onChangeText: (text: string) => void;
  onOpenTyping: (kind: TypingKind) => void;
  onSetTyped: () => void;
  onReps: (reps: number) => void;
  /** Steps the weight 5 lbs down (-1) or up (1). */
  onStepWeight: (direction: -1 | 1) => void;
  onComplete: () => void;
  /** Makes a logged set one still to do. */
  onTakeBack: () => void;
  /** Closes the controls of a logged set. Its changes are already kept. */
  onClose: () => void;
  onLayout: (event: LayoutChangeEvent) => void;
};

/** One set's weight and reps, with Complete when it's still to do, or a way to take it back when it's logged. */
export function WorkoutSetControls({
  exercise,
  index,
  typing,
  text,
  typedInvalid,
  invalidMessage,
  onChangeText,
  onOpenTyping,
  onSetTyped,
  onReps,
  onStepWeight,
  onComplete,
  onTakeBack,
  onClose,
  onLayout,
}: Props) {
  const { exerciseId, name, plannedReps, sets } = exercise;
  const { weight, reps, done } = sets[index];
  const number = index + 1;
  const which = `${name} set ${number}`;
  // Text that isn't valid leaves the weight as it was, but − still takes the
  // tap even when it can't go lower, so it can say why.
  const canLower = typedInvalid || (weight !== null && weight > 0);
  // Typed reps that aren't valid leave the set with none, but Complete still
  // takes the tap, so it can say why.
  const canComplete = reps !== null || (typing === 'reps' && text.trim() !== '');

  // As in the weekly target form, returnKeyType gives each number pad its
  // own Done toolbar, which submits the field.
  return (
    <View style={styles.container} testID={`workout-controls-${exerciseId}-${number}`} onLayout={onLayout}>
      <Text style={styles.title}>{done ? `Change set ${number}` : `Set ${number} of ${sets.length}`}</Text>

      <View style={styles.weightRow}>
        <Pressable
          onPress={() => onStepWeight(-1)}
          disabled={!canLower}
          accessibilityRole="button"
          accessibilityLabel={`Less weight for ${which}`}
          accessibilityState={{ disabled: !canLower }}
          style={[styles.stepButton, !canLower && styles.disabled]}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        {typing === 'weight' ? (
          <View style={styles.typing}>
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={onChangeText}
              onSubmitEditing={onSetTyped}
              keyboardType="decimal-pad"
              returnKeyType="done"
              autoFocus
              selectTextOnFocus
              placeholder="No weight"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={`Weight for ${which}`}
            />
            <SetButton label={`Set weight for ${which}`} onPress={onSetTyped} />
          </View>
        ) : (
          <Pressable
            onPress={() => onOpenTyping('weight')}
            accessibilityRole="button"
            accessibilityLabel={`Type weight for ${which}, ${formatWeight(weight)}`}
            style={styles.weightButton}
          >
            <Text style={styles.weight} testID={`workout-weight-${exerciseId}-${number}`}>
              {formatWeight(weight)}
            </Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => onStepWeight(1)}
          accessibilityRole="button"
          accessibilityLabel={`More weight for ${which}`}
          style={styles.stepButton}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
      {typing === 'weight' && invalidMessage && <InvalidMessage text={invalidMessage} />}

      <Text style={styles.label}>Reps</Text>
      <View style={styles.repRow}>
        {setRepOptions(plannedReps, reps).map((option) => {
          const picked = option === reps;
          return (
            <Pressable
              key={option}
              onPress={() => onReps(option)}
              accessibilityRole="button"
              accessibilityLabel={`${option} ${option === 1 ? 'rep' : 'reps'} for ${which}`}
              accessibilityState={{ selected: picked }}
              style={[styles.repButton, picked && styles.repButtonPicked]}
            >
              <Text style={[styles.repText, picked && styles.repTextPicked]}>{option}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => onOpenTyping('reps')}
          accessibilityRole="button"
          accessibilityLabel={`Type reps for ${which}`}
          style={styles.repButton}
        >
          <Text style={styles.otherText}>Other</Text>
        </Pressable>
      </View>
      {typing === 'reps' && (
        <View style={styles.typing}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={onChangeText}
            onSubmitEditing={onSetTyped}
            keyboardType="number-pad"
            returnKeyType="done"
            autoFocus
            placeholder="Reps"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={`Reps for ${which}`}
          />
          <SetButton label={`Set reps for ${which}`} onPress={onSetTyped} />
        </View>
      )}
      {typing === 'reps' && invalidMessage && <InvalidMessage text={invalidMessage} />}

      {done ? (
        <View style={styles.doneButtons}>
          <Pressable
            onPress={onTakeBack}
            accessibilityRole="button"
            accessibilityLabel={`Mark set ${number} of ${name} not done`}
            style={[styles.button, styles.half]}
          >
            <Text style={styles.buttonText}>Mark not done</Text>
          </Pressable>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={`Done changing set ${number} of ${name}`}
            style={[styles.button, styles.closeButton, styles.half]}
          >
            <Text style={[styles.buttonText, styles.lightText]}>Done</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={onComplete}
          disabled={!canComplete}
          accessibilityRole="button"
          accessibilityLabel={`Complete set ${number} of ${name}`}
          accessibilityState={{ disabled: !canComplete }}
          style={[styles.button, styles.completeButton, !canComplete && styles.disabled]}
        >
          <Text style={[styles.buttonText, styles.lightText]}>Complete set</Text>
        </Pressable>
      )}
    </View>
  );
}

function SetButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.setButton} hitSlop={6}>
      <Text style={styles.buttonText}>Set</Text>
    </Pressable>
  );
}

function InvalidMessage({ text }: { text: string }) {
  return (
    <Text style={styles.invalid} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: colors.background,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  label: {
    ...typography.label,
    color: colors.textMuted,
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepButton: {
    width: 52,
    height: 48,
    borderRadius: 12,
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
  weightButton: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weight: {
    fontSize: 22,
    fontWeight: '600',
    color: colors.text,
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
    textDecorationColor: colors.textMuted,
  },
  typing: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 48,
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 17,
    color: colors.text,
  },
  setButton: {
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  invalid: {
    ...typography.label,
    color: colors.warning,
  },
  repRow: {
    flexDirection: 'row',
    gap: 6,
  },
  repButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
  },
  repButtonPicked: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  repText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.filterChip.text,
  },
  repTextPicked: {
    color: colors.filterChip.textSelected,
  },
  otherText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  doneButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  half: {
    flex: 1,
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingVertical: 14,
  },
  closeButton: {
    backgroundColor: colors.text,
  },
  completeButton: {
    backgroundColor: colors.done.text,
  },
  buttonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  lightText: {
    color: colors.cardBackground,
  },
});

import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import {
  cardRepOptions,
  formatPlan,
  formatSet,
  formatWeight,
  parseTypedReps,
  parseTypedWeight,
  steppedWeight,
} from '@/data/workout';
import type { SetCard, WorkoutExercise } from '@/data/workout';

type Props = {
  exercise: WorkoutExercise;
  /** Picks the reps of a set card. Logs nothing. */
  onCardReps: (cardIndex: number, reps: number) => void;
  /** Sets the weight of a set card and the cards after it. */
  onCardWeight: (cardIndex: number, weight: number | null) => void;
  /** Logs a set card at its reps and weight. */
  onComplete: (cardIndex: number) => void;
  /** Takes back a logged set, putting it back as the first set card. */
  onUndo: (setIndex: number) => void;
  onAddSet: () => void;
};

type TypingKind = 'weight' | 'reps';
type Typing = { kind: TypingKind; cardIndex: number };

/**
 * The open exercise on the workout screen: its plan, a green done card for
 * each logged set, and a set card for each set still to do. A set card holds
 * its own weight and reps, which can be changed freely; nothing is logged
 * until its Complete is tapped. Any done card can be taken back.
 *
 * Picking reps or stepping the weight is a tap. "Type" and "Other" open a
 * number field for the rare value the buttons don't offer; nothing else
 * opens the keyboard. One field is open at a time, and completing, undoing
 * or adding a set closes it, since the card it was for may have moved.
 *
 * The screen mounts one of these per open exercise, so a half-typed value
 * is dropped when another exercise is opened.
 */
export function WorkoutExerciseLogger({ exercise, onCardReps, onCardWeight, onComplete, onUndo, onAddSet }: Props) {
  const [typing, setTyping] = useState<Typing | null>(null);
  const [text, setText] = useState('');
  const { exerciseId, name, plannedReps, sets, cards } = exercise;

  function openTyping(kind: TypingKind, cardIndex: number) {
    const weight = cards[cardIndex]?.weight ?? null;
    setText(kind === 'weight' && weight !== null ? String(weight) : '');
    setTyping({ kind, cardIndex });
  }

  function commitTyped() {
    if (!typing) {
      return;
    }
    if (typing.kind === 'weight') {
      const typed = parseTypedWeight(text);
      if (!typed.valid) {
        return;
      }
      onCardWeight(typing.cardIndex, typed.weight);
    } else {
      const reps = parseTypedReps(text);
      if (reps === null) {
        return;
      }
      onCardReps(typing.cardIndex, reps);
    }
    setTyping(null);
  }

  function closeTypingThen(action: () => void) {
    setTyping(null);
    action();
  }

  return (
    <View style={styles.container}>
      <Text style={styles.muted}>{formatPlan(exercise)}</Text>

      {sets.map((set, setIndex) => {
        const number = setIndex + 1;
        return (
          <View key={`done-${setIndex}`} style={styles.doneCard}>
            <Text style={styles.doneText} testID={`workout-done-${exerciseId}-${number}`}>
              {`Set ${number} · ${formatSet(set)}`}
            </Text>
            <Pressable
              onPress={() => closeTypingThen(() => onUndo(setIndex))}
              accessibilityRole="button"
              accessibilityLabel={`Undo set ${number} of ${name}`}
              style={styles.undoButton}
              hitSlop={6}
            >
              <Text style={styles.undoText}>Undo</Text>
            </Pressable>
          </View>
        );
      })}

      {cards.map((card, cardIndex) => (
        <SetCardView
          key={`card-${cardIndex}`}
          card={card}
          number={sets.length + cardIndex + 1}
          name={name}
          exerciseId={exerciseId}
          plannedReps={plannedReps}
          typing={typing?.cardIndex === cardIndex ? typing.kind : null}
          text={text}
          onChangeText={setText}
          onOpenTyping={(kind) => openTyping(kind, cardIndex)}
          onCommitTyped={commitTyped}
          onReps={(reps) => onCardReps(cardIndex, reps)}
          onWeight={(weight) => onCardWeight(cardIndex, weight)}
          onComplete={() => closeTypingThen(() => onComplete(cardIndex))}
        />
      ))}

      <Pressable
        onPress={() => closeTypingThen(onAddSet)}
        accessibilityRole="button"
        accessibilityLabel={`Add a set of ${name}`}
        style={styles.addButton}
        hitSlop={6}
      >
        <Text style={styles.smallButtonText}>Add set</Text>
      </Pressable>
    </View>
  );
}

type SetCardProps = {
  card: SetCard;
  /** "Set N": counts on from the logged sets. */
  number: number;
  name: string;
  exerciseId: string;
  plannedReps: number | null;
  /** Which field is open on this card, if any. */
  typing: TypingKind | null;
  text: string;
  onChangeText: (text: string) => void;
  onOpenTyping: (kind: TypingKind) => void;
  onCommitTyped: () => void;
  onReps: (reps: number) => void;
  onWeight: (weight: number | null) => void;
  onComplete: () => void;
};

/** One set still to do: its weight, its reps and a Complete button. */
function SetCardView({
  card,
  number,
  name,
  exerciseId,
  plannedReps,
  typing,
  text,
  onChangeText,
  onOpenTyping,
  onCommitTyped,
  onReps,
  onWeight,
  onComplete,
}: SetCardProps) {
  const { weight, reps } = card;
  const canLower = weight !== null && weight > 0;
  const canComplete = reps !== null;
  const which = `${name} set ${number}`;

  // As in the weekly target form, returnKeyType gives each number pad its
  // own Done toolbar, which submits the field.
  return (
    <View style={styles.setCard} testID={`workout-card-${exerciseId}-${number}`}>
      <Text style={styles.setTitle}>{`Set ${number}`}</Text>

      <View style={styles.row}>
        <Pressable
          onPress={() => onWeight(steppedWeight(weight, -1))}
          disabled={!canLower}
          accessibilityRole="button"
          accessibilityLabel={`Less weight for ${which}`}
          accessibilityState={{ disabled: !canLower }}
          style={[styles.stepButton, !canLower && styles.disabled]}
          hitSlop={6}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.weight} testID={`workout-card-weight-${exerciseId}-${number}`}>
          {formatWeight(weight)}
        </Text>
        <Pressable
          onPress={() => onWeight(steppedWeight(weight, 1))}
          accessibilityRole="button"
          accessibilityLabel={`More weight for ${which}`}
          style={styles.stepButton}
          hitSlop={6}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
        <Pressable
          onPress={() => onOpenTyping('weight')}
          accessibilityRole="button"
          accessibilityLabel={`Type weight for ${which}`}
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
            onChangeText={onChangeText}
            onSubmitEditing={onCommitTyped}
            keyboardType="decimal-pad"
            returnKeyType="done"
            autoFocus
            placeholder="No weight"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={`Weight for ${which}`}
          />
          <Pressable
            onPress={onCommitTyped}
            accessibilityRole="button"
            accessibilityLabel={`Set weight for ${which}`}
            style={styles.smallButton}
            hitSlop={6}
          >
            <Text style={styles.smallButtonText}>Set</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.repRow}>
        {cardRepOptions(plannedReps, reps).map((option) => {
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
            onChangeText={onChangeText}
            onSubmitEditing={onCommitTyped}
            keyboardType="number-pad"
            returnKeyType="done"
            autoFocus
            placeholder="Reps"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={`Reps for ${which}`}
          />
          <Pressable
            onPress={onCommitTyped}
            accessibilityRole="button"
            accessibilityLabel={`Set reps for ${which}`}
            style={styles.smallButton}
            hitSlop={6}
          >
            <Text style={styles.smallButtonText}>Set</Text>
          </Pressable>
        </View>
      )}

      <Pressable
        onPress={onComplete}
        disabled={!canComplete}
        accessibilityRole="button"
        accessibilityLabel={`Complete set ${number} of ${name}`}
        accessibilityState={{ disabled: !canComplete }}
        style={[styles.completeButton, !canComplete && styles.disabled]}
      >
        <Text style={styles.completeText}>Complete</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    paddingTop: 4,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  doneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: colors.done.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  doneText: {
    ...typography.label,
    color: colors.done.text,
    fontWeight: '600',
    flexShrink: 1,
  },
  undoButton: {
    backgroundColor: colors.cardBackground,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  undoText: {
    ...typography.label,
    color: colors.done.text,
    fontWeight: '600',
  },
  setCard: {
    gap: 8,
    borderWidth: 1,
    borderColor: colors.filterChip.background,
    borderRadius: 10,
    padding: 12,
  },
  setTitle: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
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
  repButtonPicked: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  repText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.filterChip.text,
  },
  repTextPicked: {
    color: colors.filterChip.textSelected,
  },
  otherButton: {
    paddingHorizontal: 12,
  },
  completeButton: {
    alignItems: 'center',
    backgroundColor: colors.done.text,
    borderRadius: 10,
    paddingVertical: 12,
  },
  completeText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
  addButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});

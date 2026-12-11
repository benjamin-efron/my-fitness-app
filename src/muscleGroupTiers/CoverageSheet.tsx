import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { CoverageRow } from './coverage';
import type { MuscleGroup } from './tiers';
import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** The rows from `coverageRows`, in the order to show them. */
  rows: CoverageRow[];
  /** Called with a group when its "Show exercises" button is tapped. */
  onShowGroup: (muscleGroup: MuscleGroup) => void;
};

function CoverageRowView({ row, onShowGroup }: { row: CoverageRow; onShowGroup: (muscleGroup: MuscleGroup) => void }) {
  const name = displayName(row.muscleGroup);
  const empty = row.direct.length === 0 && row.indirect.length === 0;

  return (
    <View style={styles.row} testID={`coverage-row-${row.muscleGroup}`}>
      <View style={styles.rowHeader}>
        <Text style={styles.groupName}>{name}</Text>
        <Text style={[styles.status, !row.covered && styles.statusMissing]}>
          {row.covered ? 'Covered' : 'Not covered'}
        </Text>
      </View>
      {empty ? (
        <Text style={styles.nothing}>No calibrated exercise works this yet.</Text>
      ) : (
        <>
          {row.direct.map((exercise) => (
            <Text key={`direct-${exercise.exerciseId}`} style={styles.exercise}>
              {exercise.name}
            </Text>
          ))}
          {row.indirect.map((exercise) => (
            <Text key={`indirect-${exercise.exerciseId}`} style={styles.indirect}>
              {`${exercise.name} · indirect`}
            </Text>
          ))}
        </>
      )}
      <Pressable
        onPress={() => onShowGroup(row.muscleGroup)}
        accessibilityRole="button"
        accessibilityLabel={`Show ${name} exercises`}
        hitSlop={8}
        style={({ pressed }) => [styles.showButton, pressed && styles.pressed]}
      >
        <Text style={styles.showButtonText}>Show exercises</Text>
      </Pressable>
    </View>
  );
}

/**
 * The calibration coverage sheet: slides up over the calibration list,
 * like the muscle group drill-in, and lists every muscle group with the
 * calibrated exercises that work it, missing groups first. Each group has
 * a button that hands the group back to the screen, which filters its
 * list to it. Done closes the sheet, and so does a swipe down, which iOS
 * reports as `onRequestClose`. Shown through `CalibrationCoverage`, which
 * owns `visible`.
 */
export function CoverageSheet({ visible, onClose, rows, onShowGroup }: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      testID="calibration-coverage"
    >
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>Muscle group coverage</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Done" hitSlop={8}>
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.explainer}>
            A muscle group is covered when a calibrated exercise works it directly. Missing groups come first.
          </Text>
          {rows.map((row) => (
            <CoverageRowView key={row.muscleGroup} row={row} onShowGroup={onShowGroup} />
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    ...typography.cardTitle,
    color: colors.text,
  },
  done: {
    ...typography.cardTitle,
    color: colors.text,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 12,
  },
  explainer: {
    ...typography.label,
    color: colors.textMuted,
  },
  row: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 2,
  },
  groupName: {
    ...typography.cardTitle,
    color: colors.text,
  },
  status: {
    ...typography.label,
    color: colors.textMuted,
    fontWeight: '600',
  },
  statusMissing: {
    color: colors.warning,
  },
  exercise: {
    ...typography.label,
    color: colors.text,
  },
  indirect: {
    ...typography.label,
    color: colors.textMuted,
  },
  nothing: {
    ...typography.label,
    color: colors.warning,
  },
  showButton: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: colors.filterChip.background,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  showButtonText: {
    ...typography.label,
    color: colors.filterChip.text,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});

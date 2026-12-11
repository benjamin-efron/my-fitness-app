import { useMemo, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { coverageRows } from './coverage';
import type { CoverageRow } from './coverage';
import { CoverageSheet } from './CoverageSheet';
import type { MuscleGroup } from './tiers';
import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import type { Exercise } from '@/data/exercises';

type Props = {
  /** Ids of the exercises with a stored calibration. */
  calibratedIds: ReadonlySet<string>;
  exercises: Exercise[];
  /** Called with a group picked in the sheet, after the sheet closes, so the screen can filter to it. */
  onShowGroup: (muscleGroup: MuscleGroup) => void;
};

function countLine(rows: CoverageRow[]): string {
  const covered = rows.filter((row) => row.covered).length;
  return covered === rows.length
    ? `All ${rows.length} muscle groups covered`
    : `${covered} of ${rows.length} muscle groups covered`;
}

/**
 * The missing groups in the sheet's order, worst first. Nothing when every
 * group is covered, and a nudge instead of all 12 names when none is.
 */
function missingLine(rows: CoverageRow[]): string | null {
  const missing = rows.filter((row) => !row.covered);
  if (missing.length === 0) {
    return null;
  }
  if (missing.length === rows.length) {
    return 'Calibrate an exercise to start covering them.';
  }
  return `Missing: ${missing.map((row) => displayName(row.muscleGroup)).join(', ')}`;
}

/**
 * A compact summary of which muscle groups the calibrated exercises cover,
 * as one button that opens the coverage sheet, with the sheet's open state
 * kept here so the calibration list only has to drop this in. Tapping a
 * group's button in the sheet closes the sheet and hands the group to
 * `onShowGroup`.
 */
export function CalibrationCoverage({ calibratedIds, exercises, onShowGroup }: Props) {
  const [open, setOpen] = useState(false);
  const rows = useMemo(() => coverageRows(calibratedIds, exercises), [calibratedIds, exercises]);
  const missing = missingLine(rows);

  function openSheet() {
    // The search field's keyboard would otherwise sit over the sheet.
    Keyboard.dismiss();
    setOpen(true);
  }

  function showGroup(muscleGroup: MuscleGroup) {
    setOpen(false);
    onShowGroup(muscleGroup);
  }

  return (
    <>
      <Pressable
        onPress={openSheet}
        accessibilityRole="button"
        accessibilityLabel="Show muscle group coverage"
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.text}>
          <Text style={styles.count}>{countLine(rows)}</Text>
          {missing !== null && (
            <Text style={styles.missing} numberOfLines={2}>
              {missing}
            </Text>
          )}
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
      <CoverageSheet visible={open} onClose={() => setOpen(false)} rows={rows} onShowGroup={showGroup} />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pressed: {
    opacity: 0.6,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  count: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  missing: {
    ...typography.label,
    color: colors.textMuted,
  },
  chevron: {
    fontSize: 20,
    color: colors.textMuted,
  },
});

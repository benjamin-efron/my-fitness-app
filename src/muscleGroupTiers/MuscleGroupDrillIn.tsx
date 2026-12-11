import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { drillInRows } from './drillIn';
import type { DrillInRow, DrillInSource } from './drillIn';
import { TierBar } from './TierBar';
import type { WeeklySets } from './tiers';
import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import type { Exercise } from '@/data/exercises';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** The program the drill-in describes, or any other weekly sets, such as a week of logged workouts. */
  pool: WeeklySets[];
  exercises: Exercise[];
  /** The sheet's title. Defaults to "Muscle groups". */
  title?: string;
  /** What a group nothing in `pool` works reads. Defaults to the program's wording. */
  nothingText?: string;
};

const DEFAULT_TITLE = 'Muscle groups';
const DEFAULT_NOTHING_TEXT = 'Nothing in your program works this yet.';

/**
 * Rounds to two decimals. Part sets come from discounted indirect sets and
 * from decimal weekly sets, whose sums can pick up floating-point tails.
 */
function roundSets(value: number): number {
  return Math.round(value * 100) / 100;
}

/** "1 effective set", "2.5 effective sets": the word follows the number as shown. */
function countOf(value: number, noun: string): string {
  const shown = roundSets(value);
  return `${shown} ${noun}${shown === 1 ? '' : 's'}`;
}

function noSetsLine(rows: DrillInRow[]): string {
  const count = rows.filter((row) => row.effectiveSets === 0).length;
  if (count === 0) {
    return 'Every muscle group has some sets.';
  }
  return count === 1 ? '1 muscle group has no sets yet.' : `${count} muscle groups have no sets yet.`;
}

function effectiveLine(row: DrillInRow): string {
  const effective = countOf(row.effectiveSets, 'effective set');
  return row.indirect > 0 ? `${effective} · ${roundSets(row.direct)} direct + ${roundSets(row.indirect)} indirect` : effective;
}

function nextTierLine(row: DrillInRow): string {
  if (row.setsToNextTier !== null) {
    return `${countOf(row.setsToNextTier, 'more effective set')} to reach tier ${row.currentTier + 1}`;
  }
  // A group can land in tier 5 well short of its threshold, so its bar isn't full yet.
  if (row.fillFraction < 1) {
    return `${countOf(row.threshold - row.effectiveSets, 'more effective set')} to fill tier 5`;
  }
  return 'Top tier';
}

function sourceLine(source: DrillInSource): string {
  const line = `${source.name} · ${roundSets(source.weeklySets)} sets/wk`;
  return source.indirect ? `${line} · indirect` : line;
}

function DrillInRowView({ row, nothingText }: { row: DrillInRow; nothingText: string }) {
  return (
    <View style={styles.row} testID={`drill-in-row-${row.muscleGroup}`}>
      <View style={styles.rowHeader}>
        <Text style={styles.groupName}>{displayName(row.muscleGroup)}</Text>
        <Text style={styles.tier}>{`Tier ${row.currentTier}`}</Text>
      </View>
      <TierBar tier={row} testIDPrefix="drill-in" />
      <Text style={styles.detail}>{effectiveLine(row)}</Text>
      <Text style={styles.detail}>{nextTierLine(row)}</Text>
      {row.sources.length === 0 ? (
        <Text style={styles.nothing}>{nothingText}</Text>
      ) : (
        row.sources.map((source, index) => (
          // Keyed by position, which stays unique even if a pool ever lists an exercise twice.
          <Text key={index} style={styles.source}>
            {sourceLine(source)}
          </Text>
        ))
      )}
    </View>
  );
}

/**
 * The muscle group drill-in: a sheet that slides up over the current screen
 * and lists every muscle group with its tier, its sets, what the next tier
 * needs and which exercises give it sets, missing and low groups first. It
 * covers the screen rather than replacing it, so whatever the screen had in
 * progress is still there when it closes. Done closes it, and so does a
 * swipe down, which iOS reports as `onRequestClose`. Usually shown through
 * `TappableTierSummary`, which owns `visible`.
 */
export function MuscleGroupDrillIn({
  visible,
  onClose,
  pool,
  exercises,
  title = DEFAULT_TITLE,
  nothingText = DEFAULT_NOTHING_TEXT,
}: Props) {
  const rows = useMemo(() => drillInRows(pool, exercises), [pool, exercises]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      testID="muscle-group-drill-in"
    >
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Done" hitSlop={8}>
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.summaryLine}>{noSetsLine(rows)}</Text>
          {rows.map((row) => (
            <DrillInRowView key={row.muscleGroup} row={row} nothingText={nothingText} />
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
  summaryLine: {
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
  tier: {
    ...typography.label,
    color: colors.textMuted,
    fontWeight: '600',
  },
  detail: {
    ...typography.label,
    color: colors.textMuted,
  },
  source: {
    ...typography.label,
    color: colors.text,
  },
  nothing: {
    ...typography.label,
    color: colors.warning,
  },
});

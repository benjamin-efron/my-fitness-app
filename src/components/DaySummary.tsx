import { StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { formatDuration } from '@/data/dayPlan';
import type { DayMuscleGroupSets, DaySummary as Summary } from '@/data/dayPlan';
import { displayName } from '@/data/displayNames';

type Props = {
  summary: Summary;
  /** Leaves out the muscle group and effort breakdowns, for the overview's shorter day cards. */
  compact?: boolean;
};

/** The calibration form's thumbs scale, in the same order: 1 is two thumbs down, 5 is two thumbs up. */
const EFFORT_LABELS = { 1: '👎👎', 2: '👎', 3: '😐', 4: '👍', 5: '👍👍' } as const;

/** The same scale in words, for VoiceOver, which would otherwise read out each emoji's name. */
const EFFORT_WORDS = {
  1: 'two thumbs down',
  2: 'thumbs down',
  3: 'neutral',
  4: 'thumbs up',
  5: 'two thumbs up',
} as const;

function muscleGroupLine({ muscleGroup, direct, indirect }: DayMuscleGroupSets): string {
  const parts: string[] = [];
  if (direct > 0) {
    parts.push(`${direct}`);
  }
  if (indirect > 0) {
    parts.push(`${indirect} indirect`);
  }
  return `${displayName(muscleGroup)} ${parts.join(' + ')}`;
}

/**
 * What one day of the Day Plan adds up to: total sets and estimated
 * time, then the sets each muscle group gets that day and how many of
 * the day's exercises sit at each calibration effort.
 */
export function DaySummary({ summary, compact = false }: Props) {
  const { totalSets, estimatedSeconds, roughEstimateFor, muscleGroups, effort } = summary;
  const effortParts = ([1, 2, 3, 4, 5] as const)
    .filter((level) => effort.byEffort[level] > 0)
    .map((level) => `${EFFORT_LABELS[level]} ×${effort.byEffort[level]}`);
  const effortWords = ([1, 2, 3, 4, 5] as const)
    .filter((level) => effort.byEffort[level] > 0)
    .map((level) => `${EFFORT_WORDS[level]}: ${effort.byEffort[level]}`);
  if (effort.notCalibrated > 0) {
    effortParts.push(`not calibrated ×${effort.notCalibrated}`);
    effortWords.push(`not calibrated: ${effort.notCalibrated}`);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.headline} testID="day-summary-headline">
        {`${totalSets} ${totalSets === 1 ? 'set' : 'sets'} · ${formatDuration(estimatedSeconds)}`}
      </Text>
      {!compact && totalSets > 0 && (
        <>
          {roughEstimateFor.length > 0 && (
            <Text style={styles.note}>{`Time is a rough guess for ${roughEstimateFor.join(', ')}.`}</Text>
          )}
          <View style={styles.block}>
            <Text style={styles.label}>Sets per muscle group</Text>
            {muscleGroups.map((group) => (
              <Text key={group.muscleGroup} style={styles.line} testID={`day-muscle-${group.muscleGroup}`}>
                {muscleGroupLine(group)}
              </Text>
            ))}
          </View>
          <View style={styles.block}>
            <Text style={styles.label}>Mental effort</Text>
            <Text style={styles.line} testID="day-effort" accessibilityLabel={effortWords.join(', ')}>
              {effortParts.join(' · ')}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  headline: {
    ...typography.cardTitle,
    color: colors.text,
  },
  note: {
    ...typography.label,
    color: colors.textMuted,
  },
  block: {
    gap: 2,
  },
  label: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  line: {
    ...typography.label,
    color: colors.textMuted,
  },
});

import { StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { ENJOYMENT } from '@/data/calibration';
import { formatDuration } from '@/data/dayPlan';
import type { DayMuscleGroupSets, DaySummary as Summary } from '@/data/dayPlan';
import { displayName } from '@/data/displayNames';

type Props = {
  summary: Summary;
};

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
 * What one of the program's days adds up to: total sets and estimated
 * time, then the sets each muscle group gets that day and how many of
 * the day's exercises have each enjoyment rating.
 */
export function DaySummary({ summary }: Props) {
  const { totalSets, estimatedSeconds, roughEstimateFor, muscleGroups, effort } = summary;
  const rated = ENJOYMENT.filter(({ value }) => effort.byEffort[value] > 0);
  const enjoymentParts = rated.map(({ value, label }) => `${label} ×${effort.byEffort[value]}`);
  const enjoymentWords = rated.map(({ value, words }) => `${words}: ${effort.byEffort[value]}`);
  if (effort.notCalibrated > 0) {
    enjoymentParts.push(`not calibrated ×${effort.notCalibrated}`);
    enjoymentWords.push(`not calibrated: ${effort.notCalibrated}`);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.headline} testID="day-summary-headline">
        {`${totalSets} ${totalSets === 1 ? 'set' : 'sets'} · ${formatDuration(estimatedSeconds)}`}
      </Text>
      {totalSets > 0 && (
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
            <Text style={styles.label}>Enjoyment</Text>
            <Text style={styles.line} testID="day-enjoyment" accessibilityLabel={enjoymentWords.join(', ')}>
              {enjoymentParts.join(' · ')}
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

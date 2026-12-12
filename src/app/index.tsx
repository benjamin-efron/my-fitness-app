import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { colors, typography } from '@/constants/theme';

/**
 * Home screen — entry point of the app. Links into the Workout Tracker,
 * History, This week, Exercise Calibration, Program Builder, My Gym and
 * the debug tools.
 * "Start workout" comes first because it's the one used most; it also
 * resumes an unfinished workout, since `/workout` opens straight into one
 * when it's saved. History comes next, for checking how the week is going,
 * then This week, for making it a light or big one. My Gym comes next: it's
 * set up once and rarely changed. Debug tools come last, for clearing one
 * kind of saved data while trying the app.
 */
export default function Index() {
  return (
    <View style={styles.container}>
      <Link href="/workout" style={styles.link}>
        Start workout
      </Link>
      <Link href="/history" style={styles.link}>
        History
      </Link>
      <Link href="/week" style={styles.link}>
        This week
      </Link>
      <Link href="/calibrate" style={styles.link}>
        Start Exercise Calibration
      </Link>
      <Link href="/program" style={styles.link}>
        Program Builder
      </Link>
      <Link href="/gym" style={styles.link}>
        My Gym
      </Link>
      <Link href="/debug" style={styles.link}>
        Debug tools
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: 16,
  },
  link: {
    ...typography.cardTitle,
    color: colors.text,
  },
});

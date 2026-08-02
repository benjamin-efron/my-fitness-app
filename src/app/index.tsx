import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { colors, typography } from '@/constants/theme';

/**
 * Home screen — entry point of the app (`spec.md`'s "0. Home screen
 * entry point"). Links into Exercise Calibration and Program Builder,
 * the two app sections built so far — no Workout Tracker or History
 * Viewer link yet, so this still isn't a full navigation menu.
 */
export default function Index() {
  return (
    <View style={styles.container}>
      <Link href="/calibrate" style={styles.link}>
        Start Exercise Calibration
      </Link>
      <Link href="/program" style={styles.link}>
        Program Builder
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

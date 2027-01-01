import { useState } from 'react';
import { Link, Stack } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { readSettings } from '@/signIn';

/**
 * Home screen — entry point of the app. It only leads to the rest of the app,
 * and shows nothing of its own.
 *
 * "Start workout" comes first because it's the one used most; it also
 * resumes an unfinished workout, since `/workout` opens straight into one.
 * History comes next, for checking how the week is going. Calibration, the
 * program and My Gym are for setting up, and My Gym comes last of those
 * because it's set up once and rarely changed. Account comes after those,
 * since nothing else needs it, and only when the app was built with the
 * settings for signing in. Debug tools come last, for clearing one kind of
 * saved data while trying the app.
 */
export default function Index() {
  const [offersSignIn] = useState(() => readSettings().status !== 'missing');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Home' }} />
      <View style={styles.links}>
        <Link href="/workout" style={styles.link}>
          Start workout
        </Link>
        <Link href="/history" style={styles.link}>
          History
        </Link>
        <Link href="/calibrate" style={styles.link}>
          Calibration
        </Link>
        <Link href="/program" style={styles.link}>
          Program
        </Link>
        <Link href="/gym" style={styles.link}>
          My Gym
        </Link>
        {offersSignIn && (
          <Link href="/account" style={styles.link}>
            Account
          </Link>
        )}
        <Link href="/debug" style={styles.link}>
          Debug tools
        </Link>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },
  links: {
    alignItems: 'center',
    gap: 16,
  },
  link: {
    ...typography.cardTitle,
    color: colors.text,
  },
});

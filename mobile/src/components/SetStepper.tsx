import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';

type Props = {
  sets: number;
  onChange: (change: 1 | -1) => void;
  /** What VoiceOver says after "One more" and "One less", such as "set a week". */
  of: string;
  /** On the number itself. */
  testID: string;
};

/** A number of sets with − and + around it. It stops at 0. */
export function SetStepper({ sets, onChange, of, testID }: Props) {
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={() => onChange(-1)}
        disabled={sets === 0}
        accessibilityRole="button"
        accessibilityLabel={`One less ${of}`}
        accessibilityState={{ disabled: sets === 0 }}
        style={[styles.button, sets === 0 && styles.buttonDisabled]}
        hitSlop={6}
      >
        <Text style={styles.buttonText}>−</Text>
      </Pressable>
      <Text style={styles.value} testID={testID}>
        {sets}
      </Text>
      <Pressable
        onPress={() => onChange(1)}
        accessibilityRole="button"
        accessibilityLabel={`One more ${of}`}
        style={styles.button}
        hitSlop={6}
      >
        <Text style={styles.buttonText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
  },
  value: {
    ...typography.cardTitle,
    color: colors.text,
    minWidth: 20,
    textAlign: 'center',
  },
});

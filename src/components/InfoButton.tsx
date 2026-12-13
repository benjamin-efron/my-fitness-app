import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, typography } from '@/constants/theme';

type Props = {
  /** What the description is about, read as "About <name>". */
  name: string;
  /** Whether the description it controls is showing. */
  open: boolean;
  onPress: () => void;
};

/**
 * A small "?" button that shows or hides a short description of `name`,
 * such as a piece of equipment on My Gym. The screen renders the
 * description itself, so it can sit wherever reads best. Kept generic so
 * exercise descriptions can open the same way later (see the roadmap).
 */
export function InfoButton({ name, open, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`About ${name}`}
      accessibilityState={{ expanded: open }}
      aria-expanded={open}
      hitSlop={10}
      style={[styles.button, open && styles.buttonOpen]}
    >
      <Text style={[styles.text, open && styles.textOpen]}>?</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonOpen: {
    backgroundColor: colors.filterChip.backgroundSelected,
    borderColor: colors.filterChip.backgroundSelected,
  },
  text: {
    ...typography.badge,
    color: colors.textMuted,
  },
  textOpen: {
    color: colors.filterChip.textSelected,
  },
});

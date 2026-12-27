import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';

type Props<Key extends string> = {
  tabs: readonly { key: Key; title: string }[];
  selected: Key;
  onSelect: (key: Key) => void;
};

/** A row of tabs that switch what's shown under them, such as Program's. */
export function Tabs<Key extends string>({ tabs, selected, onSelect }: Props<Key>) {
  return (
    <View style={styles.tabs}>
      {tabs.map(({ key, title }) => (
        <Pressable
          key={key}
          onPress={() => onSelect(key)}
          accessibilityRole="button"
          accessibilityState={{ selected: key === selected }}
          style={[styles.tab, key === selected && styles.tabSelected]}
        >
          <Text style={[styles.tabText, key === selected && styles.tabTextSelected]}>{title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    margin: 16,
    marginBottom: 0,
    padding: 3,
    borderRadius: 10,
    backgroundColor: colors.filterChip.background,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 8,
  },
  tabSelected: {
    backgroundColor: colors.cardBackground,
  },
  tabText: {
    ...typography.label,
    color: colors.textMuted,
    fontWeight: '600',
  },
  tabTextSelected: {
    color: colors.text,
  },
});

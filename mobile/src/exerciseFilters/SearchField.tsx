import { StyleSheet, TextInput } from 'react-native';

import { colors } from '@/constants/theme';

type Props = {
  /** What's being searched, such as "Search all exercises". */
  label: string;
  value: string;
  onChange: (value: string) => void;
};

/** Where the user types part of an exercise's name. The screen narrows its list with `searchByName`. */
export function SearchField({ label, value, onChange }: Props) {
  return (
    <TextInput
      style={styles.search}
      placeholder={label}
      placeholderTextColor={colors.textMuted}
      value={value}
      onChangeText={onChange}
      returnKeyType="done"
      clearButtonMode="while-editing"
      accessibilityLabel={label}
    />
  );
}

const styles = StyleSheet.create({
  search: {
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    margin: 16,
    marginBottom: 0,
    fontSize: 15,
    color: colors.text,
  },
});

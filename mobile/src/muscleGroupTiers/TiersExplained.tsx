import { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { REACHABLE_TIERS, tierBenefit, tierName, tierThreshold } from './tiers';
import { InfoButton } from '@/components/InfoButton';
import { colors, tierColors, typography } from '@/constants/theme';

/**
 * A "?" that opens "What tiers mean", a sheet explaining all five. It covers
 * the screen rather than replacing it, so anything half typed there is kept.
 * Done closes it, and so does a swipe down, which iOS reports as
 * `onRequestClose`.
 */
export function TiersExplained() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  function show() {
    // A keyboard left open by a form underneath would otherwise sit over the sheet.
    Keyboard.dismiss();
    setOpen(true);
  }

  return (
    <>
      <InfoButton name="tiers" open={open} onPress={show} />
      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={close}
        testID="tiers-explained"
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>What tiers mean</Text>
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Done" hitSlop={8}>
              <Text style={styles.title}>Done</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.body}>
              Each muscle group has its own tier, based on its sets in a week. More sets bring different benefits, and any
              tier is a fine place to be.
            </Text>
            <View style={styles.card}>
              {REACHABLE_TIERS.map((tier) => (
                <View key={tier} style={styles.row} testID={`tier-explained-${tier}`}>
                  <View style={styles.rowHeader}>
                    <View style={[styles.dot, { backgroundColor: tierColors[tier] }]} />
                    <Text style={styles.name}>{tierName(tier)}</Text>
                    <Text style={styles.muted}>{`Tier ${tier} · ${tierThreshold(tier)} sets`}</Text>
                  </View>
                  <Text style={styles.body}>{tierBenefit(tier)}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.muted}>
              Sets that work a muscle group indirectly count for less at tiers 3 and up. These are rough guides, especially
              tiers 3 and 4.
            </Text>
          </ScrollView>
        </View>
      </Modal>
    </>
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
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 12,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 16,
  },
  row: {
    gap: 4,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  name: {
    ...typography.cardTitle,
    color: colors.text,
    flex: 1,
  },
  body: {
    ...typography.label,
    color: colors.text,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
});

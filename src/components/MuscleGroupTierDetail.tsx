import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TierBar } from './TierBar';
import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import { MUSCLE_GROUPS } from '@/data/muscleGroupTiers';
import type { MuscleGroup, MuscleGroupTier, ProposedDelta } from '@/data/muscleGroupTiers';

type Props = {
  tiers: MuscleGroupTier[];
  /** Per-group not-yet-confirmed deltas (`spec.md` section 3, "Proposal overlay"), threaded through to each shown group's `TierBar`. Absent groups render with no hatched extension. */
  proposedDeltas?: Partial<Record<MuscleGroup, ProposedDelta>>;
};

// Numbers get cramped once too many bars are on screen at once; three is
// the widest selection this component treats as "narrow" per spec.md
// section 3's filtered detail view, which leaves the exact cutoff to
// implementation.
const NARROW_SELECTION_LIMIT = 3;

/**
 * Filtered detail view from `spec.md` section 3 — lets the user
 * multi-select which of the 12 muscle groups to show, reusing the
 * shared `TierBar`'s tier-color bar styling. A narrow-enough
 * selection additionally shows each bar's
 * exact effective sets and sets remaining to the next tier (not shown
 * for tier 5, which has no next tier). Each shown bar is labeled with
 * its group's readable name, since with several selected the bars alone
 * don't say which is which. Shown on the Program overview.
 */
export function MuscleGroupTierDetail({ tiers, proposedDeltas }: Props) {
  const [selected, setSelected] = useState<Set<MuscleGroup>>(new Set());

  function toggle(group: MuscleGroup) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(group)) {
        next.delete(group);
      } else {
        next.add(group);
      }
      return next;
    });
  }

  const shown = tiers.filter((tier) => selected.has(tier.muscleGroup));
  const showNumbers = shown.length > 0 && shown.length <= NARROW_SELECTION_LIMIT;

  return (
    <View style={styles.container}>
      <View style={styles.chipRow}>
        {MUSCLE_GROUPS.map((group) => {
          const isSelected = selected.has(group);
          return (
            <Pressable
              key={group}
              onPress={() => toggle(group)}
              accessibilityRole="button"
              accessibilityLabel={`Select ${displayName(group)}`}
              accessibilityState={{ selected: isSelected }}
              style={[styles.chip, isSelected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{displayName(group)}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.bars}>
        {shown.map((tier) => (
          <View key={tier.muscleGroup} style={styles.barRow}>
            <Text style={styles.barLabel}>{displayName(tier.muscleGroup)}</Text>
            <TierBar tier={tier} testIDPrefix="detail" proposedDelta={proposedDeltas?.[tier.muscleGroup]} />
            {showNumbers && (
              <View style={styles.numbers}>
                <Text style={styles.numberText}>{`${tier.effectiveSets} effective sets`}</Text>
                {tier.currentTier !== 5 && (
                  <Text style={styles.numberText}>{`${tier.threshold - tier.effectiveSets} to next tier`}</Text>
                )}
              </View>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 12,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: colors.filterChip.background,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipSelected: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  chipText: {
    ...typography.label,
    color: colors.filterChip.text,
  },
  chipTextSelected: {
    color: colors.filterChip.textSelected,
  },
  bars: {
    width: '100%',
    gap: 10,
  },
  barRow: {
    width: '100%',
    gap: 4,
  },
  barLabel: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  numbers: {
    flexDirection: 'row',
    gap: 8,
  },
  numberText: {
    ...typography.label,
    color: colors.textMuted,
  },
});

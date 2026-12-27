import { useEffect, useRef, useState } from 'react';
import { router, useNavigation } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { InfoButton } from '@/components/InfoButton';
import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import { equipmentDescription } from '@/data/equipmentDescriptions';
import { toggleInSet } from '@/data/toggleInSet';
import { getGymEquipmentOptions } from '@/data/exerciseOptions';
import { loadExercises } from '@/data/exercises';
import { ALWAYS_AVAILABLE_EQUIPMENT } from '@/data/gym';
import { getGym, saveGym } from '@/data/gymStorage';

const ALWAYS_INCLUDED_TEXT = `Always included: ${ALWAYS_AVAILABLE_EQUIPMENT.map(displayName)
  .sort((a, b) => a.localeCompare(b, 'en'))
  .join(', ')}`;

/**
 * `/gym` — what equipment the user has. One tick row per kind of
 * equipment in the exercise database, except what needs no gear, which
 * every gym has. Ticks are saved only by "Save my gym", because saving is
 * what sets a gym up: a gym with nothing ticked is a real choice, and
 * leaving without saving changes nothing. Once saved, exercise lists start
 * with what the gym can do (see `openspec/specs/my-gym/spec.md`). Each row's
 * "?", or a long press on the row, shows a short description under it.
 */
export default function MyGymScreen() {
  const navigation = useNavigation();
  const [options] = useState<string[]>(() => getGymEquipmentOptions(loadExercises()));
  // `null` until the saved gym has been read, so Save can't overwrite it first.
  const [ticked, setTicked] = useState<ReadonlySet<string> | null>(null);
  const [setUp, setSetUp] = useState(false);
  // Rows whose description is showing. Not saved: every visit starts with them closed.
  const [described, setDescribed] = useState<ReadonlySet<string>>(() => new Set());
  // A second tap on Save would save twice and go back twice.
  const saving = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const gym = await getGym();
      if (!cancelled) {
        setSetUp(gym !== null);
        setTicked(new Set(gym?.equipment ?? []));
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  if (ticked === null) {
    return <View style={styles.screen} />;
  }

  const current = ticked;
  const allTicked = options.every((option) => current.has(option));
  const anyTicked = options.some((option) => current.has(option));

  async function save() {
    if (saving.current) {
      return;
    }
    saving.current = true;
    try {
      await saveGym(options.filter((option) => current.has(option)));
    } catch {
      // Nothing was saved, so the screen stays open and Save can be tried again.
      saving.current = false;
      return;
    }
    // The user may have gone back already, while it was saving.
    if (!navigation.isFocused()) {
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.body}>
        Tick the equipment you can use. Exercise lists then offer only what you can do here.
      </Text>
      {!setUp && <Text style={styles.notice}>Not set up yet, so exercise lists show every exercise.</Text>}
      <Text style={styles.muted}>{ALWAYS_INCLUDED_TEXT}</Text>

      <View style={styles.actions}>
        {!allTicked && (
          <Pressable
            onPress={() => setTicked(new Set(options))}
            accessibilityRole="button"
            accessibilityLabel="Select all"
            hitSlop={8}
          >
            <Text style={styles.actionText}>Select all</Text>
          </Pressable>
        )}
        {anyTicked && (
          <Pressable
            onPress={() => setTicked(new Set())}
            accessibilityRole="button"
            accessibilityLabel="Clear all"
            hitSlop={8}
          >
            <Text style={styles.actionText}>Clear all</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.card}>
        {options.map((option, index) => {
          const checked = current.has(option);
          const name = displayName(option);
          const description = equipmentDescription(option);
          const open = description !== undefined && described.has(option);
          const toggleDescription = () => setDescribed((previous) => toggleInSet(previous, option));
          return (
            <View key={option} style={index > 0 ? styles.rowDivider : undefined}>
              <View style={styles.row}>
                <Pressable
                  onPress={() => setTicked((previous) => (previous ? toggleInSet(previous, option) : previous))}
                  onLongPress={description === undefined ? undefined : toggleDescription}
                  accessibilityRole="checkbox"
                  accessibilityLabel={name}
                  aria-checked={checked}
                  style={styles.rowTick}
                >
                  <Text style={styles.rowText}>{name}</Text>
                  <View style={[styles.box, checked && styles.boxChecked]}>
                    {checked && <Text style={styles.tick}>✓</Text>}
                  </View>
                </Pressable>
                {description !== undefined && <InfoButton name={name} open={open} onPress={toggleDescription} />}
              </View>
              {open && <Text style={styles.description}>{description}</Text>}
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={save}
        accessibilityRole="button"
        accessibilityLabel="Save my gym"
        style={styles.primaryButton}
      >
        <Text style={styles.primaryButtonText}>Save my gym</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  body: {
    ...typography.label,
    color: colors.text,
  },
  notice: {
    ...typography.label,
    color: colors.warning,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 20,
  },
  actionText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rowTick: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  description: {
    ...typography.label,
    color: colors.textMuted,
    paddingBottom: 14,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.filterChip.background,
  },
  rowText: {
    fontSize: 16,
    color: colors.text,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.filterChip.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: {
    backgroundColor: colors.filterChip.backgroundSelected,
    borderColor: colors.filterChip.backgroundSelected,
  },
  tick: {
    ...typography.badge,
    color: colors.filterChip.textSelected,
  },
  primaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
  },
  primaryButtonText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
});

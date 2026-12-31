import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { clearAllData, clearSavedData, DATA_KINDS, summarizeSavedData } from '@/data/debugData';
import type { DataKind, DataSummary } from '@/data/debugData';

/** What a question can be about: one kind, or everything at once. */
type Target = DataKind | 'everything';

// Not the sign-in, which is kept elsewhere and stays.
const EVERYTHING_WHAT = "everything you've recorded in the app";
const READ_FAILED = "Couldn't read what's saved. Go back and open this screen again.";

function whatOf(target: Target): string {
  return target === 'everything'
    ? EVERYTHING_WHAT
    : (DATA_KINDS.find((info) => info.kind === target)?.what ?? 'that');
}

/**
 * `/debug` — clears one kind of saved data at a time, so one part of the
 * app can be started over without losing the rest (see
 * `openspec/specs/debug-tools/spec.md`). Each row says what's saved and has
 * a Clear that asks first, inside the row rather than in an `Alert`, since
 * the web build used for screenshots can't show one. Only one question is
 * open at a time, so "Yes, clear" always belongs to the row it sits in.
 */
export default function DebugScreen() {
  // `null` until what's saved has been read.
  const [summary, setSummary] = useState<DataSummary | null>(null);
  const [asking, setAsking] = useState<Target | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    summarizeSavedData().then(
      (read) => {
        if (mounted.current) {
          setSummary(read);
        }
      },
      () => {
        if (mounted.current) {
          setMessage(READ_FAILED);
        }
      }
    );
    return () => {
      mounted.current = false;
    };
  }, []);

  function ask(target: Target) {
    setMessage(null);
    setAsking(target);
  }

  async function confirm() {
    if (asking === null || busy) {
      return;
    }
    const target = asking;
    setBusy(true);
    let outcome: string;
    try {
      if (target === 'everything') {
        await clearAllData();
        outcome = 'Cleared everything.';
      } else {
        await clearSavedData(target);
        outcome = `Cleared ${whatOf(target)}.`;
      }
    } catch {
      outcome = "Couldn't clear that. Try again.";
    }
    let read: DataSummary | null = null;
    try {
      read = await summarizeSavedData();
    } catch {
      outcome = READ_FAILED;
    }
    if (!mounted.current) {
      return;
    }
    if (read !== null) {
      setSummary(read);
    }
    setAsking(null);
    setMessage(outcome);
    setBusy(false);
  }

  function question(target: Target) {
    return (
      <View style={styles.question}>
        <Text style={styles.questionText}>{`Clear ${whatOf(target)}? This can't be undone.`}</Text>
        <View style={styles.questionActions}>
          <Pressable
            onPress={() => setAsking(null)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            accessibilityState={{ disabled: busy }}
            hitSlop={8}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={confirm}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Yes, clear"
            accessibilityState={{ disabled: busy }}
            hitSlop={8}
            style={styles.dangerButton}
          >
            <Text style={styles.dangerButtonText}>Yes, clear</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.body}>
        Clear one kind of saved data to start that part of the app over. Everything else stays as it is.
      </Text>
      {message !== null && (
        <Text style={styles.message} accessibilityLiveRegion="polite">
          {message}
        </Text>
      )}

      <View style={styles.card}>
        {DATA_KINDS.map(({ kind, label }, index) => {
          const saved = summary === null ? undefined : summary[kind];
          const disabled = saved === undefined || saved === null || busy;
          return (
            <View key={kind} testID={`debug-row-${label}`} style={[styles.row, index > 0 && styles.rowDivider]}>
              <View style={styles.rowTop}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>{label}</Text>
                  <Text style={styles.muted}>
                    {saved === undefined ? 'Checking…' : (saved ?? 'Nothing saved')}
                  </Text>
                </View>
                <Pressable
                  onPress={() => ask(kind)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel={`Clear ${label}`}
                  accessibilityState={{ disabled }}
                  hitSlop={8}
                  style={[styles.clearButton, disabled && styles.clearButtonDisabled]}
                >
                  <Text style={[styles.clearButtonText, disabled && styles.clearButtonTextDisabled]}>Clear</Text>
                </Pressable>
              </View>
              {asking === kind && question(kind)}
            </View>
          );
        })}
      </View>

      <View style={styles.card} testID="debug-everything">
        <View style={styles.row}>
          <Pressable
            onPress={() => ask('everything')}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Clear everything"
            accessibilityState={{ disabled: busy }}
            style={styles.everythingButton}
          >
            <Text style={styles.everythingText}>Clear everything</Text>
          </Pressable>
          {asking === 'everything' && question('everything')}
        </View>
      </View>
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
  message: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  row: {
    paddingVertical: 14,
    gap: 12,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.filterChip.background,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    fontSize: 16,
    color: colors.text,
  },
  clearButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.filterChip.background,
  },
  clearButtonDisabled: {
    opacity: 0.4,
  },
  clearButtonText: {
    ...typography.label,
    color: colors.danger,
    fontWeight: '600',
  },
  clearButtonTextDisabled: {
    color: colors.textMuted,
  },
  question: {
    gap: 10,
  },
  questionText: {
    ...typography.label,
    color: colors.warning,
  },
  questionActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  secondaryButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.filterChip.background,
  },
  secondaryButtonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  dangerButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.danger,
  },
  dangerButtonText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
  everythingButton: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  everythingText: {
    fontSize: 16,
    color: colors.danger,
    fontWeight: '600',
  },
});

import { useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ExercisePicker } from '@/components/ExercisePicker';
import { ProgramExerciseRow } from '@/components/ProgramExerciseRow';
import { WarmupSelector } from '@/components/WarmupSelector';
import { WeeklyTargetForm } from '@/components/WeeklyTargetForm';
import { colors, typography } from '@/constants/theme';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import { withoutUnknownExercises } from '@/data/dayPlan';
import { getProgram, saveProgram } from '@/data/programStorage';
import type { ProgramDay, ProgramExerciseTarget } from '@/data/programStorage';
import { loadWarmupExercises } from '@/data/warmupExercises';
import type { WarmupExercise } from '@/data/warmupExercises';
import { computeExerciseDelta, computeMuscleGroupTiers, TappableTierSummary } from '@/muscleGroupTiers';

/**
 * Which of the editor's five mutually-exclusive views is showing.
 * The picker and both forms need to mount fresh whenever they're
 * presented (see `ExercisePicker`'s own doc comment on why) — a
 * discriminated `view` swapped by `setView`, rather than a couple of
 * booleans plus a "which exercise" field, keeps that guaranteed: there
 * is no state combination where more than one is rendered at once, and
 * no way to toggle a visibility flag on an already-mounted instance.
 */
type EditorView =
  | { kind: 'pool' }
  | { kind: 'picker' }
  | { kind: 'warmups' }
  | { kind: 'addForm'; exercise: Exercise }
  | { kind: 'editForm'; target: ProgramExerciseTarget; exercise: Exercise };

type ResolvedTarget = {
  target: ProgramExerciseTarget;
  exercise: Exercise;
};

/**
 * Pairs each pool entry with its exercise-database record, dropping
 * any entry whose `exerciseId` doesn't resolve — the same exclusion
 * `computeMuscleGroupTiers` already applies when summing a group's
 * sets, rather than rendering a row with no name to show.
 */
function resolveTargets(pool: ProgramExerciseTarget[], exercisesById: Map<string, Exercise>): ResolvedTarget[] {
  const resolved: ResolvedTarget[] = [];

  for (const target of pool) {
    const exercise = exercisesById.get(target.exerciseId);
    if (exercise) {
      resolved.push({ target, exercise });
    }
  }

  return resolved;
}

/**
 * `/program/edit` — the Weekly Plan editor's core render (`spec.md`
 * section 2a): the muscle-group tier visualization plus the in-memory
 * pool of programmed exercises, with a remove action per row. The
 * starting pool is whatever's already saved (editing an existing
 * program) or empty (a new one) — both are just `getProgram()`
 * resolving a value or `null`, since there's only ever one stored
 * `Program`. It also owns the whole add-exercise flow (picking an
 * exercise, filling in its weekly target with a live tier-proposal
 * overlay, and folding the result back into the pool) and the edit
 * flow for an already-confirmed entry (`spec.md` section 2a, "Edit an
 * already-confirmed exercise's weekly target") — the `EditorView` state
 * machine above switches between these and the plain pool/picker views.
 * Alongside the pool, it tracks the warmup selection (seeded from the
 * same loaded `Program`): the pool view lists only the chosen warmups, and
 * the warmups view, opened from there, is where `WarmupSelector` toggles
 * them. Leaving the pool view never touches the pool, so choosing warmups
 * keeps every unsaved exercise change. The editor also owns the Save action: Save
 * always writes both straight through `saveProgram` with no validation
 * gate and returns to the overview (see `handleSave`) — unlike `spec.md`'s full Save (section
 * 2b, "Saving"), there's no Day Plan distribution to reconcile against
 * in this pass, so there's nothing here that could block it.
 */
export default function WeeklyPlanEditor() {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [pool, setPool] = useState<ProgramExerciseTarget[]>([]);
  const [warmupExerciseIds, setWarmupExerciseIds] = useState<string[]>([]);
  // The Day Plan isn't edited here, but Save rewrites the whole program, so
  // the stored days are carried through untouched.
  const [days, setDays] = useState<ProgramDay[]>([]);
  const [view, setView] = useState<EditorView>({ kind: 'pool' });
  // The add form's current in-progress weekly-sets value, reported live via
  // WeeklyTargetForm's onWeeklySetsChange — the only field the tier-proposal
  // overlay needs (spec.md section 2a step 3). Reset to 0 on Cancel/Confirm.
  const [proposedWeeklySets, setProposedWeeklySets] = useState(0);
  const [warmupExercises] = useState<WarmupExercise[]>(() => loadWarmupExercises());

  useEffect(() => {
    let cancelled = false;

    async function loadInitialProgram() {
      const program = await getProgram();
      if (!cancelled) {
        if (program) {
          setPool(program.exercises);
          setWarmupExerciseIds(program.warmupExerciseIds);
          setDays(program.days);
        }
      }
    }

    loadInitialProgram();

    return () => {
      cancelled = true;
    };
  }, []);

  const exercisesById = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);

  // While editing an entry, its own current contribution is excluded from
  // the baseline tiers so the proposal overlay below can lay the full
  // in-progress value on top without double-counting it (spec.md section
  // 2a, "Edit an already-confirmed exercise's weekly target"). The other
  // half of this is `onEditRequest` below seeding `proposedWeeklySets` with
  // the entry's current value instead of 0 — see the comment there.
  const poolForTiers = useMemo(
    () => (view.kind === 'editForm' ? pool.filter((target) => target.exerciseId !== view.target.exerciseId) : pool),
    [pool, view]
  );
  const tiers = useMemo(() => computeMuscleGroupTiers(poolForTiers, exercises), [poolForTiers, exercises]);
  const rows = useMemo(() => resolveTargets(pool, exercisesById), [pool, exercisesById]);
  const inProgramIds = useMemo(() => new Set(pool.map((target) => target.exerciseId)), [pool]);
  // Listed in menu order, as the overview lists them, whatever order they
  // were turned on in.
  const chosenWarmups = useMemo(() => {
    const chosenIds = new Set(warmupExerciseIds);
    return warmupExercises.filter((warmupExercise) => chosenIds.has(warmupExercise.id));
  }, [warmupExerciseIds, warmupExercises]);

  // Only populated while a form is open, so the overlay disappears the
  // instant Confirm/Cancel returns to the pool view (spec.md section 2a
  // step 4) — no separate "clear" step needed.
  const proposedDeltas = useMemo(() => {
    if (view.kind === 'addForm' || view.kind === 'editForm') {
      return computeExerciseDelta(view.exercise, proposedWeeklySets);
    }
    return undefined;
  }, [view, proposedWeeklySets]);

  function removeTarget(exerciseId: string) {
    setPool((previous) => previous.filter((target) => target.exerciseId !== exerciseId));
  }

  function onEditRequest(target: ProgramExerciseTarget) {
    const exercise = exercisesById.get(target.exerciseId);
    if (!exercise) {
      return;
    }
    // Seeded with the entry's current value, not 0 like handleExerciseSelected
    // below — poolForTiers above already excludes this entry from the
    // baseline, so seeding 0 here would render the tier summary as if the
    // entry didn't exist for one frame, until the first keystroke fires
    // onWeeklySetsChange. This keeps the overlay stable on open.
    setProposedWeeklySets(target.weeklySets);
    setView({ kind: 'editForm', target, exercise });
  }

  function handleExerciseSelected(exercise: Exercise) {
    // The pool holds at most one entry per exercise. Picking one that's
    // already there opens its edit form, so the user lands on the numbers
    // they already chose instead of creating a second copy that edits and
    // removes would then treat as one.
    const existing = pool.find((target) => target.exerciseId === exercise.id);
    if (existing) {
      onEditRequest(existing);
      return;
    }
    setProposedWeeklySets(0);
    setView({ kind: 'addForm', exercise });
  }

  function handleConfirmAdd(target: ProgramExerciseTarget) {
    // Replaces rather than appends if the exercise is somehow already in the
    // pool, so a duplicate can never be created from here.
    setPool((previous) =>
      previous.some((existing) => existing.exerciseId === target.exerciseId)
        ? previous.map((existing) => (existing.exerciseId === target.exerciseId ? target : existing))
        : [...previous, target]
    );
    setProposedWeeklySets(0);
    setView({ kind: 'pool' });
  }

  function handleCancelAdd() {
    setProposedWeeklySets(0);
    setView({ kind: 'pool' });
  }

  function handleConfirmEdit(target: ProgramExerciseTarget) {
    setPool((previous) => previous.map((existing) => (existing.exerciseId === target.exerciseId ? target : existing)));
    setProposedWeeklySets(0);
    setView({ kind: 'pool' });
  }

  function handleCancelEdit() {
    setProposedWeeklySets(0);
    setView({ kind: 'pool' });
  }

  async function handleSave() {
    await saveProgram({
      exercises: pool,
      // A removed exercise comes off every day too. Changed weekly targets
      // leave the days alone; the Day Plan shows where they no longer add up.
      days: withoutUnknownExercises(days, pool),
      warmupExerciseIds,
      // Overwritten by saveProgram itself, which always stamps the
      // current time on save — see src/data/programStorage.ts.
      updatedAt: '',
    });
    // The editor is normally pushed on top of the overview, so going back
    // returns to that same overview (which reloads on focus) instead of
    // stacking a second copy of it. Replacing the editor left the original
    // overview underneath, still showing the program from before the save,
    // for the next Back. With nothing to go back to (the editor was opened
    // directly), replace it with the overview as before.
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/program');
    }
  }

  // The bars preview an open form's unconfirmed weekly sets, while the
  // drill-in describes the program as confirmed: the whole pool, with an
  // entry being edited still at its confirmed value.
  const tierSummary = (
    <TappableTierSummary tiers={tiers} proposedDeltas={proposedDeltas} pool={pool} exercises={exercises} />
  );

  // The picker brings its own scrolling list, and a list inside a ScrollView
  // breaks the list's scrolling, so the picker view stays a plain View.
  if (view.kind === 'picker') {
    return (
      <View style={styles.container}>
        {tierSummary}
        <ExercisePicker
          inProgramIds={inProgramIds}
          onSelect={handleExerciseSelected}
          onCancel={() => setView({ kind: 'pool' })}
        />
      </View>
    );
  }

  // The warmups page leaves out the muscle group bars, since warmups don't
  // count toward them, and keeps the pool as it was: Done only goes back.
  if (view.kind === 'warmups') {
    return (
      <ScrollView testID="warmup-picker-scroll" style={styles.pinnedContainer} contentContainerStyle={styles.warmupPage}>
        <Text style={styles.sectionTitle}>Choose warmups</Text>
        <WarmupSelector selectedIds={warmupExerciseIds} onSelectionChange={setWarmupExerciseIds} />
        <Pressable
          onPress={() => setView({ kind: 'pool' })}
          accessibilityRole="button"
          accessibilityLabel="Done"
          style={styles.saveButton}
        >
          <Text style={styles.saveButtonText}>Done</Text>
        </Pressable>
      </ScrollView>
    );
  }

  // Every other view scrolls below the pinned tier summary, which stays in
  // view so the live overlay can be watched while typing. Two reasons to
  // scroll: a long pool plus the chosen warmups is taller than a phone, and
  // Save sits at the bottom. And the forms' number pads have no return key:
  // the Done toolbar above the keyboard is one way to close it, but closing
  // it must not depend on that toolbar alone (on a real iPhone there was no
  // way to close it, issue #5). So a tap outside the fields closes the
  // keyboard ("handled" still lets buttons take the tap), any drag of the
  // page closes it, and the keyboard's height is added to the scrollable
  // area so Confirm can be scrolled into view above it.
  return (
    <View style={styles.pinnedContainer}>
      <View style={styles.pinnedSummary}>{tierSummary}</View>
      <ScrollView
        testID="program-editor-scroll"
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {view.kind === 'addForm' && (
          <WeeklyTargetForm
            key={view.exercise.id}
            exercise={view.exercise}
            onWeeklySetsChange={setProposedWeeklySets}
            onConfirm={handleConfirmAdd}
            onCancel={handleCancelAdd}
          />
        )}

        {view.kind === 'editForm' && (
          <WeeklyTargetForm
            key={view.exercise.id}
            exercise={view.exercise}
            initialTarget={view.target}
            onWeeklySetsChange={setProposedWeeklySets}
            onConfirm={handleConfirmEdit}
            onCancel={handleCancelEdit}
          />
        )}

        {view.kind === 'pool' && (
          <>
            <Pressable
              onPress={() => setView({ kind: 'picker' })}
              accessibilityRole="button"
              accessibilityLabel="Add exercise"
              style={styles.addButton}
            >
              <Text style={styles.addButtonText}>Add exercise</Text>
            </Pressable>
            <View style={styles.list}>
              {rows.length === 0 ? (
                <Text style={styles.emptyText}>No exercises in your program yet.</Text>
              ) : (
                rows.map(({ target, exercise }) => (
                  <ProgramExerciseRow
                    key={target.exerciseId}
                    exercise={exercise}
                    target={target}
                    onPress={() => onEditRequest(target)}
                    onRemove={() => removeTarget(target.exerciseId)}
                  />
                ))
              )}
            </View>
            <View style={styles.warmupSection}>
              <Text style={styles.sectionTitle}>Warmup</Text>
              {chosenWarmups.length === 0 ? (
                <Text style={styles.emptyText}>No warmup chosen yet.</Text>
              ) : (
                chosenWarmups.map((warmupExercise) => (
                  <Text key={warmupExercise.id} style={styles.warmupName}>
                    {warmupExercise.name}
                  </Text>
                ))
              )}
              <Pressable
                onPress={() => setView({ kind: 'warmups' })}
                accessibilityRole="button"
                accessibilityLabel={chosenWarmups.length === 0 ? 'Choose warmups' : 'Change warmups'}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryButtonText}>
                  {chosenWarmups.length === 0 ? 'Choose warmups' : 'Change warmups'}
                </Text>
              </Pressable>
            </View>
            <Pressable
              onPress={handleSave}
              accessibilityRole="button"
              accessibilityLabel="Save"
              style={styles.saveButton}
            >
              <Text style={styles.saveButtonText}>Save</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
    gap: 16,
  },
  pinnedContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  pinnedSummary: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  list: {
    gap: 12,
  },
  emptyText: {
    ...typography.label,
    color: colors.textMuted,
  },
  addButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
  },
  addButtonText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
  warmupPage: {
    padding: 16,
    gap: 16,
  },
  warmupSection: {
    gap: 8,
  },
  sectionTitle: {
    ...typography.cardTitle,
    color: colors.text,
  },
  warmupName: {
    ...typography.label,
    color: colors.text,
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    paddingVertical: 12,
  },
  secondaryButtonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  saveButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
  },
  saveButtonText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
});

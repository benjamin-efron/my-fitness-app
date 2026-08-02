# Engineering log: 20260720-program-builder-weekly-plan

Cumulative, append-only record of technical decisions, conventions,
debt, and judgment calls surfaced while building this feature — not a
per-task acceptance record (see plan.md and reviewer/ for that).
Written by the coder and reviewer after finishing each task, without
reading prior entries first, so a point landing multiple times is
signal, not duplication to prune. Read by the human; never edited by
an agent except to append a new entry.

## Task 1 — coder (data-model)
Program storage persists the full spec'd shape (exercises, days, warmupExerciseIds, updatedAt) now, even though days/ProgramDay/ProgramDayExercise go unused until Day Plan lands

Done deliberately per plan.md task 1's note, so the future Day Plan feature can start writing into days without an AsyncStorage migration. saveProgram/getProgram mirror saveCalibration's convention exactly: single overwrite-only value, updatedAt stamped server-side (caller-supplied value ignored), no history.

## Task 1 — reviewer (convention-confirmation)
Confirmed programStorage.ts's types match spec.md's Data shape field-for-field and saveProgram/getProgram mirror saveCalibration's overwrite-only, server-stamped-timestamp convention exactly.

## Task chore/defer-program-day-shape — coder (data-model)
Removed ProgramDay/ProgramDayExercise types and the days field from Program, reverting task 1's premature full-shape commitment.

src/data/programStorage.ts's Program now stores only exercises and warmupExerciseIds; ProgramDay/ProgramDayExercise are gone entirely rather than an unused days: [] placeholder. Day Plan's own plan will need to add days/ProgramDay/ProgramDayExercise plus a migration step in getProgram() to default missing days to [] for programs saved before Day Plan existed (tracked in this feature's backlog.md).

## Task chore/defer-program-day-shape — reviewer (data-model)
Verified Program's days/ProgramDay/ProgramDayExercise removal is complete and non-orphaned; no other file in the repo referenced them, plan.md's Task 1 and Task 12 acceptance criteria were both updated consistently, and the gate (tsc/lint/54 tests) is genuinely green.

Confirmed via repo-wide grep that nothing outside programStorage.ts/test.ts referenced ProgramDay/ProgramDayExercise/days before or after the diff, so this reversal carries no follow-up cleanup debt. Also noted Task 12's acceptance criteria (not yet implemented) was updated to drop 'days: []' from what Save persists — future Task 12 coder should read the current plan.md, not rely on memory of the original Task 1 shape.

## Task 3 — coder (convention)
Exported MUSCLE_GROUPS (the canonical 12-group list) from src/data/muscleGroupTiers.ts — tasks 4/5's UI (summary bars, filter picker) should import this instead of re-declaring the list.

## Task 3 — reviewer (verification)
Verified tier-selection loop (ascending scan, overwrite-on-qualify) correctly finds the highest qualifying tier even under non-contiguous qualification, and that MUSCLE_GROUPS matches the actual muscle values present in data/exercises.json rather than just the spec prose.

## Task bugfix/correct-tier-progression-model — coder (correction)
Corrected muscleGroupTiers.currentTierFor from independent-per-tier scanning (Model A) to sequential advancement (Model B), per a design conversation after Task 3 already landed and passed review under the old (then-correctly-implemented but wrong-intent) spec.

Model A picked the highest tier whose own threshold cleared, independently checked per tier — this could 'stick' a group at a lower tier's capped 100% bar even though it comfortably cleared that tier. Model B advances a group out of a tier the instant that tier's own check passes and never looks ahead at a stricter multiplier before advancing, so a group is never shown capped below Tier 5. Fixed two existing worked-example tests and replaced the old blanket 'tier 5 always fillFraction===1' test with two cases (capped vs. genuinely partial). A third test ('ignores unknown exerciseId') also needed its expected currentTier updated (2 instead of 1) as a direct consequence of the model change, even though it wasn't called out in the chore doc's table — flagging in case a similar untabulated fallout exists elsewhere that depends on this function.

## Task chore/correct-tier-progression-model — reviewer (verification)
Verified sequential-advancement (Model B) rewrite of currentTierFor matches spec.md section 3 and the chore doc's worked examples exactly; gate (tsc/lint/63 tests) is clean.

## Task chore/correct-tier-progression-model — reviewer (judgment-call)
Confirmed the coder's third, untabulated test fix (ignores-unknown-exerciseId, currentTier 1->2) is a genuine necessary consequence of Model A->B, not scope creep: hand-traced both models against direct=3/indirect=0 and verified the change appears in the red commit, not slipped in silently.

## Task chore/correct-tier-progression-model — reviewer (spec-gap)
This chore is a live example of the Stage 1 'spec was wrong' off-ramp landing after a full coder/reviewer/architecture pass already approved Task 3 against a spec that was itself incorrect at the time (not just underspecified) -- worth the human knowing this can happen even post-landing, per the driver doc's framing.

## Task 4 — coder (convention)
Added tierColors to theme.ts (Record<1|2|3|4|5, string>) as the first per-value color set in the placeholder theme file — later tiers/detail views (tasks 5-6) should reuse it rather than defining their own.

## Task 4 — reviewer (convention)
Confirmed tierColors (Record<1|2|3|4|5,string>) in theme.ts is now the established pattern for per-value color sets in the placeholder theme file — tasks 5-6's detail/overlay views should reuse it rather than adding their own.

## Task 5 — coder (judgment-call)
MuscleGroupTierDetail starts with no groups selected and computes remaining-to-next-tier inline (threshold - effectiveSets) rather than adding a field to MuscleGroupTier; narrow-selection cutoff for showing numbers is <= 3 selected groups.

Multi-select chips are independent toggles (same accessibility pattern as calibrate/index.tsx's filter chips), so the empty starting selection is what makes 'select one group' show exactly that group's bar rather than requiring the user to deselect the other 11 first. Task 6's proposal overlay layers on top of this component per plan.md, so it inherits both the toggle semantics and the inline remaining-to-next-tier computation.

## Task 5 — reviewer (judgment-call)
Verified both discretion points (3-group narrow cutoff, inline remainingToNextTier) are reasonable and documented in-component, not just in commit messages.

Track/fill bar rendering is duplicated between MuscleGroupTierSummary (task 4) and MuscleGroupTierDetail (task 5) rather than shared — not a defect for this task, but task 6's proposal overlay is specced to layer onto both components, so it would duplicate the dashed/hatched rendering a second time unless factored out first.

## Task 6 — coder (dependency)
Added react-native-svg as a new dependency to render the hatched-extension pattern TierBar exposes for Task 7

Installed via 'npx expo install react-native-svg' (15.12.1, SDK 54 first-class support). Confirmed it renders under jest-expo/RNTL with no jest config changes needed (no transformIgnorePatterns tweak required) — TierBar.test.tsx queries for a react-native-svg Pattern element via screen.UNSAFE_queryAllByType(Pattern) to prove the technique actually renders in this project's test environment, not just that it compiles.

## Task 6 — coder (convention)
Introduced shared TierBar component (src/components/TierBar.tsx); Task 7 should render its proposal overlay through this, not by touching MuscleGroupTierSummary/Detail's own JSX

TierBar takes {tier, testIDPrefix, proposedExtension?}. testIDPrefix reproduces each call site's pre-existing testID scheme exactly (tier-bar-/tier-fill- for Summary, detail-bar-/detail-fill- for Detail) so both components' task-4/5 test suites kept passing with zero test edits — no migration was needed. proposedExtension ({fraction: number}) is wired into TierBar's rendering (a second flex-row segment holding an react-native-svg diagonal-line Pattern) but no caller passes it yet; Task 7 threads a real value through from Summary/Detail.

## Task 6 — reviewer (dependency)
Confirmed react-native-svg genuinely renders under jest-expo/RNTL (test queries a real Pattern node, no svg mock exists in repo) and TierBar's testIDPrefix preserves both call sites' original testID schemes with zero test-file edits.

Verified by running the gate myself and diffing MuscleGroupTierSummary.test.tsx/MuscleGroupTierDetail.test.tsx (empty diffs) against the testIDPrefix values passed at each call site.

## Task 7 — coder (judgment-call)
Proposal-overlay fraction for a tier-crossing delta fills the confirmed bar to 100% rather than computing an exact cross-scale width

computeTierProgress(direct, indirect) measures a hypothetical state's fillFraction against its own (destination) tier's threshold, a different scale than the confirmed bar's capacity (its own currentTier's threshold, per spec.md section 3). Rather than deriving a scale-correct combined width across two different thresholds, TierBar's computeProposedExtension renders the hatch as 1 - tier.fillFraction (i.e. completes the confirmed bar exactly to its own 100%) whenever the delta crosses a tier boundary, using the destination tier's color. Non-crossing deltas use the exact fillFraction gap, which is scale-correct since both states share the same tier's threshold. Nothing in spec.md or plan.md's Task 7 acceptance criteria specifies crossing-case width precisely (only the hatch color was a recorded human decision) — whichever screen (Weekly Plan, task 8+) assembles real ProposedDelta values from an in-progress edit should know a crossing proposal's hatch width doesn't scale with how far past the boundary the proposal actually goes, only that it fills the bar.

## Task 7 — coder (convention)
Extracted computeTierProgress(direct, indirect) from computeMuscleGroupTiers as the single source of tier math, reused by TierBar's proposal-overlay calculation

src/data/muscleGroupTiers.ts now exports computeTierProgress, the per-group tier/threshold/effectiveSets/fillFraction calculation that computeMuscleGroupTiers already ran per muscle group internally. TierBar calls it directly on (tier.direct + delta.direct, tier.indirect + delta.indirect) to score a hypothetical proposed state, so the proposal overlay never reimplements the sequential-advancement tier logic. Any future code needing a hypothetical/what-if tier value for a raw direct/indirect pair should reuse this function rather than duplicating the tier-advancement loop again.

## Task 7 — reviewer (judgment-call)
Verified: tier-crossing proposal hatch fills the bar to 100% rather than a scale-correct proportional width, since spec.md/plan.md never specify crossing-case width, only hatch color

computeProposedExtension (src/components/TierBar.tsx) can't combine the confirmed bar's own-tier-threshold fillFraction with a hypothetical fillFraction measured against a different (destination-tier) threshold on one scale, so a crossing delta always renders as 1 - tier.fillFraction (completing the bar to 100%) regardless of how far past the boundary the hypothetical actually lands. Confirmed this is in-scope: plan.md's Task 7 acceptance criteria and the 2026-07-28 human decision only pin down which tier's color a crossing hatch uses, never a required crossing-case width. Task 8+ (Weekly Plan screen, assembling real ProposedDelta values from an in-progress edit) should know two very-different-magnitude crossing proposals will look visually identical (both full bars).

## Task 7 — reviewer (convention)
Verified computeTierProgress(direct, indirect) is now the single reusable core for tier math — extracted from computeMuscleGroupTiers, reused by TierBar's proposal-overlay calculation

src/data/muscleGroupTiers.ts exports computeTierProgress; computeMuscleGroupTiers now delegates to it per muscle group instead of inlining the tier-advancement loop, and TierBar's computeProposedExtension calls it directly on a hypothetical (direct+delta, indirect+delta) pair to score a not-yet-confirmed proposal against the same sequential-advancement logic. Confirmed via computeTierProgress's own unit test that it agrees with computeMuscleGroupTiers's existing worked-example test for the same direct/indirect pair. Any future code needing a what-if tier value for a raw direct/indirect pair should call this rather than re-deriving the tier loop.

## Task 8 — coder (convention)
Extracted ProgramExerciseRow as the shared exercise-row presentational component (name/weekly-sets/reps/weight/rest), used by the Weekly Plan editor

Task 14's own acceptance criteria calls for 'same row shape as task 8' for the Program overview screen, so the row rendering (exercise name resolved via loadExercises(), weekly target, reps, weight, rest) was factored into src/components/ProgramExerciseRow.tsx rather than left inline in the editor screen. It takes optional onPress/onRemove props so a future read-only caller (task 14) can render the same row without either action.

## Task 8 — coder (judgment-call)
src/app/program/edit.tsx is the real Expo Router screen (not a thin wrapper around a prop-driven component) and owns pool state directly, loaded once from getProgram() on mount

plan.md's scope note only warns task 8 not to pick a route structure that has to be undone later, without saying whether task 8 should create the live /program/edit route now vs. a standalone component wired up by a later task. Went with building the actual route now, since tasks 9-13 are described in the plan as wiring their own pieces (picker, add/edit form, warmup selection, Save) directly into 'task 8's pool' and 'task 8's onEditRequest' rather than composing a separate component from outside. Concretely: later tasks should expect to edit src/app/program/edit.tsx in place (e.g. replacing the current no-op onEditRequest with real form-opening logic, adding an Add button that opens the task 9 picker, adding the warmup section and Save button), not to build a new top-level screen that imports/wraps it.

## Task 8 — reviewer (judgment-call-confirmed)
Confirmed the coder's judgment call to build /program/edit as the real, stateful route now (not a prop-driven wrapper) is a reasonable reading of plan.md — tasks 9-13's acceptance criteria describe wiring directly into 'task 8's pool'/'onEditRequest', and the feature fixes a single /program/edit route for its whole lifetime

No counter-evidence found that this forecloses anything for tasks 9-13 or 14; task 14 already gets its reusable piece via the separately-extracted ProgramExerciseRow, not by reusing WeeklyPlanEditor itself.

## Task 9 — coder (judgment-call)
ExercisePicker resolves calibration status with a plain mount-effect, not useFocusEffect like /calibrate — correct only if task 10 conditionally renders/unmounts it on each open rather than keeping it persistently mounted and toggling visibility.

## Task 9 — reviewer (judgment-call)
Confirmed ExercisePicker's mount-effect (vs useFocusEffect) judgment call is correctly scoped to task 9 and deferred to task 10, not a gap here

Task 9's acceptance criteria don't specify how task 10 presents the picker (route vs. always-mounted modal toggled by a prop), so the mounting strategy is genuinely task 10's call, not something task 9 could resolve. Also note: swapping in useFocusEffect pre-emptively would not have made this correct under both strategies anyway — useFocusEffect only fires on the enclosing route's navigator focus/blur, so if task 10 renders ExercisePicker as an always-mounted child toggled by a visible prop (not pushed as its own route), useFocusEffect would never re-fire either. The actual fix for that design is re-running the calibration fetch off the visibility-toggle transition itself, which only task 10 can wire. Worth double-checking when task 10 lands that its coder/reviewer actually reads and acts on the constraint documented in ExercisePicker's own doc comment and this log, rather than missing it.

## Task 10 — coder (judgment-call)
Confirm is a no-op until weeklySets parses to a valid positive number; reps/weight/rest still commit even if left blank/default

ProgramExerciseTarget.weeklySets is a required number with no sensible zero default, unlike reps/weight (persist as null when blank). Task 10 has no explicit validation-gate requirement, so WeeklyTargetForm's Confirm handler silently no-ops on an invalid/blank weekly-sets field rather than disabling the button or showing an error. Task 11 (edit flow) reuses this same Confirm path — worth knowing before assuming it always commits.

## Task 10 — coder (convention)
New computeExerciseDelta pure function in muscleGroupTiers.ts derives one exercise's per-group direct/indirect delta from a hypothetical weeklySets, for the live proposal overlay

Deliberately narrower than computeMuscleGroupTiers — it's one exercise's own primary/secondary contribution at a candidate weeklySets, not a pool recomputation, so it plugs straight into TierBar's existing proposedDelta prop. Task 11's edit flow will likely want the same helper, though its delta is relative to the pool as it would be with the edited entry at its new value rather than a fresh addition.

## Task 10 — coder (convention)
edit.tsx now presents ExercisePicker and WeeklyTargetForm as mutually-exclusive views via a discriminated EditorView state, never toggling visibility on an already-mounted instance

Both components resolve calibration status via a mount-time effect (see ExercisePicker's own doc comment), so they must mount fresh each time they're presented. EditorView ({kind:'pool'}|{kind:'picker'}|{kind:'addForm', exercise}) plus a WeeklyTargetForm key={exercise.id} guarantees that. Task 11's edit flow should extend this same EditorView union (e.g. an 'editForm' variant) rather than introducing a second, parallel state shape.

## Task 10 — reviewer (judgment-call)
Confirmed WeeklyTargetForm's silent no-op on invalid weeklySets is a reasonable, non-blocking interpretation of an unspecified validation gap, not a defect

plan.md's Task 10 acceptance criteria say nothing about validation UX; weeklySets has no sensible zero default unlike reps/weight (which persist as null). A visible error affordance would be nicer but isn't required and there's no state corruption risk. Worth a real error-state convention once one exists elsewhere in the app.

## Task 10 — reviewer (verification)
Verified computeExerciseDelta's per-exercise direct/indirect math is a faithful narrowing of computeMuscleGroupTiers' own summing logic, not a divergent parallel implementation

## Task 10 — reviewer (gap)
ExercisePicker has no back/cancel affordance once opened from edit.tsx's Add-exercise button — pre-existing gap inherited from task 9, not introduced by task 10, and outside both tasks' stated acceptance criteria

## Task 11 — coder (convention)
Edit-flow proposal overlay computes baseline tiers from the pool with the entry-being-edited excluded, then layers its full in-progress value on top — not a simple add-on-top of the confirmed pool total, which would double-count the entry's own already-confirmed contribution.

WeeklyTargetForm also gained an initialTarget prop (edit pre-fill, takes precedence over calibration pre-fill) alongside its existing calibration path; any future caller adding a third pre-fill source should follow the same 'skip the calibration effect entirely when a more-authoritative source is present' pattern rather than layering them.

## Task 11 — reviewer (convention)
Verified the edit-flow proposal overlay's baseline-excludes-entry + full-new-value-delta math by hand against computeMuscleGroupTiers/computeExerciseDelta; confirms no double-counting for either the exercise's primary or secondary muscle groups, backed by a direct RNTL test for the scenario.

## Task 12 — coder (convention)
WarmupSelector is a standalone component, not yet wired into edit.tsx; it owns its own selection state and reports the full array of selected WarmupExercise ids via an onSelectionChange(ids) callback after every toggle

Task 13 will need to lift this into edit.tsx's own state (mirroring how it already owns 'pool') and pass the resulting ids as saveProgram's warmupExerciseIds — no initial-selection prop exists yet since nothing seeds it from a saved program, so an edit flow for an existing warmup selection is still open if that's ever needed.

## Task 12 — reviewer (deferred-work)
WarmupSelector has no prop to seed an initial selection; Task 14's edit flow (load saved warmup selection into the editor) will need a follow-up change here, not just in edit.tsx.

## Task 13 — coder (judgment-call)
Save navigates via router.replace('/program' as Href) — a type-only cast, since /program has no route file yet

expo-router's typed routes are generated from files under src/app, so a literal '/program' string fails tsc until Task 14 adds src/app/program/index.tsx. The cast is a stopgap, not a design decision — Task 14 should be able to drop it (and the 'import type { Href }' import) once that route file exists and tsc no longer complains about the bare string.

## Task 13 — coder (convention)
WarmupSelector gained an initialSelectedIds seed prop plus a remount-key on the edit.tsx side to re-seed it once the async program load resolves

WarmupSelector still owns its selection as internal state (not a controlled prop) rather than becoming fully controlled, per its own task's design. Since it mounts before the initial getProgram() resolves, edit.tsx keys it on a one-shot 'loading'/'loaded' flag so it remounts (and re-seeds) exactly once when the load finishes, matching the same mount-fresh-per-open convention ExercisePicker/WeeklyTargetForm already use for their own remount needs.

## Task 13 — reviewer (verification)
Verified red/green by running tests at the pre-impl commit directly, not just trusting a green final state

Checked out the test-only commit (df23ca1) in a scratch worktree and confirmed the 3 new Save-action tests actually fail there before the impl commit makes them pass — the task-scratch history alone doesn't prove this without running it.

## Task 13 — reviewer (architecture)
edit.tsx's open architecture finding (accumulating add/edit/warmup/save concerns in one component) has now fully materialized with Task 13's Save handler + warmupExerciseIds state, still unresolved

Task 13 correctly didn't attempt to refactor handleConfirmAdd/handleConfirmEdit/handleCancelAdd/handleCancelEdit despite the open finding — that's the right call for a single task, but the trigger condition the finding described (a third/fourth flow piling onto the same file) is now concretely true, not hypothetical.

## Task 14 — coder (tooling-gotcha)
Expo Router's typed-routes cache (.expo/types/router.d.ts) is stale/gitignored per worktree and isn't regenerated by tsc, lint, or 'expo export' — only by actually booting the Metro dev server (e.g. 'npx expo start --web'), which is what let /program and /program/edit type-check without a Href cast.

Any future task adding a new route file should expect the same: run the dev server briefly (kill it once .expo/types/router.d.ts picks up the new route) before relying on a plain string literal for router.push/replace/Link href — otherwise tsc rejects it even though the route file exists on disk.

## Task 14 — reviewer (tooling-gotcha)
Confirmed Expo Router's typed-routes cache (.expo/types/router.d.ts) needs a dev-server boot to regenerate — verified /program is present in the cache and tsc passes clean with the plain string route, independently corroborating the coder's claim.

Any future task adding a new route file should expect the same regeneration step before dropping an 'as Href' cast; tsc/lint/expo export alone won't pick up a newly added route.

## Task bugfix/keyboard-covers-confirm-button — coder (convention)
Established InputAccessoryView + Keyboard.dismiss() as the app's keyboard-dismiss-toolbar pattern, fixing WeeklyTargetForm's unreachable Confirm button

iOS's number-pad/decimal-pad keyboards have no native Done key, so returnKeyType/onSubmitEditing can't dismiss them. Added an InputAccessoryView toolbar (nativeID shared across the form's 4 TextInputs via inputAccessoryViewID) with a Done button calling Keyboard.dismiss(). Confirmed this renders and is testable cleanly under jest-expo/RNTL with no special mocking needed — RN's InputAccessoryView already self-guards to Platform.OS === 'ios' internally, and jest-expo's default test platform is ios, so no gotcha surfaced. Scope was deliberately limited to WeeklyTargetForm only (no edit.tsx layout change) per the diagnosis doc's binding human decision. Left a pointer in BACKLOG.md's existing calibration-keyboard entry so that already-deferred item reuses this same pattern instead of inventing a second one.

## Task bugfix/keyboard-covers-confirm-button — reviewer (judgment-call)
Verified the narrow WeeklyTargetForm-only fix genuinely satisfies the diagnosis's human validation, without edit.tsx changes

Independently confirmed the fix's load-bearing premise: RN doesn't resize a plain View under an unmanaged keyboard, so the keyboard only overlays Confirm rather than displacing it — meaning dismissing it via the new Done toolbar is sufficient on its own, no KeyboardAvoidingView/ScrollView needed. Also confirmed InputAccessoryView renders as a normal child in the RNTL tree on iOS (RN's own source), so the wiring test needed no special mocking. If a later task adds KeyboardAvoidingView to edit.tsx for unrelated polish, this reasoning should be re-checked, though the toolbar mechanism itself would still work.

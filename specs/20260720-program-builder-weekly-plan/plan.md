# Plan: Program Builder — Weekly Plan

Tasks in build order. One task per `coder` invocation. See `spec.md`
for the full behavior and data shape each task is implementing
against.

Each task's handoff line is filled in by the coder, per
`.claude/agents/coder.md` — nothing else gets added here.

## Scope note — this is the first of two features sharing `spec.md`

`spec.md` in this directory describes the whole Program Builder,
including Day Plan (section 2b). This feature implements **only**
Weekly Plan (section 2a) plus the pieces shared infrastructure it
needs — the tier visualization (section 3), the `Program` data shape
(section "Data shape"), warmup selection, and the home-screen entry
point. Day Plan itself is a separate future feature, in its own
`specs/<date>-program-builder-day-plan/` directory (not created yet),
reusing this same `spec.md` content rather than a rewritten copy.

Two deliberate deviations from `spec.md` for this pass only, agreed
with the human before this plan was written:

- **Save has no reconciliation gate yet.** `spec.md`'s "Reconciling
  Weekly Plan and Day Plan" blocks Save until every exercise's weekly
  target matches its Day Plan distribution. With no Day Plan UI to
  distribute into, `days` is always `[]` in this feature — so that
  gate would make Save permanently unusable. Task 12 persists
  `exercises` (the weekly-target pool) and `days: []` unconditionally;
  the mismatch indicator and the Save-blocking gate arrive with the
  Day Plan feature, since that's the feature that introduces something
  to actually reconcile against.
- **Program overview shows the weekly-target pool directly, not a
  per-day breakdown.** `spec.md` section 1 lists "each working day, in
  order, listing its exercises" — meaningless while `days` is always
  empty. Task 13 instead lists each programmed exercise with its
  weekly target/reps/weight/rest. The per-day listing arrives with the
  Day Plan feature.

Route convention for this feature (spec.md leaves this to
implementation): overview lives at `/program`, the editor at
`/program/edit`. The Day Plan feature is expected to add a second view
inside `/program/edit` (tab or toggle) rather than a new top-level
route — not this feature's concern, noted only so task 7 doesn't pick
a structure that has to be undone later.

## Task 1: Program data types & storage layer

A small module wrapping AsyncStorage for the `Program` value, per the
"Data shape" section of `spec.md` — the full shape (including `days`
and `ProgramDay`/`ProgramDayExercise`, which this feature never
populates) so the Day Plan feature doesn't need a migration later.

**Acceptance criteria:**
- `ProgramExerciseTarget`, `ProgramDayExercise`, `ProgramDay`, and
  `Program` types match `spec.md`'s "Data shape" section exactly.
- `saveProgram(program: Program): Promise<void>` — writes the JSON
  blob under the single key `program`, stamping `updatedAt` with the
  current time (any value passed in is ignored, same convention as
  `saveCalibration` in `src/data/calibrationStorage.ts`).
- `getProgram(): Promise<Program | null>` — returns the stored
  program, or `null` if none exists yet.
- Unit tests (mocking AsyncStorage) cover: save-then-get round-trips a
  `Program` with a non-empty `exercises` list and empty `days`; get
  with nothing stored returns `null`; a second save overwrites the
  first outright (no history, matching the calibration storage
  convention).

**Handoff:** `task/1-done`

## Task 2: Warmup exercise seed data + loader

`data/warmupExercises.json` (the six seed entries from `spec.md`'s
"Warmup exercises" data shape section) plus a typed loader, mirroring
`src/data/exercises.ts`'s `loadExercises` pattern.

**Acceptance criteria:**
- `data/warmupExercises.json` contains exactly the six seed entries
  from `spec.md` (`bodyweight_squats`, `band_pull_aparts`,
  `arm_circles`, `hip_circles`, `cat_cow`, `shoulder_pass_throughs`),
  matching the `WarmupExercise` shape (`id`, `name`, `instructions`).
- A `loadWarmupExercises(): WarmupExercise[]` function returns the
  parsed list, typed.
- Unit test covers: the loader returns exactly six entries, every
  entry has a non-empty `id`/`name`/`instructions`, and all six ids
  from `spec.md` are present.

**Handoff:** `task/2-done`

## Task 3: Muscle-group tier calculation

Pure function implementing `spec.md` section 3's "Tier calculation" —
no UI, fully unit-testable in isolation. This is the shared core both
the summary and filtered-detail views (tasks 4-5) render from.

**Acceptance criteria:**
- A function (e.g. `computeMuscleGroupTiers(exercises:
  ProgramExerciseTarget[], exerciseDb: Exercise[]): MuscleGroupTier[]`)
  returns one entry per one of the 12 muscle groups listed in
  `spec.md` section 3, each with at least: `muscleGroup`, `direct`,
  `indirect`, `currentTier` (1-5), `effectiveSets` (effective(current
  tier)), `threshold` (threshold(current tier)), `fillFraction` (`min(1,
  effectiveSets / threshold)`).
- `direct`/`indirect` sum `weeklySets` across every `exercises` entry
  whose `exerciseId` resolves (via `exerciseDb`) to that muscle group
  appearing in `primaryMuscles`/`secondaryMuscles` respectively.
- Multiplier table and thresholds match `spec.md` exactly: multiplier
  1.0 for tiers 1-2, 0.75 for tiers 3-4, 0.5 for tier 5; thresholds 2,
  4, 6, 8, 12 for tiers 1-5.
- `currentTier` is the highest tier whose `effective(T) >=
  threshold(T)`, defaulting to tier 1 (including when `effective(1) <
  2`) — never an "unreached" state below tier 1.
- Unit tests cover: an empty `exercises` list gives every group tier 1,
  0 effective sets; the worked example from `spec.md` §8 (3 direct + 4
  indirect sets lands at tier 3, `effectiveSets === 6`, `fillFraction
  === 1`); the "stuck at tier 2" example (1 direct + 6 indirect —
  `effectiveSets === 7` at tier 2, `fillFraction` capped at 1, despite
  `effective(3) = 5.5` falling short of tier 3's threshold); a group at
  tier 5 always reports `fillFraction === 1` once reached (no next
  tier to advance into).

**Handoff:** `task/3-done`

## Task 4: Tier visualization — summary view

The default view from `spec.md` section 3: all 12 muscle groups at
once, reading from task 3's pure calculation.

**Acceptance criteria:**
- Component (e.g. `MuscleGroupTierSummary`) takes a
  `MuscleGroupTier[]` (task 3's output) and renders one skinny,
  unlabeled bar per group, full available width, no numbers.
- Sort order: current effective sets descending, ties broken
  alphabetically by muscle group name.
- Fill width reflects `fillFraction`; a distinct visual treatment (at
  minimum a distinct color, via a new tier-color set in
  `src/constants/theme.ts`) applies per tier 1-5.
- Component test (RNTL) covers: 12 bars render for a full 12-group
  input; a higher-effective-sets group renders before a lower one;
  two groups tied on effective sets render in alphabetical order; a
  group at a different tier renders with a visually distinct
  treatment from one at another tier (e.g. distinguishable
  color/testID/style prop).

**Handoff:** `task/4-done`

## Task 5: Tier visualization — filtered detail view

The second view mode from `spec.md` section 3, reusing task 3's
calculation and task 4's bar styling.

**Acceptance criteria:**
- Component (e.g. `MuscleGroupTierDetail`) lets the user select one or
  more of the 12 groups (multi-select), showing only selected groups'
  bars.
- When the selection is narrow (exact cutoff left to implementation —
  pick one and note it in a comment, per `comment-guidelines`), each
  shown bar additionally displays its exact `effectiveSets` and sets
  remaining to the next tier's threshold; a tier-5 group shows no
  "remaining" value (nothing to advance into).
- Component test (RNTL) covers: selecting one group narrows the
  rendered bars to just that group; with a narrow-enough selection,
  numeric effective-sets and remaining-to-next-tier are visible; a
  selected tier-5 group renders without a remaining-to-next value.

**Handoff:** `task/5-done`

## Task 6: Tier visualization — proposal overlay

The optional in-progress-proposal overlay from `spec.md` section 3,
layering on top of tasks 4-5 without touching task 3's underlying
calculation.

**Acceptance criteria:**
- Both `MuscleGroupTierSummary` and `MuscleGroupTierDetail` accept an
  optional per-group proposed delta (e.g. additional hypothetical
  `direct`/`indirect` sets not yet confirmed).
- When present for a group, its bar renders a dashed/hatched extension
  layered on top of the bar's current solid fill, representing what
  the proposal would add — computed by running task 3's calculation
  against a hypothetical confirmed state, not a second calculation
  mode of its own.
- Confirmed-state rendering (tasks 4-5) is unaffected when no proposal
  is passed.
- Component test (RNTL) covers: a group with a proposed delta renders
  both its current solid fill and a distinct dashed/hatched extension;
  a group with no proposal renders identically to tasks 4/5's baseline
  behavior.

**Handoff:** `task/6-done`

## Task 7: Weekly Plan screen — render confirmed pool + remove

The `/program/edit` screen's core render: the muscle-group tier
visualization (task 4) plus the list of exercises currently in the
program, given a starting pool (empty for a new program, loaded from
`getProgram()` for an edit — task 1). No add/edit-target flow yet
(tasks 8-10); this task covers render, remove, and the "select to
edit" hook those tasks wire into.

**Acceptance criteria:**
- Renders task 4's summary tier visualization computed (via task 3)
  from the current in-memory pool of `ProgramExerciseTarget`s.
- Renders each pool entry as a row/card: exercise name (resolved via
  `loadExercises()`), weekly set target, reps, weight, rest.
- Each row has a remove action that deletes it from the in-memory pool
  (tier visualization updates accordingly); a row press invokes an
  `onEditRequest(target: ProgramExerciseTarget)` callback (task 9
  wires this to the edit form — a no-op/stub is fine here).
- Component test (RNTL) covers: an empty starting pool renders zero
  rows and a tier visualization at all-tier-1/0%; a pre-seeded pool
  renders matching rows and correctly-computed tier bars; removing a
  row removes it from the render and updates the tier visualization.

**Handoff:** `task/7-done`

## Task 8: Exercise picker — reuse calibration's list + calibrated-only filter

The picker from `spec.md` section 2a step 1: reuses
`src/components/ExerciseList.tsx`/`ExerciseCard.tsx` as-is, adding the
one new "calibrated only" toggle.

**Acceptance criteria:**
- A picker screen/modal renders `ExerciseList` over `loadExercises()`,
  with calibrated status resolved per-exercise via
  `isCalibrated`/`getCalibration` (`src/data/calibrationStorage.ts`),
  same as `/calibrate`'s existing usage.
- A "calibrated only" toggle, off by default, narrows the rendered
  list to exercises with a saved `CalibrationResult` when on; any
  exercise (calibrated or not) remains selectable regardless of the
  toggle's state.
- Selecting an exercise invokes an `onSelect(exercise: Exercise)`
  callback (task 9 wires this into the add-target form).
- Component test (RNTL) covers: with the toggle off, both calibrated
  and uncalibrated exercises render and are selectable; enabling the
  toggle removes an uncalibrated exercise from the rendered list while
  keeping a calibrated one; selecting a rendered exercise invokes
  `onSelect` with that exercise.

**Handoff:** `task/8-done`

## Task 9: Weekly target form — add flow

The add-exercise target form from `spec.md` section 2a steps 2-4:
weekly set target, reps, weight, rest, with calibration pre-fill and
the live tier-preview overlay, wired into task 7's pool.

**Acceptance criteria:**
- Given an `Exercise` (from task 8's picker), the form has fields for
  weekly set target (number), reps (number), weight (lbs, number),
  rest (seconds, number).
- Pre-fill when a `CalibrationResult` exists for the exercise: reps =
  `round(repsCompleted * 0.725)`, weight = `weightUsed`. Rest always
  pre-fills to 90 regardless of calibration status. All fields stay
  editable. Fields are left blank (not zero) when uncalibrated, except
  rest.
- While the target is being adjusted (before Confirm), task 6's
  proposal overlay on task 7's tier visualization shows the delta this
  exercise's current in-progress values would add — layered on the
  pool's current confirmed state, not yet committed to it.
- **Confirm** adds a new `ProgramExerciseTarget` to task 7's pool at
  the entered values; **Cancel** discards the in-progress form with no
  change to the pool, and the tier visualization's proposal overlay
  clears.
- Component test (RNTL) covers: picking a calibrated exercise
  pre-fills reps/weight from its `CalibrationResult` and rest to 90;
  picking an uncalibrated exercise leaves reps/weight blank and rest
  at 90; adjusting the target shows a proposal overlay on the tier
  visualization before Confirm; Confirm adds the exercise to the pool
  with the entered values; Cancel leaves the pool unchanged and clears
  the overlay.

**Handoff:** `task/9-done`

## Task 10: Weekly target form — edit flow

Reuses task 9's form to edit an already-confirmed pool entry, per
`spec.md` section 2a's "Edit an already-confirmed exercise's weekly
target."

**Acceptance criteria:**
- Task 7's `onEditRequest` opens task 9's form pre-filled with the
  selected `ProgramExerciseTarget`'s current values (not calibration
  pre-fill — the already-confirmed values take precedence).
- The same live proposal-overlay preview from task 9 applies to edits
  (delta relative to the pool's current confirmed state, which for an
  edit means the pool as it would be with this entry at its new
  value).
- Confirm updates the existing pool entry in place (no duplicate
  entry created); Cancel leaves the pool entry unchanged.
- Component test (RNTL) covers: selecting an existing pool entry opens
  the form pre-filled with its current weekly target/reps/weight/rest;
  confirming a changed value updates that entry in place with no
  duplicate; canceling leaves the original entry untouched.

**Handoff:** `task/10-done`

## Task 11: Warmup selection

The warmup routine picker from `spec.md`'s "Warmup" section, using
task 2's seed data.

**Acceptance criteria:**
- A section/screen renders task 2's six warmup exercises as
  multi-select checkboxes (name + its static `instructions` copy, no
  sets/reps/weight/rest entry).
- Selection state tracks the chosen `WarmupExercise` ids in-memory,
  ready for task 12's save.
- Component test (RNTL) covers: all six warmup exercises render with
  their instructions; toggling one on/off updates the tracked
  selection accordingly.

**Handoff:** `task/11-done`

## Task 12: Save action

Persists the in-progress editor state (tasks 7-11's pool, warmup
selection) via task 1's storage layer. Per this feature's scope note
above: no reconciliation gate — `days` is always saved as `[]`.

**Acceptance criteria:**
- A Save action calls `saveProgram` (task 1) with `exercises` = the
  current pool, `days: []`, `warmupExerciseIds` = the current warmup
  selection, and navigates back to `/program`.
- Save is enabled whenever the editor is open (no validation gate in
  this feature — an empty pool is a valid, savable program, matching
  `spec.md`'s empty-state-to-editor flow).
- Component test (RNTL) covers: building a pool and a warmup selection
  then tapping Save persists a `Program` (retrievable via `getProgram`)
  with matching `exercises` and `warmupExerciseIds` and `days: []`.

**Handoff:** `task/12-done`

## Task 13: Program overview screen (`/program`)

Section 1 of `spec.md`, scoped per this feature's note above (pool
listing instead of per-day listing).

**Acceptance criteria:**
- No program saved yet (`getProgram()` resolves `null`): renders an
  empty state with a single "Build your program" action that
  navigates to `/program/edit` with an empty starting pool.
- A program exists: renders task 4's tier visualization computed
  (task 3) from the saved `exercises`, a list of each saved exercise
  (name, weekly set target, reps, weight, rest — same row shape as
  task 7), and the saved warmup selection (names + instructions).
- An "Edit program" action navigates to `/program/edit`, loading the
  saved `Program` as the editor's starting pool/warmup selection
  (tasks 7/11).
- Component test (RNTL) covers: no saved program renders the empty
  state and CTA; a pre-seeded `Program` renders its tier visualization,
  exercise rows, and warmup selection; "Edit program" navigates to
  `/program/edit`.

**Handoff:** `task/13-done`

## Task 14: Home screen — link to Program Builder

Wires `/program` into the app's actual entry point, alongside the
existing Exercise Calibration link, per `spec.md` section 0.

**Acceptance criteria:**
- `src/app/index.tsx` renders a second link/button to `/program`,
  alongside the existing "Start Exercise Calibration" link (both
  present, neither replaces the other).
- Component test (RNTL) covers: both links are present and each
  navigates to its own route when pressed.

**Handoff:** `task/14-done`

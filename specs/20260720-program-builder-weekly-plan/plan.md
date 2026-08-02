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

Three deliberate deviations from `spec.md` for this pass only, agreed
with the human before this plan was written (the third added after
Task 1 landed — see below):

- **Save has no reconciliation gate yet.** `spec.md`'s "Reconciling
  Weekly Plan and Day Plan" blocks Save until every exercise's weekly
  target matches its Day Plan distribution. With no Day Plan UI to
  distribute into, this feature never has a `days` distribution to
  reconcile against — so that gate would make Save permanently
  unusable. Task 13 persists only `exercises` (the weekly-target pool)
  and `warmupExerciseIds`; the mismatch indicator and the Save-blocking
  gate arrive with the Day Plan feature, since that's the feature that
  introduces something to actually reconcile against.
- **Program overview shows the weekly-target pool directly, not a
  per-day breakdown.** `spec.md` section 1 lists "each working day, in
  order, listing its exercises" — meaningless while there's no `days`
  data at all in this feature. Task 14 instead lists each programmed
  exercise with its weekly target/reps/weight/rest. The per-day
  listing arrives with the Day Plan feature.
- **The stored `Program` shape omits `days`/`ProgramDay`/
  `ProgramDayExercise` entirely this pass**, rather than persisting the
  full future shape unused. Task 1 originally did persist the full
  shape (types plus an always-`[]` `days` field) specifically to spare
  Day Plan a migration; the feature's own `architecture` review flagged
  that as a premature commitment — since nothing consumes `days` yet,
  locking in its shape now risks guessing wrong before Day Plan's own
  design is written, which would turn "avoid a migration" into "did a
  migration anyway, just for real user data instead of an empty
  default." Revised (`chore/defer-program-day-shape`) to store only
  `ProgramExerciseTarget[]` (`exercises`) and `warmupExerciseIds`; Day
  Plan's own plan will add `days`/`ProgramDay`/`ProgramDayExercise` and
  the small accompanying migration when its actual shape is known —
  tracked in this feature's `backlog.md`.

Route convention for this feature (spec.md leaves this to
implementation): overview lives at `/program`, the editor at
`/program/edit`. The Day Plan feature is expected to add a second view
inside `/program/edit` (tab or toggle) rather than a new top-level
route — not this feature's concern, noted only so task 8 doesn't pick
a structure that has to be undone later.

## Task 1: Program data types & storage layer

A small module wrapping AsyncStorage for the `Program` value, per the
"Data shape" section of `spec.md` — **only** the `ProgramExerciseTarget`
and `Program` portion this feature actually populates. Per this plan's
third Scope-note deviation above, `ProgramDay`/`ProgramDayExercise` and
the `days` field are deferred to the Day Plan feature, which will add
them (plus a small migration) when its own design is settled.

**Acceptance criteria:**
- `ProgramExerciseTarget` and `Program` types match `spec.md`'s "Data
  shape" section exactly, except `Program` omits the `days` field
  (`ProgramDay`/`ProgramDayExercise` are not defined by this feature at
  all — see Scope note above).
- `saveProgram(program: Program): Promise<void>` — writes the JSON
  blob under the single key `program`, stamping `updatedAt` with the
  current time (any value passed in is ignored, same convention as
  `saveCalibration` in `src/data/calibrationStorage.ts`).
- `getProgram(): Promise<Program | null>` — returns the stored
  program, or `null` if none exists yet.
- Unit tests (mocking AsyncStorage) cover: save-then-get round-trips a
  `Program` with a non-empty `exercises` list; get with nothing stored
  returns `null`; a second save overwrites the first outright (no
  history, matching the calibration storage convention).

**Handoff:** `program-builder-weekly-plan/task/1-done`,
`program-builder-weekly-plan/chore/defer-program-day-shape-done`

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

**Handoff:** `program-builder-weekly-plan/task/2-done`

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
- `currentTier` is reached by **sequential advancement**, not an
  independent per-tier search: starting at tier 1, a group advances out
  of its current tier the instant *that tier's own* `effective(T) >=
  threshold(T)` (using only that tier's own multiplier), and settles in
  the first tier whose own threshold it fails to clear (or tier 5, the
  ceiling, if it clears every threshold through tier 4). There is no
  "stuck" state — clearing a lower tier always advances a group,
  regardless of whether the next tier's own stricter multiplier would
  also clear that next tier's threshold. Direct consequence: a group is
  never displayed at a capped (100%) bar below tier 5 — reaching 100%
  at tier T is exactly what advances it past T. Only tier 5 can show a
  capped bar, and can also sit partway in, uncapped, if it hasn't
  cleared its own threshold either.
- Unit tests cover: an empty `exercises` list gives every group tier 1,
  0 effective sets; the worked example from `spec.md` §8 (3 direct + 4
  indirect sets: `effective(3) = 6` exactly clears tier 3, so the group
  advances into tier 4, settling at `effectiveSets === 6`,
  `fillFraction === 0.75`); the corresponding "1 direct + 6 indirect"
  example (clears tier 2's threshold, advances into tier 3, settles at
  `effectiveSets === 5.5`, `fillFraction ≈ 0.9167` — short of tier 3's
  own threshold of 6, not capped); a group that clears tier 5's own
  threshold too (`fillFraction` capped at 1) *and* a group that reaches
  tier 5 without clearing its own threshold (`fillFraction < 1`,
  genuinely partial — tier 5 is not always capped just because it's the
  ceiling).

**Corrected by `chore/correct-tier-progression-model`** (after this
task landed and was reviewed): the acceptance criteria above already
reflect the corrected model — Task 3's original implementation
followed a different (and, per the human, incorrect) tier-advancement
rule that `spec.md` itself stated at the time. See
`specs/20260720-program-builder-weekly-plan/driver/chore-correct-tier-progression-model.md`
for the full before/after and the concrete fix.

**Handoff:** `program-builder-weekly-plan/task/3-done`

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

**Handoff:** `program-builder-weekly-plan/task/4-review`

## Task 5: Tier visualization — filtered detail view

The second view mode from `spec.md` section 3, reusing task 3's
calculation and task 4's bar styling.

**Acceptance criteria:**
- Component (e.g. `MuscleGroupTierDetail`) lets the user select one or
  more of the 12 groups (multi-select), showing only selected groups'
  bars.
- When the selection is narrow (exact cutoff left to implementation —
  pick one and note it in a comment, per `comment-guidelines`), each
  shown bar additionally displays its exact `effectiveSets` and its
  sets remaining to the next tier — per `spec.md` section 3's corrected
  Tier calculation rule 5, this is just `threshold − effectiveSets`
  (both already on task 3's `MuscleGroupTier`), not applicable for tier
  5. Whether that's a `remainingToNextTier` field added to
  `MuscleGroupTier`, or computed inline in this component from the two
  existing fields, is this task's own call — the formula no longer
  needs any of task 3's private tier math exposed to compute correctly
  (see `driver/chore-correct-tier-progression-model.md`'s "Explicitly
  out of scope" note for why).
- Component test (RNTL) covers: selecting one group narrows the
  rendered bars to just that group; with a narrow-enough selection,
  numeric effective-sets and remaining-to-next-tier are visible; a
  selected tier-5 group renders without a remaining-to-next value.

**Handoff:** `program-builder-weekly-plan/task/5-review`

## Task 6: Shared `TierBar` component + hatching technique

A small pre-Task-7 refactor, driven by `architecture/findings.md`'s
consolidated finding on `program-builder-weekly-plan/task/5-review`:
task 4 and task 5's `MuscleGroupTierSummary`/`MuscleGroupTierDetail`
independently duplicate the same track/fill bar markup, and Task 7
(proposal overlay, `spec.md` section 3) needs to layer a
dashed/hatched extension onto both — writing and testing that
technique twice against two already-diverging implementations is worse
than extracting a shared component first.

Chosen technique (human decision, given no pattern/SVG library existed
in the project before this task): `react-native-svg`, installed via
`npx expo install react-native-svg` (Expo SDK 54 has first-class
support). Its `Pattern` primitive renders a repeating diagonal-line
fill directly, which a hand-rolled tiled-`View` trick can't do
cleanly, and `borderStyle: 'dashed'` only dashes an outline, not a
fill — neither alternative actually satisfies "hatched extension...
layered on top of the bar's current solid fill."

**Acceptance criteria:**
- `npx expo install react-native-svg` added as a dependency.
- A new shared component (e.g. `TierBar`) renders the track/fill markup
  both `MuscleGroupTierSummary` and `MuscleGroupTierDetail` currently
  duplicate — same visual output, `tierColors`-driven fill by tier,
  `fillFraction`-driven width — taking whatever props both call sites
  need (at minimum a `MuscleGroupTier`, plus a `testID` prefix so each
  call site's existing test `testID`s keep working, or updated tests if
  the prefix scheme changes).
- `MuscleGroupTierSummary` and `MuscleGroupTierDetail` are refactored to
  render `TierBar` instead of their own inline track/fill JSX/styles —
  no behavior change; both components' existing test suites (tasks 4
  and 5) pass unchanged (aside from `testID` updates if the prefix
  scheme changes, which must be applied consistently, not left
  half-migrated).
- `TierBar` accepts an optional prop for a proposed-delta hatched
  extension, rendered via `react-native-svg`, but unused by any caller
  yet — Task 7 wires this up for real; this task only proves the
  rendering technique works and is shared.
- Component test (RNTL) covers: `TierBar` renders the correct fill
  width/color for a given tier in isolation; passing the
  hatched-extension prop (even a hardcoded example) produces a visually
  distinct pattern element in the render tree, confirming
  `react-native-svg` renders as expected under this project's test
  setup (`jest-expo`).

**Handoff:** `program-builder-weekly-plan/task/6-done`

## Task 7: Tier visualization — proposal overlay

The optional in-progress-proposal overlay from `spec.md` section 3,
layering onto task 6's shared `TierBar` (used by both task 4's summary
and task 5's detail views) without touching task 3's underlying
calculation.

**Acceptance criteria:**
- `TierBar` (task 6) renders the dashed/hatched extension for a
  proposed delta using the `react-native-svg` technique task 6
  established; `MuscleGroupTierSummary` and `MuscleGroupTierDetail`
  accept and thread through an optional per-group proposed delta (e.g.
  additional hypothetical `direct`/`indirect` sets not yet confirmed)
  to their shared `TierBar`.
- When present for a group, its bar renders a dashed/hatched extension
  layered on top of the bar's current solid fill, representing what
  the proposal would add — computed by running task 3's calculation
  against a hypothetical confirmed state, not a second calculation
  mode of its own.
- **Hatch color (human decision, 2026-07-28 — see
  `architecture/findings.md`'s now-resolved entry):** if the proposed
  delta would cross the group into a higher tier than its current
  confirmed tier, the hatch renders in the color of the tier it would
  be promoted into, not the current tier's color — legible as "this
  pushes you up a tier." If the proposed delta doesn't cross a tier
  boundary, the hatch renders in the current tier's color (task 6's
  existing default, unchanged for the no-crossing case).
- Confirmed-state rendering (tasks 4-5) is unaffected when no proposal
  is passed.
- Component test (RNTL) covers: a group with a proposed delta renders
  both its current solid fill and a distinct dashed/hatched extension;
  a group with no proposal renders identically to tasks 4/5's baseline
  behavior; a proposed delta that crosses a tier boundary renders the
  hatch in the destination tier's color, while one that doesn't cross
  a boundary renders it in the current tier's color.

**Handoff:** `program-builder-weekly-plan/task/7-done`

## Task 8: Weekly Plan screen — render confirmed pool + remove

The `/program/edit` screen's core render: the muscle-group tier
visualization (task 4) plus the list of exercises currently in the
program, given a starting pool (empty for a new program, loaded from
`getProgram()` for an edit — task 1). No add/edit-target flow yet
(tasks 9-11); this task covers render, remove, and the "select to
edit" hook those tasks wire into.

**Acceptance criteria:**
- Renders task 4's summary tier visualization computed (via task 3)
  from the current in-memory pool of `ProgramExerciseTarget`s.
- Renders each pool entry as a row/card: exercise name (resolved via
  `loadExercises()`), weekly set target, reps, weight, rest.
- Each row has a remove action that deletes it from the in-memory pool
  (tier visualization updates accordingly); a row press invokes an
  `onEditRequest(target: ProgramExerciseTarget)` callback (task 10
  wires this to the edit form — a no-op/stub is fine here).
- Component test (RNTL) covers: an empty starting pool renders zero
  rows and a tier visualization at all-tier-1/0%; a pre-seeded pool
  renders matching rows and correctly-computed tier bars; removing a
  row removes it from the render and updates the tier visualization.

**Handoff:** `program-builder-weekly-plan/task/8-done`

## Task 9: Exercise picker — reuse calibration's list + calibrated-only filter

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
  callback (task 10 wires this into the add-target form).
- Component test (RNTL) covers: with the toggle off, both calibrated
  and uncalibrated exercises render and are selectable; enabling the
  toggle removes an uncalibrated exercise from the rendered list while
  keeping a calibrated one; selecting a rendered exercise invokes
  `onSelect` with that exercise.

**Handoff:** `program-builder-weekly-plan/task/9-done`

## Task 10: Weekly target form — add flow

The add-exercise target form from `spec.md` section 2a steps 2-4:
weekly set target, reps, weight, rest, with calibration pre-fill and
the live tier-preview overlay, wired into task 8's pool.

**Acceptance criteria:**
- Given an `Exercise` (from task 9's picker), the form has fields for
  weekly set target (number), reps (number), weight (lbs, number),
  rest (seconds, number).
- Pre-fill when a `CalibrationResult` exists for the exercise: reps =
  `round(repsCompleted * 0.725)`, weight = `weightUsed`. Rest always
  pre-fills to 90 regardless of calibration status. All fields stay
  editable. Fields are left blank (not zero) when uncalibrated, except
  rest.
- While the target is being adjusted (before Confirm), task 7's
  proposal overlay on task 8's tier visualization shows the delta this
  exercise's current in-progress values would add — layered on the
  pool's current confirmed state, not yet committed to it.
- **Confirm** adds a new `ProgramExerciseTarget` to task 8's pool at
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

**Handoff:** `program-builder-weekly-plan/task/10-done`

## Task 11: Weekly target form — edit flow

Reuses task 10's form to edit an already-confirmed pool entry, per
`spec.md` section 2a's "Edit an already-confirmed exercise's weekly
target."

**Acceptance criteria:**
- Task 8's `onEditRequest` opens task 10's form pre-filled with the
  selected `ProgramExerciseTarget`'s current values (not calibration
  pre-fill — the already-confirmed values take precedence).
- The same live proposal-overlay preview from task 10 applies to edits
  (delta relative to the pool's current confirmed state, which for an
  edit means the pool as it would be with this entry at its new
  value).
- Confirm updates the existing pool entry in place (no duplicate
  entry created); Cancel leaves the pool entry unchanged.
- Component test (RNTL) covers: selecting an existing pool entry opens
  the form pre-filled with its current weekly target/reps/weight/rest;
  confirming a changed value updates that entry in place with no
  duplicate; canceling leaves the original entry untouched.

**Handoff:** `program-builder-weekly-plan/task/11-done`

## Task 12: Warmup selection

The warmup routine picker from `spec.md`'s "Warmup" section, using
task 2's seed data.

**Acceptance criteria:**
- A section/screen renders task 2's six warmup exercises as
  multi-select checkboxes (name + its static `instructions` copy, no
  sets/reps/weight/rest entry).
- Selection state tracks the chosen `WarmupExercise` ids in-memory,
  ready for task 13's save.
- Component test (RNTL) covers: all six warmup exercises render with
  their instructions; toggling one on/off updates the tracked
  selection accordingly.

**Handoff:** `program-builder-weekly-plan/task/12-done`

## Task 13: Save action

Persists the in-progress editor state (tasks 8-12's pool, warmup
selection) via task 1's storage layer. Per this feature's scope note
above: no reconciliation gate, and no `days` field at all in the stored
shape yet.

**Acceptance criteria:**
- A Save action calls `saveProgram` (task 1) with `exercises` = the
  current pool, `warmupExerciseIds` = the current warmup selection, and
  navigates back to `/program`.
- Save is enabled whenever the editor is open (no validation gate in
  this feature — an empty pool is a valid, savable program, matching
  `spec.md`'s empty-state-to-editor flow).
- Component test (RNTL) covers: building a pool and a warmup selection
  then tapping Save persists a `Program` (retrievable via `getProgram`)
  with matching `exercises` and `warmupExerciseIds`.

**Handoff:** `program-builder-weekly-plan/task/13-done`

## Task 14: Program overview screen (`/program`)

Section 1 of `spec.md`, scoped per this feature's note above (pool
listing instead of per-day listing).

**Acceptance criteria:**
- No program saved yet (`getProgram()` resolves `null`): renders an
  empty state with a single "Build your program" action that
  navigates to `/program/edit` with an empty starting pool.
- A program exists: renders task 4's tier visualization computed
  (task 3) from the saved `exercises`, a list of each saved exercise
  (name, weekly set target, reps, weight, rest — same row shape as
  task 8), and the saved warmup selection (names + instructions).
- An "Edit program" action navigates to `/program/edit`, loading the
  saved `Program` as the editor's starting pool/warmup selection
  (tasks 8/12).
- Component test (RNTL) covers: no saved program renders the empty
  state and CTA; a pre-seeded `Program` renders its tier visualization,
  exercise rows, and warmup selection; "Edit program" navigates to
  `/program/edit`.

**Handoff:** `program-builder-weekly-plan/task/14-done`

## Task 15: Home screen — link to Program Builder

Wires `/program` into the app's actual entry point, alongside the
existing Exercise Calibration link, per `spec.md` section 0.

**Acceptance criteria:**
- `src/app/index.tsx` renders a second link/button to `/program`,
  alongside the existing "Start Exercise Calibration" link (both
  present, neither replaces the other).
- Component test (RNTL) covers: both links are present and each
  navigates to its own route when pressed.

**Handoff:** `program-builder-weekly-plan/task/15-done`

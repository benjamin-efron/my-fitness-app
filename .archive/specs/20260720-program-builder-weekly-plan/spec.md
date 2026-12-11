# Spec: Program Builder

Status: **draft** — sixth pass, no open questions remaining. The build
flow is two views (Weekly Plan, then Day Plan) instead of one flat
editor. The calibration gate is open (any exercise can be added; a
filter narrows to calibrated ones). Day Plan's time estimate uses each
exercise's own calibration time when available (converting an
approximate bucket to a seconds-per-rep rate), falling back to a flat
seconds-per-rep estimate only for uncalibrated exercises. The tier
visualization's bars are always scaled 0-to-current-tier's-threshold,
not current-to-next, and every muscle group starts in Tier 1 rather
than a separate unreached state (section 3). Weekly Plan and Day Plan
can independently disagree on an exercise's set count without being
blocked mid-edit, but the program can't be saved until every exercise's
weekly target and day distribution match exactly (section 2a).

## Summary

The Program Builder turns exercises from the database into a standing
weekly program, built in two passes. Calibration isn't a gate on what
can be added — it's a data source: a calibrated exercise gets its reps
and weight pre-filled and contributes to the effort/mental-load
picture in Day Plan; an uncalibrated one can still be added, just
without those signals. A filter in the exercise picker narrows to
calibrated exercises only, for the member who wants to stick to
exercises with known effort/weight.

1. **Weekly Plan** — decide which exercises are in the program and how
   many sets/week each gets, watching the muscle-group tier
   visualization update live as you go. This is where the "am I
   under/over-building a muscle group" question gets answered.
2. **Day Plan** — split those already-confirmed weekly totals across
   however many working days you want to train (e.g. 4 sets of bench
   on Day 1, 2 on Day 3 — splits don't need to be even). Days are
   plain counts, not calendar days — "Day 1/2/3," never Monday/
   Wednesday/Friday, and nothing enforces a specific workout to a
   specific day of the week.

Day Plan deliberately does **not** reuse the tier visualization — a
single day's partial sets aren't themselves meaningfully "in a tier"
(tiers are a weekly construct), and by construction, redistributing
already-confirmed weekly totals across days can't change whether the
program meets its muscle-group goals. Day Plan instead surfaces what
actually varies day to day: total sets, time estimate, and mental-
effort load, described in section 2b.

There is one active program at a time — building replaces whatever
program existed before, not a library of named/saved programs. A
single warmup routine (a small new set of exercises, separate from the
main database) runs before every working day.

This pass deliberately does **not** build the "low/standard/high
effort week" preview described in `CLAUDE.md`'s Program Builder
section — flagged there as a near-future feature. This pass aims for
the member completing every scheduled day every week; that's noted
directly in Non-goals since it's the assumption Day Plan's design
leans on.

Movement patterns, day-level typing (no "leg day" concept), and
supersets are out of scope entirely for this feature — see Non-goals.

## User-facing behavior

### 0. Home screen entry point

The app's home screen gets a second link/button, alongside the
existing Exercise Calibration one, to the Program Builder (`/program`).

### 1. Program overview (`/program`)

- **No program exists yet:** empty state with a single "Build your
  program" call to action that starts the editor (section 2) on Weekly
  Plan, with no exercises yet.
- **A program exists:** shows a read-only summary —
  - the muscle-group tier visualization (section 3) computed across
    the whole program's weekly targets
  - each working day, in order, listing its exercises (name, sets ×
    reps × weight, rest)
  - the warmup routine's selected exercises
  - an "Edit program" action that opens the editor (section 2) on the
    existing program

### 2. Program editor

Two views, freely navigable back and forth once a program is being
built — this isn't a strict one-way wizard; exercises can be added or
re-targeted in Weekly Plan at any time, including after Day Plan
already has days set up. (Whether these are two screens/routes or one
screen with a toggle is left to implementation.)

#### 2a. Weekly Plan

- Shows the muscle-group tier visualization (section 3), computed from
  every exercise currently in the program at its confirmed weekly
  target.
- **Add an exercise:**
  1. Open the exercise picker, reusing the existing calibration list's
     search/filter UI (`ExerciseList` and friends from
     `specs/20260705-exercise-calibration/`), plus one addition: a
     **"calibrated only" filter** toggle (off by default, so the full
     database is browsable) that narrows the list to exercises with a
     saved `CalibrationResult`. Any exercise, calibrated or not, is
     selectable — the calibrated badge from the calibration list
     carries over so it's visible either way.
  2. Pick an exercise, then set its **weekly set target** — a single
     number, total sets/week for that exercise, not yet split across
     days — alongside its **reps**, **weight**, and **rest**, all
     editable at this point too:
     - **Reps** — pre-filled to `round(repsCompleted × 0.725)` from
       the exercise's `CalibrationResult` if it has one (the midpoint
       of the 70-75%-of-max-reps working-target formula from
       `research/02-primitive-candidates.md`); left blank for the
       member to fill in if the exercise isn't calibrated.
     - **Weight** — lbs, pre-filled to the calibration's `weightUsed`
       if calibrated; left blank otherwise.
     - **Rest** — seconds, pre-filled to a flat 90 regardless of
       calibration status.
  3. While adjusting the target, the tier visualization previews the
     effect *before anything is committed*: every muscle group the
     exercise touches (primary and secondary) gets a **dashed/hatched
     extension** on its bar showing what the addition would add,
     layered on top of the bar's current solid fill.
  4. **Confirm** commits the exercise at that weekly target (it starts
     unassigned to any day — see Day Plan). **Cancel** discards the
     proposal; the bars revert to their prior state.
- **Edit an already-confirmed exercise's weekly target** the same way
  — select it, adjust the number (up or down), see the same
  dashed-preview delta, confirm or cancel. The edit itself is never
  blocked, including lowering it below what Day Plan has already
  distributed — see "Reconciling Weekly Plan and Day Plan" below for
  what happens when that creates a mismatch.
- **Remove an exercise** entirely — also removes it from every day it
  was assigned to in Day Plan.
- No day assignment happens in this view.

**Reconciling Weekly Plan and Day Plan.** An exercise's weekly target
(Weekly Plan) and the sum of its sets across days (Day Plan) are edited
independently in either view — neither edit is ever blocked in the
moment. But whenever they disagree for a given exercise (the sum across
days is more *or* less than its weekly target, including a brand new
exercise with a target but nothing distributed yet), that exercise
shows a gentle but noticeable **mismatch indicator**, visible from
either view, and the program's Save action (below) is blocked until
every exercise's target and distribution agree exactly. There's no
automatic reconciliation from the Weekly Plan side — see Non-goals for
why. From the Day Plan side, an exercise with a mismatch has a **"sync
to weekly"** action that overwrites its Weekly Plan target to match
whatever's currently distributed across days, which is the one
reconciliation shortcut this pass provides.

#### 2b. Day Plan

- Choose how many working days to split the week into. Days are
  unnamed and untyped beyond "Day 1," "Day 2," etc. — no calendar
  mapping, no per-day focus (see Non-goals).
- For each exercise confirmed in Weekly Plan, assign it to one or more
  days, freely adding or reducing sets on any day — e.g. 4 sets of
  bench on Day 1, 2 sets on Day 3, uneven splits are expected, not an
  edge case. Nothing here is capped at the weekly target either; the
  member can distribute more than the target (or less) and the edit
  still goes through immediately — see "Reconciling Weekly Plan and Day
  Plan" in section 2a for how a resulting mismatch is surfaced and
  resolved. The UI tracks, per exercise, how its total distributed sets
  compare to its weekly target (e.g. "6 of 6 assigned," "8 of 6
  assigned").
- There's no automatic distribution of a weekly target down into days
  — every assignment is the member placing sets on a day by hand (see
  Non-goals for why).
- **Per-day view**, for a selected day (no tier graph — see Summary
  for why):
  - **Total sets** that day, across all exercises assigned to it.
  - **Breakdown by muscle group** — for each muscle group touched by
    that day's exercises, sets contributed that day, and what fraction
    of that muscle group's *weekly* total (from Weekly Plan) falls on
    this particular day.
  - **Time estimate** — the whole point is that some exercises
    genuinely take longer than others, so a calibrated exercise's
    *own* recorded time is what drives its contribution:
    - **Precise** calibration time is used directly as that exercise's
      per-set time, × that day's sets, plus rest (`restSeconds ×
      sets`).
    - **Approximate** (bucket) calibration time is converted to a
      *seconds-per-rep* rate rather than a flat per-set number —
      proposing `short` = 3s/rep, `moderate` = 4s/rep, `long` = 5s/rep
      — then computed the same way as the uncalibrated case below
      (rate × `reps` × sets), so a bucket estimate scales with how
      many reps the exercise is actually programmed for. (This isn't
      perfectly accurate — a genuinely high-rep set already reflected
      some of that in which bucket it fell into at calibration, so
      multiplying by reps again double-counts that a little — but it's
      a reasonable first approximation, adjustable later if it turns
      out to skew estimates noticeably.)
    An **uncalibrated exercise** has no calibration signal at all, so
    it uses the same seconds-per-rep model at the `moderate` rate: **4
    seconds/rep** (a rough average concentric+eccentric+pause tempo
    for controlled reps in the program's 6-12 rep working range) ×
    `reps` × sets, plus rest the same way. `reps` comes from the
    `ProgramExerciseTarget` (pre-filled from calibration when
    available, user-entered otherwise) — one with no reps value set
    yet falls back to a flat default of **10 reps**. Every exercise
    contributing to the day's total via a fallback path (no precise
    calibration time, or no reps set) is visibly flagged, so the
    member can see which numbers are real and which are estimates.
  - **Effort ("thumbs") breakdown** — a count of that day's exercises
    at each of the 5 calibration effort ratings, so a day stacking too
    many mentally-taxing exercises is visible before it's ever trained,
    not after. Exercises with no calibration (and so no effort rating)
    are counted separately as "no effort data" rather than silently
    excluded or guessed at.

**Saving:** a single save action persists the whole program (Weekly
Plan's exercise/target pool, Day Plan's distribution, warmup selection)
to AsyncStorage and returns to the overview (section 1). Save is
disabled while any exercise has a Weekly Plan/Day Plan mismatch (see
"Reconciling Weekly Plan and Day Plan" in section 2a) — every
exercise's weekly target must exactly equal its distributed total
across days before the program can be saved.

**Warmup:**
- A single warmup routine, used before every working day — not
  configured per-day.
- A fixed small menu of warmup exercises (new, separate from the main
  exercise database — see Data shape) that the user multi-selects from
  via checkboxes. No sets/reps/weight/rest entry for these — each
  warmup exercise carries its own fixed instructions (e.g. "10-15
  reps") as static copy, not a user-editable target.
- Warmup exercises are not calibrated and are not selectable as
  regular program exercises (they live in a separate list — see Data
  shape).

### 3. Muscle-group tier visualization (reusable component)

For each of the 12 muscle groups (`chest`, `upper_back`, `lats`,
`shoulders`, `glutes`, `quads`, `hamstrings`, `biceps`, `triceps`,
`core`, `calves`, `forearms` — matching the values already used in
`data/exercises.json`), the same underlying tier calculation (below)
feeds two view modes, used only in Program Overview and Weekly Plan
(not Day Plan):

- **Summary view (default).** All 12 muscle groups at once, sorted by
  current effective sets descending — the group with the most
  effective sets at the top — with ties broken alphabetically by
  muscle group name for a consistent, stable order. Each is a skinny,
  unlabeled bar (no numbers) whose capacity is the full screen width
  (minus padding), representing **0 up to the current tier's own
  threshold** — not the span between the current tier and the next
  one. Every muscle group starts in Tier 1 (there's no "below Tier 1"
  state — 0 effective sets is just the empty end of Tier 1's own 0-2
  bar). Fill = current effective sets ÷ that capacity, capped at 100%
  (see "Tier calculation" below for why it can hit that cap without
  actually advancing a tier). Color is tier-specific — a distinct
  color per tier 1-5. When a bar crosses into the next tier, it
  recolors for the new tier and its capacity jumps to *that* tier's
  own threshold — so the bar visibly *shrinks* relative to its own
  width at that instant, purely because the scale it's measured
  against just got bigger. The bar's underlying effective-set number
  itself may or may not change at the same instant: it stays exactly
  the same when the two adjacent tiers share a multiplier (Tier 1→2,
  Tier 3→4), and it drops when they don't (Tier 2→3, Tier 4→5) —
  because indirect sets are worth less once the stricter multiplier
  applies, not because any of the group's actual programmed sets
  stopped counting. Direct sets are never discounted at any tier and
  always keep their full value. A bar never resets to empty on a
  tier-up, and — since crossing into a new tier only ever happens by
  clearing the previous tier's own threshold — a bar for Tier 1-4 is
  never shown capped at 100%; only Tier 5 can ever show a full bar.
  Exact colors are deferred to `src/constants/theme.ts` (currently a
  placeholder stub per `CLAUDE.md`).
- **Filtered detail view.** A filter lets the user select one or more
  of the 12 groups. When the selection is narrow enough that numbers
  won't look cramped (exact cutoff left to implementation/testing),
  the same bar style additionally shows the exact numbers: current
  effective sets, and effective sets remaining to the next tier.
- **Proposal overlay (Weekly Plan only).** Both views support an
  optional in-progress proposal: a dashed/hatched extension on top of
  a bar's normal fill, representing sets not yet confirmed (an
  exercise being added or re-targeted in Weekly Plan, section 2a).
  This is purely additive to the rendering — the underlying tier
  calculation only ever runs against confirmed weekly targets; the
  preview delta is computed the same way against a hypothetical
  confirmed state and rendered differently, not a second calculation
  mode.

**Tier calculation.** For a muscle group, let `direct` = sum of
weekly-target sets across every program exercise where the group
appears in that exercise's `primaryMuscles`, and `indirect` = the same
sum where the group appears in `secondaryMuscles`.

1. For each tier T = 1..5, compute `effective(T) = direct + indirect
   × multiplier(T)`, using the multiplier table from
   `research/00-summary.md` §6 — multiplier 1.0 for T = 1-2, 0.75 for
   T = 3-4, 0.5 for T = 5 — against thresholds 2, 4, 6, 8, 12
   respectively.
2. **Current tier** = the tier reached by sequential advancement, not
   an independent per-tier search. Starting at Tier 1, a muscle group
   advances out of its current tier the instant that tier's own
   `effective(T)` — computed using *that tier's own* multiplier, never
   the next tier's — meets or exceeds that tier's own threshold. A
   group keeps advancing, tier by tier, for as long as each tier it
   enters also clears its own threshold; it settles in the first tier
   whose own threshold it does *not* clear (or in Tier 5, the ceiling,
   if it clears every threshold up through Tier 4). There is no
   "stuck" state: clearing a lower tier's threshold always advances a
   group to the next one, regardless of whether that next tier's own
   (typically stricter) multiplier will also clear its own threshold.
3. The number shown (and the bar's fill) is `effective(current
   tier)` — the group's direct/indirect totals recomputed fresh at the
   current tier's own multiplier.
4. Fill fraction = `min(1, effective(current tier) / threshold(current
   tier))`. For Tiers 1-4 this is always strictly under 100%, by
   construction — reaching 100% at tier T is exactly the condition
   that advances a group into tier T+1, so a group is never displayed
   sitting at a capped bar below Tier 5. Only Tier 5 can show a capped
   (100%) bar, since it has no next tier to advance into
   (`research/00-summary.md` §6 explicitly treats "Tier 5+" as not a
   planning target) — a group can also sit partway into Tier 5,
   uncapped, if it hasn't cleared Tier 5's own threshold either.
5. **Sets remaining to the next tier** = `threshold(current tier) −
   effective(current tier)`, using the same numbers rules 3-4 already
   compute — no separate calculation against a different tier's
   multiplier is needed. Always positive for Tiers 1-4 (per rule 4);
   not applicable for Tier 5, which has no next tier.

**Worked examples.** 3 direct + 4 indirect: `effective(1)=7`,
`effective(2)=7`, `effective(3)=6` (exactly clears Tier 3's threshold
of 6, so the group advances into Tier 4), `effective(4)=6` (short of
Tier 4's threshold of 8) — settles at **Tier 4, `effectiveSets=6`,
`fillFraction=6/8=75%`, 2 remaining to Tier 5**. 1 direct + 6 indirect:
`effective(1)=7`, `effective(2)=7` (clears Tier 2's threshold of 4,
advances), `effective(3)=5.5` (short of Tier 3's threshold of 6) —
settles at **Tier 3, `effectiveSets=5.5`, `fillFraction≈91.7%`, 0.5
remaining to Tier 4**. Neither example is ever displayed as a
capped/maxed bar — a capped bar can only ever appear at Tier 5. No
user-selected "which tier am I measuring against" control is needed:
current tier is always a single, self-determined value per muscle
group.

## Data shape

### Program — AsyncStorage

Single key, single value — there is one active program, not a
collection. The Weekly Plan pool (`exercises`) and the Day Plan
distribution (`days`) are separate top-level lists rather than nesting
sets inside days, so an exercise's weekly target is a single
authoritative number that Day Plan distributes against, not something
implicitly re-derived by summing across days:

- Key: `program`
- Value:

```ts
type ProgramExerciseTarget = {
  exerciseId: string;
  weeklySets: number;     // total target sets/week, set in Weekly Plan
  reps: number | null;     // pre-filled from calibration.repsCompleted-derived
                            // target if calibrated, else null until the
                            // member fills it in (Day Plan falls back to
                            // a flat 10 for time estimates while null)
  weight: number | null;   // lbs, pre-filled from calibration.weightUsed
                            // if calibrated, else null; user-editable either way
  restSeconds: number;     // pre-filled to 90, user-editable
};

type ProgramDayExercise = {
  exerciseId: string;
  sets: number; // this day's share of exerciseId's weeklySets. The sum
                // across all days for one exerciseId can differ from
                // its ProgramExerciseTarget.weeklySets mid-edit (over
                // or under) — that's a save-blocking mismatch, not an
                // invalid state, see "Reconciling Weekly Plan and Day
                // Plan" in the Program editor section
};

type ProgramDay = {
  id: string;                       // stable id, for reordering/keying
  exercises: ProgramDayExercise[];  // ordered
};

type Program = {
  exercises: ProgramExerciseTarget[]; // Weekly Plan's pool, one entry per exercise in the program
  days: ProgramDay[];                  // Day Plan's distribution, ordered
  warmupExerciseIds: string[];         // ids into the warmup exercise list below
  updatedAt: string;                   // ISO 8601, set on every save
};
```

The same exercise can't appear twice within one `ProgramDay.exercises`
(assigning it again to a day it's already on edits the existing entry
instead), but naturally appears across multiple days via separate
`ProgramDayExercise` entries, each drawing from the same
`ProgramExerciseTarget.weeklySets` pool.

### Warmup exercises — new static data file

Separate from `data/exercises.json` (not calibrated, not counted
toward muscle-group tiers, shouldn't appear in the calibration flow's
exercise list). New file `data/warmupExercises.json`:

```ts
type WarmupExercise = {
  id: string;
  name: string;
  instructions: string; // e.g. "10-15 reps, ~30 seconds"
};
```

Seed content, taken directly from the ~2 minute warmup menu in
`research/14-warmup.md` Part B:

| id | name | instructions |
|---|---|---|
| `bodyweight_squats` | Bodyweight Squats | 10-15 reps, ~30 seconds |
| `band_pull_aparts` | Band Pull-Aparts | 15 reps, ~20 seconds |
| `arm_circles` | Arm Circles | 10 each direction, ~20 seconds |
| `hip_circles` | Hip Circles / Leg Swings | 10 per side, ~30 seconds |
| `cat_cow` | Cat-Cow | 8-10 reps, ~30 seconds |
| `shoulder_pass_throughs` | Shoulder Pass-Throughs | 10 reps, ~20 seconds |

## Non-goals

- **No movement pattern tracking.** No squat/hinge/lunge/push/pull/
  carry modeling or coverage warnings — muscle groups only, per the
  human's explicit direction this pass.
- **No day typing or targeting.** Days are just an ordered exercise
  list with a number; there's no "leg day" concept, no per-day muscle
  focus, no way to tag a day's intent, and no mapping to a calendar
  day of the week.
- **No supersets.** Exercises within a day are a flat ordered list; no
  pairing/grouping construct.
- **No low/standard/high effort week preview.** The program shows one
  tier picture — where it lands as built. Modeling min/max or core/
  reach set ranges to preview a bad-week vs. good-week outcome is a
  near-future feature, recorded in `CLAUDE.md`'s Program Builder
  section, not this one. This pass assumes the member completes every
  scheduled day every week — Day Plan's per-day time/effort surfacing
  is meant to help them build a program they'll actually finish, not
  to model what happens if they don't.
- **No draft/in-progress save.** The one Save action either commits a
  fully-reconciled `Program` or doesn't run at all — leaving the editor
  with any exercise mismatched loses that in-progress work. Accepted
  for now because the priority is guaranteeing nothing ever reads an
  incomplete/mismatched program as real, not preserving WIP across
  sessions; a separate draft-save mechanism that solves the latter
  without weakening the former is a candidate future feature — see
  `backlog.md`.
- **No automatic distribution of weekly targets down into days.** When
  a weekly target is added or increased in Weekly Plan, the new sets
  don't get auto-placed onto any day — the member always assigns them
  by hand in Day Plan. Deliberately not building smart/even-split
  distribution logic this pass: balancing 12 muscle groups against tier
  progression and per-day mental-effort stacking is a genuinely hard
  problem, and an even split usually isn't even the right answer — it's
  expected to be normal for a member to stack most of a single
  exercise's sets onto one or two days rather than spread them evenly
  across every day it could go on.
- **No goal-driven auto-targeting.** No mapping from the six goals in
  `research/05-goals-and-benchmarks.md` to suggested tiers or exercise
  selection — the human picks exercises and set counts directly; the
  tier visualization is feedback, not a recommender.
- **No multiple/named/saved programs.** One active program; building a
  new one replaces it. No history of past programs.
- **No workout execution.** Running a day against the program
  (tracking actual reps/weight/time performed) is the separate,
  not-yet-built Workout Tracker section.
- **No smarter weight re-suggestion.** `weight` is pre-filled only
  from calibration's `weightUsed`. Once Workout Tracker exists and a
  member has logged actual weights, editing an existing program
  should prefer their last logged weight for an exercise over the
  stale calibration value — that dependency doesn't exist yet, so it's
  out of scope here.
- **No mid-workout custom rest override.** The 90-second default is
  editable at program-build time only.
- **No Android considerations** — iOS only, per project conventions.

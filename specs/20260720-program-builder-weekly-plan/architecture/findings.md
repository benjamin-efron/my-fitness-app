# Architecture findings: 20260720-program-builder-weekly-plan

Evolving record of architectural questions surfaced while building
this feature, re-evaluated after every unit of work. Not a per-task
acceptance record (see `reviewer/` and `readability/` for that) and
not a substitute for `engineering-log.md` (see that skill for the
distinction) — this is where granular signal gets synthesized into a
question worth a deliberate human call. Read at feature-landing time;
not an interrupt during task work.

## Open

Nothing currently open — see `## Resolved` below. The `edit.tsx`
entry that was open through landing is resolved-by-deferral,
2026-08-02 (first entry in `## Resolved`).

## Resolved

### `edit.tsx` is accumulating every Weekly Plan concern as one growing component, and the add/edit flows it now holds side by side are already near-duplicating each other's handlers
**Resolved:** human decision, 2026-08-02, at feature landing.
**Decision:** defer any refactor to a dedicated post-landing cleanup
pass rather than resolving it inside this feature's task loop. Logged
in `specs/20260720-program-builder-weekly-plan/backlog.md`'s new
"`edit.tsx` refactor: `WeeklyPlanEditor` is doing too much, and its
add/edit handlers already near-duplicate each other" entry, which
carries forward this entry's full evidence trail (line-count growth,
the specific duplicated/near-duplicated handler pairs, and the
`Save`-isn't-a-third-instance reasoning below) so the followup pass
doesn't have to re-derive it. Nothing about the code changed to
resolve this — the file is landing exactly as task 15 and the
`keyboard-covers-confirm-button` bugfix left it; this is a deliberate
"land now, revisit later" call, not a fix. Original finding preserved
below for context.

**Surfaced:** task 11 (visible only once task 11's edit flow sits next to
task 10's add flow in the same file).
**Evidence:** `src/app/program/edit.tsx` line count across tags:
`task/8-done` 117 → `task/9-done` 117 (task 9 built `ExercisePicker` as
its own file, no change here) → `task/10-done` 199 → `task/11-review`
241. The `EditorView` discriminated union grew from two variants
(`pool`, `picker`, task 8) to four (`+addForm` task 10, `+editForm` task
11). The add/edit flows are now structurally parallel state machines in
one component: `handleConfirmAdd` (edit.tsx:135-139) and
`handleConfirmEdit` (:146-150) differ only in whether the pool update is
an append or a `.map`-replace; `handleCancelAdd` (:141-144) and
`handleCancelEdit` (:152-155) are byte-for-byte identical — both just
`setProposedWeeklySets(0)` then `setView({ kind: 'pool' })`. This isn't
an oversight either task's own review should have caught: task 10's
handler pair didn't duplicate anything when it was written (task 11's
mirror didn't exist yet), and task 11's reviewer confirmed its new pair
correctly reuses `computeExerciseDelta`/pool semantics — each diff was a
correct, in-scope, self-contained addition on its own. The duplication
is only visible comparing the two tasks' diffs side by side, which no
single task's `reviewer`/`readability` pass does. Task 8's own
judgment-call log entry already settled that later tasks should keep
extending this same file/route rather than splitting it out
(`engineering-log.md`, "Task 8 — coder (judgment-call)"), so `plan.md`'s
remaining Task 12 (warmup selection) and Task 13 (Save action) are both
scheduled to add their own state and handlers to this same component
next.
**Why it matters:** not a problem yet — 241 lines is still readable, and
task 11's reviewer found nothing wrong with it in isolation. But it's on
a clear trajectory: two more tasks are about to add a warmup-selection
sub-flow and a Save action to the same file, on top of an add/edit pair
that's already repeating itself. By task 13, "is this still fine as one
component" stops being a rhetorical question — a shared
confirm/cancel-handler shape (parameterized by add-vs-edit, or a small
extraction of the add/edit flow into its own hook) may be worth doing
before a third and fourth flow pile onto the same pattern, rather than
after. Cheap to watch now; more disruptive to unwind once tasks 12-13
have also built directly on today's shape.

**Checked after task 12 — neutral to this file, but the pattern's
timeline compresses by one task, it doesn't loosen:** `git diff
program-builder-weekly-plan/task/11-done..program-builder-weekly-plan/task/12-review`
touches only `src/components/WarmupSelector.tsx`, its test file,
`plan.md`'s handoff line, and `engineering-log.md` — zero lines in
`src/app/program/edit.tsx`. Task 12 built the warmup picker as a
standalone component, deliberately not wired into edit.tsx yet (the
task's own engineering-log entry: "not yet wired into edit.tsx... Task
13 will need to lift this into edit.tsx's own state"). So task 12
doesn't itself add a fifth `EditorView` variant or a third handler pair
to the file this entry is about — edit.tsx is unchanged at 241 lines
going into task 13. That's a neutral checkpoint, not a resolution: the
wiring work this entry warned about (new state plus a handler for the
warmup sub-flow, sitting next to an add/edit pair that already
duplicates itself) still has to land somewhere — it's just now
concentrated entirely in task 13 (which also has to add Save's own
handler) instead of split across tasks 12 and 13. Still worth watching
whether task 13's diff is the point where the shared-handler-shape
extraction this entry floats becomes worth doing, rather than after.

**Checked after task 13 — the file grew further and picked up a fourth
concern, but the specific trigger the human named (a third
near-identical handler) has not actually appeared; still just the same
two duplicate pairs from task 11, unchanged:** `git diff
program-builder-weekly-plan/task/12-done..program-builder-weekly-plan/task/13-review
-- src/app/program/edit.tsx` and the current file
(`src/app/program/edit.tsx`, 306 lines, up from 248 at `task/12-done`)
were both read in full for this check. Task 13 added: `warmupExerciseIds`
and `initialLoadComplete` state (:80,93), extended the single load
`useEffect` to also seed `warmupExerciseIds` from `getProgram()`
(:98-114, renamed `loadInitialPool`→`loadInitialProgram`), a
`WarmupSelector` wired in with a one-shot remount key
(:249-253), and a new `handleSave` (:186-195).

The two pairs this entry has tracked since task 11 are **byte-for-byte
unchanged** — `handleConfirmAdd` (:164-168) / `handleConfirmEdit`
(:175-179) still differ only in append (`[...previous, target]`) vs.
`.map`-replace; `handleCancelAdd` (:170-173) / `handleCancelEdit`
(:181-184) are still identical two-liners (`setProposedWeeklySets(0);
setView({ kind: 'pool' })`). Task 13's diff doesn't touch either pair.

`handleSave` is not a third member of that family — it doesn't share
their shape at all:
```
async function handleSave() {
  await saveProgram({ exercises: pool, warmupExerciseIds, updatedAt: '' });
  router.replace('/program' as Href);
}
```
No `setProposedWeeklySets` reset, no `setView` transition between
`EditorView` variants — the thing the four existing handlers all do.
It's `async`, it persists to storage, and it navigates *away* from the
editor entirely rather than switching between the editor's own
internal views. It also doesn't re-derive "the pool as it will be" the
way the two pairs do (append vs. replace) — it just reads the `pool`
state variable as it already stands, since the confirm handlers have
already committed whatever's in it. There's no third instance of
in-file pool-mutation logic to compare against the existing two; Save
is a consumer of the pool, not another producer of a variant of it.

So: **the human's literal trigger — three near-identical
methods — has not materialized.** What has happened is the softer,
already-open concern (the component keeps absorbing new, unrelated
responsibilities) getting one increment more concrete: the file's own
doc comment (:57-76) now names four things this one component owns
(render/remove, add flow, edit flow, warmup+save), up from three
before task 13, and line count grew 248→306. That's real signal for
"is one component still the right shape," but it's a different,
broader question than "do we now have 3 duplicate handlers" — it
doesn't sharpen the specific case for a confirm/cancel-shape extraction
the way an actual third add/edit-shaped handler would have.

Worth flagging explicitly: task 13's own reviewer pass
(`engineering-log.md`, "Task 13 — reviewer (architecture)") describes
this as "the trigger condition the finding described... is now
concretely true, not hypothetical." On the evidence above, that
overstates it — it reads as conflating "a fourth concern landed in the
file" (true) with "a third near-identical handler landed" (not true;
checked directly above, and no such handler exists). Recording the
discrepancy here rather than silently adopting the stronger claim,
since the human's own framing was specifically about handler
near-duplication as the trigger, not file growth in general — and
distinguishing the two is exactly the point of tracking this
separately from what a single task's own reviewer sees. Still open:
still just two duplicate pairs, unchanged since task 11, plus one
structurally distinct new handler and some new wiring state. Nothing
here compels a refactor now; also nothing here resolves the underlying
"one component doing four things" question either. That's the human's
call to make at landing, per their own stated plan, with this as the
concrete state to make it from.

**Also checked — `WarmupSelector`'s missing initial-selection-seed
prop is not a new fork risk, on the strength of an already-shipped
precedent in this same feature:** `WarmupSelector` (`src/components/WarmupSelector.tsx`)
takes only an optional `onSelectionChange` callback — no prop to seed a
starting selection, which task 14 will need once it loads a saved
program's `warmupExerciseIds` back into the editor. This looked at
first glance like the same "looked like a one-off, might turn out to be
a fork" shape this doc watches for. It isn't, on inspection: this
feature already has a directly comparable precedent that resolved the
identical gap by extension, not by forking a second component —
`WeeklyTargetForm` shipped in task 10 with no edit-time seed prop, and
task 11 added `initialTarget` to the same component when the edit flow
needed one (`engineering-log.md`, "Task 11"), rather than building a
second form for editing. Nothing about `WarmupSelector`'s current API
forecloses the same move; an `initialSelectedIds`-shaped prop is a
straightforward addition. Not opening a standing entry for this — there
is no evidence yet of anyone forking the selection logic, and the one
precedent that exists in this feature went the extend-not-fork way.
Recording it here only so whoever picks up task 14 sees the precedent
already lined up, rather than re-deriving it.

**Correction, caught during the task-15/final consolidation pass: this
premise is now stale — the gap was already closed, one task earlier
than predicted.** This note (written after task 12, per task 12's own
reviewer log entry, "Task 14's edit flow... will need a follow-up
change here") anticipated task 14 adding the seed prop. It was actually
task 13, not task 14, that added it: `WarmupSelector`
(`src/components/WarmupSelector.tsx:10,25,27`) now takes an optional
`initialSelectedIds?: string[]` prop, seeding its internal
`selectedIds` state via `useState(() => new Set(initialSelectedIds))`
— confirmed directly in the current file, and matching
`engineering-log.md`'s "Task 13 — coder (convention)" entry, which
explains task 13 needed it immediately to re-seed the selector once
`edit.tsx`'s async `getProgram()` load resolves (a remount-key pattern,
same entry). So the extend-not-fork precedent this note flagged did
happen, exactly as predicted — just attributed to the wrong task
number here. Leaving the original paragraph above unedited (per this
doc's own convention of not silently rewriting a superseded
observation) and recording the correction here instead, so a reader
hitting "task 14 will need" doesn't go looking for it in task 14's diff
and come up empty.

**Checked after task 14 — deferred to the human's stated self-review
phase, per their own explicit call; not re-litigating the trigger
question again:** `git diff
program-builder-weekly-plan/task/13-done..program-builder-weekly-plan/task/14-review
-- src/app/program/edit.tsx` touches exactly one line —
`router.replace('/program' as Href)` → `router.replace('/program')`,
plus the now-dead `import type { Href }` removed, both a mechanical
cleanup once `/program`'s route file existed (task 13's own coder log
already flagged this as a stopgap to drop). No add/edit handler, no
`EditorView` variant, no new state — the four handlers this entry has
tracked since task 11 are untouched again. The human has already said
this waits for a full feature self-review once tasks 14-15 are both
done; task 14 doesn't change that picture or add anything to weigh —
recording the checkpoint only so the next pass doesn't have to re-read
the whole diff to confirm nothing moved. One task (15, a home-screen
link) remains before that self-review phase is reached.

**Checked after task 15 (final task in `plan.md` — feature is now
code-complete) — still open, still untouched, self-review phase is now
reached:** `git diff
program-builder-weekly-plan/task/14-done..program-builder-weekly-plan/task/15-review
-- src/app/program/edit.tsx` is empty — task 15 touches only
`src/app/index.tsx` (a second `Link` plus a `gap: 16` style tweak),
`src/app/index.test.tsx`, and `plan.md`'s own handoff line. Nothing in
`edit.tsx` changed since the task-13 checkpoint above; the four
handlers this entry has tracked since task 11
(`handleConfirmAdd`/`handleConfirmEdit`/`handleCancelAdd`/`handleCancelEdit`)
and the file's four-concern doc comment are exactly as task 13 left
them. **Status, stated plainly since this is the last task before
landing: this entry is OPEN, not resolved, and deliberately left that
way — the human's own call (recorded above, after task 11) is to defer
any refactor decision to a full feature self-review now that all 15
tasks are done, not to resolve it inside the task loop. Nothing in this
pass changes that; this checkpoint exists only to confirm the deferral
is current and intentional, not stale from having gone unchecked. This
is the concrete state (306-line `edit.tsx`, two duplicate handler
pairs unchanged since task 11, four concerns owned by one component per
its own doc comment) the human's self-review should start from.**

**Checked after `bugfix/keyboard-covers-confirm-button` (first QA-loop
fix, landing after all 15 tasks) — untouched, as expected, and for a
documented reason:** `git diff
program-builder-weekly-plan/task/15-done..program-builder-weekly-plan/bugfix/keyboard-covers-confirm-button-review
--stat` touches exactly three files —
`src/components/WeeklyTargetForm.tsx`, its test file, and `BACKLOG.md`
— `src/app/program/edit.tsx` does not appear. This isn't an accident of
scope the bugfix happened not to reach: the diagnosis doc's own "Human
decision on fix scope" section
(`specs/20260720-program-builder-weekly-plan/diagnosis/keyboard-covers-confirm-button.md`)
explicitly rules out touching `edit.tsx`'s layout for this fix, deferring
it to the same design pass this entry's self-review is already waiting
on. So the two deferrals are now aligned on the same future checkpoint
rather than in tension: `edit.tsx`'s layout (this entry) and its
keyboard-avoidance gap (the diagnosis doc's deferred half) both wait for
one human design pass, not two independent ones. Nothing here changes
this entry's OPEN status or the concrete state the task-15 checkpoint
above described.

**Also checked — `resolveTargets` duplicated verbatim into `index.tsx`
(task 14), flagged non-blocking by the reviewer; not opening a
standing entry for it, distinct reasoning from the `TierBar` precedent
this doc already tracked:** `src/app/program/index.tsx`'s
`resolveTargets`/`ResolvedTarget` (new, this task) is a byte-for-byte
copy of `src/app/program/edit.tsx:32-51`'s pre-existing pair (pairs a
`ProgramExerciseTarget[]` pool against an `exercisesById` map, dropping
unresolved ids) — confirmed by direct comparison of both files. This
looks at first glance like the same "duplicated once, worth watching
for a third call site" shape that `TierBar` was extracted for at task
6, but the two situations differ in the one fact that actually mattered
there: task 6's extraction was driven by a *known, plan.md-scheduled*
task 7 that had to layer new behavior (the hatch overlay) onto both
existing duplicates, so leaving them unmerged meant writing and testing
that behavior twice against copies already free to drift. Nothing
comparable is scheduled here — this feature's only remaining task
(15, a home-screen link) doesn't touch either `resolveTargets` copy,
and the only plausible third call site (a future Day Plan screen
resolving its own per-day exercises against the database) belongs to a
feature that doesn't have a spec or plan yet, per `plan.md`'s own
scope note. A speculative future feature isn't the same evidentiary
weight as a named, already-scheduled task, so per this doc's own
"can't tie to a concrete decision or pattern with actual evidence"
scope limit, this doesn't clear the bar for an open entry. The
duplication is also small (12 lines incl. its doc comment), pure, and
currently identical at both sites — cheap to extract later if Day Plan
does turn out to need the same shape, and cheap to leave alone until
then. Recording this here so a future pass doesn't have to re-derive
why this one was treated differently from `TierBar`'s.

**Final word, feature now code-complete (task 15 landed):** confirmed
task 15 — the only task after this note was written — is a home-screen
link only (`src/app/index.tsx`); its diff doesn't touch `index.tsx`'s
(the program overview route) `resolveTargets` or `edit.tsx`'s pre-
existing copy, and no task remains in this feature's `plan.md` to touch
either. This was never opened as a standing entry and nothing in task
15 changes that call — the two copies remain small, pure, and identical
at both sites, with the only plausible third call site still belonging
to the not-yet-specced Day Plan feature. Closing this out as a
permanent non-finding for this feature; if Day Plan's own plan later
adds a third `resolveTargets`-shaped call site, that's a fresh
architectural question for Day Plan's own `findings.md` to raise, not a
reopening of this one.

**Also checked — `bugfix/keyboard-covers-confirm-button`'s new
`InputAccessoryView` + `Keyboard.dismiss()` "Done" toolbar pattern is
colocated in `WeeklyTargetForm.tsx`, not extracted; not opening a
standing entry, since the bugfix itself already left the right-sized
breadcrumb for reuse:** the toolbar (`src/components/WeeklyTargetForm.tsx:46-49`
computes the shared `nativeID`, `:167-173` renders the
`InputAccessoryView`, `:236-247` holds its styles)
is built inline — a per-instance `nativeID` (`weekly-target-form-done-${exercise.id}`),
the `InputAccessoryView` JSX, and its styles all live in this one
component, with no shared hook/component pulled out. On its own that
would fit this doc's watch-for-precedent pattern (`TierBar`'s task-6
extraction, the `resolveTargets` note directly above), but the two
things that usually turn a single instance into an architecture
question — a second call site already landing, or a placeholder being
extended past its intended scope — aren't present here. There is
exactly one call site today, and the coder didn't invent a
placeholder for future callers to build onto: `BACKLOG.md`'s
calibration-keyboard entry (and the `engineering-log.md` "Task
bugfix/keyboard-covers-confirm-button — coder" entry) was updated in
this same bugfix to explicitly point whoever picks up that deferred
item at reusing this exact pattern, rather than leaving reuse
undiscoverable. That is the correctly-sized response for a
single-call-site UI mechanism under this repo's own stated
"avoid over-abstracting... keep data flow simple and co-located until
patterns emerge naturally" convention (`CLAUDE.md`) — extracting a
shared component now, before a second caller exists to prove out the
right shape, would be the premature-abstraction failure mode, not the
accretion-by-neglect one this doc watches for. If the deferred
calibration-screen fix (or a future Day Plan form) does become a
second real call site and copies this pattern by hand rather than
sharing it, that's the point at which a real extraction question would
open — nothing here yet.

### Tier-crossing proposal hatch always fills to 100%, with no signal for how far past the boundary the hypothetical actually lands — right where Task 10's live per-edit preview needs that legibility most
**Resolved:** human decision, 2026-07-28. **Decision:** leave the
fill-to-100% behavior as-is for this pass — deliberately not deciding
between the two options this entry raised (color-only signal vs. added
precision) from first principles. Per the human, only using Task 10's
live add-flow for real will reveal whether finer-grained feedback is
actually needed; deciding now, without that signal, risks building
precision nothing ends up wanting. Logged in
`specs/20260720-program-builder-weekly-plan/backlog.md`'s new
"Tier-crossing proposal hatch may need a way to show how far past the
boundary a delta lands" entry, to revisit after Task 10 is used in the
running app, not before. Task 10's acceptance criteria should not add
any crossing-case precision requirement beyond what `TierBar` already
provides. Original finding preserved below for context.
**Surfaced:** task 7 (coder's judgment-call log entry, treated as
non-blocking by the reviewer — see `reviewer/task-7.md` note 1).
**Evidence:** `src/components/TierBar.tsx:24-42` (`computeProposedExtension`):
for a crossing delta, `fraction = 1 - tier.fillFraction` unconditionally —
the hatch always completes the confirmed bar to exactly 100% in the
destination tier's color, regardless of whether the hypothetical
`effective` value barely clears the old tier's threshold or blows well
past the *destination* tier's own threshold too (in which case
`hypothetical.currentTier` would itself be a further tier and the color
would already differ — so the identical-100%-fill case specifically
means "two different deltas that land in the *same* destination tier,
one just past the boundary and one deep into it, render pixel-identical").
`computeTierProgress`'s hypothetical `fillFraction` is measured against
the destination tier's own (larger) threshold, a different scale than the
confirmed bar's capacity (its own current tier's threshold), so there's no
spec-given way to combine the two into one scale-correct width — the
coder's choice not to invent cross-scale math is reasonable and correctly
scoped to task 7's own acceptance criteria (`plan.md` lines 264-290 and
the 2026-07-28 human hatch-color decision specify only *color*, never
crossing-case *width*). Logged transparently: engineering-log.md "Task 7
— coder (judgment-call)".

The reason this crosses from "contained implementation detail" to "worth
flagging before the next task" is which task consumes this component
next: `plan.md`'s Task 10 (`Weekly target form — add flow`, lines
352-383) is the screen that actually drives `TierBar`'s proposal overlay
live, per-keystroke, "while the target is being adjusted (before
Confirm)" — not Task 8, which only renders task 4's summary view with no
proposal overlay at all (add/edit flow is explicitly deferred to tasks
9-11). Task 10's whole point, per `spec.md` lines 28-31, is answering "am
I under/over-building a muscle group" as the member adjusts a target
live. A member dragging a set-count up past a tier boundary will see the
hatch jump straight to a full bar and stay pixel-identical for every
further increase until the *next* boundary — losing exactly the granular
feedback (how much more would push this further) that the non-crossing
case's proportional fill already provides. `plan.md`'s Task 10 acceptance
criteria (lines 367-370, 375-381) don't currently specify anything about
crossing-case precision, so unless this is decided before Task 10 is
coded, its coder will most likely just inherit Task 7's "fill to 100%"
behavior by default — the same "quietly becomes precedent" shape as the
hatch-color question that was escalated before Task 7, just one task
later in the chain.
**Why it matters:** this doesn't block Task 7, which shipped correct and
in-scope. But it's a live, product-relevant fork, not idle speculation:
either (a) "fills to 100%" is fine because the color change alone
already answers "did this cross a tier" and finer granularity isn't part
of what the live preview promises, or (b) the live-adjustment screen
specifically needs more than a binary crossed/not-crossed signal (e.g. a
numeric readout, a second visual cue, or accepting the cross-scale math
task 7's coder declined to invent) to actually deliver on "am I
over/under-building" as a member fine-tunes a value in real time. Both
are defensible; nothing in `spec.md` or `plan.md` picks between them yet.
Cheap to decide now, before Task 10's coder and RNTL tests get written
against whichever behavior `TierBar` already happens to produce —
expensive if it turns out the live-preview screen needed more precision
after Task 10 has already shipped and been reviewed against silence on
the question.

**Still accurately scoped after task 8:** checked `git diff
program-builder-weekly-plan/task/7-done..program-builder-weekly-plan/task/8-review`
— task 8 (`src/app/program/edit.tsx`) renders `MuscleGroupTierSummary`
with only a `tiers` prop; no `proposedExtension`/proposal-overlay wiring
appears anywhere in the diff (confirmed by grep — task 8 doesn't
reference `TierBar` or `proposedExtension` at all). This is exactly
"renders task 4's summary view with no proposal overlay," as this entry
already assumed. (Superseded by the resolution above — recorded here
only as the evidence trail for why this finding was still live going
into task 9.)

**Reconfirmed after task 10 — the actual live-preview consumer this
entry was about:** checked `git diff
program-builder-weekly-plan/task/9-done..program-builder-weekly-plan/task/10-review`.
`src/components/TierBar.tsx` and `src/components/MuscleGroupTierSummary.tsx`
have zero diff in this range — task 10 didn't touch the hatch-width
behavior at all. Task 10's new `computeExerciseDelta`
(`src/data/muscleGroupTiers.ts:38-67`) returns a plain per-group
`{direct, indirect}` delta, and `edit.tsx` passes it straight through to
`MuscleGroupTierSummary`'s existing `proposedDeltas` prop
(`src/app/program/edit.tsx:89-92`) — pure consumption of the
already-decided contract, no new crossing-case precision added or
needed. This is the "only using Task 10's live add-flow for real will
reveal whether finer-grained feedback is actually needed" moment the
2026-07-28 decision was waiting on, but it's about *using* the shipped
add flow in the running app (per `backlog.md`'s entry, "revisit after
using task 10's add flow for real"), not about task 10's own code —
landing and reviewer-approving task 10 doesn't by itself constitute
that usage. Still nothing to act on architecturally; flagging only so
the record shows this was checked, not assumed, once task 10 became
the concrete consumer the original entry was written about.

**Checked again after task 11 — a second, arguably stronger consumer,
still not the trigger the human's decision named:** `git diff
program-builder-weekly-plan/task/10-done..program-builder-weekly-plan/task/11-review`
confirms zero diff in `TierBar.tsx`, `MuscleGroupTierSummary.tsx`, and
`muscleGroupTiers.ts` — task 11 wires the edit flow's
`computeExerciseDelta` result through the same unmodified
`proposedDeltas` contract (`edit.tsx:108-115`), reusing rather than
touching the hatch-width behavior, same as task 10. The human's stated
trigger for revisiting this was "using [the live preview] in the
running app," not landing more code against it — task 11 is still code,
not usage, so this doesn't retroactively trigger the revisit on its
own. That said, task 11 does sharpen the argument for *why* it's worth
revisiting once usage happens: the add flow (task 10) starts every
proposal from a bare exercise at 0 sets, so a member typically crosses
at most one boundary once per add. The edit flow (task 11) starts from
an *already-confirmed*, potentially large `weeklySets` value and, per
its own acceptance criteria, is expected to support "adjust the number
up or down" repeatedly before Confirm — exactly the scenario the
original finding worried about (`spec.md`'s "nudging a value" framing),
now concretely wired up rather than hypothetical. A member re-editing a
large weekly target will likely cross the same boundary back and forth
several times in one editing session, each time seeing the identical
"filled to 100%" hatch regardless of how far past the boundary the
in-progress value lands — the exact loss of granularity this entry
flagged, now hit more often per session than the add flow's typical
single crossing. Not reopening this entry: the human's own criterion
(real usage, not more shipped code) still hasn't been met, and
overriding a considered "wait and see" decision on the strength of a
second code-level observation would be exactly the kind of
first-principles second-guessing the human asked not to do. Recording
this only so that when real-app usage does prompt a revisit, both the
add flow's and — now more pointedly — the edit flow's repeated-crossing
case are already in view, rather than requiring a fresh investigation
at that point.

### `TierBar`'s hatch-stroke color defaults to the *current* tier's color, and neither `spec.md` nor Task 7's acceptance criteria say which tier's color a tier-crossing proposal should use
**Resolved:** human decision, 2026-07-28 (see `BACKLOG.md`'s new
"architecture findings shouldn't always block work" entry for the
broader process point this also fed into). **Decision:** if a proposed
delta crosses the group into a higher tier, the hatch renders in the
*destination* tier's color; otherwise it renders in the current tier's
color (task 6's existing default, unchanged for the no-crossing case).
`plan.md`'s Task 7 acceptance criteria now state this explicitly,
including a dedicated RNTL test case for the crossing scenario — Task
7's coder no longer has to infer or silently default this.
**Confirmed implemented as decided (task 7):** `git diff
program-builder-weekly-plan/task/6-done..program-builder-weekly-plan/task/7-review`
— `src/components/TierBar.tsx:24-42`'s `computeProposedExtension`
returns `colorTier: crossesTier ? hypothetical.currentTier :
tier.currentTier`, i.e. the destination tier's color on crossing and
the current tier's color otherwise, exactly per the decision.
`TierBar.test.tsx` has a dedicated case for each branch ("hatches in
the current tier color when the proposed delta does not cross a tier
boundary" / "...destination tier color when the proposed delta crosses
a tier boundary"), both asserting `line.props.stroke` against
`tierColors[2]`/`tierColors[3]` respectively — not just attempted, both
paths are implemented and independently tested. Original finding
preserved below for context.
**Surfaced:** task 6 (reviewer's non-blocking note,
`specs/20260720-program-builder-weekly-plan/reviewer/task-6.md`, note 1).

**Evidence:** `src/components/TierBar.tsx:52` renders the hatch
pattern's stroke as `tierColors[tier.currentTier]` — the bar's
*current* tier color, not anything derived from what the proposed
delta would push the group toward. That was a reasonable default when
written: `proposedExtension` is documented as "unused by any caller
yet" (`TierBar.tsx:16`), so there was no real tier-crossing case to
decide against at task 6. Task 7 (`plan.md` lines 264-290) is the task
that wires a live proposed delta through for the first time, and its
acceptance criteria require only that the extension render "layered on
top of the bar's current solid fill" and be tested as "a distinct
dashed/hatched extension" — nothing about which tier's color it should
use if the delta crosses a tier boundary. `spec.md`'s own "Proposal
overlay" bullet (section 3, lines 274-282) is equally silent on color,
describing the overlay only as additive rendering "computed the same
way against a hypothetical confirmed state."

This is a live, expected case, not an edge case: `spec.md` section 3
describes tier-crossing as central to what this visualization
communicates ("When a bar crosses into the next tier, it recolors for
the new tier..." — lines 253-254), and the entire point of the Weekly
Plan live preview is "watching the muscle-group tier visualization
update live as you go... This is where the 'am I under/over-building a
muscle group' question gets answered" (`spec.md` lines 30-31). A
proposal that pushes a group across a tier threshold is exactly the
case a member most wants legible feedback on.

**Why it matters:** two readings are both defensible and render
differently for the same input — hatch in the bar's *current* tier
color (what `TierBar` already defaults to, reading as "more of the
same tier"), or hatch in the color the group would move *into*
(reading as "this pushes you up a tier"), arguably closer to the
preview's actual purpose. Nothing in `spec.md` or `plan.md` picks
between them, so Task 7's coder will have to pick one — most likely by
inheriting task 6's existing default silently, since that's the path
of least resistance and nothing flags it as a decision at all. This is
the same evidentiary shape as the tier-progression-model incident this
feature already paid for once (see `Resolved` below): an
implementation detail quietly encoding one interpretation of
underspecified intent, which no reviewer or architecture check is
positioned to catch on its own because both verify code against spec,
not spec against intent — and here `spec.md` itself doesn't address
the question either. The difference this time is timing: this is
surfaced *before* task 7 is coded, escalating the reviewer's
already-flagged non-blocking note to a decision worth the human making
explicitly ahead of task 7, rather than one that defaults silently the
way the tier model's did. Not severe enough to warrant stopping the
loop — task 6 shipped correct and in-scope, and either color choice is
a small, contained fix if picked wrong — but cheap to decide now,
before task 7's implementation and RNTL tests are written against
whichever color `TierBar` happens to already produce.

### `spec.md`'s remaining formula citations to a nonexistent `research/` directory — same failure shape as the tier-model incident, and Task 9 hasn't been coded yet
**Resolved:** 2026-07-28 — the directory isn't missing, it's just
outside this repo: `research/` lives one level above this project's
root (a sibling of `my-fitness-app/`), which is why `git log --all`
against *this* repo never found it. `CLAUDE.md` now documents that
location under a new "Research" section, so future citation checks
know where to look instead of concluding the source doesn't exist.
While resolving this, double-checked the specific still-open citation
this entry flagged as the next at-risk instance — Task 9's
`round(repsCompleted × 0.725)` reps pre-fill, cited as "the midpoint of
the 70-75%-of-max-reps working-target formula from
`research/02-primitive-candidates.md`": that file's line 76 gives
"approximately 72.5% of 1RM" and its surrounding prose gives the same
70-75% range `spec.md` cites, and line 162 states the working target
directly as "~70-75% of max reps." `spec.md`'s transcription checks out
against its source — 0.725 is a correct midpoint, not a
mistranscription — so Task 9 doesn't need the pre-task human check this
entry originally called for. Original finding preserved below for
context.

**Surfaced:** `chore/correct-tier-progression-model` (in light of task 3
and the tier-model incident it corrected).
**Evidence:** The tier-progression incident this chore fixes (see
`Resolved` below and `LOOP-DESIGN-NOTES.md` §3) turned out to have a
compounding, independently-checkable cause: `spec.md` section 3 cites
`research/00-summary.md` §6 three times (lines 291, 315, and formerly
in the now-rewritten worked-example paragraph) as the authoritative
source for the exact multiplier table and worked example that turned
out to encode the wrong model — but no `research/` directory has ever
existed in this repo (`ls research` → no such file or directory; `git
log --all --diff-filter=A --name-only | grep '^research/'` → no hits).
Nothing has ever been able to check `spec.md`'s transcription against
what it claims to faithfully reproduce.

That citation pattern isn't unique to the tier calculation. `spec.md`
line 112 makes the same kind of claim for a different, not-yet-built
formula: Task 9's reps pre-fill, `round(repsCompleted × 0.725)`,
described as "the midpoint of the 70-75%-of-max-reps working-target
formula from `research/02-primitive-candidates.md`" — a citation to a
document that is equally absent from the repo. Task 9 hasn't been
coded or reviewed yet (plan.md's task order has it after tasks 4-8),
so unlike the tier model, this hasn't yet gone through a full
coder/reviewer/architecture pass against a possibly-mistranscribed
number — there's still a window to catch it before, not after,
landing. (`research/05-goals-and-benchmarks.md`, cited in Non-goals,
and `research/14-warmup.md`, whose content was copied verbatim as
literal seed data rather than a derived formula — already implemented
in task 2 without incident — are lower-risk instances of the same gap
and not flagged as separately actionable here.)

**Why it matters:** the tier-model incident cost three rounds of human
reconciliation to catch **after** a full, correctly-executed
coder/reviewer/architecture pass had already approved code that
faithfully implemented what turned out to be the wrong intent — not a
coding error, a spec-vs-intent gap that no in-loop check (reviewer,
architecture, readability) is positioned to catch, because all three
verify code against `spec.md`, not `spec.md` against what the human
actually meant (`LOOP-DESIGN-NOTES.md` §3, and the human's own
assessment there: "mitigatable but not avoidable"). `BACKLOG.md`'s new
entry proposes a general process fix (a dedicated formulas section,
checked at Stage 1) but doesn't tie it to a specific not-yet-landed
task in this feature. This entry does: Task 9's `0.725` multiplier is
the one remaining formula in this feature's own remaining task list
with the identical evidentiary shape (a numeric constant, presented as
derived, citing an uncheckable source) that already produced one
costly late catch. Flagging this now, not at feature-landing, since
by landing time Task 9 will already be built either way — a
pre-Task-9 human double-check of whether `0.725` (and "left blank if
uncalibrated") is actually the intended rule, mirroring what already
had to happen for the tier multipliers, is cheap now and expensive
after the fact.

### Task 6 ("dashed/hatched" proposal overlay) had two compounding prerequisites unresolved before it was coded: no chosen rendering technique, and the bar markup it must apply that technique to was duplicated across two components
**Surfaced:** task 4 (rendering-technique gap). **Extended:** task 5
(the markup the technique must be applied to duplicated a second
time). **Resolved:** task 6.

**How task 6 resolves it:** `git diff
program-builder-weekly-plan/task/5-done..program-builder-weekly-plan/task/6-review`
confirms both prerequisites this entry raised are actually gone, not
just deferred. Rendering technique: `react-native-svg` was added as a
real dependency (`package.json`) and `src/components/TierBar.tsx:49-56`
uses its `Pattern`/`Line`/`Rect` primitives to render a genuine
repeating diagonal-line hatch fill — `TierBar.test.tsx` proves this
renders under `jest-expo` by querying for a real `Pattern` node via
`screen.UNSAFE_queryAllByType(Pattern)`, not a mock (reviewer's
task-6 review independently confirmed no `react-native-svg` mock
exists in the repo). Duplication: `MuscleGroupTierSummary.tsx` and
`MuscleGroupTierDetail.tsx` both dropped their inline track/fill
JSX/styles and now render the shared `TierBar` (`tier`, `testIDPrefix`,
optional `proposedExtension`) instead — confirmed by the diff stat
(both files shrank, 26 and 27 lines removed respectively) and by the
reviewer's independent check that both files' own test suites
(`MuscleGroupTierSummary.test.tsx`/`MuscleGroupTierDetail.test.tsx`)
have an empty diff, meaning the extraction preserved each call site's
existing `testID` scheme (`tier-bar-`/`tier-fill-` vs.
`detail-bar-`/`detail-fill-`) via the new `testIDPrefix` prop rather
than silently changing behavior. The previously-noted drift between
the two implementations (independently duplicated markup, diverging
`testID` prefixes) is gone because there's only one implementation
left. `TierBar`'s `proposedExtension` prop is wired into rendering but
genuinely unused by any caller yet, exactly as task 6 scoped it — Task
7 is next to wire it up for real. No further action needed on this
entry; see the new `Open` entry above for a distinct question task 6's
implementation raised in the process (the hatch's tier-color choice).

### `computeMuscleGroupTiers`'s exported surface didn't give task 5 what it needs for "remaining to next tier," risking a duplicated tier-math table
**Surfaced:** task 3. **Resolved:** `chore/correct-tier-progression-model`.

**Original evidence:** `src/data/muscleGroupTiers.ts` computed tier math
through three module-private pieces — `TIER_THRESHOLD`,
`INDIRECT_MULTIPLIER`, and `effectiveSetsAt(direct, indirect, tier)` —
none exported. Under the original (Model A) tier-progression rule, a
useful "remaining to next tier" number for task 5 required computing
`threshold(nextTier) - effective(nextTier)` under `nextTier`'s own
multiplier — private math task 3 didn't expose — because
`threshold(currentTier) - effectiveSets` could be negative/meaningless
for a group "stuck" and capped at `fillFraction=1` under Model A.

**How this chore resolves it:** correcting the tier-progression model
to sequential advancement (Model B — see below) changes what "remaining
to next tier" needs as an input. Per rule 4 of the corrected `spec.md`
section 3 (and this chore doc's own "Explicitly out of scope" note),
Model B guarantees `effective(currentTier) < threshold(currentTier)`
for every tier 1-4 by construction — a group is never displayed capped
below tier 5. That means `remainingToNextTier = threshold(currentTier)
− effectiveSets` is now always correct and always non-negative, using
only `threshold` and `effectiveSets` — both already public fields on
`MuscleGroupTier` since task 3. Task 5 no longer needs `TIER_THRESHOLD`,
`INDIRECT_MULTIPLIER`, or `effectiveSetsAt` exposed at all; the
duplicated-tier-math risk this finding raised is structurally
eliminated by the model correction itself, not worked around. Confirmed
in this chore's diff: `remainingToNextTier` does not appear in any
`.ts`/`.tsx` file (per the reviewer's explicit out-of-scope check in
`specs/20260720-program-builder-weekly-plan/reviewer/chore-correct-tier-progression-model.md`),
and `plan.md`'s Task 5 section was updated to state the trivial formula
directly, leaving only the field-vs-inline-computation choice open for
Task 5's own coder invocation. No further action needed from this
feature.

### The tier-progression model Task 3 implemented and got reviewed was a faithful implementation of an incorrect spec — caught after a full coder/reviewer/architecture pass, not during it
**Surfaced:** discovered during design work for the (superseded)
`chore/tier-remaining-and-readability-task-3`. **Resolved (code):**
`chore/correct-tier-progression-model`.

**What happened:** `spec.md` section 3 originally specified "current
tier = the highest T, checked independently per tier, where
`effective(T) >= threshold(T)`" (Model A) — which Task 3 implemented
correctly and which passed `reviewer` (including the reviewer
independently brute-forcing the tier-selection logic), `architecture`,
and `readability` without any of them flagging a problem, because there
wasn't one relative to what `spec.md` said. Only in a later design
conversation did it surface that this wasn't what the human had
actually meant the whole time — their real intent was sequential
advancement (Model B: a group advances the instant *that tier's own*
check clears, never gated on the next tier's stricter math, never
"stuck"). The two models produce different tiers and different
displayed percentages on `spec.md`'s own worked examples (3 direct + 4
indirect: tier 3 at 100% under Model A, tier 4 at 75% under Model B).
Full detail in `LOOP-DESIGN-NOTES.md` §3 and
`specs/20260720-program-builder-weekly-plan/driver/chore-correct-tier-progression-model.md`.

**Why this is in `findings.md` at all, despite being a spec bug rather
than a code or architecture defect:** none of the three review passes
that touched Task 3 were the wrong tool for the job — each did exactly
what it's scoped to do (code-vs-spec conformance, cross-task
consistency, local readability). The gap is structural: nothing in the
loop, this agent included, checks `spec.md` itself against the human's
intent — only ever code against `spec.md`. That's a real, load-bearing
fact about this feature's — and this loop's — current verification
coverage, worth the human having explicitly in view at landing, not
just implicitly true. The fix actually shipped
(`chore/correct-tier-progression-model`) is architecturally sound —
reviewed clean, confirmed by hand-traced worked examples, no other file
in the repo depended on the old model (nothing downstream of task 3 was
built yet) — so there's no residual code-level risk to track here. What
carries forward is the pattern, not the bug: see the `Open` entry above
for the concrete place in this feature's own remaining work
(`Task 9`) where the same failure shape could recur before the loop
has any better defense against it than "the human happens to notice
during a later conversation."

### Full `Program` shape (incl. unused `days`/`ProgramDay`/`ProgramDayExercise`) committed to storage before Day Plan's own design exists
**Surfaced:** task 1. **Resolved:** `chore/defer-program-day-shape`.

**Original evidence:** `src/data/programStorage.ts` persisted
`ProgramDayExercise`, `ProgramDay`, and `Program.days` verbatim from
`spec.md`'s "Data shape" section, even though this feature never wrote
anything into `days` (`task/12-done`'s save action always wrote `days:
[]`). Deliberate at the time, per `plan.md` Task 1's note and the
task-1 engineering-log entry.

**Original concern:** this fixed Day Plan's future storage shape (flat
`{ exerciseId, sets }` per day, days as an ordered array keyed by a
stable `id`) before Day Plan's own spec-refinement or plan.md pass
existed. If Day Plan's actual design later needed something the
pre-committed shape couldn't express cleanly, the "avoid a migration"
move would have turned into "did a migration anyway, on real user
data."

**How this chore resolves it:** the human agreed with the finding and
directed a reversal. `plan.md` and `backlog.md` were revised first
(docs commit `7c7a13a`), then `chore/defer-program-day-shape` removed
`ProgramDayExercise`, `ProgramDay`, and the `days` field from
`Program` in `src/data/programStorage.ts` entirely (not left as an
unused `days: []`), and updated `programStorage.test.ts` to match.
This is a full reversal of the original commitment, not a discovered
correction — verified in the diff
(`program-builder-weekly-plan/task/1-done..chore/defer-program-day-shape-review`):
the `ProgramDayExercise`/`ProgramDay` type definitions and the `days`
field are gone from both the source and test file, and the reviewer's
engineering-log entry confirms a repo-wide grep found no other file
referencing them before or after, and that `plan.md`'s Task 1 and Task
12 acceptance criteria were updated consistently (Task 12 no longer
expects `days: []` in what Save persists). Nothing in the current
`Program` shape assumes anything about Day Plan's eventual `days`
representation anymore — the premature commitment is actually gone,
not just hidden.

**What this doesn't fully resolve (relocated, not eliminated):** a
storage migration for Day Plan is still coming — `backlog.md`'s "Day
Plan will need a storage migration to add `days`" entry now carries
that forward explicitly, spelling out that Day Plan's own
`getProgram()` will need to default a missing `days` key to `[]` for
any program saved under this feature. That's the right trade, not
just a relabeling of the same risk: the migration this chore leaves
behind is a small, well-understood "default a newly-added field for
pre-existing rows" step with no guessing involved, versus the original
risk of having already guessed at `ProgramDay`/`ProgramDayExercise`'s
shape and being wrong on real data. The actual design questions my
original entry raised (per-day-exercise notes, ordering metadata
beyond array position, a different reconciliation representation than
"sum across days vs. weeklySets") are now genuinely open for Day
Plan's own spec/plan phase to answer from scratch, rather than
answered implicitly by what happened to already be sitting in
AsyncStorage. No further action needed from this feature; the backlog
entry is sufficient handoff to whoever scopes Day Plan.

# Design

## Context

See proposal.md for why. An unfinished exercise keeps `sets` (logged) and `cards` (still to do) as two lists. Completing moves an entry from one to the other, which is why sets lose their place. `src/app/workout/index.tsx` holds picking a day, logging and the saved summary in one component.

## Goals / Non-Goals

**Goals:** one list of sets, and logging in a file of its own, so later changes have an obvious place to go.

**Non-Goals:**

- New routes. Picking a day, logging and the summary stay one route, so Back always leaves the workout.
- Changing how finished workouts are saved. History, Home and This week read them as they do now.

## Decisions

**One list of sets.** An unfinished exercise has `sets: { reps, weight, done }[]`. A set's number is its place in the list, and everything else is worked out from it: the sets logged, the next set to do, and whether the exercise is done. Keeping two lists and adding a number to each entry was the alternative, but then the two could disagree. Finishing turns the sets that are done into today's `LoggedSet`s, in order.

**Done still means the plan is met.** An exercise is done once its planned number of sets is logged, so an added set left undone doesn't hold up the workout. Moving on is separate: it waits until the exercise has no sets left to do.

**Old unfinished workouts are dropped.** One saved with `cards`, or with sets that don't say whether they're done, reads as no unfinished workout. The code that converted an even older format goes too. Nothing real is saved yet, so converting isn't worth the code.

**Which set shows its controls** is kept on the screen, not saved: the one the user tapped, or else the first still to do. Completing a set goes back to the first still to do. An exercise with none left shows no controls until a set is tapped.

**Correcting a set keeps each change as it's made,** like everything else in the workout. Done only closes the controls, and Mark not done takes the set back.

**Typing keeps today's rules.** A typed value is used by the next tap in that exercise, and one that isn't valid stops that tap. Only the way in changes: tapping the weight, or Other for reps.

**A tap right after one that moves the buttons is ignored,** for the same 600 ms as after removing a day in Program. Completing, choosing, correcting or adding a set, opening an exercise, finishing, and asking to discard all put a different button under the finger. A double tap could log a set or confirm discarding the workout. Reps and weight stay put, so quick taps on them all count.

**Files.** The logging page moves to `src/components/WorkoutLog.tsx`, which holds the exercise list, which one is open, and finishing. `WorkoutExerciseLogger.tsx` keeps one exercise's sets, and the controls for a set get their own component. The route keeps loading, picking a day and the summary. Each sets its header title with `Stack.Screen`.

## Risks / Trade-offs

- [Opening the next exercise collapses the one above it, so the page could jump] → Scroll the new one to the top once it's laid out. Check on an iPhone, since a browser can't show how it feels.
- [Completing an exercise's last set by accident takes three taps to undo] → Accepted. Program's Undo bar could be reused later.
- [Finishing by accident can't be undone] → Accepted, since the sets are saved either way. Going back into a finished workout could come later.
- [Many tests depend on every set having its controls] → Go through them one by one, and keep each rule that still holds.

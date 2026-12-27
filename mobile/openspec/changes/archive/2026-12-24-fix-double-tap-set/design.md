# Design

## Context

Every tap in the open exercise goes through `handleTap` in `src/components/WorkoutLog.tsx`. A tap that `moves` the buttons starts a guard that ignores any tap in the next 600 ms (`DOUBLE_TAP`). `setTyped` in `src/components/WorkoutExerciseLogger.tsx`, which runs for both Set buttons and for the keyboard's Done key, calls `tap(() => {})` without `moves`, so the guard never starts.

While planning, a throwaway copy of the app answered these. The positions were measured in the web build at iPhone size, by tapping the same spot twice. It wasn't tried on a phone, and the web build has no on-screen keyboard.

| Question | What happened |
|---|---|
| What is under Set once the reps field closes? | Complete on a set still to do, and the second tap logged the set. Done on a logged set, and the second tap closed its controls. |
| What is under Set once the weight field closes? | The weight, and the second tap opened the field again. |
| Does the Done key have the same problem? | Yes, for both fields: Done followed straight away by Complete logs the set. |
| Does the design below fix them? | Yes, all of them. The tests already in `src/app/workout/index.test.tsx` pass unchanged, and so do types and lint. |

## Goals / Non-Goals

**Goals:**
- A second tap right after Set or the Done key does nothing.

**Non-Goals:**
- #68, the minus button being disabled while a typed weight isn't valid.
- Changing how long the guard lasts, or which other taps start it.

## Decisions

### 1. Closing either field starts the guard, from Set or the Done key

In `setTyped`, call `onTap` with `moves` instead of `tap(() => {})`, and close the field with `closeField` inside it. `closeField` already closes the field or, when its text isn't valid, says why. Update the function's comment to say that closing the field puts another button under the finger, so a tap right after it is ignored.

- **Weight as well as reps.** Closing the weight field doesn't move Complete, but it does put the weight button where Set was, which is what the guard is for.
- **The Done key as well as Set.** Closing the keyboard uncovers whatever is behind it, so a second tap where the key was could land on any button, including Complete.
- **The cost is accepted.** A deliberate tap within 600 ms of Set, on Complete or another button in the workout, is ignored, and has to be made again. That's already so after picking another set, and is better than logging a set by accident. Complete can also be tapped without Set, since typed values already count.
- *Ruled out: only the reps field.* It needs an extra condition, and leaves the weight field reopening and the Done key's risk.
- *Ruled out: moving Set or Complete so they don't overlap.* It changes the layout, and the Done key would still have the problem.

### 2. Text that isn't valid doesn't scroll the page

Calling `onTap`, not `tap(() => {}, true)`, is deliberate. `tap` also calls `onStopped` when a tap that `moves` is stopped, which scrolls to the controls. That's for taps that may be far from the message, and Set is right beside it. In the throwaway copy, `tap(() => {}, true)` scrolled.

The guard still starts when the text isn't valid. That's harmless: typing isn't guarded, so the user can fix the text straight away.

The check for reps that were typed and then cleared goes through the guard too. The field stays open, but the Done key still closes the keyboard, which can uncover Complete. Added after review.

## Where to look

A starting point. Whoever builds this should look further.

- `src/components/WorkoutExerciseLogger.tsx`: `setTyped` is the only app code that changes. `closeField` and `tap` are just above it.
- `src/components/WorkoutLog.tsx`: `handleTap` is the guard, and `scrollToControls` is what `onStopped` runs. Shouldn't change.
- `src/components/WorkoutSetControls.tsx`: the Set buttons and `onSubmitEditing`, which all call `setTyped`. Shouldn't change.
- `src/app/workout/index.test.tsx`: "double taps" has the tests to add to. `press` moves the clock past the guard, and `fireEvent.press` doesn't. `mockedScrollTo` shows whether the page scrolled.
- `openspec/specs/workout-tracker/spec.md`: "Nothing is logged until the user completes it" is the promise being kept. Shouldn't change.

## Risks / Trade-offs

- [On a phone, the keyboard closing could also scroll the page, so what lands under the finger may differ from the web build] → The guard ignores every tap on the page that goes through it, wherever it lands.

# Design

## Context

The open field's text is state in `WorkoutExerciseLogger`. Every tap inside the exercise goes through its `tap()`, which works out the typed value first (`withTyped()`), or stops and explains. `WorkoutLog` handles Finish, Discard and the exercise names without knowing about the text, and opening another exercise unmounts the logger, text and all.

While planning, a throwaway copy of the app answered these:

| Question | What happened |
|---|---|
| Does the bug cover reps, and sets still to do? | Yes. A valid value was lost in all 12 cases tried: weight and reps, on a logged set by Finish, another exercise, the exercise's own name and doing nothing more; on a set still to do by another exercise and doing nothing more. |
| Does the design below fix them? | Yes, all 12, and the 79 tests already in `src/app/workout/index.test.tsx` pass unchanged. |
| Does it pass type checks and lint? | Yes, apart from one false alarm. See Risks. |

It wasn't tried on a phone.

## Goals / Non-Goals

**Goals:**
- Nothing the user can do after typing a valid value loses it.
- Taps inside the exercise work as they do now.

**Non-Goals:**
- Removing Set, or any other change to how the controls look.
- Asking before Back or closing the app with text that isn't valid. The set keeps its earlier value.
- Changing which text is valid.

## Decisions

### 1. Use the text on every change, instead of just before each way out

`changeText` passes the changed exercise to `onChange`, which already shows and saves it. Taps then find the value in `exercise`, so `tap()` only has to check the text is valid and close the field, and `pick`, `openTyping` and `setTyped` no longer pass anything on themselves.

- *Ruled out: having Finish and the exercise names collect the text first.* The smallest fix for the case reported, but Back, closing the app and a crash still lose it, and "Closing the app loses nothing" already promises they don't.
- *Ruled out: also saving when the app goes to the background or the field loses focus.* More places to keep in step, and a crash or Back could still miss them.
- *Ruled out: waiting for a pause in typing before saving.* It brings back a moment in which the value can be lost.

### 2. Always work from the exercise as it was when the field opened

Keep that copy (`before`) in state, set in `openTyping`. Each change applies the whole text to `before`, never to the result of the last keystroke:

| Text | What the exercise becomes |
|---|---|
| A valid value | `before` with it, through `withWeight` or `withReps` |
| The weight it already had | `before`, so later sets with other weights keep them. Added after review |
| Empty weight | `before` with no weight, as now |
| Empty reps | `before`, since that's nothing typed, as now |
| Not a value | `before` |

This is what makes half-typed numbers harmless. Typing `1`, `12`, `125` ends at 125 on this set and the later ones still to do. Without `before`, `12x` would leave 12, and clearing typed reps would leave the last digit. `before` can't go stale while the field is open, because every tap that changes the exercise closes the field first.

The double-tap guard is for taps, so typing doesn't go through `onTap`.

### 3. Text that isn't valid stops the user from leaving, as it does inside the exercise

Finish, opening another exercise and closing the open one ask the logger to close its field. If the text isn't valid it shows its message, keeps the field open and says no, and `WorkoutLog` does nothing more. An untouched field and empty reps are nothing typed, so they never stop anything.

- `WorkoutLog` asks through a ref, with `useImperativeHandle` in the logger: one function that closes the field and returns whether it could. `tap()` uses the same function.
- Finish with nothing logged keeps offering to discard, without checking the text, since there's nothing to save either way. Discard and Keep going don't check it either.
- *Ruled out: leaving anyway with the earlier value.* It's the same silent loss this change is meant to end.
- *Ruled out: moving the text's state up to `WorkoutLog`.* It would have to be cleared by hand whenever the open exercise changes, which unmounting does now.

### 4. A stopped tap scrolls to the set's controls

The field can be off screen when Finish or an exercise's name is tapped, and then the message wouldn't be seen. So `WorkoutLog` scrolls to put the top of the set's controls at the top of the page, less `PADDING`, as it does when it opens an exercise.

- Work out where they are from `onLayout`: the exercise's card in the page (`laidOut` already gets it), plus the logger in its card, plus the controls in the logger. Keep the numbers in refs. The logger's handle can give the last two added together.
- Taps inside the exercise that move the buttons, such as Add set or another set's row, scroll too, since they can be just as far from the field. The weight and rep buttons are beside it, so they don't. Added after review.
- *Ruled out: scrolling to the top of the card.* With the keyboard still open, a later set's field can end up behind it.
- These taps already count as ones that move the buttons (`moves` is true). Keep that when they're stopped, since scrolling puts something else under the finger.

## Where to look

A starting point. Whoever builds this should look further.

- `src/components/WorkoutExerciseLogger.tsx`: most of the change. Its header comment describes the old behaviour ("The next tap in the exercise first uses what's typed", "a half-typed value is dropped when another exercise is opened"), so rewrite it.
- `src/components/WorkoutLog.tsx`: Finish, the exercise names, scrolling and the double-tap guard.
- `src/components/WorkoutSetControls.tsx`: only needs to report its layout. Keep `canComplete` counting reps text that isn't valid, so tapping Complete can explain it. Its comment there says "typed but not yet Set", which needs rewording.
- `src/app/workout/index.tsx`: shouldn't change, except its comment that says the workout is saved "after every tap". `apply` shows and saves each change, and ignores any made while finishing or discarding is being stored.
- `src/data/workout.ts`: shouldn't change. `withWeight` carries a weight to later sets still to do, and `parseTypedWeight` and `parseTypedReps` decide what's valid.
- `src/data/workoutStorage.ts`: shouldn't change. Saves are queued, so Finish always comes after what was typed.
- `src/app/workout/index.test.tsx`: "a typed value that was not Set" has the helpers and the cases that must keep passing. "scrolls to the exercise it opens" shows how to check scrolling.
- `e2e/screens.spec.ts`: `workout-type-weight` and `workout-typed-not-valid` show the field.

## Risks / Trade-offs

- [Closing the app halfway through typing 125 keeps 12] → Accepted. It's what the field said, and the set shows it on coming back, where it can be corrected.
- [Clearing the weight field to retype it means no weight until the next digit, on the later sets too] → They follow the final value, since each change starts from `before`.
- [A typed rep count outside the five buttons adds a sixth as it's typed, so typing 12 shows 1 and then 12] → Accepted. The row keeps its height, and it already does this after Set.
- [Each keystroke rewrites the unfinished workout] → A few small rows, as each tap already does.
- [Lint may report `Date.now()` in `handleTap` as "Cannot call impure function during render" (`react-hooks/purity`)] → A false alarm, since it only runs on a tap. It came up in the throwaway copy once an exercise's name was handled by a named function. Reading the clock through a small function outside the component passed lint. Don't turn the rule off for the whole file.

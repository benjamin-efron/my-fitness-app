# Design

## Context

See proposal.md for why. The whole change was tried in a throwaway copy: types and lint passed, the same 661 tests in 46 files passed under the same names, and seven deliberate breaks in the app failed exactly the same tests before and after (listed under Risks). The code wasn't kept.

Jest shapes what can be shared:

- `jest.mock` has to be in the test file, and what it's given can only use names starting with `mock`, or load something itself with `jest.requireActual`. What that loads is the same copy of the module the test file imports, so the two share state.
- A file that replaces `expo-router` can't load anything that needs the real one, such as `renderRouter` or the app's layout.

## Goals / Non-Goals

**Goals:** remove what's really the same, and keep every difference that matters in sight.

**Non-Goals:** a framework, global setup, splitting up test files, or changing what any test checks.

## Decisions

### Which module holds what

One module per reason to import it, so a file that replaces `expo-router` never loads the real one by accident.

| Module | Holds | Used by |
|---|---|---|
| `press.ts` | `press(name, times = 1)`, today's `pressWithoutWaiting`, `afterSaving()` | Any test. It mustn't import `expo-router` |
| `navigation.tsx` (new) | `startAt(address, screens)`, `openOnTop(address)`, `goBack()`, `address()` | Calibration, My Gym and Program, which use the real router |
| `mockRouter.tsx` (new) | `Stack`, `useFocusEffect`, `comeBackIntoView()` | Workout and History, which replace the router |
| `calibration.ts` (new) | `calibration(exerciseId, overrides)` | The six files with their own maker of one |
| `program.tsx` | Program's exercises, `target`, `program`, `savedProgram`, `openProgram` | Program's tests. `goBack` and `address` leave it, with nothing re-exported |

*Ruled out:* one file for everything, because importing `press` would load the real router. Also a package or a custom `render`, which is a framework.

### `press` finds a button by its name

It's `fireEvent.press(screen.getByRole('button', { name }))`, `times` in a row, waiting for each. Seven files have it word for word, apart from `times`: `calibrate/index`, `history`, `WeeklyTargetForm`, and Program's index, pick, exercise and group tests. Use it too wherever a test file writes that whole expression out: `calibrate/[id]`, `debug`, `gym`, `program/warmups`, `ExercisePicker`, `ExerciseFilterControls` and `ProgramDays`. Leave presses on something found another way, such as `sheet.getByRole` inside `within(...)`, by label, or by test ID.

**Workout's `press` stays its own.** It takes an element, and moves the clock on so the next tap isn't taken for a double tap. The double tap tests depend on choosing between it and `fireEvent.press`. Don't import the shared one there.

### Waiting for a save

Four files wait for a save, and then for what the screen does after it, by reading saved data inside `act`: My Gym (its `afterSaving`), Calibration's two and the weekly target. Each reads something different, but only to wait its turn in the database's queue. `afterSaving()` does an empty `read` from `@/data/database` inside `act`, and keeps the comment saying what it waits for. Leave `act(async () => saving.release())` and `saving.reached` as they are: they're one line, and their order is the point of those tests.

In `calibrate/[id]`, the comment says it waits for any *second* save. The test's name and its `toHaveBeenCalledTimes(1)` already say that.

### Starting the app with the real router

`startAt(address, screens)` calls `renderRouter` with the real layout, a stand-in for Home and the given screens. Each file keeps its own list of screens. `openProgram` and `renderGym` stay, built on it, since they save data first, wait for different things, or open several screens. My Gym passes its own stand-in for Program.

`openOnTop(address)` is `router.push` inside `act`. It isn't called `open` or `goTo`, because Workout's `goTo` moves to a set.

### The stand-in router

Workout and History both replace `useFocusEffect` and `Stack.Screen` with the same 20 lines, so those move. Each file still lists its own `router`:

```tsx
jest.mock('expo-router', () => ({
  ...jest.requireActual('@/testing/mockRouter'),
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));
```

**The `router` isn't shared,** because History's has only `push`. If History started calling `back`, its tests should fail, and with a shared one they wouldn't.

`useFocusEffect` runs the effect once when the screen opens, and keeps the latest one for `comeBackIntoView()`, which runs it inside `act`. Keep the comment about coming back without mounting the screen again. Lint refuses to set a module's variable while drawing, so set it in an effect that runs after every draw. The one that runs once needs `react-hooks/exhaustive-deps` turned off for its line, with a reason.

**Other stand-ins stay.** `useProgram.test.tsx` runs the effect again whenever it changes, `index.test.tsx` writes "Title: " before the title, and `calibrate/[id]` and `_layout` need other parts.

### One `calibration` maker, with the values in sight

Seven files have their own: `calibrate/index`, `debug`, `program/index` (inside "Days tab"), `WeeklyTargetForm`, `dayPlan`, `debugData`, and the plain object in `calibration.test.ts`. The first six change, and the last stays, since its one object is the input it tests.

The defaults are the ones `debug` and `debugData` use: 10 reps, 100 lbs, 40 precise seconds, effort 3, no notes. The date is January 1, 2026.

**The values differ between files, and tests rely on them.** So each call passes every value that file's own maker had and the default doesn't, apart from the date, which nothing checks. In the copy, leaving out Program's effort of 4 and WeeklyTargetForm's 135 lbs each failed a test. Others would pass without saying anything, such as `dayPlan`'s 12 reps, so check each against the old maker:

| File | Passes |
|---|---|
| `calibrate/index` | 12 reps, 135 lbs, 45 s, effort 4, as one constant |
| `program/index` | 12 reps, effort 4 |
| `WeeklyTargetForm` | 135 lbs, 30 s, on top of what each call has |
| `dayPlan` | 12 reps, unless the call gives its own |
| `debug`, `debugData` | nothing |

*Ruled out:* sharing makers of exercises, programs, targets and finished workouts the same way. There are many called `exercise`, but they take different arguments and the values are what those tests are about.

### The Workout tests stay in one file

Storing the usual program, opening the screen and starting a day is written out more than 50 times. `openDay(number, program = seededProgram())` does those three lines, and `renderPicker` and `startDay` stay for tests that need something in between. The two copies of `startWithLogged(count)` become one at the top, and `startWithTwoLogged()` becomes `startWithLogged(2)`. Tests about choosing a day keep their steps written out.

The rest of its helpers stay at the top of the file, because no other file uses them. *Ruled out:* moving them to `src/testing/`, which moves lines without removing any, and splitting the file, which would hide this change in moved lines. Splitting it can come later.

### In `calibrate/[id]`

`fillValidForm` starts with exactly what `fillNonTimeFields` does, so it calls it, and `fillNonTimeFields` moves up beside it.

### Left as they are

- The calibrations written out in the `ExercisePicker`, `ExerciseList` and `calibrationStorage` tests. They're plain objects whose values those tests are about.
- `afterEach(deleteEverything)` and restoring mocks. It's a line or two, and what's cleaned up differs by file.
- The `listed()` in Calibration and in Pick. Pick's waits for the first card, and Calibration's has to be able to see an empty list.
- `jest.mock('@/data/exercises', ...)`. It has to be in the test file, and each list suits its tests.
- Typing in a field by its label. It's one clear line already.

### One line in the testing skill

"Look in `src/testing/` before writing a helper, and move one there once a second file needs it." Nothing else tells an agent writing a test that the folder is there for that, which is how the copies came about.

## Where to look

A starting point. Look further before changing anything.

- `src/testing/`: where the helpers go. `database.ts` and `savedData.ts` stay the same. `e2e/` imports types from `savedData.ts`.
- `src/app/workout/index.test.tsx`: the most repetition, and the double tap clock.
- `src/app/history/index.test.tsx`: the other half of the stand-in router.
- `src/app/calibrate/index.test.tsx`, `src/app/calibrate/[id].test.tsx`, `src/app/gym/index.test.tsx` and `src/app/program/`: starting the app, going back and waiting for saves.
- `src/app/debug/index.test.tsx`, `src/components/` and `src/data/dayPlan.test.ts`, `src/data/debugData.test.ts`: smaller edits.
- `src/data/database.ts`: why a `read` waits for every save before it.
- `src/data/exercises.test.ts` and `data/`: look relevant, but someone else is working on them. Leave them alone.

## Risks / Trade-offs

- [A test passes but checks less] → Compare the names before and after, read every removed `expect`, and break the app in the same way in a copy of the old tests and of the new ones. These seven were tried and failed the same tests in both:

  | Break | Tests that fail |
  |---|---|
  | My Gym, the calibration form and the weekly target go back even if the user already left | 3 |
  | The same three let a second tap on Save through | 5 |
  | Workout and History load only once, not when they come back into view | 3 |
  | Workout's double tap guard never starts (`movedAt` in `WorkoutLog.tsx`) | 15 |
  | Time per set uses the wrong number of reps (`dayPlan.ts`) | 2 |
  | A calibration's weight reads "kg" (`src/data/calibration.ts`) | 16 |
  | WeeklyTargetForm fills in 5 lbs too much | 2 when planned, 1 when built, where the break only added to a calibrated weight |

- [It touches 17 test files] → Most edits are an import and a removed helper, so each file is quick to review.

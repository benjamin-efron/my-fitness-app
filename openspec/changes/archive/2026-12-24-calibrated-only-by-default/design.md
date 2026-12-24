# Design

## Context

See proposal.md for why. `ExercisePicker` holds "Calibrated only" as its own state, starting off, and applies it after the shared filters. It reads calibrations and the gym together, and lists nothing until both are read. `ExerciseList` draws the cards, and draws nothing at all for an empty list.

The change was tried in a throwaway copy: types passed, the tests listed under "Tests that change" were the only ones that failed among the picker, list and Program tests, and the five pictures were taken with the data below. The code wasn't kept.

## Goals / Non-Goals

**Goals:** the picker opens with "Calibrated only" on, and never looks broken because of it.

**Non-Goals:** a clearer "In program" mark, Calibration's filters in the picker, remembering the switch between visits, or a message for other empty lists.

## Decisions

### On every time the picker opens

The state starts as `true`, whichever way the user came in. It's still the user's to turn off, and going back from a target keeps it as they left it, because the picker stays open underneath. "Filters start fresh each time" already covers the next visit.

*Ruled out:*
- On only when something is calibrated. The user asked for it on, a switch whose start depends on saved data is harder to predict, and it doesn't help a muscle group with nothing calibrated.
- Turning itself off when nothing matches. The list would jump to hundreds of exercises, and the switch would move without being touched.

### An empty list says why

With the switch on by default, a new user sees an empty picker, and so does anyone adding from a muscle group they haven't calibrated for. A blank screen there would look broken, and the user never chose the filter that caused it. So the list says:

> No calibrated exercise matches. Turn off “Calibrated only” to see the others.

It shows only when the switch is on, nothing is listed, and turning it off would list something. That means working out what matches every other filter first, then narrowing that to calibrated ones. While calibrations are still being read nothing matches yet, so the message can't flash as the picker opens.

`ExerciseList` takes an optional `empty` text and shows it with `ListEmptyComponent`, as `ExerciseSections` does for Calibration, with the same style (`typography.label`, `colors.textMuted`).

*Ruled out:* a button that turns the switch off, since the switch is right above. A message for a search that matches nothing at all, since that's the same as today and not part of this. Links to Calibration, which would change the map.

### Exercises in the program can be hidden too

One that's in the program but not calibrated isn't listed until the switch is off. That's what "Calibrated only" says, and it can still be changed from Program itself. *Ruled out:* always listing them, which breaks the rule that an exercise has to pass every filter.

### Two other specs stop promising that everything is listed

An independent review of the built change found these. They only correct the text: the app already does what they say.

- `my-gym` said that with no gym nothing is left out, that the user can choose to see every exercise, and that kettlebell, cable and bodyweight exercises are listed. "Calibrated only" now hides uncalibrated ones in all three cases. The requirement now covers only what the gym leaves out, and its example uses calibrated exercises. `program-builder` already has the rule about calibrated ones, so it isn't repeated. The title "Showing every exercise lasts until the list is closed" stays, although "every" is now loose, because OpenSpec won't archive a changed requirement that renames a scenario. Its text says exactly what's included.
- `exercise-calibration` said Squat, with a damaged calibration, is listed along with Bench Press. That's still true in Calibration, but the example doesn't say where, and the requirement covers the whole app. In the picker, Squat is hidden until the switch is off. It now says Squat is listed wherever uncalibrated exercises are. *Ruled out:* leaving it, since it reads as true of the picker too, and limiting it to Calibration, which would promise less.

`openspec/specs/` gets these when the change is archived, so don't edit it by hand.

### The test that holds the database read always releases it

"doesn't say nothing matches while calibrations are still being read" released its read only after its first check. When that check failed, the `deleteEverything()` in `afterEach` waited for the read forever, hiding the real failure. The render, the wait for `reading.reached` and that first check go in a `try`, and the release, still inside `act`, goes in its `finally`. The checks after it stay outside. The "ignores a Complete tap" test in `src/app/workout/index.test.tsx` does the same.

This was tried in a throwaway copy, with the component made to show the message while still reading (`gymEquipment === undefined || matching.length > 0` for `empty`). Before the fix, the test file was still running after 90 seconds. After it, only this test failed, showing the message it found. With the component right, all 16 passed.

*Ruled out:* making `holdNext` or a shared `afterEach` release every hold. Other tests use `holdNext` in the same way, and changing them isn't part of this.

### Tests that change

These rely on uncalibrated exercises being listed straight away. Keep what each one checks:

- `src/components/ExercisePicker.test.tsx`: 9 tests. Turn the switch off first in the ones that aren't about its start. The three about turning it on and off should now begin with it on, or they'd pass without testing anything. The My gym only test has only an uncalibrated exercise its gym can do.
- `src/app/program/pick.test.tsx`: all 8. Where calibration isn't the point, save a calibration for every one of `EXERCISES` with `calibration(id)` from `src/testing/calibration.ts`. "adds an exercise that was never calibrated" has to save none and turn the switch off. "starts fresh the next time" has to leave the switch off before going back, and expect it on.
- `src/app/program/index.test.tsx`: "is offered after removing an exercise found in the picker" needs Bench Press calibrated.

### Pictures

In `e2e/screens.spec.ts`, keep every name, because pull requests compare pictures by name. `sampleData` has only Bench Press calibrated, and `coverageSampleData` has the whole program.

| Picture | Change |
|---|---|
| `program-picker`, `program-picker-search`, `program-picker-equipment-filter` | Use `coverageSampleData` |
| `program-picker-group` | Keep its data. Nothing calibrated works calves, so expect the message instead of a card |
| `program-picker-my-gym` | `{ ...gymSampleData, calibrations: coverageSampleData.calibrations }`, since Pull-Up needs only bodyweight |
| `program-target-preview` | Keep its data. It picks a calves exercise, which isn't calibrated, so turn the switch off first |

*Ruled out:* changing `sampleData` itself, which many other pictures use.

## Where to look

A starting point. Look further before changing anything.

- `src/components/ExercisePicker.tsx`: the switch, the filtering, and a comment that says it's "off to begin with".
- `src/components/ExerciseList.tsx`: where the message is drawn. Only the picker uses it.
- `src/components/ExerciseSections.tsx`: the `empty` text to copy. It shouldn't change.
- `src/app/program/pick.tsx`: the screen around the picker. It shouldn't need to change.
- `src/components/ExerciseFilterControls.tsx`, `src/data/exerciseFilters.ts`: the picker's other filters. They shouldn't change.
- `src/exerciseFilters/`: Calibration's filters. They look relevant, but aren't used here.
- `src/testing/program.tsx`, `src/testing/calibration.ts`: test data.
- `e2e/screens.spec.ts`, `e2e/sample-data.ts`: the pictures and their data.
- `data/` and `openspec/roadmap.md`: leave alone. Others are changing them.

## Risks / Trade-offs

- [A search can miss an uncalibrated exercise while listing calibrated ones] → The switch is in view just under the search. The message covers the case where nothing is listed.

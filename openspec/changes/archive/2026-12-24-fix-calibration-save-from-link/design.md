# Design

## Context

After a save, `handleSave` in `src/app/calibrate/[id].tsx` calls `router.back()`. With no screen to go back to, that does nothing. The `saving` ref stays true after a save that worked, so the form then ignores Save.

No screen in the app leads there. It takes a link such as `simplefitnessapp://calibrate/bench-press`.

While planning, a throwaway copy of the app answered these, with the real router:

| Question | What happened |
|---|---|
| Does the bug happen today? | Yes. After Save the address is still `/calibrate/bench-press`. |
| Does the design below fix it? | Yes. The user is at `/calibrate`, which counts the new calibration. |
| Does anything else break? | Not once the router mock has `canGoBack`. All the tests in `src/app/calibrate/` pass, and so do types, and lint for that folder. |

It wasn't tried on a phone.

## Goals / Non-Goals

**Goals:**
- Saving always closes the form, if the user is still on it.

**Non-Goals:**
- Changing where Save goes when there is a screen to go back to.
- Sharing this between the forms.

## Decisions

### 1. Go to Calibration when there's nothing to go back to

After the save, and only if the form is still in front, call `router.back()` when `router.canGoBack()` is true, and `router.replace('/calibrate')` otherwise. Keep the `navigation.isFocused()` check and its comment. `save` in `src/app/gym/index.tsx` has the same shape.

- *Ruled out: going Home, as My Gym does.* Home is what opens My Gym. Calibration is what leads to this form, and it shows that the calibration counted. The issue suggests it too.
- *Ruled out: the exercise's muscle group.* An exercise can have several, or none.
- *Ruled out: `router.push`.* Back would then return to a form that ignores Save.
- *Ruled out: a helper shared by the three forms.* It's a few lines, and each form goes somewhere different.

### 2. Leave the `saving` ref as it is

The second half of the issue, Save doing nothing afterwards, goes away because the form closes.

- *Ruled out: releasing it after a save that worked.* A second tap while the form is closing would save again, which `exercise-calibration` rules out in "A finished calibration is saved only once".

### 3. No spec change

"A finished calibration is saved only once" and "Leaving while a calibration is being saved doesn't stop the save or move the user" are the closest requirements, and both stay true.

- *Ruled out: a requirement for where the user ends up.* The spec guidelines leave out which screen leads to which.

## Where to look

A starting point. Whoever builds this should look further.

- `src/app/calibrate/[id].tsx`: the end of `handleSave` is the only app code that changes.
- `src/app/calibrate/index.test.tsx`: where the new test goes. It runs the calibration screens with the real router. `openCalibration` always starts at Home and opens Calibration, so the test needs a way to start at the form's address instead. `calibrate` fills in the form and saves it.
- `src/app/calibrate/[id].test.tsx`: mocks the router. Ten of its tests fail until the mock has a `canGoBack` that returns true.
- `src/app/gym/index.tsx`, and "goes home after saving when there is no screen to go back to" in `src/app/gym/index.test.tsx`: the same case and how it's tested. Shouldn't change.
- `src/app/program/exercise/[id].tsx`: `close` handles the same case by going to Program. Shouldn't change.
- `src/testing/program.tsx`: `address()` says which screen the user is on. Shouldn't change.
- `design/map.d2`: the calibration screens are in its Setup group.

## Risks / Trade-offs

- [Calibration is then the only screen open, so it has no Back, and nothing on it leads Home] → Accepted. The form has the same problem today when opened from a link, and so does Program when the weekly target form goes there. Quitting the app and opening it again should get Home, though that was not tried.

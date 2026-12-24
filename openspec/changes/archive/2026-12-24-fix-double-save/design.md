# Design

## Context

`handleSave` in `src/app/calibrate/[id].tsx` waits for `saveCalibration`, then calls `router.back()`. Nothing stops it running again while it waits, or after it has gone back but before the form is off the screen.

While planning, a throwaway copy of the app answered these:

| Question | What happened |
|---|---|
| Does a double tap really save twice, as well as go back twice? | Yes, both. The database got two transactions. |
| Does the design below fix it? | Yes, for a second tap during the save and one after it. The tests already in the file pass unchanged, and so do types and lint. |
| Can the user try again after a failed save? | Yes, but only because the guard is released. Without that line, the second try did nothing. |

It wasn't tried on a phone.

## Goals / Non-Goals

**Goals:**
- A second tap on Save does nothing.
- A failed save can still be tried again.

**Non-Goals:**
- Going back with Back while the save is still running, which also goes back twice. It's a separate bug, reported to whoever started this change. Don't fix it here.
- Showing a message when a save fails. No other form does.
- Sharing the guard between screens.

## Decisions

### 1. Guard with a `saving` ref

`handleSave` returns early when `saving.current` is true, and sets it to true once its other checks pass, before anything is awaited. `src/app/program/exercise/[id].tsx` does the same. Like the other hooks, the ref goes above the early return for an exercise that isn't found.

- *Ruled out: a `saving` state that disables the button, as My Gym does.* Two taps handled before the screen redraws both see the old value.
- *Ruled out: a time limit between taps, as the workout has.* A slow save could outlast it.
- *Ruled out: one hook for every form.* Two uses don't justify it, and the fix should stay small.

### 2. Release the guard only when the save fails

Wrap only `saveCalibration` in `try`/`catch`. The `catch` sets `saving.current` back to false and returns, with a comment saying nothing was saved, so the form stays open to try again. `router.back()` comes after it.

- *Ruled out: releasing it in `finally`.* A tap while the form slides away would then save and go back again.
- *Ruled out: rethrowing the error.* Nothing would handle it. The other two forms that save catch it too.

## Where to look

A starting point. Whoever builds this should look further.

- `src/app/calibrate/[id].tsx`: the only app code that changes.
- `src/app/calibrate/[id].test.tsx`: where the tests go. It mocks the router, so `mockBack` counts how often the form goes back.
- `src/testing/database.ts`: `holdNext('withTransactionAsync')` holds a save and counts saves, and `failStatements('INSERT INTO calibration')` makes one fail. Both need `jest.restoreAllMocks()` in `afterEach`, which this file doesn't call yet.
- `src/app/program/exercise/[id].tsx` and its test: the same guard and how it's tested. Shouldn't change.
- `src/data/calibrationStorage.ts` and `src/data/database.ts`: shouldn't change. Saves already run in order, and a failed one keeps nothing.

## Risks / Trade-offs

- [`await fireEvent.press(...)` on this form's Save waits for the whole save, so with the save held the test hangs until it times out, and the tests after it fail too] → Use `await userEvent.setup().press(...)` for taps while a save is held. It doesn't wait, and it worked in the throwaway copy. Starting two `fireEvent.press` calls together works too, but warns about overlapping `act()` calls.
- [After a save, Save does nothing for as long as the form is open] → Going back closes the form. The app only opens it from a list, so there's always somewhere to go back to.

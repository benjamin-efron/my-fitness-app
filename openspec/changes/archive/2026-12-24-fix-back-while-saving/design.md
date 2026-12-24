# Design

## Context

`handleSave` in `src/app/calibrate/[id].tsx` waits for `saveCalibration`, then calls `router.back()`. That closes whichever screen is in front, even if the user has already left the form.

While planning, a throwaway copy of the app answered these, with the real router and a held save:

| Question | What happened |
|---|---|
| Does it happen when going back from the form to a muscle group? | Yes. The user ended up at `/calibrate`, not `/calibrate/group/chest`. |
| What if they've opened another exercise's form by then? | That form closed instead. |
| Does the design below fix both? | Yes, and the calibration is saved. All the tests in `src/app/calibrate/` pass, and so do types and lint. |

It wasn't tried on a phone.

## Goals / Non-Goals

**Goals:**
- Finishing a save never moves a user who has left the form.

**Non-Goals:**
- My Gym's versions of this, #72 and #81. They're logged separately. Don't fix them here.
- Saying so when a save fails after the user has left. Failed saves show no message today, on the form or off it.
- Sharing this between screens.

## Decisions

### 1. Go back only if the form is still in front

Get `navigation` from `useNavigation()`, and call `router.back()` after the save only when `navigation.isFocused()` is true. Add a short comment saying the user may have gone back already, while it was saving. `src/app/program/exercise/[id].tsx` does the same. Like the other hooks, `useNavigation()` goes above the early return for an exercise that isn't found.

- *Ruled out: a ref that an effect clears when the form closes.* It's more code for the same result, and misses a form that's still open behind another screen.
- *Ruled out: blocking Back, or going back before the save finishes.* Blocking holds the user up. Going back first would lose what they entered if the save fails.
- *Ruled out: one hook for every form.* The fix should stay small.

Leave the `saving` guard and the `catch` as they are.

### 2. Add a requirement

Nothing in the specs promises this. "A finished calibration is saved only once" is the closest, but it's about saving again, not leaving. Its text stays true, so the change adds a requirement and doesn't touch that one.

- *Ruled out: `skip_specs`.* It's for a fix that keeps a promise already in the specs.
- *Ruled out: adding it to the closest requirement.* Its title wouldn't cover it.

## Where to look

A starting point. Whoever builds this should look further.

- `src/app/calibrate/[id].tsx`: `handleSave` is the only app code that changes.
- `src/app/calibrate/index.test.tsx`: where the new test goes. It runs the calibration screens with the real router. `calibrate` fills in the form and also taps Save, so the filling in has to be usable without the tap.
- `src/app/calibrate/[id].test.tsx`: mocks the router, so every test in it fails until the mock has `useNavigation`, with an `isFocused` that returns true.
- `src/testing/database.ts`: `holdNext('withTransactionAsync')` holds a save. It needs `jest.restoreAllMocks()` afterwards, which `index.test.tsx` doesn't call yet. Shouldn't change.
- `src/testing/program.tsx`: `address()` there shows how to read which screen the user is on. Shouldn't change.
- `src/app/program/exercise/[id].tsx` and its test "goes back only once when the user goes back before the save finishes": the same fix and how it's tested. Shouldn't change.
- `src/data/database.ts`: shouldn't change. Reads wait for earlier saves, so the list the user goes back to shows the new calibration.

## Risks / Trade-offs

- [`await fireEvent.press` on Save waits for the whole save, so it hangs while the save is held. `userEvent.press` hangs too with the real router, which turns on fake timers] → This worked in the throwaway copy, and failed without the fix:

  ```tsx
  const saving = holdNext('withTransactionAsync');
  const save = screen.getByRole('button', { name: 'Save' });
  // Not returned, since it would wait for the save, which is being held.
  await act(async () => {
    save.props.onClick();
  });
  await act(async () => saving.reached);
  await goBack();
  await act(async () => saving.release());
  // Waits for the save, and then for anything the form does after it.
  await act(async () => void (await getCalibration('bench-press')));
  ```

- [Overlapping `act` calls can make the test pass without the fix] → Await each one before the next, and see the test fail first.
- [On a phone, the form may still count as in front while the Back animation runs] → Not tried. From the router's code, the form's own Back names the form to close, so if the save has closed it by then, nothing else should close.

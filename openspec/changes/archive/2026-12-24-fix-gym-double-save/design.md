# Design

## Context

`save` in `src/app/gym/index.tsx` waits for `saveGym`, then calls `router.back()`, or `router.replace('/')` with nothing to go back to. Its guard is `saving` state, which disables the button only once the screen redraws. It never checks whether the user is still in My Gym.

The calibration form had both bugs, and was fixed in the archived changes `2026-12-24-fix-double-save` and `2026-12-24-fix-back-while-saving`. This follows the same approach.

While planning, a throwaway copy of the app answered these, with the real router and a held save:

| Question | What happened |
|---|---|
| Do two taps before a redraw save twice? | Yes. The database got two transactions, and the user went back twice. |
| My Gym only opens from Home, so is there anything to go back to twice? | With nothing opened since, the user is still at Home, so they may not notice. With Program opened after leaving, Program closed. |
| Does the design below fix both, and still go home when My Gym is the only screen? | Yes. All the tests in `src/app/gym/` and `src/app/calibrate/` pass, and so do types and lint. |
| Do the new tests notice each part of the fix? | Yes. Taking out the guard, the check for having left, or the release after a failure each fails exactly one test. |

It wasn't tried on a phone.

## Goals / Non-Goals

**Goals:**
- One save and one move per visit, and no move once the user has left.

**Non-Goals:**
- Showing a message when a save fails. No other form does.
- Sharing the guard between the three forms that now have it. The fix should stay small.

## Decisions

### 1. Replace the `saving` state with a ref

`save` returns early when `saving.current` is true, and otherwise sets it to true before anything is awaited. The `catch` sets it back to false. It isn't released after a save that worked. Add a short comment saying what a second tap would do, as `src/app/calibrate/[id].tsx` does. The ref goes above the early return for `ticked === null`, like the other hooks.

Remove the `saving` state, and with it `disabled` and `accessibilityState` on the button. They changed nothing the user sees, and the ref does their job.

- *Ruled out: keeping the state beside the ref.* That's two guards for one thing. All it adds is that VoiceOver could call the button dimmed for the moment a save takes, which neither of the other forms does.
- *Ruled out: releasing the ref in `finally`.* A tap while the screen slides away would save again.

### 2. Move the user only if My Gym is still in front

Get `navigation` from `useNavigation()`. After the save, return if `navigation.isFocused()` is false, with a short comment saying the user may have gone back already, while it was saving. The check goes before `router.canGoBack()`, so it covers both `router.back()` and `router.replace('/')`: someone who has left shouldn't be sent home either.

- *Ruled out: checking only before `router.back()`.* With Home in front there's nothing to go back to, so Home would be replaced with a new copy of itself.
- *Ruled out: a ref that an effect clears when the screen closes.* It's more code for the same result.

### 3. Add two requirements to `my-gym`

"The gym changes only when it's saved" is the closest. It's about unsaved ticks, stays true, and says nothing about saving twice, a failed save or leaving early. The new ones match those in `exercise-calibration`.

- *Ruled out: `skip_specs`.* It's for a fix that keeps a promise already in the specs.

### 4. Run My Gym's tests with the real router

`src/app/gym/index.test.tsx` mocks the router, so it would need a stand-in for `isFocused` that says whatever the test tells it. Replace the mock with `renderRouter`, as `src/app/calibrate/index.test.tsx` does, and check where the user ends up with `address()`. The tests to change are only the ones that use the mocks or `unmount`.

- *Ruled out: a second test file for the real router.* Two files would then test one small screen.
- *Ruled out: a mocked `isFocused`.* The test would pass even if the real one worked differently.

### 5. Add `pressWithoutWaiting` to `src/testing/press.ts`

`fireEvent.press` waits for the whole save, so it hangs while a save is held. The calibration test works around that by calling `onClick` itself, and these tests need the same. This worked in the throwaway copy:

```ts
/**
 * Presses a button without waiting for what it starts, for while a save is
 * held: `fireEvent.press` would wait for the save, and never finish. With
 * `times`, every press comes before the screen redraws, like a very quick
 * double tap.
 */
export async function pressWithoutWaiting(button: ReturnType<typeof screen.getByRole>, times = 1): Promise<void> {
  await act(async () => {
    for (let press = 0; press < times; press++) {
      button.props.onClick();
    }
  });
}
```

- *Ruled out: `userEvent.press`.* It hangs with the real router, which turns on fake timers, and it lets the screen redraw between taps, so it wouldn't show #72.
- *Ruled out: putting it in `src/testing/program.tsx`.* That's for the Program screens.

## Where to look

A starting point. Whoever builds this should look further.

- `src/app/gym/index.tsx`: the only app code that changes.
- `src/app/gym/index.test.tsx`: where the tests go.
- `src/app/calibrate/[id].tsx`: the same fix, already made. Shouldn't change.
- `src/app/calibrate/index.test.tsx`: "goes back only once when the user goes back before the save finishes" switches to the helper. Its other tests show how to open a screen with `renderRouter`.
- `src/testing/database.ts`: `holdNext('withTransactionAsync')` holds a save and counts saves, and `failStatements('INSERT INTO gym')` makes one fail. Both need `jest.restoreAllMocks()` in `afterEach`, which the gym tests don't call yet. Shouldn't change.
- `src/testing/program.tsx`: has `address()` and `goBack()`, which work for any screen. Shouldn't change.
- `src/data/gymStorage.ts` and `src/data/database.ts`: shouldn't change. Saves already run in order, and a failed one keeps nothing.

## Risks / Trade-offs

- [With only Home under My Gym, going back once and going back twice both end at Home, so a test that starts there can pass without the fix] → For going back, start from a stand-in Program screen, so once is `/program` and twice is `/`. For leaving early, go back to Home and open Program before letting the save finish.
- [`jest.spyOn(router, 'back')` recorded no calls with `renderRouter`, even when the app went back] → Check `address()` instead.
- [A held save also holds every read after it, so `getGym()` hangs until it's released] → Release it first. Then `await act(async () => void (await getGym()))` waits for any second save, and for what the screen does after it.
- [After a save, Save does nothing for as long as My Gym is open] → Saving closes it, and nothing opens on top of it today. The old state worked the same way.

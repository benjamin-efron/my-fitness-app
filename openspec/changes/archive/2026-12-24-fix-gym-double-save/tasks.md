# Tasks

Read decisions 4 and 5 and Risks in `design.md` first. They say how to press Save while a save is held, and where a test has to start from to notice going back twice.

## 1. Get the tests ready

- [x] 1.1 Add `pressWithoutWaiting` in `src/testing/press.ts`, as decision 5 says, and use it in "goes back only once when the user goes back before the save finishes" in `src/app/calibrate/index.test.tsx`. Verify that the test passes, and that it fails while the `isFocused()` check is taken out of `src/app/calibrate/[id].tsx`. Put the check back.
- [x] 1.2 Move `src/app/gym/index.test.tsx` to the real router, as decision 4 says, before changing the app. "saves the ticked equipment and goes back" opens My Gym from Program and ends there. "goes home after saving when there is no screen to go back to" starts at `/gym` and ends at `/`. "saves nothing when left without tapping Save my gym" leaves by going back. Verify that every test in the file passes.

## 2. Save once, and move the user once

- [x] 2.1 Write these tests in `src/app/gym/index.test.tsx`. See the first two fail:
  - "saves and goes back once when Save is tapped twice before the screen redraws": opened from Program, with the save held. There's one transaction, and the user is at `/program`
  - "leaves the user where they went when they leave before the save finishes": opened from Home, tick Dumbbell, hold the save, tap Save, go back, open Program, then let the save finish. The user is still at `/program`, and the gym has dumbbell
  - "stays open when saving fails, and can be saved again": tick Dumbbell, and make the save fail. The user is still at `/gym` with Dumbbell ticked, and no gym is saved. Saving again goes back, and the gym has dumbbell. This passes before the fix, since it already works
  - "ignores a tap on Save after it has saved, while the screen is still closing": opened from Program, with the save held and Save tapped. In one `act`, let the save finish, wait for `getGym()`, and call the button's `onClick` again, since once My Gym has closed a tap does nothing with or without the guard. Then wait for `getGym()` again. There's one transaction, and the user is at `/program`. This passes before the fix too. Once 2.2 is done, check that it fails while the guard is also released after a save that worked, which decision 1 rules out. Undo that
- [x] 2.2 Change `save` in `src/app/gym/index.tsx`, as decisions 1 and 2 say. Verify that every test in `src/app/gym/` and `src/app/calibrate/` passes, and that "stays open when saving fails, and can be saved again" fails while the line in the `catch` that releases the guard is taken out. Put the line back.

## 3. Check the whole app

- [x] 3.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 3.2 Run `make coverage` and test what matters among the lines it lists. Then run `make check` and see it pass.

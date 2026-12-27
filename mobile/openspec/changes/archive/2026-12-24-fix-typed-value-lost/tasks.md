# Tasks

All tests go in `src/app/workout/index.test.tsx`, beside "a typed value that was not Set" unless another place fits better. "Without setting it" means without tapping Set or Done, or using the keyboard's Done key.

## 1. Use what's typed as it's typed

- [x] 1.1 Write these tests and see them fail:
  - "Finish saves a weight typed on a logged set", 135 to 125 without setting it, checking the finished workout, and the same for reps
  - "opening another exercise keeps what was typed", for weight and reps, on a logged set and one still to do
  - "closing the open exercise by its name keeps what was typed"
  - "a typed value is saved without another tap": type, unmount, render again, and the set has it, with its typed weight on the later sets still to do
  - "a number typed digit by digit ends at the whole number", 1, 12, 125, on the set and the later ones still to do, with earlier and logged sets unchanged
  - "text that stops being a value puts back what was there before typing", 12 then 12x, for weight and reps, including the later sets' weights when they differed from this set's
  - "clearing typed reps puts back the reps before typing"
  - "typing in one field and then the other keeps both": 150 for the weight, then Other and 8 reps, setting neither, and the saved set has both, with 150 on the later sets still to do
  - "Complete explains typed reps that are not valid on a set with no reps picked": 0 reps on a Pull-Up set, where Complete stays enabled, logs nothing and says why. This one passes already, and guards `canComplete`
- [x] 1.2 Apply each text change to the exercise as it was when the field opened, and simplify the taps that no longer need to, as decisions 1 and 2 in `design.md` say. Update the comments its "Where to look" names. Verify that the new tests and every test already in the file pass.

## 2. Explain text that isn't valid before leaving

- [x] 2.1 Write these tests and see them fail, except the last three, which guard what works today:
  - "Finish with a typed value that is not valid saves nothing and says why", for weight and reps: nothing finished, the text still there, and finishing works once it's fixed
  - "opening another exercise with a typed value that is not valid stays put and says why"
  - "closing the open exercise with a typed value that is not valid keeps it open and says why"
  - "scrolls to the set's controls when leaving is stopped", with layouts for the card, the logger and the controls
  - "a second tap right after Finish is stopped does nothing"
  - "Finish with nothing logged still offers to discard when a typed value is not valid"
  - "Discard works when a typed value is not valid"
  - "Finish with an untouched or empty reps field saves the reps logged"
- [x] 2.2 Have Finish and the exercise names ask the logger to close its field first, and scroll to the controls when it can't, as decisions 3 and 4 say. Verify that all the file's tests pass, and that `npx eslint src/components` finds nothing.

## 3. Check the whole app

- [x] 3.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 3.2 Run `make coverage` and test what matters among the lines it lists. Then run `make check` and see it pass.

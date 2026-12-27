# Tasks

All tests go in "double taps" in `src/app/workout/index.test.tsx`. Use `press` to open a field, then `fireEvent` for the two quick taps.

## 1. Ignore a second tap after Set

- [x] 1.1 Write these tests and see them fail, except the last, which guards what works today:
  - "a tap on Complete right after typed reps are set logs nothing", for Set and for the keyboard's Done key (`submitEditing`): type 12 reps on a set still to do, close the field, then tap Complete straight away. The set isn't logged and has 12 reps. After the guard's time has passed, Complete logs it at 12
  - the same for a typed weight of 145, for Set and for the Done key
  - "a second tap right after Set does not open the weight field again": tap the weight straight after Set, and the field stays closed
  - "Set with a typed value that is not valid says why without scrolling", for weight and reps
- [x] 1.2 Change `setTyped` and its comment, as both decisions in `design.md` say. Verify that the new tests and every test already in the file pass.

## 2. Check the whole app

- [x] 2.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 2.2 Run `make coverage` and test what matters among the lines it lists. Then run `make check` and see it pass.

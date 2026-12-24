# Tasks

All tests go in "a typed value that was not Set" in `src/app/workout/index.test.tsx`. Day 3 of `seededProgram()` is Pull-Up, with no weight and no reps.

## 1. Let − say why

- [x] 1.1 Write these tests. See them fail:
  - "− explains a typed weight that is not valid on a set that can't go lower", for a set with no weight and one at 0 lbs: type `1.2.3` and tap −. The weight message shows, the field stays open with `1.2.3` in it, and the saved sets are unchanged
  - "− explains typed reps that are not valid on a set with no weight": type 0 reps and tap −. The reps message shows, the field stays open with 0 in it, and the saved sets are unchanged
  - "− stays disabled while what's typed is valid but can't go lower", for a typed weight of `0` and a weight field emptied by the user. Type `1.2.3` first, see − enabled, then type the valid text and see it disabled again
- [x] 1.2 Name the check in `closeField` `typedInvalid`, pass it to `WorkoutSetControls`, and count it in `canLower`, as decisions 1 and 2 in `design.md` say. Add a short comment on why − takes the tap. Verify that the new tests and every test already in the file pass.

## 2. Check the whole app

- [x] 2.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 2.2 Run `make coverage` and test what matters among the lines it lists. Then run `make check` and see it pass.

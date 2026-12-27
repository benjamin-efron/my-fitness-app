# Tasks

All tests go in "a typed value that was not Set" in `src/app/workout/index.test.tsx`. Day 3 of `seededProgram()` is Pull-Up, with no weight and no reps.

## 1. Let Complete say why

- [x] 1.1 Write these tests. See them fail:
  - "Complete explains a typed weight that is not valid on a set with no reps picked": type `1.2.3` and tap Complete twice quickly, with `fireEvent.press`, then again once the guard's time has passed. The weight message shows, the field stays open with `1.2.3` in it, and the saved sets are unchanged
  - "Complete is disabled again once the typed weight is valid, on a set with no reps picked", for a weight of `50` and a weight field emptied by the user. Type `1.2.3` first, see Complete enabled, then type the valid text and see it disabled. Close the field with Set and see it still disabled, with no set logged
- [x] 1.2 Change `canComplete` and its comment, as decision 1 in `design.md` says. Verify that the new tests and every test already in the file pass, including "Complete works on a set with no reps picked once reps are typed" and those in "double taps".

## 2. Check the whole app

- [x] 2.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 2.2 Run `make coverage` and test what matters among the lines it lists. Then run `make check` and see it pass.

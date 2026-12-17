# Tasks

## 1. Screens inside Program

- [ ] 1.1 Change the target form to set weekly sets by tapping, starting at 3, and to show the muscle groups the exercise works by name under the sets. Verify with its component tests
- [ ] 1.2 Add the weekly target screen, for adding, changing and removing an exercise. Verify with tests that each change is saved, a double tap saves and goes back once, and Back changes nothing
- [ ] 1.3 Add the picker screen, starting on a muscle group when given one. Verify with tests for its filters, for an exercise already in the program, and that adding returns to where it started
- [ ] 1.4 Add the muscle group screen. Verify with tests for its direct and indirect exercises, sets to the next tier, and links
- [ ] 1.5 Add the warmup screen. Verify with tests that each toggle is saved

## 2. The Program page

- [ ] 2.1 Replace the overview with the three tabs, opening on Days when the link says so. Verify with tests for the groups that need sets coming first, marked mismatches, an empty program, and keeping the tab after going back
- [ ] 2.2 Move the Day Plan into the Days tab, saving each change. Verify with the Day Plan's current tests, changed for saving, and one for quick taps
- [ ] 2.3 Offer Undo after removing an exercise or a day. Verify with tests for both, and that it goes away after another change or leaving
- [ ] 2.4 Delete the old editor, Day Plan, `MuscleGroupTierDetail` and compact `DaySummary`. Verify that each old test was moved or is retired by a spec change, and that nothing still refers to them

## 3. The rest of the app

- [ ] 3.1 Rename "Program Builder" to "Program" on Home, Workout, This week and in `openspec/specs/exercise-calibration/spec.md`, and point the split-your-week links at the Days tab. Verify with those screens' tests, and that no "Program Builder" is left in `src/`, `e2e/` or the specs
- [ ] 3.2 Update `e2e/screens.spec.ts` for the new screens, and run `make screenshots`. Verify by looking at each picture

## 4. Checking it together

- [ ] 4.1 Compare every link in the code with `design/map.d2` and `design/program.d2`, and add each screen's file to the Program map
- [ ] 4.2 Run `make check`, and go through the prototype's four tasks in the real app with `make prototype`
- [ ] 4.3 Have a new subagent review the diff without the reasoning, and fix what's real
- [ ] 4.4 The user tries it in the browser and on an iPhone
- [ ] 4.5 After archiving, put the requirements in `program-builder` in the order the user meets them, since new ones land at the end. Verify that only the order changed

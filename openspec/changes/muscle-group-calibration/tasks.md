# Tasks

## 1. Filters

- [ ] 1.1 Add the matching rules to `src/exerciseFilters/`: name, every chosen muscle group, any chosen equipment, and how many exercises each muscle group would leave. Verify with unit tests for each requirement in the `exercise-filters` spec
- [ ] 1.2 Add loading the gym as the starting equipment, and keeping the choice while Calibration is open. Verify with tests with a gym, with none, and after opening Calibration again
- [ ] 1.3 Add the labels, "+ My gym", the count of exercises left, the Filters sheet and the message when nothing is left. Verify with tests that add, remove and clear filters

## 2. Calibrations

- [ ] 2.1 Let a saved calibration have no weight, reading 0 as none, and leave the weight blank when adding such an exercise to the program. Verify with tests of storage and the weekly target, including older saved data
- [ ] 2.2 Change the form: optional weight for the four kinds of exercise, Enjoyment with its meaning, time first, and saving while the stopwatch runs. Verify with tests, including one that fails on #27 before the fix
- [ ] 2.3 Show the last result on exercise cards, and say "Enjoyment" in Program's day summary. Verify with tests in Calibration and Program's picker

## 3. Calibration's screens

- [ ] 3.1 Rebuild the first screen: the 12 muscle groups with their counts, uncovered ones first, and search across every exercise. Verify with tests for nothing calibrated, some groups covered, and all covered
- [ ] 3.2 Add a muscle group's screen with its two tabs and the filters. Verify with tests that go from a muscle group through a calibration and back
- [ ] 3.3 Delete the coverage summary and sheet, and "Hide calibrated". Verify that nothing still uses them and the types check

## 4. Maps, pictures and the whole app

- [ ] 4.1 Compare the app with the maps in `design/`, and either update them or confirm they still match. Verify with `make d2-check` and by looking at the drawn maps
- [ ] 4.2 Update the pictures in `e2e/` and look at each changed one, at 375 points wide too. Verify with `make screenshots`
- [ ] 4.3 Do the prototype's tasks in the real app in a browser, then run `make check`

## Workflow follow-up

- Have a new subagent review the diff, and fix what's real.
- Archive the change in this pull request, then delete `prototypes/calibration/`.

# Tasks

The tests go in `src/app/calibrate/index.test.tsx`, which already covers a muscle group's page. Use its made-up exercises and helpers.

## 1. Share the search field

- [x] 1.1 Move the search field out of `src/app/calibrate/index.tsx` into `src/exerciseFilters/SearchField.tsx`, as decision 5 in `design.md` says. Verify that the existing tests under "searching" still pass unchanged.

## 2. Search a muscle group's exercises

- [x] 2.1 Write these tests in a new `describe`, "searching a muscle group", and see them fail:
  - "lists only the group's exercises with that name": in biceps, search for "fat". Only Fat Grip Curl is listed. Searching for "bench", which is a chest exercise, lists nothing
  - "keeps direct exercises before indirect ones": in chest, a search for "u" lists Pull-Up, which works it indirectly, after Dumbbell Fly
  - "searches the calibrated ones too, and counts the matches": Dumbbell Curl and Fat Grip Curl are calibrated. In biceps, a search for "dumbbell" shows "Calibrated (1)" and "Nothing left to calibrate here has “dumbbell” in its name." The Calibrated tab then lists only Dumbbell Curl, with the search still there
  - "says when no calibrated one has that name": the Calibrated tab says "Nothing calibrated here has “zzz” in its name.", and goes back to "Nothing calibrated for this muscle group yet." once the search is cleared with nothing calibrated
  - "applies the search and the filters together": the gym has only dumbbell. In biceps, "band" lists nothing and says "No exercises match these filters.", and not that nothing has that name. After "Clear filters", Band Curl is listed, the search is still there, and the count is "1 exercise"
  - "doesn't blame the filters when no name matches": the gym has only dumbbell. In biceps, "zzz" says "Nothing left to calibrate here has “zzz” in its name.", and not "No exercises match these filters."
  - "blames neither the filters nor a search when everything is calibrated": the gym has only dumbbell, and Pull-Up, the only lats exercise, is calibrated. With no search, lats shows "0 exercises", without "No exercises match these filters." or any "Nothing left to calibrate here" message
  - "treats only spaces as no search": with nothing calibrated, type "  " in biceps. All its exercises are listed, and the Calibrated tab says "Nothing calibrated for this muscle group yet.", not that nothing has “” in its name
  - "counts only matches when choosing another muscle group": in biceps, search for "band". The filter sheet shows forearms with 0 left
  - "keeps the search after calibrating one": in biceps, search for "curl" and calibrate Fat Grip Curl. Back on the page, the search is still there, and Band Curl and Dumbbell Curl are listed
  - "starts empty for the next muscle group": search biceps for "curl", go back and open chest. Its search is empty, and all its exercises are listed
- [x] 2.2 Add the search to `src/app/calibrate/group/[group].tsx`, and change when `FilterBar` blames the filters, as decisions 1 to 4 and 6 say. Update the comment above the page's component. Verify that every test in `src/app/calibrate/` and `src/exerciseFilters/` passes, without changing the existing ones.

## 3. Check the whole app

- [x] 3.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 3.2 Run `make coverage` and test what matters among the lines it lists. Then run `EXPO_OFFLINE=1 make check` and see it pass.

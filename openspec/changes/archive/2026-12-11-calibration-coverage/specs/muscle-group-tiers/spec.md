## ADDED Requirements

### Requirement: Calibration coverage rows

`coverageRows(calibratedIds, exerciseDb)` SHALL describe what the calibrated exercises cover, with one row for each of the 12 muscle groups in `MUSCLE_GROUPS`. Each row SHALL list the calibrated exercises that work the group directly (the group is one of the exercise's primary muscles) and, separately, those that work it indirectly (the group is only one of its secondary muscles). An exercise that lists the group as both a primary and a secondary muscle SHALL be listed once, as direct. Within each list, exercises SHALL be ordered alphabetically by name. Calibrated ids that are not in the exercise database are ignored.

A group SHALL count as covered when at least one calibrated exercise works it directly. Calibration has no weekly sets, so coverage has no tiers or bars.

The rows SHALL be ordered with the missing groups first: groups with no calibrated exercise, then groups worked only indirectly, then covered groups by their number of direct exercises, fewest first. Ties SHALL be broken alphabetically by muscle group identifier, as in the drill-in.

#### Scenario: Nothing calibrated

- **WHEN** no exercise is calibrated
- **THEN** there are 12 rows, none covered and none listing an exercise

#### Scenario: Direct and indirect exercises

- **WHEN** Bench Press (primary `chest`, secondary `triceps` and `shoulders`) and Dip (primary `triceps`, secondary `chest`) are calibrated and Squat is not
- **THEN** the `chest` row lists Bench Press as direct and Dip as indirect, the `triceps` row lists Dip as direct and Bench Press as indirect, and no row lists Squat

#### Scenario: Covered needs a direct exercise

- **WHEN** only Bench Press is calibrated
- **THEN** `chest` is covered, while `shoulders`, worked only indirectly, and `calves`, worked not at all, are not

#### Scenario: Missing groups first

- **WHEN** Bench Press, Push-Up (primary `chest`, secondary `triceps`), Dip and Curl (primary `biceps`) are calibrated
- **THEN** the rows are the eight groups with nothing in alphabetical order, then `shoulders` (indirect only), then `biceps` and `triceps` (one direct exercise each), then `chest` (two)

#### Scenario: Exercise order within a group

- **WHEN** Push-Up, Bench Press and Cable Flye, all with primary `chest`, are calibrated, listed in that order in the database
- **THEN** the `chest` row lists them as Bench Press, Cable Flye, Push-Up

#### Scenario: A group listed as both primary and secondary

- **WHEN** a calibrated exercise lists `chest` as both a primary and a secondary muscle
- **THEN** the `chest` row lists it once, as direct

#### Scenario: Calibrated id not in the database

- **WHEN** an id is calibrated that the exercise database doesn't have
- **THEN** no row lists it

### Requirement: Calibration coverage summary

`CalibrationCoverage` SHALL show a compact summary of the coverage rows as one pressable card with the accessibility role "button" and the label "Show muscle group coverage". Its first line SHALL read "N of 12 muscle groups covered", or "All 12 muscle groups covered" when every group is covered. When some but not all groups are covered, a second line, at most two lines tall, SHALL read "Missing: " followed by the readable names (see `displayName` in `exercise-calibration`) of the groups that are not covered, comma-separated, in the rows' order. When no group is covered it SHALL read "Calibrate an exercise to start covering them." instead of naming all 12. When every group is covered there SHALL be no second line.

#### Scenario: Some groups missing

- **WHEN** nine groups are covered, `calves` and `forearms` have no calibrated exercise, and `shoulders` is worked only indirectly
- **THEN** the summary reads "9 of 12 muscle groups covered" and "Missing: Calves, Forearms, Shoulders"

#### Scenario: One group missing

- **WHEN** every group but `upper_back` is covered
- **THEN** the summary reads "11 of 12 muscle groups covered" and "Missing: Upper back"

#### Scenario: Every group covered

- **WHEN** every group is covered
- **THEN** the summary reads "All 12 muscle groups covered" and names no missing group

#### Scenario: Nothing covered

- **WHEN** no group is covered
- **THEN** the summary reads "0 of 12 muscle groups covered" and "Calibrate an exercise to start covering them."

### Requirement: Calibration coverage sheet

Tapping the coverage summary SHALL close the keyboard if one is open and open the coverage sheet, which slides up over the current screen (an iOS page sheet) like the drill-in. The sheet SHALL have the heading "Muscle group coverage" and a "Done" button at its top. Tapping Done, or swiping the sheet down, SHALL close it. Under a line explaining that a group is covered when a calibrated exercise works it directly, the sheet SHALL show one row for each of the 12 muscle groups, in the coverage rows' order. Each row SHALL show:

- the group's readable name, and "Covered" or "Not covered";
- one line for each direct exercise, reading its name, then one line for each indirect exercise, reading `<name> · indirect`; or, when no calibrated exercise works the group, "No calibrated exercise works this yet." instead;
- a "Show exercises" button, labeled "Show <group> exercises" with the group's readable name. Tapping it SHALL close the sheet and hand the group to the screen, which filters its exercise list to it (see `exercise-calibration`).

#### Scenario: Opening the sheet

- **WHEN** the user taps the coverage summary
- **THEN** the keyboard is closed and a page sheet titled "Muscle group coverage" opens with one row for each of the 12 muscle groups, missing groups first

#### Scenario: A group's exercises

- **WHEN** Bench Press, Push-Up and Dip are calibrated
- **THEN** the `chest` row reads "Chest", "Covered", "Bench Press", "Push-Up" and "Dip · indirect", and the `triceps` row reads "Triceps", "Covered", "Dip", "Bench Press · indirect" and "Push-Up · indirect"

#### Scenario: A group worked only indirectly

- **WHEN** only Bench Press is calibrated
- **THEN** the `shoulders` row reads "Shoulders", "Not covered" and "Bench Press · indirect"

#### Scenario: A group with nothing

- **WHEN** no calibrated exercise works `upper_back`
- **THEN** its row reads "Upper back", "Not covered" and "No calibrated exercise works this yet."

#### Scenario: Closing with Done

- **WHEN** the sheet is open and the user taps Done
- **THEN** the sheet closes and the summary is still shown

#### Scenario: Swiping the sheet down

- **WHEN** the sheet is open and the user swipes it down
- **THEN** the sheet closes

#### Scenario: Showing a group's exercises

- **WHEN** the sheet is open and the user taps "Show Calves exercises"
- **THEN** the sheet closes and the screen is handed `calves`

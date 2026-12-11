## ADDED Requirements

### Requirement: Muscle group coverage on the list

The `/calibrate` screen SHALL show the calibration coverage summary (see `muscle-group-tiers`) above the search field and filters, for the exercises calibrated at the moment, so it stays current with the list's calibration status each time the screen gains focus. Tapping it opens the coverage sheet. Tapping a group's "Show exercises" button in the sheet SHALL set the muscle group filter to exactly that group, replacing any groups already selected, clear the search text, and turn "Secondary matches first" off, leaving the equipment filter and "Hide calibrated" as they were. The list then shows that group's exercises with the target muscle group sort, direct matches first. Clearing the search keeps leftover text from hiding the group's exercises.

#### Scenario: Coverage follows calibrations

- **WHEN** no calibrated exercise works a tracked muscle group directly, and the user returns to the list after calibrating an exercise with primary `chest` and `triceps` and secondary `shoulders` and `biceps`, and one with primary `glutes`
- **THEN** the summary changes from "0 of 12 muscle groups covered" to "3 of 12 muscle groups covered", names the nine missing groups, and the sheet's `chest` row lists the first exercise directly and its `biceps` row lists it as indirect

#### Scenario: Filtering to a group from the sheet

- **WHEN** `glutes` is selected in the muscle group filter, and the user opens the coverage sheet and taps "Show Forearms exercises"
- **THEN** the sheet closes, the "Muscles" button reads "Forearms", and only exercises that work `forearms` are listed

#### Scenario: A leftover search when filtering from the sheet

- **WHEN** `glutes` is selected with "Secondary matches first" on and a search that matches none of its exercises, and the user taps "Show Glutes exercises" in the coverage sheet
- **THEN** the search is cleared, "Secondary matches first" is off, and the glutes exercises are listed with direct matches first

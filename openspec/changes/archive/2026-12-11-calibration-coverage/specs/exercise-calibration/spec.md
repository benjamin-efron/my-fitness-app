## ADDED Requirements

### Requirement: Muscle group coverage on the list

The `/calibrate` screen SHALL show the calibration coverage summary (see `muscle-group-tiers`) above the search field and filters, for the exercises calibrated at the moment, so it stays current with the list's calibration status each time the screen gains focus. Tapping it opens the coverage sheet. Tapping a group's "Show exercises" button in the sheet SHALL set the muscle group filter to exactly that group, replacing any groups already selected, and leave the search text, the equipment filter and "Hide calibrated" as they were. The list then shows that group's exercises with the target muscle group sort, as for any single selected group.

#### Scenario: Coverage follows calibrations

- **WHEN** no calibrated exercise works a tracked muscle group directly, and the user returns to the list after calibrating an exercise with primary `chest` and `triceps` and secondary `shoulders` and `biceps`, and one with primary `glutes`
- **THEN** the summary changes from "0 of 12 muscle groups covered" to "3 of 12 muscle groups covered", names the nine missing groups, and the sheet's `chest` row lists the first exercise directly and its `biceps` row lists it as indirect

#### Scenario: Filtering to a group from the sheet

- **WHEN** `glutes` is selected in the muscle group filter, and the user opens the coverage sheet and taps "Show Forearms exercises"
- **THEN** the sheet closes, the "Muscles" button reads "Forearms", and only exercises that work `forearms` are listed

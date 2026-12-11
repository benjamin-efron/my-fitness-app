## MODIFIED Requirements

### Requirement: Filters combine and are transient

Search, hide-calibrated, the muscle group filter, the equipment filter and, while a gym is saved, "My gym only" (see `my-gym`) SHALL all apply together, so an exercise is listed only if it passes every active one. All of this state is in-memory screen state and MUST NOT be written to storage. The saved gym itself belongs to `my-gym`; only whether "My gym only" is on is screen state here.

#### Scenario: Muscle and equipment filters together

- **WHEN** the user selects muscle group `chest` and equipment `barbell`
- **THEN** only exercises that match `chest` and also include `barbell` remain listed

### Requirement: Muscle group coverage on the list

The `/calibrate` screen SHALL show the calibration coverage summary (see `muscle-group-tiers`) above the search field and filters, for the exercises calibrated at the moment, so it stays current with the list's calibration status each time the screen gains focus. The summary counts every calibrated exercise, whether or not the list currently shows it. Tapping it opens the coverage sheet. Tapping a group's "Show exercises" button in the sheet SHALL set the muscle group filter to exactly that group, replacing any groups already selected, clear the search text, and turn "Secondary matches first" off, leaving the equipment filter, "Hide calibrated" and "My gym only" as they were. The list then shows that group's exercises with the target muscle group sort, direct matches first. Clearing the search keeps leftover text from hiding the group's exercises.

#### Scenario: Coverage follows calibrations

- **WHEN** no calibrated exercise works a tracked muscle group directly, and the user returns to the list after calibrating an exercise with primary `chest` and `triceps` and secondary `shoulders` and `biceps`, and one with primary `glutes`
- **THEN** the summary changes from "0 of 12 muscle groups covered" to "3 of 12 muscle groups covered", names the nine missing groups, and the sheet's `chest` row lists the first exercise directly and its `biceps` row lists it as indirect

#### Scenario: Filtering to a group from the sheet

- **WHEN** `glutes` is selected in the muscle group filter, and the user opens the coverage sheet and taps "Show Forearms exercises"
- **THEN** the sheet closes, the "Muscles" button reads "Forearms", and only exercises that work `forearms` are listed

#### Scenario: A leftover search when filtering from the sheet

- **WHEN** `glutes` is selected with "Secondary matches first" on and a search that matches none of its exercises, and the user taps "Show Glutes exercises" in the coverage sheet
- **THEN** the search is cleared, "Secondary matches first" is off, and the glutes exercises are listed with direct matches first

#### Scenario: My gym only when filtering from the sheet

- **WHEN** a gym is saved, "My gym only" is off, and the user taps "Show Forearms exercises" in the coverage sheet
- **THEN** "My gym only" is still off, and the forearms exercises the gym can't do are listed

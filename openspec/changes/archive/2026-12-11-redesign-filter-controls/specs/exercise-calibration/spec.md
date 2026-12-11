## ADDED Requirements

### Requirement: Filter controls

The muscle group filter and the equipment filter SHALL each be shown as one button under the search field, labeled "Muscles" and "Equipment", that also shows what that filter has selected: "Any" with nothing selected, the readable names with one or two selected ("Chest, Lats"), and the first selected name plus a count of the rest with three or more ("Chest +2"). Names in a summary follow the panel's option order, not the order they were tapped. A button whose filter has a selection SHALL look selected.

Tapping a button SHALL open that filter's panel below the buttons, showing every option at once as chips that wrap onto new lines, with no sideways scrolling. Tapping the same button again, or the panel's "Done", SHALL close it. At most one panel SHALL be open at a time: opening one closes the other. A panel SHALL offer "Clear", shown only while its filter has a selection, which deselects every option in that filter. Both panels start closed.

Muscle group options SHALL be listed in the order of `MUSCLE_GROUPS` (the order the Program overview's Set counts chips use), with any group from the database not in that list after them. Equipment options SHALL be listed alphabetically by readable name.

The calibration list and the Program Builder exercise picker SHALL share these controls.

#### Scenario: Nothing selected

- **WHEN** the list is first shown
- **THEN** the "Muscles" and "Equipment" buttons both read "Any" and no filter options are shown

#### Scenario: Opening a filter

- **WHEN** the user taps "Muscles"
- **THEN** a chip for every muscle group is shown

#### Scenario: One panel at a time

- **WHEN** the muscle group panel is open and the user taps "Equipment"
- **THEN** the equipment chips are shown and the muscle group chips are not

#### Scenario: Closing a filter

- **WHEN** a panel is open and the user taps "Done" or taps that filter's button again
- **THEN** the panel closes and its selection is kept

#### Scenario: Selection summary

- **WHEN** the user selects Lats, then Chest, then Biceps
- **THEN** the "Muscles" button reads "Lats", then "Chest, Lats", then "Chest +2", including after the panel is closed

#### Scenario: Clearing a filter

- **WHEN** the user taps "Clear" in a panel with options selected
- **THEN** every option in that filter is deselected, the list is no longer narrowed by it, and its button reads "Any"

#### Scenario: Option order

- **WHEN** a panel is open
- **THEN** muscle groups are listed in `MUSCLE_GROUPS` order and equipment types alphabetically by readable name

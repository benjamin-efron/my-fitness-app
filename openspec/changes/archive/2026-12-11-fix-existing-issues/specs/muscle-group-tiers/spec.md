## MODIFIED Requirements

### Requirement: Filtered detail view

`MuscleGroupTierDetail` SHALL show a selectable chip for each of the 12 muscle groups, labeled with its readable name (see `displayName` in `exercise-calibration`), with none selected initially, and render a bar only for each selected group, labeled with that group's readable name. When between 1 and 3 groups are selected, each bar SHALL additionally show its exact numbers: "N effective sets" and, except at tier 5, "N to next tier". With 4 or more groups selected the numbers SHALL be hidden.

The Program overview shows this view in a "Set counts" section under the summary view. The Weekly Plan editor shows only the summary view.

#### Scenario: Readable labels

- **WHEN** the detail view is rendered and the user selects `upper_back`
- **THEN** its chip and its bar's label read "Upper back"

#### Scenario: Narrow selection

- **WHEN** the user selects one group that is at tier 4 with 6 effective sets
- **THEN** one bar is shown with "6 effective sets" and "2 to next tier"

#### Scenario: Tier 5 group selected

- **WHEN** the user selects a group that is at tier 5
- **THEN** its effective sets are shown and no "to next tier" value is shown

#### Scenario: Wide selection

- **WHEN** the user selects 4 groups
- **THEN** four bars are shown without numbers

# Spec Delta

## MODIFIED Requirements

### Requirement: Muscle groups that need sets come first

The program SHALL list all 12 muscle groups with their tier, bar, and direct and indirect sets, starting with the groups that have no tier yet. For each group, the user can see what its tier gives them, how close the next one is and which exercises work it, and can add another.

#### Scenario: A group with no sets is near the top

- **WHEN** chest is at tier 3 and nothing in the program works calves
- **THEN** calves are listed before chest, as having no sets

#### Scenario: Each group shows where its sets come from

- **WHEN** chest gets 6 direct sets from Bench Press and 4 indirect sets from Pull-Up
- **THEN** chest shows both exercises with their sets, with Pull-Up as indirect, and the user can change either one's target

# Spec Delta

## ADDED Requirements

### Requirement: Muscle groups with no tier yet are listed first

The program SHALL list all 12 muscle groups with their tier, bar, and direct and indirect sets, starting with the groups that have no tier yet.

#### Scenario: A group with no sets comes before one with a tier

- **WHEN** chest is at tier 3 and nothing in the program works calves
- **THEN** calves are listed before chest, as having no sets

### Requirement: Each muscle group shows what it gets and where from

For each muscle group, the user SHALL be able to see what its tier gives them, how close the next one is and which exercises work it. They can change those exercises' targets or add another exercise from there.

#### Scenario: Indirect exercises are told apart from direct ones

- **WHEN** chest gets 6 direct sets from Bench Press and 4 indirect sets from Pull-Up
- **THEN** chest shows both exercises with their sets, with Pull-Up as indirect

## REMOVED Requirements

### Requirement: Muscle groups that need sets come first

**Reason**: It covered two rules, and its title only said one of them.

**Migration**: Replaced by "Muscle groups with no tier yet are listed first" and "Each muscle group shows what it gets and where from".

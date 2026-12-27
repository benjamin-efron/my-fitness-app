## REMOVED Requirements

### Requirement: A longer bar always means a higher tier or more progress

**Reason**: It described how the bar is drawn rather than what the user can tell from it. It's replaced by "How far each group is through the tiers can be seen and compared".

**Migration**: None.

### Requirement: An exercise's share of the week stands out

**Reason**: It described how the share is drawn, and repeated the tier preview that `program-builder` already promises. It's replaced by "An exercise's share of a group's progress can be told apart".

**Migration**: None.

## ADDED Requirements

### Requirement: How far each group is through the tiers can be seen and compared

Each group SHALL show how far it is through the five tiers, so groups can be compared at a glance. Tiers it has reached count in full, and the next one counts in proportion to its effective sets between this tier's number and the next's. A group with no tier yet still shows its progress toward tier 1.

#### Scenario: Groups further along show as further along

- **WHEN** chest has 8 direct sets and hamstrings have 3
- **THEN** chest shows 4 of 5 tiers reached, and hamstrings show tier 1 and half of the way to tier 2

#### Scenario: Progress shows before the first tier

- **WHEN** a group has 1 direct set
- **THEN** it shows as halfway to tier 1, with no tier yet

### Requirement: An exercise's share of a group's progress can be told apart

While the user sets an exercise's weekly sets, each group it works SHALL show how much of its progress comes from those sets, apart from the rest of the program. The tier it would reach is in `program-builder`. Where indirect sets count for less toward the next tier, an added set may not show until there are more.

#### Scenario: The exercise's share covers every tier it adds

- **WHEN** chest gets 2 direct sets from Dip, and the user sets Bench Press to 6, all direct
- **THEN** chest shows tier 1 as coming from the rest of the program, and tiers 2 to 4 from Bench Press

#### Scenario: Sets that don't reach a tier still show

- **WHEN** nothing works calves yet, and the user sets 1 weekly set of Calf Raise
- **THEN** calves show as halfway to tier 1, all of it from Calf Raise, with no tier yet

# Spec Delta

## MODIFIED Requirements

### Requirement: An exercise's share of a group's progress can be told apart

While the user sets an exercise's weekly sets, each group it works SHALL show how much of its progress comes from those sets, apart from the rest of the program. However small it is, that share is easy to notice. The tier it would reach is in `program-builder`. Where indirect sets count for less toward the next tier, an added set may not show until there are more.

#### Scenario: The exercise's share covers every tier it adds

- **WHEN** chest gets 2 direct sets from Dip, and the user sets Bench Press to 6, all direct
- **THEN** chest shows tier 1 as coming from the rest of the program, and tiers 2 to 4 from Bench Press

#### Scenario: Sets that don't reach a tier still show

- **WHEN** nothing works calves yet, and the user sets 1 weekly set of Calf Raise
- **THEN** calves show as halfway to tier 1, all of it from Calf Raise, with no tier yet

#### Scenario: Even one indirect set is easy to notice

- **WHEN** chest gets 8 direct sets from Bench Press, and the user sets 1 weekly set of Overhead Press, which works chest indirectly
- **THEN** the eighth of the way from tier 4 to tier 5 that comes from Overhead Press is easy to notice, and to tell apart from the rest

## ADDED Requirements

### Requirement: Progress can be followed as the sets change

While the user changes an exercise's weekly sets, each group's progress SHALL move briefly from where it was to its new place, so going up or down a tier can be followed. It never makes the user wait: the sets can be changed again at any time, and progress goes straight on to the newest number. Everywhere else, and when it first shows, progress is in its place at once. With iOS's Reduce Motion on, it never moves.

#### Scenario: Moving up a tier is gradual

- **WHEN** chest is at tier 1 with 3 direct sets, all from Bench Press, and the user raises Bench Press to 4
- **THEN** chest's progress moves from halfway to tier 2 up to tier 2, rather than jumping there

#### Scenario: Quick changes end at the last number

- **WHEN** the user raises Bench Press from 3 sets to 6 and lowers it to 5, faster than progress moves
- **THEN** each change counts, and progress goes on from wherever it is to 5 sets, without playing each step in turn

#### Scenario: Opening a target doesn't move anything

- **WHEN** the user opens Bench Press's target at 6 weekly sets
- **THEN** each group's progress is in its place from the start

#### Scenario: Reduce Motion is followed as soon as it's changed

- **WHEN** the user turns on Reduce Motion while the app is open, comes back and changes the weekly sets
- **THEN** progress is in its new place at once

## MODIFIED Requirements

### Requirement: A light week's sets

A light week SHALL start with each exercise's usual sets minus those logged this week. It then drops one set at a time until any further drop would put a muscle group below its usual tier, counting this week's logged sets. Each set comes from the exercise with the most sets left that can spare one or, on a tie, the one later in the program.

#### Scenario: Trimming to the bottom of each tier

- **WHEN** the days hold 7 sets of Bench Press (primary chest, secondary triceps), 5 of Squat (primary quads, secondary glutes) and 3 of Pull-Up (primary lats, secondary biceps), with nothing logged
- **THEN** the light week has 6, 4 and 2, with chest still at tier 3, quads at tier 2 and lats at tier 1

#### Scenario: Keeping tier 5

- **WHEN** the days hold 12 sets of an exercise that works only chest
- **THEN** the light week keeps all 12, since 11 would drop chest to tier 4

#### Scenario: A tie

- **WHEN** three exercises that work only chest have 4, 4 and 1 sets, in that order
- **THEN** the light week has 4, 3 and 1

#### Scenario: Nothing to spare

- **WHEN** every muscle group is already at the bottom of its tier
- **THEN** the light week keeps every set, and says none can go without dropping a tier

### Requirement: Choosing what to push

For a big week, the user SHALL pick which muscle groups to push up a tier. Each shows its usual tier, or "No tier yet", and, once picked, the tier it reaches. A group can't be picked if it's already at tier 5, or if no exercise on the days works it as a primary muscle.

#### Scenario: Picking a group

- **WHEN** chest is usually at tier 3 and the user picks it
- **THEN** it shows going from tier 3 to tier 4

#### Scenario: Picking a group with no tier yet

- **WHEN** chest has 1 set on the days and the user picks it
- **THEN** it shows going from no tier to tier 1

#### Scenario: Pushing to tier 5

- **WHEN** chest has 8 direct sets on the days, so it's at tier 4
- **THEN** it can be picked, and gets 4 extra sets to reach tier 5

#### Scenario: Worked only indirectly

- **WHEN** glutes are worked only as a secondary muscle of Squat
- **THEN** glutes can't be picked, and the reason is shown

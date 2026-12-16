# flexible-weeks Specification

## Purpose

Lets one week be lighter or bigger without redesigning the program. On a low-energy week, a light week fits the program into fewer sessions and still reaches the bottom of each muscle group's tier. On a high-energy week, a big week adds sets to push chosen muscle groups up a tier (see `muscle-group-tiers`).

## Requirements

### Requirement: Changing only this week

A light or big week SHALL be reachable from the home screen and apply only to the current week, Monday to Sunday as `history` counts weeks. It never changes the program. The program has to be split into days first; if it isn't, the screen says so and leads to where that's done.

#### Scenario: The next week

- **WHEN** a light week is in use on Sunday night and Monday comes
- **THEN** the program's own days are back

### Requirement: The usual week

Light and big weeks SHALL both start from the sets placed on the program's days, since that's what a usual week really holds. Weekly targets that don't match the days make no difference, and an exercise on no day is left out.

#### Scenario: A target above its days

- **WHEN** Bench Press has a weekly target of 10 but only 7 sets on the days
- **THEN** light and big weeks both start from 7

### Requirement: Seeing it before using it

The week's days, with their exercises and sets, and its muscle group bars SHALL be shown before anything is saved. A light week shows how its total compares to what's left of the usual week. A big week shows them once a muscle group is picked, marking the added sets and previewing them on the bars.

#### Scenario: Looking without choosing

- **WHEN** the user looks at a light week and leaves without using it
- **THEN** the week is unchanged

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

### Requirement: Counting what's already done

A light week SHALL count every set from finished workouts that started this week, as `history` counts weeks. Sets of exercises that aren't in the usual week count toward the tiers too, but those exercises aren't added to the light week.

#### Scenario: Partway through the week

- **WHEN** 3 sets of Bench Press are logged this week, in the program from "Trimming to the bottom of each tier"
- **THEN** the light week has 3 more sets of Bench Press, 4 of Squat and 2 of Pull-Up

#### Scenario: Everything already done

- **WHEN** this week's logged sets already keep every muscle group at its usual tier
- **THEN** it says nothing is left this week, and there's no light week to use

### Requirement: How many sessions

The user SHALL choose how many sessions a light week takes, from 1 to one fewer than the program's days with exercises. A new light week starts at the most allowed. A session is never empty, so there may be fewer to choose from when little is left.

#### Scenario: Three training days

- **WHEN** the program has exercises on three days
- **THEN** the light week starts at 2 sessions and can go down to 1

#### Scenario: One training day

- **WHEN** the program has exercises on only one day
- **THEN** the light week is 1 session, still with the trimmed sets

### Requirement: Filling the sessions

Going through the exercises in program order, each one's sets SHALL be split as evenly as possible over as many sessions as the days it's usually on, or fewer if there aren't enough sessions or sets. The bigger shares are placed first. Each share goes to the session with the fewest sets so far that doesn't have the exercise yet or, on a tie, the earliest.

#### Scenario: Two sessions

- **WHEN** a light week has 6 sets of Bench Press and 4 of Squat, each usually on two days, and 2 of Pull-Up, usually on one
- **THEN** Day 1 has 3 Bench Press, 2 Squat and 2 Pull-Up, and Day 2 has 3 Bench Press and 2 Squat

#### Scenario: An uneven split

- **WHEN** an exercise usually on two days has 5 sets in 2 sessions
- **THEN** they're split 3 and 2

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

### Requirement: A big week's extra sets

For each picked group, sets SHALL be added one at a time until it's a tier above its usual one. They go to the exercise with the most sets on the days that works the group as a primary muscle or, on a tie, the first in the program. Sets added for one group count toward the next, taken in the order the groups are listed. Sets already logged this week make no difference.

#### Scenario: Two exercises for one group

- **WHEN** two exercises work chest directly, with 3 and 4 sets on the days, and the user picks chest
- **THEN** the extra sets go to the one with 4

#### Scenario: One group lifts another

- **WHEN** the sets added for one picked group already move a second one up a tier
- **THEN** the second gets no extra sets of its own

### Requirement: Where the extra sets go

Each extra set SHALL go to a day that already has the exercise: the one with the fewest sets in all or, on a tie, the earliest. A big week never adds a day.

#### Scenario: Two days with the exercise

- **WHEN** Bench Press is on Day 1, with 7 sets in all, and Day 3, with 5, and needs 1 extra set
- **THEN** it goes on Day 3

#### Scenario: Several sets

- **WHEN** an exercise needs 3 extra sets and is on Day 1, with 5 sets in all, and Day 2, with 4
- **THEN** they go to Day 2, then Day 1, then Day 2

### Requirement: Using a light or big week

Using a light or big week SHALL replace any other for this week, and `workout-tracker` then offers its days. It keeps the sets it had when it was saved, except for exercises since removed from the program. The user can see which is in use, with what they chose, and go back to the usual plan at any time.

#### Scenario: Opening it again

- **WHEN** a big week for chest is in use and the user opens the screen
- **THEN** it says so, with chest still picked

#### Scenario: Going back to the usual plan

- **WHEN** a light week is in use and the user goes back to the usual plan
- **THEN** the workout tracker offers the program's days again

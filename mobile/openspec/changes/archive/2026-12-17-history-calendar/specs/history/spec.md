# Spec Delta

## ADDED Requirements

### Requirement: This week's workouts come first

History SHALL always show how many workouts have been finished this week, without the user looking for it.

#### Scenario: Looking at an earlier month doesn't hide this week

- **WHEN** 2 workouts are finished this week, and the user looks back at October
- **THEN** it still says 2 workouts this week

### Requirement: Every month since the first workout can be seen

History SHALL show a month at a time, starting with this month and going back to the month of the first finished workout. An unfinished workout doesn't count.

#### Scenario: Weeks off show as weeks with no workouts

- **WHEN** there were workouts in the weeks of November 9 and November 23, and none between
- **THEN** the week of November 16 shows 0 workouts

#### Scenario: A week split between two months is whole in both

- **WHEN** the week of November 30 has workouts on Monday, November 30 and Wednesday, December 2
- **THEN** November and December both show that week with 2 workouts and both days marked

#### Scenario: With no workouts yet, the way to start one is offered

- **WHEN** no workout has been finished
- **THEN** the user is told so and led to starting one

### Requirement: Any past workout can be looked back on

The user SHALL be able to see what they did in any finished workout: every logged set with its reps and weight, and the exercises they skipped.

#### Scenario: The workout just finished is already showing

- **WHEN** the user finishes a workout and then opens History
- **THEN** that workout's sets are shown, without picking its day

#### Scenario: A skipped exercise is shown as skipped

- **WHEN** a workout planned Bench Press and Squat, and only 2 sets of Bench Press at 9 reps and 135 lbs were logged
- **THEN** it shows both sets of Bench Press at 9 reps and 135 lbs, and Squat as skipped

#### Scenario: A day with two workouts shows both

- **WHEN** the user picks a Friday with two workouts
- **THEN** both are shown, in the order they were done

## REMOVED Requirements

### Requirement: Every week since the first workout is accounted for

**Reason**: Replaced by "Every month since the first workout can be seen", now that History is a calendar. Weeks off show as weeks with no workouts, instead of one entry saying how long they lasted.
**Migration**: None.

### Requirement: Each week shows how much each muscle group got

**Reason**: The user opens History to see how often they train and what they did, and the bars don't answer either.
**Migration**: None. Every logged set is still saved, so the bars could come back.

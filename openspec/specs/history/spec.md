# history Specification

## Purpose

Answers how often the user is working out, and roughly how much, at a glance. It also keeps every past workout to look back on, so nothing finished is lost from view.

## Requirements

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

### Requirement: Each week shows how often and how much

Each week with workouts SHALL show how many workouts and sets were done, and on which days.

#### Scenario: Two workouts on one day count as two

- **WHEN** a week's only workouts are two on Friday, with 5 and 4 sets logged
- **THEN** it shows 2 workouts and 9 sets, with only Friday marked

#### Scenario: Planned sets that weren't done don't count

- **WHEN** a week's only workout planned 4 sets of Squat and 1 was logged
- **THEN** the week shows 1 set

### Requirement: Weeks run from Monday to Sunday

A week SHALL start on Monday and end on Sunday, in the phone's local time. A workout counts on the day it started.

#### Scenario: A workout that runs past midnight counts on the day it started

- **WHEN** a workout starts at 11:30 PM on Sunday and finishes on Monday
- **THEN** it counts on Sunday, in the week that's ending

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

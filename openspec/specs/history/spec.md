# history Specification

## Purpose

Answers two questions at a glance: how often am I working out, and how much am I doing each week? It looks back over finished workouts (see "Finished workouts are a record" in `workout-tracker`) and never changes them.

## Requirements

### Requirement: Looking back week by week

History SHALL be reachable from the home screen and list weeks, newest first, from the first finished workout through this week, with the total number of workouts and weeks. A workout still unfinished isn't counted.

#### Scenario: No workouts yet

- **WHEN** no workout has been finished
- **THEN** the screen says so and leads to starting one

#### Scenario: Nothing yet this week

- **WHEN** it's Thursday and the last workout was the week before
- **THEN** this week is listed first, as a week with no workouts

### Requirement: What counts as a week

A week SHALL run from Monday to Sunday in local time. A workout belongs to the day it started on.

#### Scenario: Either side of midnight

- **WHEN** one workout starts at 11:30 PM on Sunday and another at 12:30 AM on Monday
- **THEN** the first counts in the week that's ending and the second in the new one

### Requirement: A week's workouts

Each week with workouts SHALL show the date it starts, how many workouts and sets were done, and which days were worked out. Every logged set counts as one, whatever its reps or weight.

#### Scenario: Two days

- **WHEN** a week has 5 sets logged on Monday and 4 on Wednesday
- **THEN** it shows 2 workouts and 9 sets, with Monday and Wednesday marked

#### Scenario: Two workouts on one day

- **WHEN** both of a week's workouts started on Friday
- **THEN** it shows 2 workouts, with only Friday marked

### Requirement: Weeks off

Weeks in a row with no workouts SHALL be shown together as one entry, with how many there were and the dates they cover.

#### Scenario: Two weeks off

- **WHEN** there were workouts in the weeks of November 16 and December 7, and none between
- **THEN** one entry between them shows 2 weeks with no workouts, November 23 to December 6

### Requirement: A week's muscle groups

Each week with workouts SHALL show the muscle group bars, and the details behind them, for the sets logged that week (see `muscle-group-tiers`). Planned sets that weren't done don't count.

#### Scenario: Across workouts

- **WHEN** a week has two workouts with 3 sets of Bench Press (primary chest) in each
- **THEN** chest is at tier 3 with 6 effective sets

#### Scenario: Less than planned

- **WHEN** a workout planned 4 sets of Squat and 1 was logged
- **THEN** the week's details show 1 set of Squat

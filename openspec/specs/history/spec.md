# history Specification

## Purpose

Answers how often the user is working out, and roughly how much, at a glance. It also keeps every past workout to look back on, so nothing finished is lost from view.

## Requirements

### Requirement: Every week since the first workout is accounted for

History SHALL cover every week from the first finished workout through this one, newest first. An unfinished workout doesn't count.

#### Scenario: This week is there before its first workout

- **WHEN** it's Thursday and the last workout was the week before
- **THEN** this week comes first, with no workouts

#### Scenario: Time off shows how long it lasted

- **WHEN** there were workouts in the weeks of November 16 and December 7, and none between
- **THEN** between them it says there were no workouts for 2 weeks, November 23 to December 6

#### Scenario: With no workouts yet, the way to start one is offered

- **WHEN** no workout has been finished
- **THEN** the user is told so and led to starting one

### Requirement: Weeks run from Monday to Sunday

A week SHALL start on Monday and end on Sunday, in the phone's local time. A workout counts on the day it started.

#### Scenario: A workout that runs past midnight counts on the day it started

- **WHEN** a workout starts at 11:30 PM on Sunday and finishes on Monday
- **THEN** it counts on Sunday, in the week that's ending

### Requirement: Each week shows how often and how much

Each week with workouts SHALL show how many workouts and sets were done, and on which days.

#### Scenario: Two workouts on one day count as two

- **WHEN** a week's only workouts are two on Friday, with 5 and 4 sets logged
- **THEN** it shows 2 workouts and 9 sets, with only Friday marked

#### Scenario: Planned sets that weren't done don't count

- **WHEN** a week's only workout planned 4 sets of Squat and 1 was logged
- **THEN** the week shows 1 set

### Requirement: Each week shows how much each muscle group got

Each week with workouts SHALL show the muscle group bars and their details (see `muscle-group-tiers`) for the sets logged that week.

#### Scenario: Sets add up across the week's workouts

- **WHEN** a week has two workouts with 3 sets of Bench Press (primary chest) in each
- **THEN** chest is at tier 3 with 6 effective sets

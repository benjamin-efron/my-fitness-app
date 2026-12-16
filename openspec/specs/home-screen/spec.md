# home-screen Specification

## Purpose

Where every finished flow starts. Above the links to each one, it says what's next, so the user doesn't have to work out which day to do.

## Requirements

### Requirement: What's next

The home screen SHALL show what's next above its links: the unfinished workout or, without one, the first of the workout tracker's days with exercises that isn't done yet this week. Tapping it opens the workout tracker, where the user starts the day, or where the program needs fixing first. It's up to date whenever the user comes back to it.

#### Scenario: A workout in progress

- **WHEN** a workout of Day 2 is unfinished
- **THEN** home says Day 2 is in progress

#### Scenario: The next day

- **WHEN** the program has exercises on Days 1, 2 and 3, and this week's finished workouts include Day 1
- **THEN** home says Day 2 is next, with its exercises and sets

#### Scenario: Days done out of order

- **WHEN** this week's finished workouts include Day 2 but not Day 1
- **THEN** home says Day 1 is next

#### Scenario: Every day done

- **WHEN** every day with exercises is done
- **THEN** home says this week's days are done, and which day is next on Monday

#### Scenario: Nothing to do yet

- **WHEN** there is no program, none of its exercises are in the exercise database, or it isn't split into days
- **THEN** home says what's missing and leads to where it can be fixed

### Requirement: When a day is done

A day SHALL be done once a workout with its day number that started this week is finished, with weeks as `history` counts them. A light week's days are new, so only workouts started after it was saved count. A big week keeps the usual days, so every workout this week counts.

#### Scenario: A light week after a workout

- **WHEN** Day 1 was done on Monday, and a light week is saved on Tuesday
- **THEN** the light week's Day 1 is next

# home-screen Specification

## Purpose

Where every finished flow starts. Above the links to each one, it says what's next, so the next workout is one tap away.

## Requirements

### Requirement: What's next

The home screen SHALL show what's next above its links, and tapping it opens the workout tracker, or where the program needs fixing first. The days are the ones the workout tracker offers: this week's when a light or big week is in use, otherwise the program's (see `workout-tracker` and `flexible-weeks`). It's read again whenever the home screen or the app comes back into view.

#### Scenario: A workout in progress

- **WHEN** a workout of Day 2 is unfinished
- **THEN** home says Day 2 is in progress

#### Scenario: The next day

- **WHEN** the program has exercises on Days 1, 2 and 3, and this week's finished workouts include Day 1
- **THEN** home says Day 2 is next, with its exercises and sets

#### Scenario: Days done out of order

- **WHEN** this week's finished workouts include Day 2 but not Day 1
- **THEN** home says Day 1 is next

#### Scenario: A new week

- **WHEN** every day was done last week and none this week
- **THEN** home says Day 1 is next

#### Scenario: Every day done

- **WHEN** every day with exercises has a finished workout this week
- **THEN** home says this week's days are done, and which day is next on Monday

#### Scenario: Nothing to do yet

- **WHEN** there is no program, none of its exercises are in the exercise database, or it isn't split into days
- **THEN** home says what's missing and leads to where it can be fixed

### Requirement: Counting a day as done

A day SHALL count as done when a finished workout of that day number started this week, Monday to Sunday as `history` counts weeks. When a light week is in use, only workouts that started after it was saved count, since its days replace the ones before. A big week keeps the usual days with extra sets, so every workout this week counts.

#### Scenario: A light week after a workout

- **WHEN** Day 1 was done on Monday, and a light week is saved on Tuesday
- **THEN** the light week's Day 1 is next

#### Scenario: A big week after two workouts

- **WHEN** Days 1 and 2 were done on Monday and Tuesday, and a big week is saved on Wednesday
- **THEN** the big week's Day 3 is next

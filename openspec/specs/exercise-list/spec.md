# exercise-list Specification

## Purpose

The exercises built into the app, and which muscle groups each one works. Calibration, the program, workouts and tiers (see `muscle-group-tiers`) all rely on it, so a mistake here makes the user's tiers wrong.

## Requirements

### Requirement: Every exercise works at least one muscle group

Each exercise SHALL work at least one of the 12 muscle groups in `muscle-group-tiers`, directly or indirectly, and no others. The muscles it mainly trains are worked directly, and those that only help are worked indirectly. It never works the same group both ways.

#### Scenario: Squats work quads and glutes directly

- **WHEN** Barbell Back Squat is looked up
- **THEN** it works quads and glutes directly, and hamstrings and core indirectly

### Requirement: Lower back work counts as indirect core work

The lower back has no muscle group of its own. An exercise that works it SHALL count as working core indirectly, unless it also works the abs directly. Working the lower back never makes it count as working the upper back directly.

#### Scenario: A deadlift doesn't count as direct core or upper back work

- **WHEN** Barbell Deadlift is looked up
- **THEN** it works core and upper back only indirectly

### Requirement: Every muscle group can be trained directly

Each of the 12 muscle groups SHALL have at least 10 exercises that work it directly.

#### Scenario: The group with the fewest exercises still has a choice

- **WHEN** the user looks for direct calf exercises
- **THEN** there are at least 10

### Requirement: Exercises can be told apart

No two exercises SHALL have the same name or the same identity in saved data.

#### Scenario: Variations have their own names

- **WHEN** the user looks for a deadlift
- **THEN** Barbell Deadlift, Dumbbell Deadlift and Romanian Deadlift are separate exercises

### Requirement: An exercise that's no longer in the list never stops the app

Saved data may name an exercise the list no longer has. Every screen SHALL still open, and the exercises that are still in the list keep working.

#### Scenario: A program keeps the exercises that are still there

- **WHEN** a saved program has Pull-Up and an exercise that's no longer in the list
- **THEN** the program opens with Pull-Up

# muscle-group-tiers Specification

## Purpose

Answers "am I under- or over-building a muscle group?" for a week of training. Each muscle group reaches a tier from 1 to 5 based on its sets that week, shown as a bar. Tiers are feedback: they don't recommend exercises or set a goal.

The program (`program-builder`) and a light or big week (`flexible-weeks`) both use these tiers.

## Requirements

### Requirement: Every muscle group has its own tier

Tiers SHALL be worked out separately for 12 muscle groups: chest, upper back, lats, shoulders, glutes, quads, hamstrings, biceps, triceps, core, calves and forearms. A group that hasn't reached tier 1 has no tier yet.

#### Scenario: Groups with no sets are still included

- **WHEN** a week has no exercises
- **THEN** all 12 groups have no tier yet, with 0 sets

### Requirement: A set counts toward every muscle group it works

Each set of an exercise SHALL count as a direct set for every muscle group the exercise works as a primary muscle, and as an indirect set for every one it works as a secondary muscle.

#### Scenario: One exercise counts in full for several groups

- **WHEN** a week has 4 sets of Bench Press (primary chest, secondary triceps and shoulders)
- **THEN** chest has 4 direct sets, and triceps and shoulders have 4 indirect sets each

### Requirement: Higher tiers take more sets, and indirect sets count for less

A group SHALL be at the highest tier whose effective sets it has reached. Effective sets are its direct sets, plus its indirect sets times that tier's multiplier (source: `research/00-summary.md` §6 and §7, beside this repo).

| Tier | Effective sets needed | Each indirect set counts as |
|---|---|---|
| 1 | 2 | 1 |
| 2 | 4 | 1 |
| 3 | 6 | 0.75 |
| 4 | 8 | 0.75 |
| 5 | 12 | 0.5 |

#### Scenario: Reaching the number exactly is enough

- **WHEN** a group has 3 direct and 4 indirect sets
- **THEN** it's at tier 3, with exactly the 6 effective sets that takes, and needs 2 more for tier 4

#### Scenario: Mostly indirect sets don't get as far

- **WHEN** chest has 7 direct sets, and triceps have 1 direct and 6 indirect
- **THEN** chest is at tier 3, and triceps are at tier 2, with 5.5 of the 6 effective sets tier 3 takes

### Requirement: A bar shows the tier and how close the next one is

A group's bar SHALL show its tier by color, with gray for no tier yet, and fill up as the group's effective sets get closer to the next tier. At tier 5 it's always full.

#### Scenario: Reaching a tier doesn't empty the bar

- **WHEN** a group goes from 5 direct sets to 6, reaching tier 3
- **THEN** its bar changes to the tier 3 color and is three quarters full, with 6 of the 8 sets tier 4 takes

#### Scenario: Progress shows before the first tier

- **WHEN** a group has 1 direct set
- **THEN** its bar is gray and half full

### Requirement: Sets being considered look different from sets already counted

When a bar previews sets the user hasn't saved, it SHALL show them hatched, after the solid part. If they would move the group up, the hatching fills the bar in the color of the tier it would reach.

#### Scenario: Sets that don't reach the next tier show how far they'd get

- **WHEN** a group with no sets would get 1 direct set
- **THEN** half its bar is hatched, in gray

#### Scenario: Sets that reach a new tier show which one

- **WHEN** a group with 1 direct set would get 2 more
- **THEN** the empty half of its bar is hatched in the tier 1 color

### Requirement: Bars without names can be explained

Where the bars are shown without names, the user SHALL be able to open details for all 12 groups. Each shows its tier, its direct, indirect and effective sets, how many more effective sets reach the next tier, and which exercises they come from.

#### Scenario: Groups that are missing or low come first

- **WHEN** a week has 6 sets of Bench Press (primary chest, secondary triceps) and 2 of Squat (primary quads)
- **THEN** it says nine groups have no sets and lists them first, then quads (tier 1), triceps (tier 2) and chest (tier 3)

#### Scenario: Each group shows where its sets come from

- **WHEN** chest gets 3 direct sets from Bench Press and 4 indirect sets from Pull-Up
- **THEN** chest shows both exercises with their sets, with Pull-Up as indirect

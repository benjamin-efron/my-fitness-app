# muscle-group-tiers Specification

## Purpose

Answers "am I under- or over-building a muscle group?" for a week of training. Each muscle group reaches a tier from 1 to 5 based on its sets that week, and each tier is named for what it gives the user. Tiers are feedback: they don't recommend exercises or set a goal.

The program (`program-builder`) uses these tiers.

## Requirements

### Requirement: Every muscle group has its own tier

Tiers SHALL be worked out separately for 12 muscle groups: chest, upper back, lats, shoulders, glutes, quads, hamstrings, biceps, triceps, core, calves and forearms. A group that hasn't reached tier 1 has no tier yet.

#### Scenario: Groups with no sets are still included

- **WHEN** a week has no exercises
- **THEN** all 12 groups have no tier yet, with 0 sets

### Requirement: Every tier says what it gives the user

Looking at a group SHALL show its tier's name and benefit (source: `research/00-summary.md` §6).

| Tier | Name | Benefit |
|---|---|---|
| 1 | Health | Most of the long-term health benefit of strength training |
| 2 | Maintain | Keeps the muscle and strength you have |
| 3 | Baseline | Holds your fitness, with perhaps very slow growth. A good place for most groups, most weeks |
| 4 | Build | A better chance of slow growth |
| 5 | Grow | Reliable growth over 6 to 12 months or more |

#### Scenario: A muscle group's tier comes with its benefit

- **WHEN** lats have 4 direct sets, and the user looks at lats
- **THEN** they're at tier 2, Maintain, which keeps the muscle and strength you have

### Requirement: All five tiers can be looked up while planning

The user SHALL be able to look up what every tier means while planning the program, without leaving what they're doing.

#### Scenario: Looking up the tiers loses nothing

- **WHEN** the user has typed 9 reps for Bench Press without saving, and looks up what the tiers mean
- **THEN** the 9 reps are still there afterwards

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

### Requirement: How far each group is through the tiers can be seen and compared

Each group SHALL show how far it is through the five tiers, so groups can be compared at a glance. Tiers it has reached count in full, and the next one counts in proportion to its effective sets between this tier's number and the next's. A group with no tier yet still shows its progress toward tier 1.

#### Scenario: Groups further along show as further along

- **WHEN** chest has 8 direct sets and hamstrings have 3
- **THEN** chest shows 4 of 5 tiers reached, and hamstrings show tier 1 and half of the way to tier 2

#### Scenario: Progress shows before the first tier

- **WHEN** a group has 1 direct set
- **THEN** it shows as halfway to tier 1, with no tier yet

### Requirement: Exact numbers say what they count toward

The user SHALL be able to see a group's effective sets, out of the number the next tier takes, and how many of its sets are direct and indirect. At tier 5 there's no next tier to count toward.

#### Scenario: Progress is counted the way the next tier counts it

- **WHEN** quads have 5 indirect sets, which is tier 2
- **THEN** they show 3.75 of 6 effective sets toward Baseline, from 5 indirect sets

### Requirement: An exercise's share of a group's progress can be told apart

While the user sets an exercise's weekly sets, each group it works SHALL show how much of its progress comes from those sets, apart from the rest of the program. However small it is, that share is easy to notice. The tier it would reach is in `program-builder`. Where indirect sets count for less toward the next tier, an added set may not show until there are more.

#### Scenario: The exercise's share covers every tier it adds

- **WHEN** chest gets 2 direct sets from Dip, and the user sets Bench Press to 6, all direct
- **THEN** chest shows tier 1 as coming from the rest of the program, and tiers 2 to 4 from Bench Press

#### Scenario: Sets that don't reach a tier still show

- **WHEN** nothing works calves yet, and the user sets 1 weekly set of Calf Raise
- **THEN** calves show as halfway to tier 1, all of it from Calf Raise, with no tier yet

#### Scenario: Even one indirect set is easy to notice

- **WHEN** chest gets 8 direct sets from Bench Press, and the user sets 1 weekly set of Overhead Press, which works chest indirectly
- **THEN** the eighth of the way from tier 4 to tier 5 that comes from Overhead Press is easy to notice, and to tell apart from the rest

### Requirement: Progress can be followed as the sets change

While the user changes an exercise's weekly sets, each group's progress SHALL move briefly from where it was to its new place, so going up or down a tier can be followed. It never makes the user wait: the sets can be changed again at any time, and progress goes straight on to the newest number. Everywhere else, and when it first shows, progress is in its place at once. With iOS's Reduce Motion on, it never moves.

#### Scenario: Moving up a tier is gradual

- **WHEN** chest is at tier 1 with 3 direct sets, all from Bench Press, and the user raises Bench Press to 4
- **THEN** chest's progress moves from halfway to tier 2 up to tier 2, rather than jumping there

#### Scenario: Quick changes end at the last number

- **WHEN** the user raises Bench Press from 3 sets to 6 and lowers it to 5, faster than progress moves
- **THEN** each change counts, and progress goes on from wherever it is to 5 sets, without playing each step in turn

#### Scenario: Opening a target doesn't move anything

- **WHEN** the user opens Bench Press's target at 6 weekly sets
- **THEN** each group's progress is in its place from the start

#### Scenario: Reduce Motion is followed as soon as it's changed

- **WHEN** the user turns on Reduce Motion while the app is open, comes back and changes the weekly sets
- **THEN** progress is in its new place at once

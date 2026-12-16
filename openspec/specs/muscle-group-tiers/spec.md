# muscle-group-tiers Specification

## Purpose

Answers "am I under- or over-building a muscle group?" for a week of training. Each muscle group reaches a tier from 1 to 5 based on its sets that week, or has no tier yet, shown as a bar. Tapping the bars shows which groups are missing or low, and what would move them up. The bars are feedback: they don't recommend exercises or set a goal.

The same bars are used for the program (`program-builder`), a light or big week (`flexible-weeks`), and each past week (`history`).

## Requirements

### Requirement: Tracked muscle groups

Tiers SHALL be worked out for 12 muscle groups: chest, upper back, lats, shoulders, glutes, quads, hamstrings, biceps, triceps, core, calves and forearms. A group's tier is the one it has reached, from 1 to 5. A group that hasn't reached tier 1 has no tier yet.

#### Scenario: Nothing in the week

- **WHEN** a week has no exercises
- **THEN** all 12 groups have no tier yet, with 0 effective sets

### Requirement: Direct and indirect sets

An exercise's weekly sets SHALL all count as direct sets for each muscle group it works as a primary muscle, and as indirect sets for each one it works as a secondary muscle.

#### Scenario: One exercise, several groups

- **WHEN** a week has 4 sets of an exercise whose primary muscle is chest and whose secondary muscles are triceps and shoulders
- **THEN** chest has 4 direct sets, and triceps and shoulders have 4 indirect sets each

### Requirement: Effective sets

A group's effective sets SHALL be its direct sets plus its indirect sets times the multiplier of the tier being checked (source: `research/00-summary.md` §6, beside this repo). Direct sets always count in full. Each tier's threshold is the effective sets needed to enter it (§6 and §7).

| Tier | Indirect multiplier | Entry threshold (effective sets) |
|---|---|---|
| 1 | 1.0 | 2 |
| 2 | 1.0 | 4 |
| 3 | 0.75 | 6 |
| 4 | 0.75 | 8 |
| 5 | 0.5 | 12 |

#### Scenario: Indirect sets count for less at higher tiers

- **WHEN** a group has 3 direct and 4 indirect sets
- **THEN** it has 7 effective sets at tiers 1 and 2, 6 at tiers 3 and 4, and 5 at tier 5

### Requirement: Reaching tiers

A group SHALL enter tier 1, then each tier after it in turn, when its effective sets at that tier's multiplier reach that tier's entry threshold. It stops at the first tier it doesn't reach, or at tier 5, the top. A group that doesn't reach tier 1 has no tier yet.

#### Scenario: 8 direct sets

- **WHEN** a group has 8 direct sets
- **THEN** it is at tier 4, 4 effective sets short of tier 5

#### Scenario: 3 direct and 4 indirect sets

- **WHEN** a group has 3 direct and 4 indirect sets
- **THEN** it enters tier 1 (7 of 2), tier 2 (7 of 4) and tier 3 (6 of 6), and is at tier 3, short of tier 4 (6 of 8)

#### Scenario: 1 direct and 6 indirect sets

- **WHEN** a group has 1 direct and 6 indirect sets
- **THEN** it enters tier 1 (7 of 2) and tier 2 (7 of 4), and is at tier 2, short of tier 3 (5.5 of 6)

#### Scenario: Under 2 effective sets

- **WHEN** a group has 1 direct set
- **THEN** it has no tier yet

#### Scenario: Tier 5

- **WHEN** a group has 12 direct sets
- **THEN** it is at tier 5

### Requirement: Tier bars

Each group SHALL have a bar in a color of its own for each tier reached, and gray for no tier yet. Below tier 5 the bar fills from 0 to the next tier's entry threshold, counting effective sets at the next tier's multiplier, so entering a tier changes the color without emptying the bar. A group at tier 5 always has a full bar. The bars are ordered by effective sets, most first, and carry no names or numbers.

#### Scenario: Partway through a tier

- **WHEN** a group is at tier 3 with 6 effective sets at tier 4's multiplier
- **THEN** its bar is three quarters full, in the tier 3 color

#### Scenario: No tier yet

- **WHEN** a group has 1 effective set
- **THEN** its bar is half full, in gray

#### Scenario: A full bar

- **WHEN** a group is at tier 5
- **THEN** its bar is full

### Requirement: Muscle group details

Tapping the bars SHALL open details for all 12 groups, over the current screen. Each shows its tier, or "No tier yet", and its bar, its effective sets with any direct and indirect split, how many more reach the next tier (or that it's at the top tier), and which exercises give it sets, marking the indirect ones. The groups that are missing or low come first, with a count of those that have no sets.

#### Scenario: Missing and low groups first

- **WHEN** the program has 6 weekly sets of Bench Press (primary chest, secondary triceps) and 2 of Squat (primary quads)
- **THEN** it says nine groups have no sets and lists them first, then quads (tier 1), triceps (tier 2) and chest (tier 3)

#### Scenario: Where a group's sets come from

- **WHEN** chest gets 3 direct sets from Bench Press and 4 indirect sets from Dip
- **THEN** chest shows tier 3, 6 effective sets, 3 direct and 4 indirect, 2 more to reach tier 4, and both exercises with their sets, Dip marked as indirect

#### Scenario: No tier yet

- **WHEN** a group has 1 effective set
- **THEN** it shows "No tier yet" and 1 more to reach tier 1

#### Scenario: Going back

- **WHEN** the user closes the details, with Done or by swiping down
- **THEN** the screen underneath is as they left it, including anything typed

### Requirement: Exact numbers for chosen groups

Where a screen offers it, the user SHALL be able to pick muscle groups and see a named bar for each. With one to three picked, each also shows its effective sets and, below tier 5, how many more reach the next tier. With four or more, the bars show no numbers.

#### Scenario: One group

- **WHEN** the user picks chest, at tier 3 with 6 effective sets at tier 4's multiplier
- **THEN** its bar shows 6 effective sets and 2 to the next tier

### Requirement: Previewing a change

Sets that aren't confirmed yet SHALL show on the bars as a hatched part after the solid fill. If the group would stay in its tier, the hatching covers the added sets in that tier's color, up to the end of the bar. If it would move up, the hatching fills the rest of the bar in the color of the tier it would reach. Groups the change doesn't add to show no hatching.

#### Scenario: Staying in the tier

- **WHEN** a group with no sets would get 1 direct set
- **THEN** half its bar is hatched in gray, the no-tier color

#### Scenario: Moving up a tier

- **WHEN** a group with 1 effective set would get 2 direct sets
- **THEN** the empty half of its bar is hatched in the tier 1 color

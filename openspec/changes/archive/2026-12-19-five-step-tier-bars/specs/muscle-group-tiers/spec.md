# Spec Delta

## ADDED Requirements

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

### Requirement: A longer bar always means a higher tier or more progress

A group's bar SHALL have five steps, one for each tier. The steps for tiers it has reached are full, and the next one fills as its effective sets go from this tier's number to the next tier's. The bar's color shows its tier, with gray for no tier yet.

#### Scenario: Muscle groups can be compared by their bars alone

- **WHEN** chest has 8 direct sets and hamstrings have 3
- **THEN** chest has four full steps, and hamstrings have one full and the second half full

#### Scenario: Progress shows before the first tier

- **WHEN** a group has 1 direct set
- **THEN** the first step of its bar is half full, in gray

### Requirement: An exercise's share of the week stands out

While the user sets an exercise's weekly sets, the bar of each group it works SHALL show what those sets add as stripes, after a solid part for the rest of the program. The whole bar is in the color of the tier the group would be at. Where indirect sets count for less toward the next tier, an added set may not show until there are more.

#### Scenario: Stripes cover every tier the exercise adds

- **WHEN** chest gets 2 direct sets from Dip, and the user sets Bench Press to 6, all direct
- **THEN** the first step of chest's bar is solid and the next three are striped, in the tier 4 color

#### Scenario: Sets that don't reach a tier still show

- **WHEN** nothing works calves yet, and the user sets 1 weekly set of Calf Raise
- **THEN** half of the first step of calves' bar is striped, in gray

### Requirement: Exact numbers say what they count toward

The user SHALL be able to see a group's effective sets, out of the number the next tier takes, and how many of its sets are direct and indirect. At tier 5 there's no next tier to count toward.

#### Scenario: Progress is counted the way the next tier counts it

- **WHEN** quads have 5 indirect sets, which is tier 2
- **THEN** they show 3.75 of 6 effective sets toward Baseline, from 5 indirect sets

## REMOVED Requirements

### Requirement: A bar shows the tier and how close the next one is

**Reason**: A bar that only fills toward the next tier can be longer for a lower tier.

**Migration**: Replaced by "A longer bar always means a higher tier or more progress".

### Requirement: Sets being considered look different from sets already counted

**Reason**: Only setting an exercise's weekly sets still previews anything, and five steps can show everything it adds.

**Migration**: Replaced by "An exercise's share of the week stands out".

### Requirement: Bars without names can be explained

**Reason**: Only This week had bars without names, and it no longer shows bars.

**Migration**: None. A muscle group's page in Program shows its tier and where its sets come from.

# Spec Delta

## MODIFIED Requirements

### Requirement: Tier bars

Each group SHALL have a bar in a color of its own for each tier reached, and gray for no tier yet. Below tier 5 the bar fills from 0 to the next tier's entry threshold, counting effective sets at the next tier's multiplier, so entering a tier changes the color without emptying the bar. A group at tier 5 always has a full bar. Shown together as a summary, the bars are ordered by effective sets, most first, and carry no names or numbers.

#### Scenario: Partway through a tier

- **WHEN** a group is at tier 3 with 6 effective sets at tier 4's multiplier
- **THEN** its bar is three quarters full, in the tier 3 color

#### Scenario: No tier yet

- **WHEN** a group has 1 effective set
- **THEN** its bar is half full, in gray

### Requirement: Muscle group details

Tapping that summary SHALL open details for all 12 groups, over the current screen. Each shows its tier, or "No tier yet", and its bar, its effective sets with any direct and indirect split, how many more reach the next tier (or that it's at the top tier), and which exercises give it sets, marking the indirect ones. The groups that are missing or low come first, with a count of those that have no sets.

#### Scenario: Missing and low groups first

- **WHEN** the program has 6 weekly sets of Bench Press (primary chest, secondary triceps) and 2 of Squat (primary quads)
- **THEN** it says nine groups have no sets and lists them first, then quads (tier 1), triceps (tier 2) and chest (tier 3)

#### Scenario: Where a group's sets come from

- **WHEN** chest gets 3 direct sets from Bench Press and 4 indirect sets from Dip
- **THEN** chest shows tier 3, 6 effective sets, 3 direct and 4 indirect, 2 more to reach tier 4, and both exercises with their sets, Dip marked as indirect

#### Scenario: Going back

- **WHEN** the user closes the details, with Done or by swiping down
- **THEN** the screen underneath is as they left it, including anything typed

## REMOVED Requirements

### Requirement: Exact numbers for chosen groups

**Reason**: Only the program offered it, and its muscle groups tab now shows every group's numbers by name.

**Migration**: See "Muscle groups that need sets come first" in `program-builder`.

# Spec Delta

## ADDED Requirements

### Requirement: The whole week can be seen before using it

The user SHALL see a light or big week's days, with their exercises and sets, before using it. A light week shows how its total compares to what's left of the usual week. A big week shows its days once a muscle group is picked, marking the added sets.

#### Scenario: Looking at a week doesn't change anything

- **WHEN** the user looks at a light week and leaves without using it
- **THEN** this week is still the usual one

#### Scenario: A light week says how much less it is

- **WHEN** 18 sets are left of the usual week, and the light week has 17
- **THEN** it shows 17 sets, down from 18

#### Scenario: A big week marks the sets it adds

- **WHEN** a big week takes Pull-Up on Day 2 from 4 sets to 6
- **THEN** Day 2 shows 6 sets of Pull-Up, 2 of them added

## REMOVED Requirements

### Requirement: Seeing it before using it

**Reason**: Light and big weeks no longer show muscle group bars, and its title didn't state the rule.

**Migration**: Replaced by "The whole week can be seen before using it".

# exercise-filters Specification

## Purpose

Helps the user get from hundreds of exercises to the few worth choosing between, in the same way wherever exercises are listed. Calibration uses these filters (see `exercise-calibration`).

## Requirements

### Requirement: An exercise can be found by any part of its name

The user SHALL be able to search for exercises by any part of their name, ignoring capital letters. If no name matches, the app says so. Where a list has both a search and filters, only exercises that match both are listed and counted, and changing one leaves the other as it was.

#### Scenario: A word from the middle of the name is enough

- **WHEN** the user searches for "curl"
- **THEN** Fat Grip Curl and Band Curl are both listed

#### Scenario: Removing the filters keeps the search

- **WHEN** the user searches for "curl" with only dumbbell chosen, and then removes every filter
- **THEN** Band Curl is listed along with the dumbbell curls, and exercises without "curl" in their name still aren't

### Requirement: Exercises can be narrowed to ones that work several muscle groups at once

The user SHALL be able to choose muscle groups, and only exercises that work every one of them are listed. Working a group directly or indirectly both count.

#### Scenario: Both muscle groups have to be worked

- **WHEN** the user chooses biceps and forearms
- **THEN** Fat Grip Curl (primary biceps, secondary forearms) is listed, and an exercise that works only biceps isn't

### Requirement: The user can see what a muscle group would leave before choosing it

For each muscle group that can be chosen, the user SHALL see how many exercises would be left with it added to the filters already in use.

#### Scenario: A dead end shows before it's chosen

- **WHEN** biceps is chosen and none of the exercises left work calves
- **THEN** calves shows 0

### Requirement: Exercises can be narrowed to any of the chosen equipment

The user SHALL be able to choose kinds of equipment, and only exercises that use at least one of them are listed. With none chosen, exercises with any equipment are listed. Equipment and muscle groups apply together.

#### Scenario: One of two kinds of equipment is enough

- **WHEN** the user chooses chest, barbell and dumbbell
- **THEN** chest exercises that use either a barbell or a dumbbell are listed, and cable ones aren't

### Requirement: Equipment starts as what the gym has

With a gym saved (see `my-gym`), the equipment chosen SHALL start as everything in it, plus bodyweight and no equipment. The user can add or remove any of it, and put all of the gym's equipment back at once without losing anything else they chose. With no gym saved, no equipment is chosen to begin with.

#### Scenario: Equipment the gym lacks can be chosen too

- **WHEN** the gym has barbell and cable, and the user also chooses band
- **THEN** barbell, cable, band, bodyweight and no-equipment exercises are listed

#### Scenario: Putting the gym back keeps other choices

- **WHEN** the user has narrowed the equipment to only band, and then adds their gym's
- **THEN** band is still chosen, along with everything in the gym

### Requirement: Every filter in use is shown and can be removed

The user SHALL be able to see each muscle group and kind of equipment they're filtering by, and how many exercises are left. They can remove any one of them, or all at once. If there are exercises to list but the filters leave none of them, the list says that the filters are why.

#### Scenario: Removing one filter keeps the rest

- **WHEN** the list is narrowed to forearms and barbell, and the user removes forearms
- **THEN** it's still narrowed to barbell

#### Scenario: Filters are blamed only when they hide a match

- **WHEN** only dumbbell is chosen, and the user searches for "band curl"
- **THEN** the list says the filters are why nothing is listed, but searching for a name that no exercise has doesn't say that

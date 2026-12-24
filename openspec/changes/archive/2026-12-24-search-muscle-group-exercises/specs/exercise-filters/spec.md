## MODIFIED Requirements

### Requirement: An exercise can be found by any part of its name

The user SHALL be able to search for exercises by any part of their name, ignoring capital letters. If no name matches, the app says so. Where a list has both a search and filters, only exercises that match both are listed and counted, and changing one leaves the other as it was.

#### Scenario: A word from the middle of the name is enough

- **WHEN** the user searches for "curl"
- **THEN** Fat Grip Curl and Band Curl are both listed

#### Scenario: Removing the filters keeps the search

- **WHEN** the user searches for "curl" with only dumbbell chosen, and then removes every filter
- **THEN** Band Curl is listed along with the dumbbell curls, and exercises without "curl" in their name still aren't

### Requirement: Every filter in use is shown and can be removed

The user SHALL be able to see each muscle group and kind of equipment they're filtering by, and how many exercises are left. They can remove any one of them, or all at once. If there are exercises to list but the filters leave none of them, the list says that the filters are why.

#### Scenario: Removing one filter keeps the rest

- **WHEN** the list is narrowed to forearms and barbell, and the user removes forearms
- **THEN** it's still narrowed to barbell

#### Scenario: Filters are blamed only when they hide a match

- **WHEN** only dumbbell is chosen, and the user searches for "band curl"
- **THEN** the list says the filters are why nothing is listed, but searching for a name that no exercise has doesn't say that

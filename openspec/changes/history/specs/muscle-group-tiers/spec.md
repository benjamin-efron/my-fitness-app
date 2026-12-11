## MODIFIED Requirements

### Requirement: Opening the drill-in

`TappableTierSummary` SHALL show the summary view as one pressable area with the accessibility role "button" and the label "Show muscle group details", or the label the screen gives. Tapping it SHALL close the keyboard if one is open and open the drill-in as a sheet that slides up over the current screen (an iOS page sheet). The sheet SHALL have the title "Muscle groups", or the title the screen gives, and a "Done" button at its top. Tapping Done, or swiping the sheet down, SHALL close it. The sheet is shown over the screen rather than in place of it, so closing it returns to that screen as it was.

The screen passes in the program pool the drill-in describes separately from the tiers the summary draws, so a screen can draw a preview on the bars that the drill-in leaves out. A pool is any list of exercises with weekly sets (`exerciseId` and `weeklySets`), so a screen can describe sets that aren't a program's, such as a week of logged workouts (see `history`). A screen can also give the line a group with nothing reads (see "Drill-in rows"). The drill-in SHALL NOT show which day of the Day Plan a group's sets fall on.

#### Scenario: Opening the drill-in

- **WHEN** the user taps the tier summary
- **THEN** the keyboard is closed and the drill-in opens with one row for each of the 12 muscle groups

#### Scenario: Closing with Done

- **WHEN** the drill-in is open and the user taps Done
- **THEN** the drill-in closes and the tier summary is still shown

#### Scenario: Swiping the sheet down

- **WHEN** the drill-in is open and the user swipes it down
- **THEN** the drill-in closes

#### Scenario: A screen's own wording

- **WHEN** a screen gives the label "Show muscle groups for the week of Dec 7", the title "Week of Dec 7" and the line "Nothing you logged this week works this.", and the user taps the summary
- **THEN** the button has that label, the sheet is titled "Week of Dec 7", and a group nothing works reads "Nothing you logged this week works this."

### Requirement: Drill-in rows

The drill-in SHALL start with a line counting the muscle groups that have no effective sets: "N muscle groups have no sets yet.", "1 muscle group has no sets yet." for one, or "Every muscle group has some sets." for none. It SHALL then show one row for each of the 12 muscle groups, ordered so that the groups that are missing or low come first: by current tier ascending, then by effective sets ascending, then alphabetically by muscle group identifier. A group with no sets is always at tier 1 with 0 effective sets, so the groups with nothing come first. Each row SHALL show:

- the group's readable name (see `displayName` in `exercise-calibration`) and "Tier N";
- the group's tier bar;
- "N effective sets" ("1 effective set" for exactly one), followed by " · D direct + I indirect" when the group has indirect sets;
- for tiers 1 to 4, "N more effective sets to reach tier T" ("1 more effective set" for exactly one); at tier 5 below its threshold of 12, "N more effective sets to fill tier 5", since the bar is not full yet; and at tier 5 at or above 12, "Top tier";
- one line for each way a program exercise works the group, reading `<name> · <weeklySets> sets/wk`, with " · indirect" added when the exercise works the group as a secondary muscle. Direct lines come first, then the lines are ordered by weekly sets descending, then by their order in the program. When no program exercise works the group, the row SHALL read "Nothing in your program works this yet." instead, or the line the screen gives (see "Opening the drill-in"). An exercise that lists the group as both a primary and a secondary muscle gets both a direct and an indirect line.

Every number SHALL come from the tier calculation above, through `computeMuscleGroupTiers`, and every number shown, weekly sets included, SHALL be rounded to at most two decimal places, with "set" or "sets" in the effective-sets lines chosen by the rounded number. Exercise lines always read "sets/wk", as the program's exercise rows do. Pool entries whose exercise is not in the exercise database are left out, as they are from the tier calculation. `drillInRows(pool, exerciseDb)` SHALL compute the rows in order.

#### Scenario: Missing and low groups first

- **WHEN** the program has Bench Press (primary `chest`, secondary `triceps`) at 6 weekly sets and Squat (primary `quads`) at 2
- **THEN** the drill-in reads "9 muscle groups have no sets yet.", and its rows are the nine groups with no sets in alphabetical order, then `quads` (tier 2), `triceps` (tier 3) and `chest` (tier 4)

#### Scenario: A group with direct and indirect sets

- **WHEN** `chest` gets 3 direct sets from Bench Press and 4 indirect sets from Dip
- **THEN** its row reads "Tier 4", "6 effective sets · 3 direct + 4 indirect", "2 more effective sets to reach tier 5", "Bench Press · 3 sets/wk" and "Dip · 4 sets/wk · indirect", in that order

#### Scenario: Part sets

- **WHEN** `triceps` gets only 6 indirect sets
- **THEN** its row reads "Tier 3", "4.5 effective sets · 0 direct + 6 indirect" and "1.5 more effective sets to reach tier 4"

#### Scenario: A group at the top tier

- **WHEN** `quads` gets 12 direct sets
- **THEN** its row reads "Tier 5", "12 effective sets" and "Top tier", with no "to reach" line

#### Scenario: A group partway into the top tier

- **WHEN** `quads` gets 8 direct sets
- **THEN** its row reads "Tier 5", "8 effective sets" and "4 more effective sets to fill tier 5"

#### Scenario: Weekly sets with decimals

- **WHEN** `chest` gets 0.1 and 0.2 direct sets from two exercises and 1 indirect set from a third
- **THEN** its row reads "1.3 effective sets · 0.3 direct + 1 indirect", with no longer decimals

#### Scenario: A group with nothing

- **WHEN** no program exercise works `calves`
- **THEN** its row reads "Tier 1", "0 effective sets", "2 more effective sets to reach tier 2" and "Nothing in your program works this yet."

#### Scenario: One group missing, or none

- **WHEN** exactly one muscle group has no sets, or none has
- **THEN** the drill-in reads "1 muscle group has no sets yet." or "Every muscle group has some sets."

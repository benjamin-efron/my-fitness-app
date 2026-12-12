# muscle-group-tiers Specification

## Purpose

Answers "am I under- or over-building a muscle group" for a weekly program. Given a pool of exercises with weekly set targets, this capability computes, for each of 12 muscle groups, a volume tier (1 to 5) and progress within that tier, and renders the result as tier-colored bars. It also previews an uncommitted change as a hatched extension on those bars. Tapping the summary opens a drill-in that shows, for each group, its tier, its sets, what it needs for the next tier and which exercises give it those sets, with the groups that are missing or low first. Before there is a program, it also shows which muscle groups the calibrated exercises cover, with no tiers, so the calibration list can show what is missing.

Everything here lives in one module, `src/muscleGroupTiers/`: the calculation in `tiers.ts`, `drillIn.ts` and `coverage.ts`, and the views in `TierBar`, `MuscleGroupTierSummary`, `MuscleGroupTierDetail`, `MuscleGroupDrillIn`, `TappableTierSummary`, `CoverageSheet` and `CalibrationCoverage`. Code outside that folder imports only from its entry file, `src/muscleGroupTiers/index.ts`, so the module can be reused on other screens. The calculation and the drill-in take a pool of weekly sets (`WeeklySets`: an `exerciseId` and its `weeklySets`), which a program's weekly targets fit, and the exercise database. `program-builder` uses the tier views: the editor shows the tappable summary, and the overview shows the tappable summary and the detail view. `history` shows the tappable summary for each week, from the sets logged that week. `flexible-weeks` shows the tappable summary for a light week, and for a big week with its extra sets as the proposal overlay. `exercise-calibration` shows the coverage summary on the calibration list.

Tiers are a weekly construct: the calculation only ever takes weekly set totals.

Out of scope, and constraining future changes until a change says otherwise:

- No user-selected "which tier am I measuring against" control. Current tier is always a single self-determined value per muscle group.
- No goal-driven targeting. The visualization is feedback, not a recommender.
- No tier-up animation, and no indication of how far past a tier boundary a proposed change lands.
- No low/standard/high effort week preview (set ranges, core/reach sets).
- Exact tier colors are placeholders in `src/constants/theme.ts`, pending a real theme.

## Requirements

### Requirement: Tracked muscle groups

The system SHALL compute tiers for exactly these 12 muscle groups, matching the identifiers used in `data/exercises.json`: `chest`, `upper_back`, `lats`, `shoulders`, `glutes`, `quads`, `hamstrings`, `biceps`, `triceps`, `core`, `calves`, `forearms`. The list is exported as `MUSCLE_GROUPS`, and consumers SHALL use it rather than redeclaring the list.

#### Scenario: Empty program

- **WHEN** tiers are computed for an empty exercise pool
- **THEN** the result has one entry for each of the 12 groups, each at tier 1 with 0 effective sets and a fill fraction of 0

### Requirement: Direct and indirect weekly sets

For each muscle group, `direct` SHALL be the sum of `weeklySets` over every pool entry whose exercise lists the group in `primaryMuscles`, and `indirect` SHALL be the same sum over entries whose exercise lists it in `secondaryMuscles`. Pool entries whose `exerciseId` is not found in the exercise database SHALL be excluded from every sum.

#### Scenario: One exercise contributing to several groups

- **WHEN** the pool holds one exercise at 4 weekly sets with primary muscle `chest` and secondary muscles `triceps` and `shoulders`
- **THEN** `chest` has direct 4 and indirect 0, and `triceps` and `shoulders` each have direct 0 and indirect 4

#### Scenario: Unknown exercise id

- **WHEN** a pool entry's `exerciseId` is not in the exercise database
- **THEN** it contributes nothing to any muscle group

### Requirement: Tier thresholds and indirect multipliers

Effective sets at tier T SHALL be `effective(T) = direct + indirect × multiplier(T)`, using this table (source: `research/00-summary.md` §6, in the `research/` directory beside this repo):

| Tier | Indirect multiplier | Threshold (effective sets) |
|---|---|---|
| 1 | 1.0 | 2 |
| 2 | 1.0 | 4 |
| 3 | 0.75 | 6 |
| 4 | 0.75 | 8 |
| 5 | 0.5 | 12 |

Direct sets SHALL never be discounted at any tier.

#### Scenario: Indirect sets discounted at a higher tier

- **WHEN** a group has 3 direct and 4 indirect sets
- **THEN** `effective(1)` and `effective(2)` are 7, `effective(3)` and `effective(4)` are 6, and `effective(5)` is 5

### Requirement: Current tier by sequential advancement

The current tier SHALL be found by sequential advancement, not by an independent per-tier search. Starting at tier 1, a group advances out of its current tier when that tier's own `effective(T)`, computed with that tier's own multiplier, is greater than or equal to that tier's own threshold. It keeps advancing one tier at a time while each tier it enters also clears its own threshold, and settles in the first tier whose own threshold it does not clear, or in tier 5, which is the ceiling. The next tier's multiplier SHALL NOT be consulted when deciding whether to leave the current tier, so a group is never held back at a cleared tier. Every group starts in tier 1; there is no "below tier 1" state.

#### Scenario: Worked example, 3 direct and 4 indirect

- **WHEN** a group has 3 direct and 4 indirect sets
- **THEN** it clears tier 1 (7 ≥ 2), tier 2 (7 ≥ 4), and tier 3 (6 ≥ 6), does not clear tier 4 (6 < 8), and settles at tier 4

#### Scenario: Worked example, 1 direct and 6 indirect

- **WHEN** a group has 1 direct and 6 indirect sets
- **THEN** it clears tier 1 (7 ≥ 2) and tier 2 (7 ≥ 4), does not clear tier 3 (5.5 < 6), and settles at tier 3

#### Scenario: No sets

- **WHEN** a group has 0 direct and 0 indirect sets
- **THEN** it is at tier 1

### Requirement: Effective sets, fill fraction, and sets remaining

For a group at its current tier, the system SHALL report:

- `effectiveSets` = `effective(current tier)`, recomputed at the current tier's own multiplier.
- `threshold` = the current tier's own threshold.
- `fillFraction` = `min(1, effectiveSets / threshold)`.
- Sets remaining to the next tier = `threshold − effectiveSets`, not applicable at tier 5.

A bar therefore represents 0 up to the current tier's own threshold, not the span between the current tier and the next. For tiers 1 to 4 the fill fraction is always strictly below 1, because reaching 1 is exactly the condition that advances the group. Only tier 5 can show a full bar, and a group can also sit partway into tier 5. When a group advances, its effective-set number is unchanged if the two tiers share a multiplier (1 to 2, 3 to 4) and drops if they do not (2 to 3, 4 to 5), because indirect sets are worth less under the stricter multiplier.

`computeTierProgress(direct, indirect)` SHALL expose this calculation for a single direct/indirect pair, and `computeMuscleGroupTiers(pool, exerciseDb)` SHALL return it for all 12 groups along with each group's `direct` and `indirect`.

#### Scenario: Worked example, 3 direct and 4 indirect

- **WHEN** a group has 3 direct and 4 indirect sets
- **THEN** it reports tier 4, `effectiveSets` 6, `threshold` 8, `fillFraction` 0.75, and 2 sets remaining to tier 5

#### Scenario: Worked example, 1 direct and 6 indirect

- **WHEN** a group has 1 direct and 6 indirect sets
- **THEN** it reports tier 3, `effectiveSets` 5.5, `threshold` 6, `fillFraction` of about 0.917, and 0.5 sets remaining to tier 4

#### Scenario: Tier 5 at its cap

- **WHEN** a group at tier 5 has effective sets at or above 12
- **THEN** `fillFraction` is exactly 1

#### Scenario: Tier 5 below its cap

- **WHEN** a group reaches tier 5 with effective sets below 12
- **THEN** `fillFraction` is `effectiveSets / 12`, below 1

### Requirement: Tier bar

Each muscle group SHALL be drawn as a thin horizontal bar: a full-width track with a solid fill whose width is `fillFraction` of the track and whose color is specific to the current tier. There SHALL be a distinct color for each of tiers 1 to 5, taken from `tierColors` in `src/constants/theme.ts`. On a tier-up the bar recolors and its fill shrinks relative to its width, because the scale it is measured against grew; it never resets to empty.

#### Scenario: Fill width and color

- **WHEN** a group at tier 4 with `fillFraction` 0.75 is drawn
- **THEN** its fill is 75% of the track width in the tier 4 color

### Requirement: Summary view

`MuscleGroupTierSummary` SHALL render one bar for every muscle group it is given, sorted by current effective sets descending, with ties broken alphabetically by muscle group identifier. Bars SHALL carry no numbers and no labels.

#### Scenario: Ordering

- **WHEN** `quads` has 6 effective sets and `chest` and `biceps` each have 4
- **THEN** the bars appear in the order `quads`, `biceps`, `chest`

#### Scenario: No numbers

- **WHEN** the summary view is rendered
- **THEN** no numeric text appears for any bar

### Requirement: Filtered detail view

`MuscleGroupTierDetail` SHALL show a selectable chip for each of the 12 muscle groups, labeled with its readable name (see `displayName` in `exercise-calibration`), with none selected initially, and render a bar only for each selected group, labeled with that group's readable name. When between 1 and 3 groups are selected, each bar SHALL additionally show its exact numbers: "N effective sets" and, except at tier 5, "N to next tier". With 4 or more groups selected the numbers SHALL be hidden.

The Program overview shows this view in a "Set counts" section under the summary view. The Weekly Plan editor shows only the summary view.

#### Scenario: Readable labels

- **WHEN** the detail view is rendered and the user selects `upper_back`
- **THEN** its chip and its bar's label read "Upper back"

#### Scenario: Narrow selection

- **WHEN** the user selects one group that is at tier 4 with 6 effective sets
- **THEN** one bar is shown with "6 effective sets" and "2 to next tier"

#### Scenario: Tier 5 group selected

- **WHEN** the user selects a group that is at tier 5
- **THEN** its effective sets are shown and no "to next tier" value is shown

#### Scenario: Wide selection

- **WHEN** the user selects 4 groups
- **THEN** four bars are shown without numbers

### Requirement: Proposal overlay

Both views SHALL accept an optional set of per-group proposed deltas (additional direct and indirect weekly sets that are not yet confirmed) and draw each as a diagonally hatched extension immediately after the bar's solid fill. The overlay SHALL be purely a rendering addition: the hypothetical state is scored by running confirmed sets plus the delta through the same tier calculation, not through a second calculation mode.

- If the hypothetical state stays in the same tier, the extension's width SHALL be the hypothetical fill fraction minus the confirmed fill fraction, hatched in the current tier's color.
- If the hypothetical state lands in a higher tier, the extension SHALL fill the rest of the bar (`1 − fillFraction`), hatched in the destination tier's color.
- If the extension's width would be zero or negative, or no delta is given for a group, no extension SHALL be drawn.

`computeExerciseDelta(exercise, weeklySets)` SHALL produce the delta one exercise would add at a given weekly set count: `weeklySets` direct for each of its primary muscles and `weeklySets` indirect for each of its secondary muscles, summed if a group appears in both, with no entry for groups the exercise does not touch and muscle names outside the 12 tracked groups ignored.

#### Scenario: Delta within the same tier

- **WHEN** a group at tier 1 with 0 effective sets gets a proposed delta of 1 direct set
- **THEN** a hatched extension 50% of the track wide is drawn in the tier 1 color

#### Scenario: Delta crossing a tier boundary

- **WHEN** a group at tier 1 with 1 effective set gets a proposed delta of 2 direct sets
- **THEN** the hatched extension fills the remaining 50% of the track in the tier 2 color

#### Scenario: Zero delta

- **WHEN** a group's proposed delta is 0 direct and 0 indirect
- **THEN** no hatched extension is drawn for it

#### Scenario: Group not touched by the proposal

- **WHEN** a proposal is in progress for an exercise that does not work `calves`
- **THEN** the `calves` bar is drawn with no extension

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

### Requirement: Calibration coverage rows

`coverageRows(calibratedIds, exerciseDb)` SHALL describe what the calibrated exercises cover, with one row for each of the 12 muscle groups in `MUSCLE_GROUPS`. Each row SHALL list the calibrated exercises that work the group directly (the group is one of the exercise's primary muscles) and, separately, those that work it indirectly (the group is only one of its secondary muscles). An exercise that lists the group as both a primary and a secondary muscle SHALL be listed once, as direct. Within each list, exercises SHALL be ordered alphabetically by name. Calibrated ids that are not in the exercise database are ignored.

A group SHALL count as covered when at least one calibrated exercise works it directly. Calibration has no weekly sets, so coverage has no tiers or bars.

The rows SHALL be ordered with the missing groups first: groups with no calibrated exercise, then groups worked only indirectly, then covered groups by their number of direct exercises, fewest first. Ties SHALL be broken alphabetically by muscle group identifier, as in the drill-in.

#### Scenario: Nothing calibrated

- **WHEN** no exercise is calibrated
- **THEN** there are 12 rows, none covered and none listing an exercise

#### Scenario: Direct and indirect exercises

- **WHEN** Bench Press (primary `chest`, secondary `triceps` and `shoulders`) and Dip (primary `triceps`, secondary `chest`) are calibrated and Squat is not
- **THEN** the `chest` row lists Bench Press as direct and Dip as indirect, the `triceps` row lists Dip as direct and Bench Press as indirect, and no row lists Squat

#### Scenario: Covered needs a direct exercise

- **WHEN** only Bench Press is calibrated
- **THEN** `chest` is covered, while `shoulders`, worked only indirectly, and `calves`, worked not at all, are not

#### Scenario: Missing groups first

- **WHEN** Bench Press, Push-Up (primary `chest`, secondary `triceps`), Dip and Curl (primary `biceps`) are calibrated
- **THEN** the rows are the eight groups with nothing in alphabetical order, then `shoulders` (indirect only), then `biceps` and `triceps` (one direct exercise each), then `chest` (two)

#### Scenario: Exercise order within a group

- **WHEN** Push-Up, Bench Press and Cable Flye, all with primary `chest`, are calibrated, listed in that order in the database
- **THEN** the `chest` row lists them as Bench Press, Cable Flye, Push-Up

#### Scenario: A group listed as both primary and secondary

- **WHEN** a calibrated exercise lists `chest` as both a primary and a secondary muscle
- **THEN** the `chest` row lists it once, as direct

#### Scenario: Calibrated id not in the database

- **WHEN** an id is calibrated that the exercise database doesn't have
- **THEN** no row lists it

### Requirement: Calibration coverage summary

`CalibrationCoverage` SHALL show a compact summary of the coverage rows as one pressable card with the accessibility role "button" and the label "Show muscle group coverage". Its first line SHALL read "N of 12 muscle groups covered", or "All 12 muscle groups covered" when every group is covered. When some but not all groups are covered, a second line, at most two lines tall, SHALL read "Missing: " followed by the readable names (see `displayName` in `exercise-calibration`) of the groups that are not covered, comma-separated, in the rows' order. When no group is covered it SHALL read "Calibrate an exercise to start covering them." instead of naming all 12. When every group is covered there SHALL be no second line.

#### Scenario: Some groups missing

- **WHEN** nine groups are covered, `calves` and `forearms` have no calibrated exercise, and `shoulders` is worked only indirectly
- **THEN** the summary reads "9 of 12 muscle groups covered" and "Missing: Calves, Forearms, Shoulders"

#### Scenario: One group missing

- **WHEN** every group but `upper_back` is covered
- **THEN** the summary reads "11 of 12 muscle groups covered" and "Missing: Upper back"

#### Scenario: Every group covered

- **WHEN** every group is covered
- **THEN** the summary reads "All 12 muscle groups covered" and names no missing group

#### Scenario: Nothing covered

- **WHEN** no group is covered
- **THEN** the summary reads "0 of 12 muscle groups covered" and "Calibrate an exercise to start covering them."

### Requirement: Calibration coverage sheet

Tapping the coverage summary SHALL close the keyboard if one is open and open the coverage sheet, which slides up over the current screen (an iOS page sheet) like the drill-in. The sheet SHALL have the heading "Muscle group coverage" and a "Done" button at its top. Tapping Done, or swiping the sheet down, SHALL close it. Under a line explaining that a group is covered when a calibrated exercise works it directly, the sheet SHALL show one row for each of the 12 muscle groups, in the coverage rows' order. Each row SHALL show:

- the group's readable name, and "Covered" or "Not covered";
- one line for each direct exercise, reading its name, then one line for each indirect exercise, reading `<name> · indirect`; or, when no calibrated exercise works the group, "No calibrated exercise works this yet." instead;
- a "Show exercises" button, labeled "Show <group> exercises" with the group's readable name. Tapping it SHALL close the sheet and hand the group to the screen, which filters its exercise list to it (see `exercise-calibration`).

#### Scenario: Opening the sheet

- **WHEN** the user taps the coverage summary
- **THEN** the keyboard is closed and a page sheet titled "Muscle group coverage" opens with one row for each of the 12 muscle groups, missing groups first

#### Scenario: A group's exercises

- **WHEN** Bench Press, Push-Up and Dip are calibrated
- **THEN** the `chest` row reads "Chest", "Covered", "Bench Press", "Push-Up" and "Dip · indirect", and the `triceps` row reads "Triceps", "Covered", "Dip", "Bench Press · indirect" and "Push-Up · indirect"

#### Scenario: A group worked only indirectly

- **WHEN** only Bench Press is calibrated
- **THEN** the `shoulders` row reads "Shoulders", "Not covered" and "Bench Press · indirect"

#### Scenario: A group with nothing

- **WHEN** no calibrated exercise works `upper_back`
- **THEN** its row reads "Upper back", "Not covered" and "No calibrated exercise works this yet."

#### Scenario: Closing with Done

- **WHEN** the sheet is open and the user taps Done
- **THEN** the sheet closes and the summary is still shown

#### Scenario: Swiping the sheet down

- **WHEN** the sheet is open and the user swipes it down
- **THEN** the sheet closes

#### Scenario: Showing a group's exercises

- **WHEN** the sheet is open and the user taps "Show Calves exercises"
- **THEN** the sheet closes and the screen is handed `calves`

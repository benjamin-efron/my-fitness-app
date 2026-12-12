# history Specification

## Purpose

Answers two questions at a glance: how often am I working out, and how much am I doing each week? `/history` lists weeks, Monday to Sunday in the device's local time, newest first, from the first finished workout through the current week. Each week with workouts is a card with its workouts and sets, a marker for each day showing which were worked out, and the muscle group tier bars for the sets actually logged that week, which open the muscle group drill-in for that week (see `muscle-group-tiers`). Runs of weeks with no workouts collapse into one line. It reads the finished workouts that `workout-tracker` saves and never changes them. This capability covers the home screen's "History" link, the `/history` screen, and the week grouping and labels in `src/data/history.ts`.

Out of scope, and constraining future changes until a change says otherwise:

- No list of a workout's individual sets, and no editing or deleting finished workouts.
- No comparison of a week against the program's plan.
- No charts or trends across weeks beyond the list itself.
- Every logged set counts as one set, whatever its reps or weight.

## Requirements

### Requirement: Home screen entry to History

The home screen (`/`) SHALL show a "History" link, directly below "Start workout" and above the This week, Exercise Calibration, Program Builder and My Gym links, that navigates to `/history`.

#### Scenario: Opening History

- **WHEN** the user taps "History" on the home screen
- **THEN** the app navigates to `/history`

#### Scenario: Where the link sits

- **WHEN** the home screen is shown
- **THEN** its links read "Start workout", "History", "This week", "Start Exercise Calibration", "Program Builder" and "My Gym", in that order

### Requirement: Reading finished workouts

`/history` SHALL read the finished workouts (see `workout-tracker`'s "Workout storage") and the current time each time the screen comes into view. It SHALL only read: nothing on this screen, including opening and closing a week's drill-in, SHALL change saved data.

#### Scenario: Back after finishing a workout

- **WHEN** `/history` is open, a workout is finished elsewhere, and the user comes back to `/history`
- **THEN** the new workout is counted

#### Scenario: Looking changes nothing

- **WHEN** the user opens `/history`, opens a week's drill-in and closes it
- **THEN** the saved finished workouts are exactly as they were, and no other key was written

### Requirement: No workouts yet

When there is no finished workout to show, including when the saved list can't be read and when no workout has a readable start time, `/history` SHALL read "No workouts yet. Finished workouts show up here, week by week." and show a "Start workout" action that pushes `/workout`.

#### Scenario: Nothing finished

- **WHEN** the user opens `/history` with no finished workouts saved
- **THEN** it reads "No workouts yet. Finished workouts show up here, week by week." and tapping "Start workout" pushes `/workout`

#### Scenario: Unreadable saved list

- **WHEN** `workouts` holds an object instead of a list
- **THEN** `/history` shows the same empty state

### Requirement: Weeks

A week SHALL run from Monday at midnight to the end of Sunday, in the device's local time. A workout SHALL belong to the day, and so the week, in which it started (`startedAt`), in local time. A workout whose `startedAt` is not a readable time SHALL be left out everywhere on this screen.

`/history` SHALL show, newest first, every week from the week of the earliest workout through the current week, or through the week of the latest workout if that is later. A week with workouts SHALL be shown as a week card (see "Week card"). A run of one or more consecutive weeks with no workouts SHALL be shown as one gap line (see "Weeks with no workouts"), so the time between workouts is visible without a card for each empty week.

At the top, above the weeks, it SHALL read "<workouts> in <weeks>", counting every workout shown and every week from the earliest week through the last one shown, as "1 workout"/"N workouts" and "1 week"/"N weeks".

#### Scenario: Newest first

- **WHEN** it is Thursday, December 10, 2026, and workouts were done on Tuesday, November 17, and Monday, December 7
- **THEN** the screen shows the week of December 7, then a gap line for the two weeks between, then the week of November 16, and reads "2 workouts in 4 weeks" at the top

#### Scenario: Late on Sunday, early on Monday

- **WHEN** one workout started at 11:30 PM on Sunday, December 6, and another at 12:30 AM on Monday, December 7, local time
- **THEN** the first counts in the week of November 30 and the second in the week of December 7

#### Scenario: Nothing yet this week

- **WHEN** it is Thursday, December 10, 2026, and the latest workout was on Wednesday, December 2
- **THEN** the screen starts with a gap line for the week of December 7, then the week of November 30

#### Scenario: A workout with an unreadable start

- **WHEN** one finished workout's `startedAt` is "not a date" and another's is a readable time
- **THEN** only the readable one is shown or counted

### Requirement: Week card

Each week with workouts SHALL be a card showing:

- the title "Week of <Mon d>", the Monday the week starts on, such as "Week of Dec 7", with ", <year>" added when that year isn't the current year, such as "Week of Dec 29, 2025";
- "<workouts> · <sets>", counting the week's workouts ("1 workout"/"N workouts") and every set logged in them ("1 set"/"N sets");
- seven day markers, Monday first, lettered M, T, W, T, F, S, S, with the days on which a workout started filled in. Each marker SHALL be labeled for accessibility as "<Weekday>, <Mon d>: worked out" or "<Weekday>, <Mon d>: no workout", such as "Wednesday, Dec 9: worked out". Two workouts on one day fill in one marker;
- the week's muscle group tier bars (see "Muscle group tiers for a week").

#### Scenario: A week's workouts and sets

- **WHEN** the week of December 7 has a workout on Monday with 5 sets logged and one on Wednesday with 4 sets logged
- **THEN** its card reads "Week of Dec 7" and "2 workouts · 9 sets", and its markers for Monday and Wednesday read "Monday, Dec 7: worked out" and "Wednesday, Dec 9: worked out" while the other five read "no workout"

#### Scenario: Two workouts on one day

- **WHEN** the week has two workouts that both started on Friday
- **THEN** it reads "2 workouts" and only the Friday marker is filled in

#### Scenario: One workout, one set

- **WHEN** the week's only workout has one set logged
- **THEN** it reads "1 workout · 1 set"

#### Scenario: A week in another year

- **WHEN** it is 2026 and a workout was done in the week starting Monday, December 29, 2025
- **THEN** that week's card reads "Week of Dec 29, 2025"

### Requirement: Weeks with no workouts

A run of consecutive weeks with no workouts SHALL be one line reading "No workouts for <weeks>" ("1 week"/"N weeks"), followed by the dates it covers, "<Mon d> – <Mon d>", from the Monday of its first week to the Sunday of its last, each date with ", <year>" added when its year isn't the current year.

#### Scenario: Two empty weeks

- **WHEN** there were workouts in the weeks of November 16 and December 7, 2026, and none between
- **THEN** a line between them reads "No workouts for 2 weeks" and "Nov 23 – Dec 6"

#### Scenario: One empty week

- **WHEN** only the week of November 30 has no workouts
- **THEN** its line reads "No workouts for 1 week" and "Nov 30 – Dec 6"

### Requirement: Muscle group tiers for a week

Each week card SHALL show the muscle group tier summary (see `muscle-group-tiers`) for the sets actually logged that week, as a button that opens the muscle group drill-in for that week. The tiers SHALL come from `computeMuscleGroupTiers`, given, for each exercise logged that week, the number of sets logged for it across the week's workouts as its weekly sets, so an exercise's sets count as direct for its primary muscles and indirect for its secondary muscles, as they do for a program. Planned sets SHALL NOT count, an exercise with no sets logged SHALL add nothing, and exercises not in the exercise database SHALL be left out, as the tier calculation does. Each week's tiers SHALL come from that week's sets alone.

The button SHALL be labeled "Show muscle groups for the week of <Mon d>", with the same date as the card's title. Its drill-in SHALL be titled like the card ("Week of <Mon d>"), list each exercise as `<name> · <sets> sets/wk` from that week's logged sets, and, for a group nothing that week worked, read "Nothing you logged this week works this." Exercise names SHALL come from the exercise database, as everywhere else the drill-in is shown.

#### Scenario: Tiers from the sets done

- **WHEN** the week of December 7 has two workouts with 3 sets of Bench Press (primary `chest`, secondary `triceps`) logged in each
- **THEN** its drill-in, opened with "Show muscle groups for the week of Dec 7", is titled "Week of Dec 7", and its `chest` row reads "Tier 4", "6 effective sets", "2 more effective sets to reach tier 5" and "Bench Press · 6 sets/wk", and its `triceps` row reads "Tier 3" and "4.5 effective sets · 0 direct + 6 indirect"

#### Scenario: Logged sets, not planned sets

- **WHEN** a workout planned 4 sets of Squat and logged 1, and planned 3 sets of Pull-Up and logged none
- **THEN** that week's drill-in reads "Squat · 1 sets/wk" for `quads`, and its `lats` row reads "Nothing you logged this week works this."

#### Scenario: Each week on its own

- **WHEN** Bench Press was logged in the week of November 16 and only Squat in the week of December 7
- **THEN** the drill-in for the week of December 7 reads "Nothing you logged this week works this." for `chest`, and the drill-in for the week of November 16 lists Bench Press under `chest`

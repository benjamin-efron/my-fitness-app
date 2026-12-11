## MODIFIED Requirements

### Requirement: Program overview

`/program` SHALL read the stored program, and the calibrations of its exercises, each time the screen comes into view, including when the user returns to it from the Weekly Plan editor or the Day Plan, and show one of two states.

- **No program stored**: an empty state with the message "No program yet — build one to get started." and a "Build your program" action that opens `/program/edit`.
- **A program is stored**: a scrollable, read-only summary consisting of the muscle-group tier summary view computed from the program's weekly targets, a "Set counts" section with the muscle-group filtered detail view (see `muscle-group-tiers`) for checking exact set counts, a "Days" section, a "Weekly targets" list with one row per programmed exercise, a "Warmup" section listing each selected warmup exercise's name and instructions in warmup-menu order, and an "Edit program" action that opens `/program/edit`.

The "Days" section SHALL show, when any day has sets, one card per stored day in order, titled "Day N", with that day's total sets and estimated time (see "Day summary") and one line per exercise on the day reading `<name> · <sets> sets` ("1 set" for one), or "Nothing on this day yet." for a day with no sets. When no day has sets it SHALL read "Not split into days yet." When any day has sets and some exercise's sets across days differ from its weekly target, the section SHALL list each such exercise under "These don't add up to their weekly target:" as `<name>: <placed> of <weeklySets> sets placed`. The section SHALL end with a "Plan days" action that opens `/program/days`.

Each exercise row SHALL show the exercise name and the line `<weeklySets> sets/wk · <reps> reps · <weight> lbs · <restSeconds>s rest`, with `—` in place of reps or weight when that value is `null`. Rows on the overview SHALL offer no edit or remove action. Pool and day entries whose `exerciseId` is not in the exercise database SHALL be omitted, so a program whose days hold only such entries reads as not split. A stored program with an empty exercise list still counts as a stored program.

#### Scenario: No program yet

- **WHEN** the user opens `/program` with nothing stored under the program key
- **THEN** the empty state and "Build your program" are shown

#### Scenario: Starting a new program

- **WHEN** the user taps "Build your program"
- **THEN** the app pushes `/program/edit`, which starts with an empty pool

#### Scenario: Existing program

- **WHEN** the user opens `/program` with a stored program of two exercises and two selected warmups
- **THEN** the tier summary, two exercise rows, the two warmup entries, and "Edit program" are shown

#### Scenario: Returning after a save

- **WHEN** the user opens the editor from the overview, changes the program, and saves
- **THEN** the overview shows the saved program, not the one from before the edit

#### Scenario: Checking exact set counts

- **WHEN** the user selects `chest` in the "Set counts" section and chest is at tier 4 with 6 effective sets
- **THEN** a chest bar is shown with "6 effective sets" and "2 to next tier"

#### Scenario: Exercise without reps or weight

- **WHEN** a programmed exercise has `weeklySets` 6, `reps` null, `weight` null, and `restSeconds` 90
- **THEN** its row reads `6 sets/wk · — reps · — lbs · 90s rest`

#### Scenario: Program not split into days

- **WHEN** the stored program has no day with sets
- **THEN** the Days section reads "Not split into days yet." and shows no day cards, and tapping "Plan days" pushes `/program/days`

#### Scenario: Program split into days

- **WHEN** an uncalibrated Bench Press with `weeklySets` 6, `reps` 10, and `restSeconds` 90 has 4 sets on Day 1 and 2 on Day 2
- **THEN** the Day 1 card reads "4 sets · about 10 min" and "Bench Press · 4 sets", the Day 2 card lists "Bench Press · 2 sets", and no mismatch is listed

#### Scenario: Days that don't add up

- **WHEN** Bench Press has `weeklySets` 6 and 4 sets placed across all days
- **THEN** the Days section lists "Bench Press: 4 of 6 sets placed" under "These don't add up to their weekly target:"

### Requirement: Saving the program

The Save action SHALL always be enabled and SHALL apply no validation. Saving SHALL persist the current pool and warmup selection as the single stored program, replacing any previous one, and then return to the overview: by going back to the screen under the editor when there is one (normally the overview that opened it, which then reloads), or, when the editor was opened directly with nothing under it, by replacing the editor route with `/program`. Going back rather than replacing keeps a stale copy of the overview from being left in the navigation history. An empty pool with no warmups is a valid program to save.

The Weekly Plan editor SHALL keep the stored days as they are, except that an exercise no longer in the pool SHALL be taken off every day. Changing a weekly target does not change any day; the difference shows as a mismatch (see "Day Plan reconciliation").

#### Scenario: Saving a built program

- **WHEN** the user adds two exercises, selects one warmup, and taps Save
- **THEN** the stored program contains those two exercise targets and that warmup id, and the overview is shown

#### Scenario: Saving from the overview

- **WHEN** the user opened the editor from the overview and taps Save
- **THEN** the app goes back to that overview, which shows the saved program, and pressing Back from there goes to the home screen rather than to an older overview

#### Scenario: Saving an empty program

- **WHEN** the user taps Save with an empty pool and no warmups selected
- **THEN** a program with empty `exercises` and empty `warmupExerciseIds` is stored

#### Scenario: Removing an exercise that is on days

- **WHEN** Bench Press is on Day 1 and Day 2, Squat is on Day 1, and the user removes Bench Press in the editor and taps Save
- **THEN** the stored days keep Squat on Day 1 and have no Bench Press on any day, and both days are still stored

### Requirement: Program storage

The program SHALL be stored in AsyncStorage as a single JSON value under the key `program`, through `src/data/programStorage.ts`. There is one program, not a collection.

```ts
type ProgramExerciseTarget = {
  exerciseId: string;
  weeklySets: number;    // total target sets/week
  reps: number | null;   // null until filled in
  weight: number | null; // lbs; null until filled in
  restSeconds: number;   // defaults to 90
};

type ProgramDayExercise = {
  exerciseId: string; // one of the program's exercises
  sets: number;       // sets of it on this day, at least 1
};

type ProgramDay = {
  exercises: ProgramDayExercise[]; // in the order they were placed
};

type Program = {
  exercises: ProgramExerciseTarget[]; // the Weekly Plan pool, in order
  days: ProgramDay[];                 // Day 1, Day 2, …; empty when not split into days
  warmupExerciseIds: string[];        // ids into the warmup exercise list
  updatedAt: string;                  // ISO 8601, set on every save
};
```

The weekly target stays the one authoritative number per exercise; days hold how its sets are placed, and the two may disagree (see "Day Plan reconciliation").

`saveProgram` SHALL stamp `updatedAt` with the current time on every save, ignoring any caller-supplied value, and SHALL overwrite the previous program outright. `getProgram()` SHALL return the stored program or `null` if none has been saved. Because earlier builds could save an exercise twice, `getProgram()` SHALL drop any repeat of an `exerciseId`, keeping the first entry and the order. A program saved before days existed SHALL be read with `days` as an empty list. `getProgram()` SHALL keep the stored days in order, up to 7, but SHALL drop any day entry that names an exercise not in `exercises`, repeats an exercise already on that day, or has a `sets` value that isn't a whole number above 0; a day whose `exercises` isn't a list reads as an empty day.

#### Scenario: Round trip

- **WHEN** a program is saved and then read back
- **THEN** the same `exercises`, `days`, and `warmupExerciseIds` are returned, with `updatedAt` set to the time of the save

#### Scenario: Nothing saved

- **WHEN** `getProgram()` is called before any save
- **THEN** it returns `null`

#### Scenario: Stored program with a repeated exercise

- **WHEN** the stored program lists `squat`, `bench`, then `squat` again
- **THEN** `getProgram()` returns `squat` (the first entry's values) and `bench`

#### Scenario: Second save

- **WHEN** a second program is saved
- **THEN** only the second program is stored

#### Scenario: Program saved before days existed

- **WHEN** the stored program has no `days` field
- **THEN** `getProgram()` returns it with `days` as an empty list

#### Scenario: Day entries that don't fit

- **WHEN** a stored day lists `bench` twice, an exercise not in the program, an entry with 0 sets, and one with 1.5 sets
- **THEN** `getProgram()` keeps that day with only its first `bench` entry

#### Scenario: More than seven days

- **WHEN** the stored program has 9 days
- **THEN** `getProgram()` returns the first 7

## ADDED Requirements

### Requirement: Day Plan editor

`/program/days` SHALL load the stored program and the calibrations of its exercises. With no stored program, or none of its exercises in the exercise database, it SHALL show only "Add exercises to your program first, then split their weekly sets into days." Otherwise it SHALL show, in one scrolling page:

- A row of day buttons, "Day 1" to "Day N", with the selected day marked, and an "Add day" button while there are fewer than 7 days. Adding a day appends an empty day and selects it. The row SHALL stay pinned at the top while the rest scrolls.
- A card for the selected day: its title, a "Remove day" action shown only while there is more than one day, and the day summary (see "Day summary"). Removing an empty day SHALL happen at once; removing a day with sets SHALL first ask "Remove Day N?" with Cancel and Remove. Removing a day removes its sets with it; the days after it move up a number, and the day before it (or Day 1) becomes selected.
- "Sets on Day N", then one row per programmed exercise in pool order with its name, a − and + stepper for its sets on the selected day, and its reconciliation status (see "Day Plan reconciliation"). − is disabled at 0. Placing sets on a day an exercise wasn't on adds it to the end of that day; taking it to 0 removes it from the day.
- A Save action.

A program whose stored days have no sets SHALL open with 3 empty days and Day 1 selected; otherwise it opens with the stored days. The screen SHALL use only taps, with no text field, so the keyboard never opens. Nothing SHALL be written to storage until Save. Save SHALL store the program with the edited days and weekly targets, keeping its warmups, then return the way the Weekly Plan editor's Save does: back to the screen underneath when there is one, otherwise replacing the route with `/program`. When no day has any sets, Save SHALL store `days` as an empty list, so an untouched Day Plan doesn't count as a split. Save SHALL never be blocked by a mismatch.

#### Scenario: Program never split

- **WHEN** the user opens the Day Plan for a program whose days have no sets
- **THEN** Day 1, Day 2, and Day 3 are shown with Day 1 selected, and the day summary reads "0 sets · 0 min"

#### Scenario: Program split before

- **WHEN** the stored program has two days with 3 sets of Bench Press each
- **THEN** Day 1 and Day 2 are shown, there is no Day 3, and Bench Press shows 3 sets on Day 1

#### Scenario: Placing sets

- **WHEN** the user taps + twice on Bench Press on Day 1, selects Day 2, and taps + once
- **THEN** Day 1 has 2 sets of Bench Press, Day 2 has 1, and Bench Press's − on Day 2 takes it back to 0

#### Scenario: Adding a day

- **WHEN** the program has two days and the user taps "Add day"
- **THEN** Day 3 is added and selected, and "Add day" is no longer offered once there are 7 days

#### Scenario: Removing a day

- **WHEN** Squat has 2 sets on each of three days and the user removes Day 2 and confirms
- **THEN** two days are left, Day 1 is selected, and Squat's status counts 4 placed sets

#### Scenario: Removing an empty day

- **WHEN** the selected day has no sets and the user taps "Remove day"
- **THEN** the day is removed without asking

#### Scenario: The only day

- **WHEN** the program has one day
- **THEN** no "Remove day" action is shown

#### Scenario: Saving the days

- **WHEN** the user places 1 set of Squat on Day 1 and 1 set of Bench Press on Day 3 and taps Save
- **THEN** the stored program has three days, with Squat on Day 1, nothing on Day 2, and Bench Press on Day 3, and the same warmups as before

#### Scenario: Saving with nothing placed

- **WHEN** the user opens the Day Plan for a program never split and taps Save without placing any sets
- **THEN** the stored program's `days` is an empty list

#### Scenario: No program

- **WHEN** the user opens `/program/days` with no stored program
- **THEN** only the message asking to add exercises first is shown, with no Save

### Requirement: Day Plan reconciliation

Each exercise row in the Day Plan SHALL compare the exercise's sets across all days (placed) with its `weeklySets`: "`<placed>` of `<weeklySets>` weekly sets placed" when they match, followed by " · `<n>` left to place" when fewer are placed or " · `<n>` over" when more are, with a mismatch shown in the warning color. While they differ and at least one set is placed, the row SHALL offer "Make weekly target `<placed>`", which sets the exercise's weekly target to the placed count in the Day Plan's unsaved program, so it is stored on the Day Plan's Save. There is no shortcut the other way: sets are only ever placed by hand.

#### Scenario: Sets left to place

- **WHEN** Bench Press has `weeklySets` 6 and 3 sets placed across all days
- **THEN** its row reads "3 of 6 weekly sets placed · 3 left to place"

#### Scenario: Sets over the target

- **WHEN** Squat has `weeklySets` 4 and 5 sets placed
- **THEN** its row reads "5 of 4 weekly sets placed · 1 over" and offers "Make weekly target 5"

#### Scenario: Matching the weekly target

- **WHEN** the user taps "Make weekly target 5" on Squat
- **THEN** its row reads "5 of 5 weekly sets placed" and the action is no longer shown

#### Scenario: Nothing placed

- **WHEN** an exercise has no sets on any day
- **THEN** its row says all its weekly sets are left to place and no "Make weekly target" action is shown

### Requirement: Day summary

Each day SHALL be summed up, in the Day Plan's day card and on the overview's day cards, as "`<sets>` sets · `<time>`" ("1 set" for one). The Day Plan's card SHALL also show:

- "Sets per muscle group": one line per muscle group the day's exercises work, in the order of `MUSCLE_GROUPS`, with sets from exercises that work it as a primary muscle and sets from ones that work it as a secondary muscle, such as "Chest 4", "Triceps 4 indirect", or "Chest 4 + 2 indirect".
- "Mental effort": how many of the day's exercises sit at each calibration effort rating, using the calibration form's thumbs labels (👎👎 for 1 through 👍👍 for 5), only for ratings with at least one exercise, and how many have no calibration, such as "👍 ×1 · not calibrated ×1".
- When any exercise's time is a rough guess, "Time is a rough guess for `<names>`."

The estimated time SHALL be the sum over the day's exercises of sets × (seconds per set + `restSeconds`), not counting the warmup. Seconds per set SHALL be reps × a per-rep time. Reps come from the weekly target, or 10 while it has none. The per-rep time SHALL be the calibration's precise time divided by its reps to failure when it has a precise time, since that time is for the calibration set; otherwise 3 seconds for a `short` calibration time, 4 for `moderate`, 5 for `long`, and 4 with no calibration or no usable time. An exercise is a rough guess unless it has a precise time and its target has reps. The time SHALL be shown rounded to the nearest 5 minutes and at least 5, as "about 45 min" or "about 1 h 5 min", and as "0 min" for a day with no sets. Day entries whose exercise or weekly target can't be found SHALL be left out of the summary.

#### Scenario: Calibrated exercise with a precise time

- **WHEN** a day has 4 sets of Bench Press with 10 target reps, calibrated at 12 reps to failure in a precise 40 seconds with effort 4, and `restSeconds` 90
- **THEN** each set counts about 33 seconds plus rest, and the day reads "4 sets · about 10 min", Chest 4 and Triceps 4 indirect, and "👍 ×1", with no rough-guess note

#### Scenario: Uncalibrated exercise

- **WHEN** 1 set of an uncalibrated Squat is added to that day
- **THEN** mental effort reads "👍 ×1 · not calibrated ×1" and the note reads "Time is a rough guess for Squat."

#### Scenario: Approximate calibration time

- **WHEN** an exercise's calibration time is `long` and its target has 8 reps
- **THEN** each of its sets counts 40 seconds plus rest, as a rough guess

#### Scenario: Target with no reps

- **WHEN** an uncalibrated exercise's target has no reps
- **THEN** each of its sets counts 40 seconds plus rest, as a rough guess

#### Scenario: Empty day

- **WHEN** a day has no sets
- **THEN** it reads "0 sets · 0 min"

# workout-tracker Specification

## Purpose

Logs a workout while it's being done. The user picks one of the program's days (see `program-builder`'s Day Plan), or of this week's light or big week (see `flexible-weeks`), and the workout copies that day's plan: each exercise's name, planned sets, reps and weight. Sets are logged with one tap on a rep count around the plan, at a weight filled in from the program that can be stepped or typed. Doing more, less or only part of the plan is as easy as doing it exactly. The unfinished workout is saved after every tap, so it survives closing the app, and finishing it adds it to a list of finished workouts that later program edits don't change. This capability covers the home screen's "Start workout" link, the `/workout` screen, `WorkoutExerciseLogger`, the workout logic in `src/data/workout.ts`, and the stored workouts in `src/data/workoutStorage.ts`.

Out of scope, and constraining future changes until a change says otherwise:

- No history view here. Finished workouts are stored for `history` to read.
- Only one of the program's days can be started, or one of this week's light or big week days when one is saved (see `flexible-weeks`). A program that isn't split into days has nothing to start.
- No adding, removing or reordering exercises during a workout, and no exercise that isn't on the day.
- No rest timer and no time tracking beyond when the workout started and finished.
- No editing of a logged set other than taking back the last one.
- No changes to the program from what was logged.
- Pounds are the only unit.
- iOS only.

## Requirements

### Requirement: Home screen entry to the Workout Tracker

The home screen (`/`) SHALL show a "Start workout" link, above the Exercise Calibration and Program Builder links, that navigates to `/workout`.

#### Scenario: Opening the Workout Tracker

- **WHEN** the user taps "Start workout" on the home screen
- **THEN** the app navigates to `/workout`

### Requirement: Choosing a day

`/workout` SHALL read the unfinished workout, if any, the stored program and the saved week (see `flexible-weeks`) each time the screen comes into view. When there is an unfinished workout it SHALL show that workout (see "Resuming an unfinished workout"). Otherwise it SHALL show one of three states:

- **No program**: when no program is stored, it can't be read, or none of its exercises is in the exercise database, the message "No program yet — build one to start a workout." and a "Program Builder" action that pushes `/program`.
- **Not split into days**: when no day of the program has an exercise that is in the exercise database, the message "Your program isn't split into days yet. Split it into days to start a workout." and a "Plan days" action that pushes `/program/days`.
- **Day picker**: the heading "Pick a day" and one card per day, in order. Each card SHALL show "Day N", the day's total sets ("1 set" for one), and one line per exercise on the day reading `<name> · <sets> sets` ("1 set" for one). Each card SHALL be a button labeled "Start Day N" that starts a workout for that day. A day with no exercise in the exercise database SHALL read "Nothing on this day." and SHALL be disabled.

The days are the program's, unless a week is saved for the current week and at least one of its days has an exercise that is in the exercise database and in the program's weekly targets. Then the cards SHALL come from that week's days instead, and a line under the heading SHALL describe the week, as "Light week: N sessions" or "Big week: <groups>" (see `weekLine` in `flexible-weeks`). Starting one of those days works as starting a program day, with that day's sets as the planned sets and the weekly target's reps and weight.

Day entries whose exercise is not in the exercise database, or not in the program's weekly targets, are left out everywhere on this screen.

#### Scenario: No program

- **WHEN** the user opens `/workout` with no program stored
- **THEN** it reads "No program yet — build one to start a workout." and tapping "Program Builder" pushes `/program`

#### Scenario: Program not split into days

- **WHEN** the stored program has exercises but no day with sets
- **THEN** it reads "Your program isn't split into days yet. Split it into days to start a workout." and tapping "Plan days" pushes `/program/days`

#### Scenario: Back from planning days

- **WHEN** the user taps "Plan days", splits the program into days, saves, and comes back to `/workout`
- **THEN** the day picker shows the new days

#### Scenario: Picking from the program's days

- **WHEN** the program has Bench Press 3 sets and Squat 2 sets on Day 1, and nothing on Day 2
- **THEN** the Day 1 card reads "Day 1", "5 sets", "Bench Press · 3 sets" and "Squat · 2 sets", and the Day 2 card reads "Nothing on this day." and can't be started

#### Scenario: Picking from a light week

- **WHEN** a light week of one session, Bench Press 4 sets and Pull-Up 2 sets, is saved for this week
- **THEN** the picker reads "Light week: 1 session" under the heading and shows only Day 1 with "6 sets", "Bench Press · 4 sets" and "Pull-Up · 2 sets", and starting it plans 4 sets of Bench Press at its weekly target's reps and weight

#### Scenario: Picking from a big week

- **WHEN** a big week for chest is saved for this week
- **THEN** the picker reads "Big week: Chest" and shows the big week's days

#### Scenario: A week saved for an earlier week

- **WHEN** the saved week's Monday is last week's
- **THEN** the picker shows the program's days and no week line

#### Scenario: A saved week whose exercises have left the program

- **WHEN** the saved week's days only hold an exercise that is no longer in the weekly targets
- **THEN** the picker shows the program's days

### Requirement: Starting a workout

Starting a day SHALL create an unfinished workout holding a copy of that day's plan and SHALL save it at once. For each exercise on the day that is in the exercise database, in the day's order, the copy SHALL hold the exercise's id and name, the day's sets as its planned sets, and its weekly target's reps and weight as its planned reps and planned weight. Each exercise's current weight SHALL start at its planned weight, with no sets logged. The workout SHALL record the day's number and when it started. The screen SHALL then show the workout with its first exercise open.

#### Scenario: Starting Day 1

- **WHEN** Day 1 has Bench Press 3 sets with a weekly target of 10 reps at 135 lbs, and the user taps "Start Day 1"
- **THEN** the workout screen shows Bench Press open with "Plan: 3 sets · 10 reps · 135 lbs", and an unfinished workout for Day 1 with that plan and no sets is saved

#### Scenario: An exercise with no reps or weight in the program

- **WHEN** the started day has Pull-Up 4 sets whose weekly target has no reps and no weight
- **THEN** its plan reads "Plan: 4 sets · — reps · — lbs" and its weight reads "No weight"

### Requirement: Workout screen

The workout screen SHALL show, at the top, the line "Day N · <logged> of <planned> sets · <done> of <count> exercises done", where an exercise is done once its logged sets reach its planned sets. Below it SHALL be one row per exercise in the workout's order, showing the exercise's name and "<logged> of <planned> sets", or "Done · <logged> of <planned> sets" once it is done. Exactly one exercise, or none, SHALL be open at a time. Tapping a closed exercise's row SHALL open it and close any other; tapping the open exercise's row SHALL close it. An open exercise SHALL show its plan as "Plan: <sets> sets · <reps> reps · <weight> lbs", with "—" for reps or weight the plan doesn't have, its logged sets, its weight controls (see "Logging weight") and its rep buttons (see "Logging sets and reps"). Nothing SHALL open automatically when an exercise is done. Wherever this screen or the saved summary below counts sets as "<n> sets" after a number, a count of one SHALL read "1 set" instead, except in the finishing question's "planned sets logged".

#### Scenario: Done and left at a glance

- **WHEN** a Day 1 workout plans Bench Press 2 sets and Squat 3 sets, and 2 sets of Bench Press are logged
- **THEN** the top line reads "Day 1 · 2 of 5 sets · 1 of 2 exercises done", Bench Press reads "Done · 2 of 2 sets" and is still open, and Squat reads "0 of 3 sets"

#### Scenario: Moving to another exercise

- **WHEN** Bench Press is open and the user taps Squat's row
- **THEN** Squat is open and Bench Press is closed

#### Scenario: Closing the open exercise

- **WHEN** Bench Press is open and the user taps its row
- **THEN** no exercise is open

### Requirement: Logging sets and reps

An open exercise SHALL show five rep buttons: its planned reps and the two numbers either side, or, when that would go below 1, the numbers 1 to 5. When the plan has no reps they SHALL be centred on 10. The planned reps button SHALL be marked. Tapping a rep button SHALL log one set with that many reps at the exercise's current weight. The number of sets SHALL NOT be limited by the plan: logging past the planned sets and stopping short of them, including logging none, SHALL both be allowed.

An "Other" button SHALL open a number field, labeled "Reps for <name>", with a "Log" action. Logging a whole number of 1 or more from it SHALL log one set with that many reps and close the field; anything else SHALL log nothing and leave the field open. The keyboard SHALL appear only for this field and the typed weight.

The logged sets SHALL be listed in order as "Sets: " followed by each set as `<reps> × <weight> lbs`, or `<reps> reps` for a set with no weight, separated by commas, or "No sets logged yet." when there are none. While any set is logged, an "Undo last set" action SHALL remove the exercise's last logged set.

#### Scenario: Logging the planned reps

- **WHEN** Bench Press is planned at 10 reps and 135 lbs, and the user taps 10
- **THEN** its sets read "Sets: 10 × 135 lbs" and its row reads "1 of 3 sets"

#### Scenario: Rep buttons around the plan

- **WHEN** an exercise is planned at 10 reps
- **THEN** its rep buttons are 8, 9, 10, 11 and 12, with 10 marked

#### Scenario: Rep buttons near zero

- **WHEN** an exercise is planned at 2 reps
- **THEN** its rep buttons are 1, 2, 3, 4 and 5

#### Scenario: Rep buttons with no planned reps

- **WHEN** an exercise's plan has no reps
- **THEN** its rep buttons are 8, 9, 10, 11 and 12

#### Scenario: Going over and under

- **WHEN** Bench Press is planned at 3 sets of 10, and the user taps 10, 9, 8 and 8
- **THEN** its sets read "Sets: 10 × 135 lbs, 9 × 135 lbs, 8 × 135 lbs, 8 × 135 lbs" and its row reads "Done · 4 of 3 sets"

#### Scenario: Typing reps

- **WHEN** the user taps "Other", types 15 and taps "Log"
- **THEN** a set of 15 reps is logged and the field closes

#### Scenario: Typing something that isn't reps

- **WHEN** the user taps "Other", types 0 and taps "Log"
- **THEN** no set is logged and the field stays open

#### Scenario: Taking back a set

- **WHEN** two sets are logged and the user taps "Undo last set"
- **THEN** only the first set is still logged

### Requirement: Logging weight

An open exercise SHALL show its current weight as "<weight> lbs", or "No weight" when it has none, with − and + buttons and a "Type" button. + SHALL add 5 lbs, starting from 0 when there is no weight. − SHALL take off 5 lbs, never going below 0, and SHALL be disabled at 0 or with no weight. "Type" SHALL open a decimal number field, labeled "Weight for <name>" and filled with the current weight, with a "Set" action. Setting a blank field SHALL make it "No weight"; setting a number of 0 or more SHALL make it the current weight, reading a comma as a decimal point; either closes the field. Anything else SHALL change nothing and leave the field open. A change of weight SHALL apply only to sets logged after it; logged sets keep the weight they were logged at.

#### Scenario: Stepping the weight

- **WHEN** Bench Press is at 135 lbs and the user taps + twice and logs a set of 8
- **THEN** its weight reads "145 lbs" and the new set reads "8 × 145 lbs"

#### Scenario: Earlier sets keep their weight

- **WHEN** a set of 10 is logged at 135 lbs, the user taps −, and logs a set of 10
- **THEN** its sets read "Sets: 10 × 135 lbs, 10 × 130 lbs"

#### Scenario: No weight

- **WHEN** an exercise has no weight
- **THEN** − is disabled, and tapping + makes it "5 lbs"

#### Scenario: Typing a weight

- **WHEN** the user taps "Type", replaces 135 with 137,5 and taps "Set"
- **THEN** the weight reads "137.5 lbs" and the field closes

#### Scenario: Clearing a typed weight

- **WHEN** the user taps "Type", clears the field and taps "Set"
- **THEN** the weight reads "No weight", and a set then logged reads as reps only

### Requirement: Resuming an unfinished workout

The unfinished workout SHALL be saved when it starts and after every change to it, so it survives closing the app. When `/workout` opens with an unfinished workout saved, it SHALL show that workout instead of the day picker, from its own copy of the plan, whatever the stored program now says, with the first exercise that isn't done open, or the first exercise when all are done.

#### Scenario: Every tap is saved

- **WHEN** the user starts Day 1 and logs a set of 10 on Bench Press
- **THEN** the saved unfinished workout has that set

#### Scenario: Reopening the app mid-workout

- **WHEN** an unfinished Day 1 workout is saved with 3 of 3 Bench Press sets and 1 of 2 Squat sets logged, and the user opens `/workout`
- **THEN** that workout is shown, with no day picker, and Squat is open

#### Scenario: The program changed since the workout started

- **WHEN** an unfinished workout was started with Bench Press planned at 135 lbs, and the stored program now has it at 185 lbs
- **THEN** the workout still reads "Plan: 3 sets · 10 reps · 135 lbs" and its weight reads "135 lbs"

### Requirement: Finishing a workout

Below the exercises, the workout screen SHALL show a "Finish workout" action and a "Discard workout" action. Tapping "Finish workout" SHALL replace them with a question. When any set is logged it SHALL read "Save this workout? <logged> of <planned> planned sets logged." with "Keep going" and "Save workout". When no set is logged it SHALL read "No sets logged yet, so there's nothing to save." with "Keep going" and "Discard workout". "Keep going" SHALL close the question and change nothing.

"Save workout" SHALL save the workout, with the time it finished, at the end of the list of finished workouts, clear the unfinished workout, and show "Workout saved", the line "Day N · <logged> sets logged", one line per exercise reading `<name>: ` followed by its sets as on the workout screen, or `<name>: skipped` when it has none, and a "Done" action. Taps on the workout made after "Save workout" or "Discard" and before it has finished storing SHALL change nothing. "Done" SHALL go back to the screen underneath when there is one, or replace the route with `/` otherwise.

#### Scenario: Saving a workout

- **WHEN** 2 of 5 planned sets are logged and the user taps "Finish workout"
- **THEN** it asks "Save this workout? 2 of 5 planned sets logged." and nothing is saved yet

#### Scenario: Confirming the save

- **WHEN** Bench Press has two sets of 10 at 135 lbs, Squat has none, and the user taps "Finish workout" then "Save workout"
- **THEN** "Workout saved", "Day 1 · 2 sets logged", "Bench Press: 10 × 135 lbs, 10 × 135 lbs" and "Squat: skipped" are shown, the finished workouts end with this one, and there is no unfinished workout

#### Scenario: A tap while saving

- **WHEN** the user taps "Save workout" and then a rep button before the save has finished storing
- **THEN** the tap logs nothing, the saved workout holds only the sets logged before "Save workout", and there is no unfinished workout afterwards

#### Scenario: Keep going

- **WHEN** the question is showing and the user taps "Keep going"
- **THEN** "Finish workout" is shown again and nothing is saved

#### Scenario: Finishing with nothing logged

- **WHEN** no set is logged and the user taps "Finish workout"
- **THEN** it reads "No sets logged yet, so there's nothing to save." and offers "Discard workout" instead of "Save workout"

#### Scenario: Done after saving

- **WHEN** "Workout saved" is shown and the user taps "Done"
- **THEN** the app goes back to the screen underneath

### Requirement: Discarding a workout

Tapping "Discard workout" below the exercises SHALL ask "Discard this workout? Its logged sets won't be saved." with "Keep going" and "Discard". "Discard", or "Discard workout" in the question shown when finishing with nothing logged, SHALL clear the unfinished workout without saving it and show the day picker again.

#### Scenario: Discarding the wrong day

- **WHEN** a Day 1 workout has a set logged and the user taps "Discard workout" then "Discard"
- **THEN** the day picker is shown, there is no unfinished workout, and no finished workout was added

### Requirement: Workout storage

Workouts SHALL be stored in AsyncStorage through `src/data/workoutStorage.ts`: the unfinished workout, if any, as one JSON value under `currentWorkout`, and finished workouts as one JSON list under `workouts`, oldest first.

```ts
type LoggedSet = {
  reps: number;          // a whole number, 1 or more
  weight: number | null; // lbs; null for no weight
};

type WorkoutExercise = {
  exerciseId: string;
  name: string;                 // as it was when the workout started
  plannedSets: number;
  plannedReps: number | null;
  plannedWeight: number | null; // lbs
  weight: number | null;        // lbs; the weight the next set is logged at
  sets: LoggedSet[];            // in the order logged
};

type Workout = {
  dayNumber: number;   // 1 for Day 1
  startedAt: string;   // ISO 8601
  exercises: WorkoutExercise[];
};

type FinishedWorkout = Workout & {
  finishedAt: string;  // ISO 8601
};
```

A workout SHALL hold its own copy of the plan and SHALL NOT be changed by later changes to the program. Reads and writes of both keys SHALL happen in the order they were made. An unfinished workout that isn't valid JSON or doesn't have this shape, including one with no exercises, SHALL read as none. A finished list that isn't a list SHALL read as empty, and entries in it that don't have this shape SHALL be dropped. Finishing a workout SHALL stamp `finishedAt` with the current time, append it to the list as read, and remove the unfinished workout.

#### Scenario: Unfinished workout round trip

- **WHEN** an unfinished workout is saved and read back
- **THEN** the same workout is returned

#### Scenario: Finishing appends to the list

- **WHEN** one workout is already finished and a second is finished
- **THEN** the list holds both, oldest first, the second with `finishedAt` set to the time it finished, and there is no unfinished workout

#### Scenario: A saved workout doesn't follow the program

- **WHEN** a workout planned at Bench Press 135 lbs is finished and the program is then saved with Bench Press at 185 lbs
- **THEN** the finished workout still has Bench Press planned at 135 lbs with its logged sets

#### Scenario: Broken unfinished workout

- **WHEN** `currentWorkout` holds text that isn't JSON, or a workout whose sets aren't a list
- **THEN** it reads as no unfinished workout, and `/workout` shows the day picker

#### Scenario: Broken finished list

- **WHEN** `workouts` holds one valid workout and one entry with no `finishedAt`
- **THEN** reading it returns only the valid workout, and finishing another keeps the valid one and adds the new one

#### Scenario: Not a list

- **WHEN** `workouts` holds an object instead of a list
- **THEN** it reads as an empty list

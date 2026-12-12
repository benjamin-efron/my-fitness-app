# flexible-weeks Specification

## Purpose

Lets one week be lighter or bigger than the program without redesigning it. Both start from the **usual week**, the sets the program's days place. On a low-energy week, a **light week** keeps every muscle group at the tier the usual week puts it at with the fewest sets, counting what has already been logged this week, and places those sets in fewer sessions. On a high-energy week, a **big week** adds sets to push chosen muscle groups up one tier, on days that already have the exercise. Either is previewed, with its days and muscle group tier bars (see `muscle-group-tiers`), and saved only for the current week, Monday to Sunday in local time as `history` counts weeks; the workout tracker (see `workout-tracker`) then offers that week's days. This capability covers the home screen's "This week" link, the `/week` screen, the light and big week calculations and labels in `src/data/flexibleWeek.ts`, and the saved week in `src/data/weekStorage.ts`.

Out of scope, and constraining future changes until a change says otherwise:

- The program is never changed by a light or big week.
- Only the current week can be adjusted: no planning weeks ahead, and no record of past adjustments.
- No editing a light or big week by hand: its sets come only from the calculations below.
- No new sessions in a big week, and no pushing a group more than one tier.
- A light week never lets a muscle group drop below its planned tier.

## Requirements

### Requirement: Home screen entry to This week

The home screen (`/`) SHALL show a "This week" link, directly below "History", that navigates to `/week`.

#### Scenario: Opening This week

- **WHEN** the user taps "This week" on the home screen
- **THEN** the app navigates to `/week`

#### Scenario: Where the This week link sits

- **WHEN** the home screen is shown
- **THEN** "This week" is the link right after "History"

### Requirement: This week screen

`/week` SHALL be titled "This week" in its header. It SHALL read the stored program, the finished workouts, the saved week (see "Saved week") and the current time each time the screen comes into view, and show one of three states:

- **No program**: when no program is stored, it can't be read, or none of its exercises is in the exercise database, the message "No program yet — build one to plan this week." and a "Program Builder" action that pushes `/program`.
- **Not split into days**: when no day has an exercise that is in the exercise database and in the weekly targets, the message "Your program isn't split into days yet. Split it into days to plan this week." and a "Plan days" action that pushes `/program/days`.
- **Choices**: the line "Change this week only. Your program stays as it is, and next week goes back to it." and two choices, "Light week" ("Fewer sessions, every muscle group kept at its tier.") and "Big week" ("Extra sets to push muscle groups up a tier."), each a button showing whether it is selected. Neither is selected when no week is saved. Tapping one selects it and shows its options and preview (see "Light week preview" and "Big week preview").

Throughout this capability, weekly targets whose exercise is not in the exercise database are left out, and so are day entries whose exercise is not one of the remaining weekly targets. A **training day** is a program day with at least one remaining entry. The **usual week** (`usualWeek`) is, for each remaining weekly target in program order, the sets its entries place across the days; a target on no day is not part of it. Light and big weeks start from the usual week, not from the weekly targets' set counts, since the days are what the user does; a weekly target above or below its days' sets changes nothing here. A muscle group's **planned tier** is its tier from the usual week (see `muscle-group-tiers`).

#### Scenario: No program

- **WHEN** the user opens `/week` with no program stored
- **THEN** it reads "No program yet — build one to plan this week." and tapping "Program Builder" pushes `/program`

#### Scenario: Program not split into days

- **WHEN** the stored program has exercises but no day with sets
- **THEN** it reads "Your program isn't split into days yet. Split it into days to plan this week." and tapping "Plan days" pushes `/program/days`

#### Scenario: Nothing chosen yet

- **WHEN** the user opens `/week` with a split program and no saved week
- **THEN** it shows "Light week" and "Big week", neither selected, and no preview or save button

### Requirement: Light week sets

A light week SHALL be the fewest sets that keep every muscle group at its planned tier, counting the sets already logged this week. It SHALL be computed as follows, deterministically, by `lightWeekSets` from the usual week:

1. **Logged this week**: every logged set of every finished workout that started this week, Monday at midnight to the end of Sunday in local time (as `history` defines weeks), counted per exercise.
2. **Planned tier**: each muscle group's tier from the usual week.
3. **Remaining**: for each exercise of the usual week, its sets on the days minus its logged sets this week, never below 0, rounded up to a whole set.
4. **Trim**: repeatedly take one set from a remaining exercise, trying exercises with the most remaining sets first and, on a tie, the one later in program order first, and skipping any exercise whose loss of one set would leave some muscle group's tier, computed from the logged sets plus the remaining sets, below its planned tier. Stop when no single set can be taken.

Logged sets of exercises that are not in the program SHALL count towards the tiers, but SHALL NOT be part of the light week. Neither SHALL a weekly target that is on no day. A light week SHALL never hold more sets than the usual week.

#### Scenario: Trimming to the bottom of each tier

- **WHEN** the program's days place Bench Press (primary chest, secondary triceps) 7 sets, Squat (primary quads, secondary glutes) 5 and Pull-Up (primary lats, secondary biceps) 3, and nothing is logged this week
- **THEN** the light week is Bench Press 6, Squat 4 and Pull-Up 2, and chest stays at tier 4, quads at tier 3 and lats at tier 2

#### Scenario: A target above the sets on its days

- **WHEN** the days place Bench Press 7, Squat 5 and Pull-Up 3, as in "Trimming to the bottom of each tier", but the weekly targets are Bench Press 10, Squat 5 and Pull-Up 6, plus a chest exercise with 4 weekly sets on no day
- **THEN** the light week is Bench Press 6, Squat 4 and Pull-Up 2, 12 sets, no more than the days' 15, and the exercise on no day is not in it

#### Scenario: A tie goes to the later exercise

- **WHEN** three chest-only exercises have 4, 4 and 1 sets on the days, in that order
- **THEN** the light week takes one set from the second, leaving 4, 3 and 1

#### Scenario: Sets already logged this week

- **WHEN** the same program has 3 sets of Bench Press logged on Monday of this week
- **THEN** the light week is Bench Press 3, Squat 4 and Pull-Up 2

#### Scenario: Sets logged last week

- **WHEN** 3 sets of Bench Press were logged on Sunday of last week
- **THEN** they don't count, and the light week is Bench Press 6, Squat 4 and Pull-Up 2

#### Scenario: Part sets

- **WHEN** an exercise of the usual week has 2.5 sets and nothing is logged
- **THEN** its remaining sets start at 3

### Requirement: Light week sessions

The user SHALL choose how many sessions the light week takes, from 1 up to the most allowed, with the most allowed as the default. The most allowed (`mostSessions`) SHALL be the largest number, no more than one fewer than the number of training days, for which `placeInSessions` leaves no session empty, and at least 1, so every session offered has something in it. Fewer and more SHALL be "Fewer sessions" and "More sessions" buttons beside the number, each disabled at its limit.

The light week's sets SHALL be placed by `placeInSessions`: going through the exercises in program order, each exercise's sets are split as evenly as possible, bigger pieces first, into as many pieces as the smallest of the number of sessions, the number of program days it is on, and its own sets, and at least one. Each piece SHALL go to the session with the fewest sets so far that does not already have that exercise, the lowest-numbered on a tie. Sessions left with nothing SHALL be dropped. Within a session, exercises are in program order.

#### Scenario: Default number of sessions

- **WHEN** the program has three training days and the user selects "Light week"
- **THEN** it shows 2 sessions, "More sessions" is disabled, and "Fewer sessions" changes it to 1 and is then disabled

#### Scenario: Placing the sets in two sessions

- **WHEN** the light week is Bench Press 6 and Squat 4, each on two program days, and Pull-Up 2 on one program day, in 2 sessions
- **THEN** Day 1 has Bench Press 3, Squat 2 and Pull-Up 2, and Day 2 has Bench Press 3 and Squat 2

#### Scenario: One session

- **WHEN** the same light week is placed in 1 session
- **THEN** Day 1 has Bench Press 6, Squat 4 and Pull-Up 2

#### Scenario: An uneven split

- **WHEN** an exercise on two program days has 5 sets in 2 sessions
- **THEN** it is split 3 and 2, the 3 going to the session with fewer sets

#### Scenario: An exercise on no program day

- **WHEN** `placeInSessions` is given an exercise with sets that is on none of the program's days
- **THEN** all its sets go to one session

#### Scenario: What's left fills fewer sessions

- **WHEN** the program has three training days, and Bench Press and Squat are already done this week so only Pull-Up, on one program day, is left
- **THEN** it shows 1 session with both buttons disabled, and one card with Pull-Up

#### Scenario: A program with one training day

- **WHEN** the program has one training day and the user selects "Light week"
- **THEN** it shows 1 session with both buttons disabled, and still shows the trimmed sets

### Requirement: Light week preview

With "Light week" selected, `/week` SHALL show:

- the line "Keeps every muscle group at its planned tier with the fewest sets.";
- when sets are logged this week, "Counts the N sets logged since Monday." ("1 set" for one);
- the sessions number with its buttons;
- "<total> sets in <count> sessions, down from <remaining>." where `<remaining>` is the usual week's remaining sets before the trim (the days' sets less those logged this week), or "<total> sets in <count> sessions. No set can go without dropping a tier." when the trim takes nothing ("1 set" and "1 session" for one);
- one card per session, "Day N" with its total sets and one line per exercise reading `<name> · <sets> sets` ("1 set" for one);
- the tappable tier summary (see `muscle-group-tiers`) of the logged sets plus the light week's sets, labeled "Show muscle groups for the light week", whose drill-in is titled "Light week" and reads "Nothing this week works this." for a group with nothing;
- a "Use this light week" button.

When the light week has no sets left, it SHALL instead read "Nothing left this week: what you've logged already keeps every muscle group at its planned tier." with no cards and no "Use this light week" button.

#### Scenario: Previewing a light week

- **WHEN** the program is Bench Press 7, Squat 5 and Pull-Up 3 over three training days, nothing is logged, and the user selects "Light week"
- **THEN** it reads "12 sets in 2 sessions, down from 15.", Day 1 reads "7 sets", "Bench Press · 3 sets", "Squat · 2 sets" and "Pull-Up · 2 sets", Day 2 reads "5 sets", and "Use this light week" is shown

#### Scenario: Previewing a light week whose targets are above its days

- **WHEN** the weekly targets are Bench Press 10, Squat 5 and Pull-Up 6 but the days place 7, 5 and 3, and the user selects "Light week"
- **THEN** it reads "12 sets in 2 sessions, down from 15."

#### Scenario: Logged sets are mentioned

- **WHEN** 3 sets of Bench Press are logged this week and the user selects "Light week"
- **THEN** it reads "Counts the 3 sets logged since Monday." and "9 sets in 2 sessions, down from 12."

#### Scenario: Nothing to trim

- **WHEN** the sets on the days sit exactly at the bottom of every tier
- **THEN** it reads that no set can go without dropping a tier

#### Scenario: Nothing left this week

- **WHEN** this week's logged sets already cover every exercise of the usual week
- **THEN** it reads "Nothing left this week: what you've logged already keeps every muscle group at its planned tier." and offers no "Use this light week"

### Requirement: Big week choices

With "Big week" selected, `/week` SHALL show the line "Tick the muscle groups to push up a tier. Extra sets go on days that already have the exercise." and one checkbox row for each of the 12 muscle groups, in `MUSCLE_GROUPS` order, named by its readable name (see `displayName` in `exercise-calibration`). A group's **pushing exercise** is the exercise of the usual week that lists the group as a primary muscle and has the most sets on the days, the first in program order on a tie. Tiers here are from the usual week.

- A group at tier 5 SHALL NOT be tickable, and its row SHALL read "Already at the top tier."
- A group with no pushing exercise SHALL NOT be tickable, and its row SHALL read "No exercise in your program works this directly."
- Any other row SHALL read "Tier T now", and once ticked "Tier T → U", where U is the group's tier with the big week's extra sets.

Tapping a tickable row SHALL tick it, or untick it if it was ticked.

#### Scenario: Rows that can't be ticked

- **WHEN** the program has Bench Press, Squat and Pull-Up and no exercise works calves
- **THEN** the Calves row reads "No exercise in your program works this directly." and tapping it doesn't tick it, and the Glutes row, worked only as Squat's secondary muscle, reads the same

#### Scenario: A group already at the top tier

- **WHEN** the program's days place 12 sets of Squat
- **THEN** the Quads row reads "Already at the top tier." and can't be ticked

#### Scenario: Ticking a group

- **WHEN** chest is at tier 4 and the user ticks Chest
- **THEN** its row is checked and reads "Tier 4 → 5"

### Requirement: Big week extra sets

The big week SHALL be computed by `bigWeekExtraSets` and `placeExtraSets`, deterministically:

1. For each ticked group, in `MUSCLE_GROUPS` order, add one set at a time to its pushing exercise until the group's tier, computed from the usual week plus all extra sets so far, is at least one more than its planned tier.
2. Place each extra set, exercise by exercise in program order, one set at a time, on the program day that already has that exercise and has the fewest total sets so far, the lowest-numbered on a tie.

No day SHALL be added, removed or reordered, and a day without the exercise SHALL NOT get it.

#### Scenario: Pushing chest and lats

- **WHEN** the program is Bench Press 7, Squat 5 and Pull-Up 3, with Day 1 Bench Press 4 and Squat 3, Day 2 Pull-Up 3, and Day 3 Bench Press 3 and Squat 2, and the user ticks Chest and Lats
- **THEN** Bench Press gets 1 extra set on Day 3 and Pull-Up 1 extra set on Day 2, and chest reaches tier 5 and lats tier 3

#### Scenario: Tiers from the days, not the targets

- **WHEN** the days of "Pushing chest and lats" stay as they are but Bench Press's weekly target is 10, which alone would put chest at tier 5, and the user ticks Chest
- **THEN** the Chest row reads "Tier 4 now" before ticking and "Tier 4 → 5" after, and Bench Press gets 1 extra set on Day 3

#### Scenario: The exercise with the most sets takes the extra sets

- **WHEN** two exercises work chest as a primary muscle, with 3 and 4 sets on the days, and the user ticks Chest
- **THEN** the extra sets go to the one with 4, even when the other's weekly target is bigger

#### Scenario: Several extra sets spread over the days

- **WHEN** a ticked group needs 3 extra sets of an exercise on Day 1 (5 sets in all) and Day 2 (4 sets in all)
- **THEN** the sets go to Day 2, then Day 1, then Day 2

#### Scenario: Sets for one group count for the next

- **WHEN** the extra sets for one ticked group already lift another ticked group a tier
- **THEN** that other group gets no extra sets of its own

#### Scenario: No session is added

- **WHEN** a big week is made from a program with an empty Day 2
- **THEN** it has the same number of days, and Day 2 is still empty

### Requirement: Big week preview

With "Big week" selected and at least one group ticked, `/week` SHALL show "<N> extra sets this week." ("1 extra set" for one), one card per program day, "Day N" with its total sets and one line per exercise reading `<name> · <sets> sets`, followed by ` · +<extra>` when it has extra sets, "Nothing on this day." for a day with nothing, the tappable tier summary with the usual week's tiers and the extra sets drawn as the proposal overlay (see `muscle-group-tiers`), labeled "Show muscle groups for the big week", whose drill-in is titled "Big week", describes the usual week plus the extra sets and reads "Nothing this week works this." for a group with nothing, and a "Use this big week" button. With nothing ticked it SHALL read "Tick a muscle group to see the extra sets." with no cards and no button.

#### Scenario: Previewing a big week

- **WHEN** the user ticks Chest and Lats in the program of "Pushing chest and lats"
- **THEN** it reads "2 extra sets this week.", Day 3 reads "6 sets" and "Bench Press · 4 sets · +1", Day 2 reads "Pull-Up · 4 sets · +1", and "Use this big week" is shown

#### Scenario: Nothing ticked

- **WHEN** the user selects "Big week" and ticks nothing
- **THEN** it reads "Tick a muscle group to see the extra sets." and offers no "Use this big week"

### Requirement: Saving this week

"Use this light week" SHALL save `{ weekStart, kind: 'light', days, sessions, updatedAt }` and "Use this big week" SHALL save `{ weekStart, kind: 'big', days, pushedGroups, updatedAt }` under the AsyncStorage key `week`, through `src/data/weekStorage.ts`, replacing any saved week. `weekStart` is this week's Monday as a local calendar date written `YYYY-MM-DD` (`weekStartOf`, for example `2026-12-07`), so the same week matches in any time zone, `days` are the previewed days, `sessions` is the number of sessions saved, which is the number of days, `pushedGroups` are the ticked groups in `MUSCLE_GROUPS` order, and `updatedAt` is when it was saved. After saving, the screen SHALL go back, or replace itself with home (`/`) when there is nothing to go back to. Nothing on this screen SHALL write the program.

When a week is saved, `/week` SHALL show "Using a light week, N sessions." or "Using a big week for <groups>." with a "Back to my usual plan" button, and SHALL start with that week's choice selected, with its sessions or ticked groups, where they are still allowed. "Back to my usual plan" SHALL remove the `week` key and show the choices with neither selected.

#### Scenario: Saving a light week

- **WHEN** the user selects "Light week" with 2 sessions and taps "Use this light week"
- **THEN** `week` holds kind `light`, this week's Monday, sessions 2 and the two previewed days, the program is unchanged, and the screen goes back

#### Scenario: Saving a big week

- **WHEN** the user ticks Lats, then Chest, and taps "Use this big week"
- **THEN** `week` holds kind `big`, pushed groups chest and lats in that order, and the previewed days, and the program is unchanged

#### Scenario: Opening with a week saved

- **WHEN** a big week for chest is saved this week and the user opens `/week`
- **THEN** it reads "Using a big week for Chest.", "Big week" is selected and Chest is ticked

#### Scenario: Back to my usual plan

- **WHEN** a light week is saved and the user taps "Back to my usual plan"
- **THEN** `week` is removed, the program is unchanged, and neither choice is selected

### Requirement: Saved week

`getWeek(now)` SHALL return the saved week only when its `weekStart` is the date of the Monday of the week `now` is in, in local time; any other saved week SHALL read as none, so each week starts on the usual plan. Anything saved under `week` that doesn't fit the shape above SHALL read as none rather than as part of a week, including text that isn't JSON, a `weekStart` that isn't a real date written `YYYY-MM-DD` (such as an ISO time), a kind other than `light` or `big`, no days, a day entry without an exercise id or a whole number of sets above 0, a light week without a whole number of sessions above 0 or with pushed groups, and a big week with sessions or without at least one pushed group that is a known muscle group id.

`weekLine(week)` SHALL describe a saved week as "Light week: N sessions" ("1 session" for one), counting days with an exercise, or "Big week: <groups>" with the pushed groups' readable names joined by ", ".

#### Scenario: A week saved last week

- **WHEN** a light week saved on Thursday of last week is read on Monday
- **THEN** it reads as none

#### Scenario: A week saved and read in the same week

- **WHEN** a light week is saved on Monday, December 7, 2026 at midnight and read on Sunday night
- **THEN** its `weekStart` is `2026-12-07` and it reads back as saved

#### Scenario: A broken saved week

- **WHEN** `week` holds a day entry with 0 sets, isn't JSON, has a `weekStart` that is an ISO time or not a real date, has no days, is a light week without sessions, or is a big week with no pushed groups or an unknown one
- **THEN** it reads as none

#### Scenario: Describing a week

- **WHEN** a light week has 2 sessions, or a big week pushes chest and upper back
- **THEN** it reads "Light week: 2 sessions", or "Big week: Chest, Upper back"

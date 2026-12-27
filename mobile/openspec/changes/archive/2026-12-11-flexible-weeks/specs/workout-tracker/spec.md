## MODIFIED Requirements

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

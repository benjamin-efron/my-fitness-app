# Roadmap

What we want the app to become. `openspec/specs/` describes what it does today; where the two differ, the roadmap is the direction.

Bugs aren't listed here. They're tracked as GitHub issues labelled `bug`.

Sections can be as rough or as detailed as is useful. Anything left unsaid is the implementing agent's call. Features are listed in the order to build them.

Each feature is marked:

- **Delegate**: build it and open a PR.
- **Close review**: get the proposal approved before building.

Nothing needs close review right now. Once real workouts are being logged, changes to saved data will.

## The app

A personal strength training app for one person, on iOS, with everything stored on the device. It should make a worthwhile amount of training easy to plan, easy to do, and easy to keep doing.

- **Hard sets are the unit of work.** Every working set is challenging but stops short of failure. Reps and weight change slowly, so how many sets get done matters most.
- **The week is the unit of planning.** Each muscle group earns a tier from 1 to 5 based on its sets that week. How the sets fall across days is flexible.
- **Using it mid-workout should take almost no effort.** Prefer a tap over typing, sensible defaults over questions, and few screens.
- **Every finished flow starts from the home screen.** Once a feature can be used, the home screen links to it.

Built so far: exercise calibration, and the program builder's weekly plan, warmup picker, Day Plan and muscle group drill-in.

## 1. Calibration coverage

**Delegate**

Before there's a program, there's no way to see what the calibrated exercises cover, so it's hard to plan a first program or know what to calibrate next. Show it on the calibration list.

- A summary on the calibration list of how many of the 12 muscle groups a calibrated exercise works directly, naming the ones none does. Groups worked only as a secondary muscle count as missing, since a few compound lifts would otherwise cover nearly everything.
- Tapping it opens a sheet like the muscle group drill-in: every muscle group, the missing ones first, with the calibrated exercises that work it directly and indirectly.
- From a group in the sheet, one tap filters the list to that group's exercises, so the next one to calibrate is easy to find.
- Calibration has no weekly sets, so this shows which groups are covered, not tiers. It lives in the muscle group folder beside the drill-in.

## 2. Workout Tracker

**Delegate**

Log a workout while doing it. The first version won't be the last, so get something usable in hand and expect to change how it looks and feels.

- Pick one of the program's days and see at a glance which exercises are done and which are left.
- Track both sets and reps, and make it easy to go over or under on either.
- Log with buttons. Because the program rarely changes, the planned numbers are a good guess: offer the planned value plus a few on either side, for sets and for reps.
- Fill in weight from the program. Typing a value is always possible but should rarely be needed, and the keyboard shouldn't appear unless asked for.
- Doing more, less, or only part of the plan is normal and should be just as easy to log.
- An unfinished workout survives closing the app.
- Saved workouts are a record of what happened. Later edits to the program must not change them.
- Add "Start workout" to the home screen once a workout can be logged from start to finish. There's no workout flow in the app yet.

## 3. History

**Delegate**

Answer two questions at a glance: how often am I working out, and how much am I doing each week?

- The days I worked out.
- For each week, the tier each muscle group reached, based on the sets actually done. Use the muscle group bars and drill-in (`src/muscleGroupTiers/`).
- Add History to the home screen once it works.

## 4. My Gym

**Delegate**

Record what equipment is available, and use it to narrow exercise lists to what can actually be done. Still rough.

## 5. Flexible weeks

**Delegate**

On a low-energy week, fit the program into fewer sessions and still reach the bottom of a tier. On a high-energy week, add extra work to push chosen muscle groups into a higher tier. Neither should require redesigning the program. Still rough.

## Later

Ideas that aren't ready to build:

- Update the program's reps and weight when workouts consistently beat it. One good day shouldn't be enough.
- Keep an unfinished program as a draft. Today, swiping back out of the program editor loses unsaved changes without asking.
- Once workouts can be logged, have the home screen show what's next, such as "Day 2 is next", instead of only a list of links.
- If the muscle group drill-in's slide-up sheet doesn't feel right, try it as a full screen of its own with a back button.
- Show in the muscle group drill-in which day of the Day Plan each group's sets fall on.
- Give every screen a proper title. Some headers show the route's name instead.
- Animate a bar moving up a tier, since the jump is abrupt.
- Improve storage. Everything lives only on the phone, so deleting the app could erase it. Backup and export are one option.
- A real visual theme, replacing the placeholder in `src/constants/theme.ts`.
- A debug-only button to clear saved data.

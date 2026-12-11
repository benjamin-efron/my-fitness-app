# Roadmap

What we want the app to become. `openspec/specs/` describes what it does today; where the two differ, the roadmap is the direction.

Sections can be as rough or as detailed as is useful. Anything left unsaid is the implementing agent's call. Features are listed in the order to build them.

Each feature is marked:

- **Delegate**: build it and open a PR.
- **Close review**: get the proposal approved before building.

## The app

A personal strength training app for one person, on iOS, with everything stored on the device. It should make a worthwhile amount of training easy to plan, easy to do, and easy to keep doing.

- **Hard sets are the unit of work.** Every working set is challenging but stops short of failure. Reps and weight change slowly, so how many sets get done matters most.
- **The week is the unit of planning.** Each muscle group earns a tier from 1 to 5 based on its sets that week. How the sets fall across days is flexible.
- **Using it mid-workout should take almost no effort.** Prefer a tap over typing, sensible defaults over questions, and few screens.

Built so far: exercise calibration, and the weekly half of the program builder.

## 1. Fixes to what exists

**Delegate**

- Adding an exercise that is already in the program creates a duplicate. Editing one copy overwrites both, and removing one removes both.
- After saving a program, going back may show the old version of the overview.
- The exercise picker has no way to cancel, and lacks the search and filters the calibration list has.
- Muscle groups show as raw ids, such as `upper_back`, instead of readable names.
- On the calibration form, the keyboard covers the notes field and can't be dismissed.
- The sideways-scrolling filter pills don't feel intuitive. Try something better.
- The tier detail view, which shows exact set counts, is built but no screen uses it.

## 2. Day Plan

**Close review**: adds to the saved program.

Split the program's weekly sets across a chosen number of days: Day 1, Day 2, and so on, not days of the week. The user places sets by hand, and uneven splits are normal.

- Show where an exercise's daily sets don't add up to its weekly target, with a quick way to change the target to match.
- For each day, show total sets, sets per muscle group, estimated time, and how mentally demanding it is.
- The overview shows the days.
- Programs saved before this feature must keep working.

There is a detailed earlier design in `specs/20260720-program-builder-weekly-plan/spec.md`, section 2b and "Reconciling Weekly Plan and Day Plan". Use it as a strong starting point, not a contract.

## 3. Workout Tracker

**Close review**: adds saved workout history, the data that would hurt most to lose.

Log a workout while doing it. The first version won't be the last, so get something usable in hand and expect to change how it looks and feels.

- Pick one of the program's days and see at a glance which exercises are done and which are left.
- Track both sets and reps, and make it easy to go over or under on either.
- Log with buttons. Because the program rarely changes, the planned numbers are a good guess: offer the planned value plus a few on either side, for sets and for reps.
- Fill in weight from the program. Typing a value is always possible but should rarely be needed, and the keyboard shouldn't appear unless asked for.
- Doing more, less, or only part of the plan is normal and should be just as easy to log.
- An unfinished workout survives closing the app.
- Saved workouts are a record of what happened. Later edits to the program must not change them.

## 4. History

**Delegate**: only reads saved workouts.

Answer two questions at a glance: how often am I working out, and how much am I doing each week?

- The days I worked out.
- For each week, the tier each muscle group reached, based on the sets actually done.

## 5. My Gym

**Close review**: adds saved data.

Record what equipment is available, and use it to narrow exercise lists to what can actually be done. Still rough.

## 6. Flexible weeks

**Close review**: changes the saved program.

On a low-energy week, fit the program into fewer sessions and still reach the bottom of a tier. On a high-energy week, add extra work to push chosen muscle groups into a higher tier. Neither should require redesigning the program. Still rough.

## Later

Ideas that aren't ready to build:

- Update the program's reps and weight when workouts consistently beat it. One good day shouldn't be enough.
- Keep an unfinished program as a draft.
- Animate a bar moving up a tier, since the jump is abrupt.
- Improve storage. Everything lives only on the phone, so deleting the app could erase it. Backup and export are one option.
- A real visual theme, replacing the placeholder in `src/constants/theme.ts`.
- A debug-only button to clear saved data.

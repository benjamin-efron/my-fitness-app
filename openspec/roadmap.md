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

Built so far: exercise calibration, and the program builder's weekly plan and Day Plan.

## 1. Warmup picker

**Delegate**

In the program builder, the warmup list sits under the exercises already in the program, so it's hard to tell whether a warmup is in the program or not. Give warmups their own selection page, like the exercise picker, so the two are clearly separate.

- The editor shows only the warmups already chosen, with a way to open the warmup page and change them.
- Choosing warmups doesn't lose any unsaved changes to the program's exercises.

## 2. Muscle group drill-in

**Delegate**

The muscle group bars give a good overall picture, but you can't tap them, so there's no way to see which groups are missing or which tier each one is at. Tapping the bars opens a drill-in view that shows what the program covers and what it's missing.

- For each muscle group, show its tier, its sets, how many more sets reach the next tier, and which exercises give it those sets.
- Make the groups that are missing or low easy to spot first.
- Getting back to the program being edited is one tap, and nothing in progress is lost.
- Works from the program editor and the program overview.

Try the drill-in first as a sheet that slides up over the current screen, so closing it obviously returns you to the program with your edits intact. If that doesn't feel right, the other option is a full screen of its own with a back button.

Not in the first version: showing which day of the Day Plan each group's sets fall on. Decide whether to add it after trying the first version.

The bars and the drill-in will be reused in many places, so they live together in their own folder: one self-contained module that other screens import through a single entry file. This is a subfolder of the app, not a separate npm package. That module may still know about programs for now. Reuse matters more than flexibility: don't add options that no screen uses yet, and decoupling it from the program can come later.

## 3. Workout Tracker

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

## 4. History

**Delegate**

Answer two questions at a glance: how often am I working out, and how much am I doing each week?

- The days I worked out.
- For each week, the tier each muscle group reached, based on the sets actually done. Use the muscle group bars and drill-in from section 2.
- Add History to the home screen once it works.

## 5. My Gym

**Delegate**

Record what equipment is available, and use it to narrow exercise lists to what can actually be done. Still rough.

## 6. Flexible weeks

**Delegate**

On a low-energy week, fit the program into fewer sessions and still reach the bottom of a tier. On a high-energy week, add extra work to push chosen muscle groups into a higher tier. Neither should require redesigning the program. Still rough.

## Later

Ideas that aren't ready to build:

- Update the program's reps and weight when workouts consistently beat it. One good day shouldn't be enough.
- Keep an unfinished program as a draft. Today, swiping back out of the program editor loses unsaved changes without asking.
- Once workouts can be logged, have the home screen show what's next, such as "Day 2 is next", instead of only a list of links.
- Give every screen a proper title. Some headers show the route's name instead.
- Animate a bar moving up a tier, since the jump is abrupt.
- Improve storage. Everything lives only on the phone, so deleting the app could erase it. Backup and export are one option.
- A real visual theme, replacing the placeholder in `src/constants/theme.ts`.
- A debug-only button to clear saved data.

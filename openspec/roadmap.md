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

Built so far: exercise calibration with muscle group coverage, the program builder's weekly plan, warmup picker, Day Plan and muscle group drill-in, the workout tracker, history, My Gym, and flexible weeks.

Nothing is numbered next. Ideas are under Later.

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
- On My Gym, a way to see what each piece of equipment is, such as a question mark to tap or a long press that shows a short description. A picture of each piece later, but not yet.
- Short descriptions of exercises, opened the same way as the equipment descriptions on My Gym. The exercise database has no descriptions today, so they need a source.
- In calibration coverage, mark a muscle group worked only by indirect sets as partly covered, instead of not covered. Today the coverage spec counts a group as covered only when an exercise works it directly.
- Styling and ergonomics passes across the app. Do these together with the user at a computer, not as delegated work.
- Debug tools on the home screen that can clear one kind of saved data at a time, such as calibration, the program or workouts, without wiping everything.
- In the Program Builder's exercise picker, turn "Calibrated only" on by default. The spec has it off today.
- In the Program Builder's exercise picker, make exercises already in the program easier to spot. Their cards carry a small "In program" badge today, which is easy to miss.
- Rework how the workout tracker logs sets, so finished sets are clear at a glance. Each set to be done gets its own copy of the exercise card, with a Complete button at the bottom. Reps and weight on a card can be adjusted freely until Complete is tapped, and then the card turns green. Today a set is logged the moment a rep button is tapped, and only the last set can be taken back.

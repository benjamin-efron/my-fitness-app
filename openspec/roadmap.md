# Roadmap

What the user wants and the app doesn't do yet. Agents build from this while the user is away, so it's only for intentions that are ready to build:

- What the app does today belongs in `openspec/specs/`, not here.
- Bugs are GitHub issues labelled `bug`.

The Roadmap section of `.claude/skills/development/SKILL.md` says how to add, build and finish items. Each one looks like this, and only the intent is required:

```markdown
### Name

What the user wants, and why if it's short. One line is fine.

**Constraints:** What has to be true of the result, as exact as the user cares to be.

**Reasoning:** Why it's wanted this way, when that needs more room: tradeoffs, and options already ruled out.

**Log:** Kept by agents.
- Built: what now works, in a line (#12)
- Blocked: what's needed from the user before this can go on
- Suggested: a related idea for the user to decide on
```

## The app

A personal strength training app for one person, on iOS, with everything stored on the device. It should make a worthwhile amount of training easy to plan, easy to do, and easy to keep doing.

- **Hard sets are the unit of work.** Every working set is challenging but stops short of failure. Reps and weight change slowly, so how many sets get done matters most.
- **The week is the unit of planning.** Each muscle group earns a tier from 1 to 5 based on its sets that week. How the sets fall across days is flexible.
- **Using it mid-workout should take almost no effort.** Prefer a tap over typing, sensible defaults over questions, and few screens.
- **Every finished flow starts from the home screen.** Once a feature can be used, the home screen links to it.

## To build

In order, unless the user asks for something else.

### Screen titles

Give every screen a proper title. Some headers show the route's name instead.

### Program drafts

Try out a new program as a draft, without touching the current one.

### Shared filters in Program's exercise picker

Use the same filters as Calibration (see the `exercise-filters` spec) when picking an exercise for the program, and remove the old ones, so there's only one set of filters in the app.

**Constraints:** The rest of the picker stays as it is, including "Calibrated only". Coming from a muscle group still starts with that group picked.

### Easier exercise picking

In the program's exercise picker, turn "Calibrated only" on by default, and make exercises already in the program easier to spot. Their small "In program" badge is easy to miss.

### Program follows progress

Update the program's reps and weight when workouts consistently beat it.

**Constraints:** One good day isn't enough to change it.

### Days on a muscle group's page

On a muscle group's page in Program, show which day each of its sets falls on.

### Exercise descriptions

Short descriptions of exercises, opened the same way as the equipment descriptions on My Gym (the shared `InfoButton`). The exercise database has none today, so they need a source.

### Equipment pictures

On My Gym, a picture of each piece of equipment beside its description.

### Tier change animation

Animate a bar moving up a tier, since the jump is abrupt.

### Cleaner saved data

Clean up how the app saves its data, and make it more reusable.

### Muscle groups in the same order every time

List muscle groups in a consistent order, so progress by muscle group can be seen at a glance. Sorted by progress, the names have to be read first. Comes after the five-step tier bars.

### All muscle groups on one screen

Shrink the five-step tier bars' boxes a bit, so every muscle group fits on the screen without scrolling, starting at the top. It's an experiment: the user wants to see it on their phone and may adjust it. Later it could go with other refinements, maybe grouping them into larger areas, such as legs, upper body front and upper body back.

### Better exercise order

Improve how exercises are organized around muscle groups. Calibration puts exercises that work the most muscle groups first, meant to bring up the most valuable ones, but in use it's weird and probably just wrong.

### Search in a muscle group's exercises

A search bar on Calibration's muscle group page. Calibration's first screen can search every exercise, but a muscle group's page can't.

## With the user

The user wants to be there for these. Don't start one unless they ask.

### Tidy each area

Go through the app one area at a time, simplest first: fix its structure and flow, clean up its spec, and check its map. Program, Workout, My Gym, Debug tools, History, muscle group tiers and Calibration are done. Next, in order:

1. This week: being removed, in "Drop light and big weeks"
2. Home, last

### Drop light and big weeks

Remove light and big weeks, and the This week screen, for now. The idea is still good: a smaller week to keep some progress while away, or a bigger one with more time and energy. But the app isn't in a position to make much use of it yet, and adding extra sets during a workout is enough for now. Flexibility comes back later in "Adjust the week as it goes".

### Adjust the week as it goes

Support adjusting the program partway through a week, to vary how much work there is to do. Flexibility is an important part of how the program is meant to work, so this is a core feature, but it isn't needed yet and a lot comes before it.

### Styling and ergonomics

Go through the whole app and make it look better and easier to use.

### Visual theme

A real theme, replacing the placeholder in `src/constants/theme.ts`.

### Safer storage

Everything lives only on the phone, so deleting the app could erase it. Backup and export are one option.

## Ready for review

Built, and waiting for the user to go through it with an agent.

### What's next on the home screen

Have the home screen show what's next, such as "Day 2 is next", instead of only a list of links.

**Log:**
- Built: a card at the top of home says which day is next (the first of this week's days not done yet), or that one is in progress, or that the week's days are done, and opens the workout tracker (#35)

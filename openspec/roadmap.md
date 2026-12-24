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

### More comprehensive seed data

Build out more comprehensive seed data.

**Constraints:** Comes after "Saved data in SQLite", as its own change, not bundled with it.

### Code map and custom linters

A map of how the app's code is organized, and custom lint rules that keep the code to it, so each layer only calls the ones below it.

**Reasoning:** The maps in `design/` only show screens, so code with nothing on screen doesn't appear anywhere, and it's easy to miss that it needs a spec. The idea comes from OpenAI's article on harness engineering, where agents work from an architecture map and linters enforce its layers. This app is far smaller, so it can start small.

Found in December 2026: `src/data/dayPlan.ts` imports `src/muscleGroupTiers`, whose index also exports UI components, so code that saves data loads UI.

### Shared test helpers

Refactor the tests to use shared helpers.

### Pushing changes back in the build workflow

Give whoever runs the `build` workflow a way to push changes back to its agents. Today it only goes from a fresh start to complete. The session running it should only orchestrate, not write the code itself, so this escape hatch is pretty critical.

### Let the planner try things in a throwaway copy

Let the agent that plans a change (`.claude/agents/spec-writer.md`) change code to confirm a bug or try an approach. It does that in a temporary copy of the project, so nobody has to remember to clean up the real one. Add a make command that makes the copy, instead of explaining in the agent's instructions how to do it.

**Reasoning:** Most planners already copy the project by hand, though their instructions don't say they can. Agents misbehaving isn't the worry, such as building the feature while planning. Leftovers are: a builder that starts from a half-made fix can't see its new test fail first. A planner's code might also guide the builder too much, but that isn't something to worry about now.

**Strategy:** Worked out by an agent, which tried the parts marked "tried" on Linux in December 2026. Change any of it if there's a better way.
- **Making the copy:** a Python script in `scripts/` that copies what `git ls-files --cached --others --exclude-standard` lists into a new folder from `tempfile`, then prints its path. That includes work that isn't committed, and leaves out ignored files. Skip listed files that have been deleted. Tried: about a second.
- **Packages:** make `node_modules` in the copy a symlink to the real one. Tried: it takes no time, and Jest, types, lint and the iOS export all work through it. Linking each file instead also works, but takes about 3 seconds and gains nothing.
- **Never install packages in the copy.** Through the symlink, `npm ci` would replace the real ones. `make` runs it when `package.json` is newer than the installed packages, so run `npx jest <file>` in the copy rather than `make test`.
- **No Git in the copy:** `make coverage` needs Git, so it doesn't work there (tried).
- **Outside the repo:** otherwise Jest, types and lint in the real project would pick up the copy's files.
- **Time limit:** tests that hold a save can hang, so the script should also run a test file in the copy and stop it after a limit. Use Python's `subprocess` timeout, since macOS has no `timeout` command, and stop Jest's workers too.
- **Cleaning up:** deleting the copy with `shutil.rmtree` leaves the real packages alone (tried). Since an agent can forget or be cut off, making a copy could also delete ones more than a day old. Several agents can have a copy at once, so don't delete newer ones.
- **The planner's instructions:** its Limits say to change only the files of its OpenSpec change, so allow changing anything in a copy, and never code in the project itself. Name the command, and ask it to write down in `design.md` what it learned rather than the code it wrote.
- **Other agents:** reviewers and the test-writing agents make copies by hand too, so the command should suit them as well.

## With the user

The user wants to be there for these. Don't start one unless they ask.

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

### Saved data in SQLite

Move everything the app saves out of AsyncStorage's JSON blobs and into tables in an on-device SQLite database, using `expo-sqlite` (already installed). It's a start on a real data model, and a step toward a real backend on Postgres later.

**Constraints:**
- `expo-sqlite` with plain SQL, no ORM.
- Write SQL that Postgres would also accept, so the tables can move to a server later: times as ISO 8601 text, whole numbers as integers, and nothing only SQLite has.
- The tables follow today's saved data closely, without reorganizing it:
  - `gym`, one row with its update time, so "no gym saved yet" stays different from "a gym with no equipment". Its equipment goes in `gym_equipment`.
  - `calibration`, one row per exercise. Time taken is stored as its kind plus either seconds or a bucket, never both.
  - `program`, one row, with `program_exercise`, `program_day`, `program_day_exercise` and `program_warmup`.
  - `workout`, `workout_exercise` and `workout_set`. Unfinished and finished workouts share one `workout` table, and the finish time is empty until the workout is finished.
- No migrations. If the tables change, the user wipes the database from the debug tools. Old data still must not crash the app.
- Nothing saved in AsyncStorage today is carried over, and the app stops using AsyncStorage.
- Each screen works as it does today.
- The debug tools work on the tables, and clearing everything empties the database.
- Update CLAUDE.md's Tech Stack and Data & Storage sections, which say everything is saved in AsyncStorage.

**Reasoning:** The user wants to start logging real workouts, and an RDBMS felt like a safe place to start. They asked for Postgres, but it can't run on the phone (PGlite still didn't work in React Native as of December 2026), so this uses SQLite, written so it can move to Postgres. A backend and security were considered and left out for now: a simple setup would take a lot of time for little gain, and the user would rather build a sturdier one later, with its infrastructure in their `personal-infra` repo. Until then, losing saved data is acceptable. Backups and migrations come with the backend.

**Log:**
- Built: everything the app saves is in SQLite tables, and AsyncStorage is gone (#65). Not tried on an iPhone yet.
- Suggested: check what's left of "Cleaner saved data", since this covers much of it.

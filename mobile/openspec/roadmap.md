# Roadmap

What the user wants and the app doesn't do yet. Agents build from this while the user is away, so it's only for intentions that are ready to build:

- What the app does today belongs in `mobile/openspec/specs/`, not here.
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

**Log:**
- Built: "Calibrated only" is on by default (#94). Exercises already in the program aren't easier to spot yet.

### Program follows progress

Update the program's reps and weight when workouts consistently beat it.

**Constraints:** One good day isn't enough to change it.

### Days on a muscle group's page

On a muscle group's page in Program, show which day each of its sets falls on.

### Exercise descriptions

Short descriptions of exercises, opened the same way as the equipment descriptions on My Gym (the shared `InfoButton`). The exercise database has none today, so they need a source.

### Equipment pictures

On My Gym, a picture of each piece of equipment beside its description.

### Cleaner saved data

Clean up how the app saves its data, and make it more reusable.

**Log:**
- Suggested: check what's left of this first, since moving saved data to SQLite (#65) covers much of it.

### Muscle groups in the same order every time

List muscle groups in a consistent order, so progress by muscle group can be seen at a glance. Sorted by progress, the names have to be read first. Comes after the five-step tier bars.

### All muscle groups on one screen

Shrink the five-step tier bars' boxes a bit, so every muscle group fits on the screen without scrolling, starting at the top. It's an experiment: the user wants to see it on their phone and may adjust it. Later it could go with other refinements, maybe grouping them into larger areas, such as legs, upper body front and upper body back.

### Better exercise order

Improve how exercises are organized around muscle groups. Calibration puts exercises that work the most muscle groups first, meant to bring up the most valuable ones, but in use it's weird and probably just wrong.

### More comprehensive seed data

Build out more comprehensive seed data.

**Constraints:** Comes after "Saved data in SQLite", as its own change, not bundled with it.

### Timed holds

Support exercises that are held for time instead of counted in reps, such as planks, wall sits and dead hangs. They're already in the exercise list, but the app treats them like any other exercise, so it asks for reps.

### Feedback when something saves

Show the user when something has saved. Today it just saves and says nothing, which is unintuitive. This covers feedback across the app in general, including when saving fails.

**Log:**
- Suggested: start with a change to a workout or the program that fails to save. The screen still shows it as if it was saved.

### Better CI pipeline

Improve the checks GitHub runs on pull requests, so automated tests and checks are what stop a bad change from merging. Not urgent. The user hasn't looked closely at what runs today and isn't sure what else could be better, so look for that too.

**Log:**
- Suggested: GitHub already runs `make check` on every pull request, which includes the Jest tests. Three pieces are missing: taking the app's screenshots, running the app on an iPhone, and stopping a merge when a check fails.

## With the user

The user wants to be there for these. Don't start one unless they ask.

### A real backend

A backend for the app, built in this repo beside it. First the repo becomes a monorepo, then the backend runs and is tested locally, and only much later is it hosted for real.

**Constraints:**
- This repo is public, so nothing in it can rely on staying hidden: no secrets, account details, real workout data, or names and emails of people who use the app.
- Nothing here deploys anything or holds infrastructure. That lives in a separate private repo, where a deploy is started by hand or by an agent, for one exact commit. Merging here never deploys.
- The app on `main` keeps working without a backend. Backend code can merge to `main`, since the app doesn't use it. The app's connection to it stays on a feature branch until the backend is hosted.
- Requests are turned away before they reach the backend's code unless they're signed in, so forgetting a check in one place doesn't open it to everyone.
- Before anything is hosted, the user does a deeper security pass. Before it holds real data, every deploy needs the user's approval, enforced by something an agent can't get around.

**Reasoning:** One repo, because most backend work changes the app and the backend together, and the skills, agents and workflows cover both. It stays public as a portfolio. Friends and family may get accounts some day. If it ever opens to people the user doesn't know, the repo goes private, and that's worth reconsidering before friends and family join too, because going private doesn't take back what was already public.

**Stack:** chosen with the user in December 2026.
- TypeScript, with Hono for handling requests.
- Postgres. Locally and in tests it's PGlite, which runs inside Node. The hosted database is chosen later. PGlite has one connection, so before hosting, some tests have to run against an ordinary Postgres server, to catch what goes wrong when two transactions run at once.
- Drizzle, as a thin layer over SQL: its SQL-like calls, and raw SQL for complicated queries. Not `db.query`, which loads nested objects by itself. `drizzle-kit` writes the migrations as SQL files, which are kept in the repo.
- Amazon Cognito for signing in, on its Essentials plan, because Lite has no emailed codes. AWS keeps the accounts, and our database only ever holds a user's ID. `aws-jwt-verify`, AWS's own library, checks tokens in the backend.
- For test data, a small file of made-up workouts. `drizzle-seed` can add more if tests ever need lots of rows.
- Lean proofs of the most important rules are on hold while the user looks into tools that translate TypeScript. Keep those rules in small functions of their own, with no database or network, so it stays possible.

**Steps:**
1. Convert to a monorepo: the app in `mobile/`, the backend in `backend/`, each with its own packages, Makefile, scripts, maps and `openspec/`. They share the agent tooling at the top. Code goes in a shared folder only once both need it.
2. Protect `main`, so a change needs a pull request and passing checks.
3. Build the first feature, signing in, described below. The backend runs locally.
4. With the user, choose what comes next, and add the database for it. Backing up and restoring workouts is one idea.
5. Host it, after the security pass.

**First feature: signing in.** The user signs in on their phone, and the backend, running on their laptop, answers with who they are. It comes before any database work, because everything after it needs to know whose data it is.
- The user types their email, then the code Cognito emails them. There are no passwords. Other ways to sign in, such as Apple or passkeys, can come later.
- It's the app's own screen, which calls Cognito directly. Sending people to Cognito's page and back doesn't suit Expo Go.
- They stay signed in, so a code is only needed the first time on a phone. Tokens are kept in the iPhone's secure storage.
- Nobody can sign themselves up. The user adds each person.
- The backend checks every token itself, even once something in front of it does too. It refuses one that's missing, forged, expired, for another app or from another user pool, and tests cover each of those with tokens made locally.
- Only the Cognito user pool is in AWS, set up from the separate private repo. Nothing of ours is hosted yet.
- Not known yet: whether emailed codes need Amazon SES set up first, and whether calling Cognito directly works in Expo Go. Find out before building the rest.

**Log:**
- Built: the app is in `mobile/`, with everything that's only about it. The agent tooling stays at the top. There's no `backend/` yet.

### Adjust the week as it goes

Support adjusting the program partway through a week, to vary how much work there is to do. Flexibility is an important part of how the program is meant to work, so this is a core feature, but it isn't needed yet and a lot comes before it.

### Styling and ergonomics

Go through the whole app and make it look better and easier to use.

### Visual theme

A real theme, replacing the placeholder in `mobile/src/constants/theme.ts`.

### Safer storage

Everything lives only on the phone, so deleting the app could erase it. Backup and export are one option.

### Exercise data out of the public repo

Take RepDB's data out of this public repo, and out of its Git history. Their license allows using it in an app, but not republishing it as a dataset, and a public copy is close to that. For now the README credits them.

### Code map and custom linters

A map of how the app's code is organized, and custom lint rules that keep the code to it, so each layer only calls the ones below it.

**Reasoning:** The maps in `mobile/design/` only show screens, so code with nothing on screen doesn't appear anywhere, and it's easy to miss that it needs a spec. The idea comes from OpenAI's article on harness engineering, where agents work from an architecture map and linters enforce its layers. This app is far smaller, so it can start small.

Found in December 2026: `mobile/src/data/dayPlan.ts` imports `mobile/src/muscleGroupTiers`, whose index also exports UI components, so code that saves data loads UI.

**Log:**
- Built: a place for our own lint rules in `mobile/lint/`, and the first three: only `mobile/src/data/` uses the database, colors come from the theme, and modules are used through their index (#98). There's no map yet, and no rule about layers.

### Specs for functionality, not screens

Rework the specs around what the app does. For a while they were only written for screens, so some promises are repeated and need cleaning up.

**Log:**
- Suggested: start with saving. `exercise-calibration` and `my-gym` have nearly the same two requirements, about saving twice and about leaving during a save.
- Built: two workflows for cleanups like this, `organize-specs` and `tidy-specs` (#101). Neither has been run on the specs for real yet.

### iPhone simulator for agents

Give the agents that build changes a real iPhone simulator to test in.

**Log:**
- Suggested: the simulator only runs on a Mac with Xcode, so agents in the cloud, which run on Linux, need another way to reach one.
- Blocked: on hold until the user has a process for when agents should use it. They also want to check their GitHub usage first, and expect the wait for each run to be rough.

## To decide

Smaller things a review of an agent's work suggested, where the agent wasn't sure they're worth doing. Don't build one until the user says yes. Each is one line, with the change it came from.

## Ready for review

Built, and waiting for the user to try. Only changes they can see by using the app go here.

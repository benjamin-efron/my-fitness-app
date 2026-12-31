# App roadmap

What the user wants and the app doesn't do yet. The backend has its own, in `backend/openspec/roadmap.md`. Agents build from this while the user is away, so it's only for intentions that are ready to build:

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

- Have the backend send `Cache-Control: no-store` with `/me`, so that the iPhone doesn't save the answer. iOS may keep it outside secure storage, with the access token that was sent, even after signing out, and each check may add a copy. Nobody has checked what an iPhone really saves. Someone would need to read the app's private files, and a token usually expires within an hour. It's a small change in `backend/`. From `fix-sign-in-lost-answers`.

## Ready for review

Built, and waiting for the user to try. Only changes they can see by using the app go here.

### Signing in

The user signs in to the app on their phone with an email and a password, and the backend answers with who they are. The backend's part is built and hosted: see the `sign-in` spec in `backend/openspec/specs/`. The constraints for the backend as a whole are in `backend/openspec/roadmap.md`.

**What the user can do:**
- Sign in with their email and password.
- Choose their own password the first time, when they sign in with the temporary one they were given.
- See who they're signed in as, as the backend tells it, so it's clear that all of it works.
- Sign out.
- Understand what happened when it doesn't work: a wrong email or password, no connection, a backend that isn't running, or a user pool that asks for a step the app doesn't have, such as an emailed code.

**Constraints:**
- Everything the app does today keeps working without signing in, and without a backend. **This stays in a draft pull request until the user has tried it on their iPhone.** Then it can be merged.
- The user approved networking for this: calls to Cognito and to our backend, and nothing else. They also approved one package from outside Expo, `amazon-cognito-identity-js`, for SRP, as long as it works in Expo Go. Say so in the change's `design.md`, because the agent that builds it doesn't see this item, and update what `CLAUDE.md` and `mobile/CLAUDE.md` say about networking in the same pull request.
- Password only: no emailed codes, and no signing up. Forgotten passwords can wait. Other ways to sign in, such as Apple or passkeys, can come later.
- It signs in with SRP, which proves the person knows their password without sending it. The real user pool allows nothing else. `amazon-cognito-identity-js` 10.1.0 did this in a browser, with the real pool. Nobody has tried it in Expo Go, so check that first. If it doesn't work there, ask the user before using anything else.
- The real pool replaces the refresh token each time it's used, so the app has to save the new one. It takes `GetTokensFromRefreshToken`, not `REFRESH_TOKEN_AUTH`.
- It's the app's own screen, which calls Cognito directly. Sending people to Cognito's page and back doesn't suit Expo Go.
- They stay signed in, so they only sign in the first time on a phone. Tokens are kept in the iPhone's secure storage, and the password isn't kept anywhere. `expo-secure-store` does nothing in a browser, so testing there needs a stand-in, which must never be used on the iPhone.
- The addresses and IDs it uses come from environment variables, since this repo is public. They end up inside the app, so none of them can be a secret. The user agreed on these names, and the builds that put the app on their phone use them too, so don't change them without asking:
  - `EXPO_PUBLIC_API_URL`: the backend's address.
  - `EXPO_PUBLIC_COGNITO_USER_POOL_ID`: the user pool. Its region is the part before the `_`.
  - `EXPO_PUBLIC_COGNITO_CLIENT_ID`: the app client.
  - `EXPO_PUBLIC_COGNITO_ENDPOINT`: only for testing with Moto, and never set in a build for a phone. The app refuses any address that isn't on this computer.
- If any of the first three is missing, the app works as it does today, without signing in.

**Testing:** Use Moto on this computer, which `make local` in `backend/` sets up, with the app in a browser. Nobody has tried any of this on an iPhone yet, so say in the pull request exactly what the user should try there. The phone uses the hosted backend. A browser can't, because it doesn't let web pages in, so testing in one needs `make local`.

Moto 5.2.6 differs from the real pool in two ways, both tried:
- It can't test SRP. The library can't finish signing in with it, and it accepts a proof that's nonsense. So with Moto only, sign in with `USER_PASSWORD_AUTH`, which must never be used with the real pool. SRP itself has to be tried with the real pool, by the user.
- It answers `GetTokensFromRefreshToken` with a 500. So the proxy in `backend/local/` turns it into `REFRESH_TOKEN_AUTH`, which Moto does support (#121). It gives back the refresh token that was sent, so it can't show whether the app saves a new one.

**Log:**
- Checked before building: `amazon-cognito-identity-js` 10.1.0 should work in Expo Go, and needs no other package from outside Expo. This app's Metro bundles it for iOS, and Hermes ran its SRP sign-in, its refresh with a replaced refresh token, and its sign-out, against a small SRP server written separately, which accepted the right password and refused a wrong one. That Hermes was 0.12, the newest that runs on Linux. It isn't the iPhone's, and it hasn't been on an iPhone or used the real pool. What that showed:
  - The one thing React Native lacks is `crypto.getRandomValues`, and the library throws `MissingPolyfill` without it. The library's README says to install `react-native-get-random-values`, which isn't from Expo and isn't approved. `expo-crypto` is from Expo and has the same function. Use its `getRandomValues`, never its `getRandomBytes`, which can fall back to `Math.random` in development. If secure random numbers are missing, signing in has to fail rather than use weaker ones.
  - `Promise.allSettled` was missing from that old Hermes, but the engine that this React Native version puts on iPhones has it, along with `TextEncoder` and `atob`.
  - The maths for SRP takes a few seconds, about 5 on that old Hermes, and stops the app from responding for up to 2 seconds at a time. So the screen has to show that it's signing in before the maths starts.
  - Outside a browser it keeps a half-finished sign-in, such as one waiting for a new password, in the same storage as the tokens.
  - `expo-secure-store` only takes letters, numbers, `.`, `-` and `_` in the names of what it saves. With SRP the library's names are fine, but one built from an email isn't.
- Built: the Account screen, linked from Home, which does everything in the list above (#120). See the `sign-in` spec. The app's own code signed in with SRP, chose a password, renewed its tokens and signed out against a separate SRP server, and in a browser with `make local`. It hasn't been tried on an iPhone or with the real pool, so it stays a draft until the user has.
- Suggested: show the email as well as the ID. The backend only knows the ID, which is a long string of letters and numbers.

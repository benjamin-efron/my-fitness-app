# Backend roadmap

What the user wants and the backend doesn't do yet. The app has its own, in `mobile/openspec/roadmap.md`. Work that needs both gets an item in each, covering that project's part.

- What the backend does today belongs in `backend/openspec/specs/`, not here.
- Bugs are GitHub issues labelled `bug`.

The Roadmap section of `.claude/skills/development/SKILL.md` says how to add, build and finish items. They look like the ones in the app's roadmap.

## The backend

A backend for the app. It runs and is tested locally first, and only much later is it hosted for real. For now the goal is a project where agents can build features in long sessions without the user worrying about security or correctness, so its tools come before its features.

**Constraints on everything here:**
- This repo is public, so nothing in it can rely on staying hidden: no secrets, account details, real workout data, or names and emails of people who use the app.
- Nothing here deploys anything or holds infrastructure, and merging here never deploys. A deploy is always started on purpose, for one exact commit.
- Backend code can merge to `main`, since the app doesn't use it yet.
- Requests are turned away before they reach the backend's code unless they're signed in, so forgetting a check in one place doesn't open it to everyone.
- Before anything is hosted, the user does a deeper security pass. Before it holds real data, every deploy needs the user's approval, enforced by something an agent can't get around.

**Reasoning:** The app and the backend are separate projects that share some tools and packages. They're in one repo because most backend work changes both, and the skills, agents and workflows cover both. Code goes in a shared folder only once both need it. The repo stays public as a portfolio. Friends and family may get accounts some day. If it ever opens to people the user doesn't know, the repo goes private, and that's worth reconsidering before friends and family join too, because going private doesn't take back what was already public.

**Stack:** chosen with the user in December 2026.
- TypeScript, with Hono for handling requests.
- Postgres. Locally and in tests it's PGlite, which runs inside Node. The hosted database is chosen later. PGlite has one connection, so before hosting, some tests have to run against an ordinary Postgres server, to catch what goes wrong when two transactions run at once.
- Drizzle, as a thin layer over SQL: its SQL-like calls, and raw SQL for complicated queries. Not `db.query`, which loads nested objects by itself. `drizzle-kit` writes the migrations as SQL files, which are kept in the repo.
- Amazon Cognito for signing in, on its Essentials plan, which was chosen for its emailed codes. AWS keeps the accounts, and our database only ever holds a user's ID. `aws-jwt-verify`, AWS's own library, checks tokens in the backend.
- OpenTelemetry for monitoring, because it's an open standard. Grafana shows it locally, and where it goes once hosted is chosen later.
- For test data, a small file of made-up workouts. `drizzle-seed` can add more if tests ever need lots of rows.
- Lean proofs of the most important rules are on hold while the user looks into tools that translate TypeScript. Keep those rules in small functions of their own, with no database or network, so it stays possible.

**Log:**
- Built: the project itself, with TypeScript, OpenSpec and its own `make check`.
- Built: tests with Vitest, `make coverage` like the app's, and ESLint with rules that use the types.
- Built: Hono, with one route, `GET /health`, that says the backend is up.
- Built: a Dockerfile and Docker Compose, run with `make up` and `make down`. `make check` doesn't build the image.
- Built: docs generated from the routes, as a page, an OpenAPI spec and an `llms.txt`. They're only served by `make start`.
- Built: each request is recorded with OpenTelemetry. `make apm` shows them in Grafana, and `make traces` prints them for agents. Only traces so far, with no logs.
- Built: the agents, workflows and skills in `.claude/` work for either project, and are told which one. Not tried on a real backend change yet: signing in will be the first.
- Built: secret scanning for the whole repo, with `make secrets`, Git hooks and a check on GitHub. It can't tell that a password made of ordinary words is one, and doesn't look at commit messages, PRs, `package-lock.json`, or images and documents such as SVGs and PDFs.
- Built: a security reviewer in `review-build`, for both projects, and `make audit` for packages. Only the user can accept a security problem it blocks on. Like the other agents, it hasn't reviewed a real backend change yet.

## To build

In order, unless the user asks for something else.

### Signing in

The first feature. The user signs in on their phone with an email and a password, and the backend, running on their laptop, answers with who they are. It comes before any database work, because everything after it needs to know whose data it is. The app's part is "Signing in" in its own roadmap, and is built after this one.

**What the backend does:**
- A route says who's signed in, from the access token the app sends. All it knows about them is the ID that Cognito gave them.
- Every other route needs someone signed in too, unless it's listed as open to anyone. Only `GET /health` is, along with the docs when they're on. A new route that forgets about signing in is refused, not open. A path that doesn't exist can be refused the same way, and the tests that expect a 404 for one can change to match.

**Constraints:**
- Password only: no emailed codes, and no other second step for now.
- The backend checks every token itself, with `aws-jwt-verify`, even once something in front of it does too. It refuses one that's missing, forged, expired, of the wrong kind, for another app or from another user pool. Tests cover each of those with tokens made locally.
- Refusing a request never says why in a way that helps an attacker, and tokens never end up in the output or the traces.
- Nobody can sign themselves up. The user adds each person. The app talks to Cognito to sign in, so the backend never sees a password.
- Which user pool and app to trust comes from environment variables. If they're missing, the backend doesn't start, rather than letting anyone in or guessing, and the code has no default. `make up` and the tests pass made-up ones, such as `us-east-1_example`, so they still work without a real pool.
- Only the Cognito user pool is in AWS, and it's set up outside this repo. Nothing of ours is hosted yet. Agents don't use the real pool or need anything from AWS.

**Testing without AWS:** the user approved Moto, an established stand-in for AWS, for this. Say so in the change's `design.md`, because the agent that builds it doesn't see this item.
- It runs in Docker, at one fixed version, and only this computer can reach it. A make command starts it, with a pool, an app and a made-up person ready to sign in, so an agent can try everything from the password to the backend's answer.
- The app's part is tested in a browser on this computer, so a page there has to be able to use both Moto and the backend. Moto 5.2.6 answers a browser's preflight request with a 500, so something small of ours has to answer it, such as a local proxy that needs no package. Only the commands for this computer let other origins in. The ordinary backend and its Docker image don't.
- It's only for this computer. Anything hosted would be tested in an AWS sandbox instead.
- **Moto's signing keys are public, so anyone could forge a token that they accept.** Only a command for running the backend on this computer can trust them. No setting can make the ordinary backend, or its Docker image, do that. A test shows that it refuses tokens signed the way Moto's are, with a key the test makes itself. Try a real one from Moto by hand.
- `make check` still needs neither Docker nor AWS.
- Moto isn't as strict as Cognito. For example, it lets people sign themselves up when only an admin should be able to. So it can't show that the real pool is set up safely.

**Tried already, in December 2026:** in Moto, someone an admin added signed in with a temporary password (`USER_PASSWORD_AUTH`), had to choose a new one (`NEW_PASSWORD_REQUIRED`), signed in with that, and refreshed their token. A wrong password was refused. `CognitoJwtVerifier` accepted Moto's token once it was given Moto's public keys with `cacheJwks`, and refused a changed one.

**Reasoning:** A password on its own is less protection than one with a second step. That's fine while nothing is hosted, but it needs one, such as an authenticator app, before real data goes in.

## With the user

The user wants to be there for these. Don't start one unless they ask. They're in order, tools first.

### Drop emailed codes from Cognito

Take the emailed code out of the real user pool, so a password is all it asks for. It's a change to our infrastructure, which the user isn't ready to make yet, and nothing in this repo has to change.

**Constraints:**
- The app signs in with a password directly, so its Cognito client has to allow that (`ALLOW_USER_PASSWORD_AUTH`) and have no secret. The pool can't require a second step, and people still can't sign themselves up.

**Reasoning:** Emailed codes were meant to get signing in working sooner. They turned out to need Amazon SES, and no established tool can test signing in with only a code on this computer. Until this is done, the app may not be able to sign in to the real pool.

### Database

Add the database, for whichever feature the user chooses after signing in. Backing up and restoring workouts is one idea.

### Hosting

Host the backend, after the security pass.

## To decide

Smaller things an agent suggested. Don't build one until the user says yes. Each is one line, with where it came from.


## Ready for review

Built, and waiting for the user to try.

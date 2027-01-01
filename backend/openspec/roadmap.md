# Backend roadmap

What the user wants and the backend doesn't do yet. The app has its own, in `mobile/openspec/roadmap.md`. Work that needs both gets an item in each, covering that project's part.

- What the backend does today belongs in `backend/openspec/specs/`, not here.
- Bugs are GitHub issues labelled `bug`.

The Roadmap section of `.claude/skills/development/SKILL.md` says how to add, build and finish items. They look like the ones in the app's roadmap.

## The backend

A backend for the app. It's hosted, and signing in is all it does so far. It holds no data, and the app only uses it to show who's signed in. New features run and are tested locally first. For now the goal is a project where agents can build features in long sessions without the user worrying about security or correctness, so its tools come before its features.

**Constraints on everything here:**
- This repo is public, so nothing in it can rely on staying hidden: no secrets, account details, real workout data, or names and emails of people who use the app.
- Nothing here deploys anything or holds infrastructure, and merging here never deploys. A deploy is always started on purpose, for one exact commit.
- Backend code can merge to `main` without the user, since merging doesn't deploy it.
- Requests are turned away before they reach the backend's code unless they're signed in, so forgetting a check in one place doesn't open it to everyone.
- Before it holds real data:
  - The user does a deeper security pass. The first deploy only had an agent's review, because there was no data to protect.
  - Every deploy needs the user's approval, enforced by something an agent can't get around.
  - Signing in needs a second step, such as an authenticator app. A password on its own is less protection, which is fine until then.

**Reasoning:** The app and the backend are separate projects that share some tools and packages. They're in one repo because most backend work changes both, and the skills, agents and workflows cover both. Code goes in a shared folder only once both need it. The repo stays public as a portfolio. Friends and family may get accounts some day. If it ever opens to people the user doesn't know, the repo goes private, and that's worth reconsidering before friends and family join too, because going private doesn't take back what was already public.

**Stack:** chosen with the user in December 2026.
- TypeScript, with Hono for handling requests.
- Postgres. Locally and in tests it's PGlite, which runs inside Node. The hosted database is chosen later. PGlite has one connection, so before the database is hosted, some tests have to run against an ordinary Postgres server, to catch what goes wrong when two transactions run at once.
- Drizzle, as a thin layer over SQL: its SQL-like calls, and raw SQL for complicated queries. Not `db.query`, which loads nested objects by itself. `drizzle-kit` writes the migrations as SQL files, which are kept in the repo.
- Amazon Cognito for signing in with a password, using SRP, which proves someone knows it without sending it. The real app client allows nothing else, and has no secret. It's on the Essentials plan, which was chosen for emailed codes that are no longer used. AWS keeps the accounts, and our database only ever holds a user's ID. `aws-jwt-verify`, AWS's own library, checks tokens in the backend.
- OpenTelemetry for monitoring, because it's an open standard. Grafana shows it locally, and where it goes once hosted is chosen later.
- For test data, a small file of made-up workouts. `drizzle-seed` can add more if tests ever need lots of rows.
- Lean proofs of the most important rules are on hold while the user looks into tools that translate TypeScript. Keep those rules in small functions of their own, with no database or network, so it stays possible.

**Log:**
- Built: the project itself, with TypeScript, OpenSpec and its own `make check`.
- Built: tests with Vitest, `make coverage` like the app's, and ESLint with rules that use the types.
- Built: Hono, with one route, `GET /health`, that says the backend is up.
- Built: a Dockerfile and Docker Compose, run with `make up` and `make down`. `make check` doesn't build the image.
- Built: docs generated from the routes, as a page, an OpenAPI spec and an `llms.txt`. They're only served by `make start` and `make local`.
- Built: each request is recorded with OpenTelemetry. `make apm` shows them in Grafana, and `make traces` prints them for agents. Only traces so far, with no logs.
- Built: the agents, workflows and skills in `.claude/` work for either project, and are told which one. Signing in was the first real backend change they built.
- Built: secret scanning for the whole repo, with `make secrets`, Git hooks and a check on GitHub. It can't tell that a password made of ordinary words is one, and doesn't look at commit messages, PRs, `package-lock.json`, or images and documents such as SVGs and PDFs.
- Built: a security reviewer in `review-build`, for both projects, and `make audit` for packages. Only the user can accept a security problem it blocks on.
- Built: signing in with a password. Every route needs a valid Cognito access token except `GET /health`, and `GET /me` says who's signed in. `make local` runs the backend with Moto and made-up people, to try all of it without AWS. See the `sign-in` spec. The user signed in to the real user pool with a test page, and the backend accepted the token. The app's part is the `sign-in` spec in `mobile/openspec/specs/`.
- Hosted: the backend, on AWS Lambda, after an agent's security review. Everything there needs a token, even `GET /health`. The user tried it with their own account. It records no traces there yet.

## To build

In order, unless the user asks for something else.

### Keep the backend's answers off the phone

Have the backend send `Cache-Control: no-store` with `/me`, so that the iPhone doesn't save the answer. The user doesn't need it right away.

**Reasoning:** iOS may keep the answer outside secure storage, with the access token that was sent, even after signing out, and each check may add a copy. Nobody has checked what an iPhone really saves. Someone would need to read the app's private files, and a token usually expires within an hour. Found while building signing in for the app (#120).

## With the user

The user wants to be there for these. Don't start one unless they ask. They're in order, tools first.

### Database

Add the database, for whichever feature the user chooses after signing in. Backing up and restoring workouts is one idea.

## To decide

Smaller things an agent suggested. Don't build one until the user says yes. Each is one line, with where it came from.

- Test that `make local` can only be reached from this computer, whatever `HOST` says. It's true today, but no test would notice if that changed, and anyone who could reach it could sign in as anyone. From the review of signing in.
- Refuse a token that has no expiry at all. Cognito should never make one, so this is only an extra safeguard. From the test writer for signing in.
- Before it holds real data, decide whether a token should stop working as soon as someone signs out or is removed. Today it works until it expires, usually an hour. From the design of signing in.


## Ready for review

Built, and waiting for the user to try.

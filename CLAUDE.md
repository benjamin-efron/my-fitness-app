# SimpleFitnessApp

A personal workout tracking app for iOS. Everything the user records stays on the phone. The app only uses the network to sign in, with Amazon Cognito and our backend, and works without either. What the backend is for next is in `backend/openspec/roadmap.md`.

This is a monorepo of separate projects that share some tools and packages. The app is in `mobile/` and the backend is in `backend/`. Each has its own commands, specs and roadmap, and a `CLAUDE.md` that says how it works: **read it before planning or changing anything in there.** This file covers the whole repo.

**The repo is public.** Never commit secrets, account details, real workout data, or names and emails of people who use the app. Deploys and infrastructure don't belong here either, and neither do details of them that aren't secret, such as an AWS account's number or a Cognito user pool's ID: code reads those from environment variables.

## Commands

Each project has a Makefile, and its commands run in its folder. They're listed in its `CLAUDE.md`. Use them rather than the tools behind them. They install packages first if needed, so they work in a fresh checkout.

At the top there are only three:

- `make check` runs every project's checks. Run it before every PR. GitHub runs it too.
- `make secrets` looks for anything that can't be public in what changed since main. It works in each project's folder too. Git hooks look at every commit and push, once this or any make command that installs packages has turned them on. GitHub looks at every PR. **Never skip the hooks**, such as with `--no-verify`. If one is wrong about something, its message says how to allow it.
- `make audit` lists the packages that were added or changed since main, and their known security holes. Run it after adding or updating a package. It works in each project's folder too, and it's information, not a check.

Packages are installed once, at the top, for the whole repo. The top `package.json` has only what projects share, and each project's `package.json` has its own. To add one to the app, run `npx expo install <package>` in `mobile/`. To add one to the backend, run `npm install <package> -w backend` at the top.

When adding a tool, put it in the project it's for: a one-word command in its `Makefile`, and a row in the table in its `CLAUDE.md`. Anything complex goes in a Python script in the project's `scripts/`, using only the standard library. Don't write Bash scripts.

## Project Structure

```
mobile/          # The app, and everything that's only about it. See its CLAUDE.md
backend/         # The backend, and everything that's only about it. See its CLAUDE.md
.githooks/       # Git hooks that look for secrets. `make packages` turns them on
scripts/         # Python scripts for the whole repo
backlog.md       # What the user wants to change about how the whole repo works
.claude/         # Skills, agents and workflows, which projects share
.archive/        # Old files kept for reference: ignore unless pointed there
```

## OpenSpec

OpenSpec is one of this project's packages, not installed on the computer. Its skills say to run `openspec`, so run `npx openspec` instead, in the project's folder. Each project has its own `openspec/`, with its specs and roadmap. The skills are shared, at the top. If the project's packages aren't installed yet, run `npm ci` first.

## Research

`spec.md` docs across this repo's features cite formulas/rationale from a `research/` directory that lives one level above this project's root (i.e. `../research/` relative to here, a sibling of `my-fitness-app/`, not inside this repo). Check citations there when a spec references a `research/NN-*.md` source.

## How Development Works

Before planning, building or fixing anything, read `.claude/skills/development/SKILL.md`. The exception is an agent started from a file in `.claude/agents/`: that file says how to do its part, so it follows that instead.

**Wait for the user's approval** before any of these:

- **In either project:** adding credentials, changing a GitHub workflow, or merging something with a security problem that `review-build` blocks on.
- **In the app:** adding networking beyond signing in, which is only calls to Cognito and to our backend, or a package from outside Expo.
- **In the backend:**
  - adding a package the roadmap's stack doesn't name
  - letting anyone use a route without signing in
  - sending data to another service
  - loosening what telemetry records
  - changing the data model, such as adding a table, or a foreign key or other new link between tables. Simple additions, such as a new column, are fine, and so is any query that leaves the tables as they are

Where to find things:

- `mobile/openspec/roadmap.md` and `backend/openspec/roadmap.md`: what the user wants and that project doesn't do yet. Read the skill's Roadmap section before changing it
- `mobile/openspec/specs/` and `backend/openspec/specs/`: what each project does today, with a spec for every capability in its code, including ones with nothing on screen. Tooling doesn't have specs. The backend has none yet: they start with its first feature
- `mobile/design/map.d2`: the app's screens and how they connect today. `program.d2` and `workout.d2` beside it show inside those areas. Look at them before any change to the app, so you don't change how it's organized by accident
- `backlog.md`: what the user wants to change about how the whole repo works, such as the workflows. Don't start one unless they ask
- GitHub issues labelled `bug`: what's broken. Log bugs there, not in a roadmap. Don't pick up one that's also labelled `not-ready`

## Development Approach

- **Vibe-coded prototyping phase** — prioritize shipping working UI over perfect architecture
- Avoid over-abstracting — keep data flow simple and co-located until patterns emerge naturally

# SimpleFitnessApp

A personal workout tracking app for iOS. No networking — everything is local. A backend is planned: see "A real backend" in `mobile/openspec/roadmap.md`.

This is a monorepo. The app is in `mobile/`, and `mobile/CLAUDE.md` says how it works: **read it before planning or changing anything in there.** This file covers the whole repo.

**The repo is public.** Never commit secrets, account details, real workout data, or names and emails of people who use the app. Deploys and infrastructure don't belong here either.

## Commands

Each project has a Makefile, and its commands run in its folder. The app's, such as `make start` and `make test`, are in `mobile/CLAUDE.md`. Use them rather than the tools behind them. They install packages first if needed, so they work in a fresh checkout.

At the top there's only `make check`, which runs every project's checks. Run it before every PR. GitHub runs it too.

Packages are installed once, at the top, for the whole repo. The top `package.json` has only what projects share, and `mobile/package.json` has the app's. To add one to the app, run `npx expo install <package>` in `mobile/`.

When adding a tool, put it in the project it's for: a one-word command in its `Makefile`, and a row in the table in its `CLAUDE.md`. Anything complex goes in a Python script in the project's `scripts/`, using only the standard library. Don't write Bash scripts.

## Project Structure

```
mobile/          # The app, and everything that's only about it. See its CLAUDE.md
.claude/         # Skills, agents and workflows, which projects share
.archive/        # Old files kept for reference: ignore unless pointed there
```

## OpenSpec

OpenSpec is one of this project's packages, not installed on the computer. Its skills say to run `openspec`, so run `npx openspec` instead, in the project's folder. Each project has its own `openspec/`, and so far that's only `mobile/`. The skills are shared, at the top. If the project's packages aren't installed yet, run `npm ci` first.

## Research

`spec.md` docs across this repo's features cite formulas/rationale from a `research/` directory that lives one level above this project's root (i.e. `../research/` relative to here, a sibling of `my-fitness-app/`, not inside this repo). Check citations there when a spec references a `research/NN-*.md` source.

## How Development Works

Before planning, building or fixing anything, read `.claude/skills/development/SKILL.md`. The exception is an agent started from a file in `.claude/agents/`: that file says how to do its part, so it follows that instead.

**Wait for the user's approval** before adding networking, credentials or a package from outside Expo, or changing a GitHub workflow.

- `mobile/openspec/roadmap.md`: what the user wants and the app doesn't do yet. Read the skill's Roadmap section before changing it
- `mobile/openspec/specs/`: what the app does today, with a spec for every capability in its code, including ones with nothing on screen. Tooling doesn't have specs
- `mobile/design/map.d2`: the app's screens and how they connect today. `program.d2` and `workout.d2` beside it show inside those areas. Look at them before any change to the app, so you don't change how it's organized by accident
- GitHub issues labelled `bug`: what's broken. Log bugs there, not in the roadmap. Don't pick up one that's also labelled `not-ready`

## Development Approach

- **Vibe-coded prototyping phase** — prioritize shipping working UI over perfect architecture
- Avoid over-abstracting — keep data flow simple and co-located until patterns emerge naturally

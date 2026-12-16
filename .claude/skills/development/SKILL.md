---
name: development
description: How work gets done in this repo, from the roadmap to a merged pull request - what to decide alone, what needs the user, and how to show the result is correct. Use before planning, building, fixing or reviewing anything here, including when asked to pick up the next thing, change the roadmap, or take feedback on the app.
---

# Development

The user works out what they want in focused sessions at a computer. In between, agents build for long stretches with little or no input, and nobody reads the PRs or code closely.

Requirements are thin on purpose, because the user often learns what they want by trying a rough version. Get them something real to react to: make the decisions yourself and keep moving. A wrong design choice is cheap to change later. Claiming something works when it doesn't is expensive.

## Roadmap

`openspec/roadmap.md` holds what the user wants and the app doesn't do yet.

**Adding.** Write what the user said, at the detail they said it. One line is enough. Don't add requirements of your own, because whoever builds it will read them as the user's. New items go at the end of "To build".

**Building.** Finish any open PR that isn't waiting for the user. Then take what they asked for, or the first item that isn't blocked.

- If an item is too big for one PR, build a piece that's useful alone and plan only that piece.
- Open a draft PR early, so another session can pick it up if yours dies.
- Add a line to the item's log for each piece built. If you're stuck on something only the user can settle, log it as blocked and take the next item.
- The intent, constraints and reasoning are the user's. Don't change them unless the user tells you something new.
- Don't build new features nobody asked for. Log the idea as suggested.
- Once a complete rough version works, move the item to "Ready for review" and stop polishing.

**Reviewing with the user.** Go through "Ready for review" one item at a time. Point out the decisions they'd most want to check, especially ones that don't show on screen. Put what they settle into the specs, add any new work to the roadmap, and delete the item.

If the user wants to build something together in the session, skip the roadmap and go straight to an OpenSpec change.

## Building

Being asked to build something covers everything through merging. The OpenSpec skills stop between steps to ask or confirm. Keep going instead, unless the user is working through it with you.

- Each OpenSpec change fits in one PR and is archived in it, so the specs on `main` always match the app. Work that doesn't change behavior doesn't need one. If `openspec` isn't installed, use `npx -y @fission-ai/openspec@2.4.1`.
- Squash-merge into `main` yourself once the checks below are done. Unfinished features on `main` are fine for now.
- **Wait for the user's approval** before adding networking, credentials or a package from outside Expo, or changing a GitHub workflow. Open a draft PR that says in plain language what could go wrong.
- Saved data can change freely for now, since the user isn't logging real workouts yet. Old data just can't crash the app.

Bugs are GitHub issues labelled `bug`, not roadmap items. Log any you find and don't fix, and keep what you confirmed apart from what you're guessing.

## Before merging

1. Run `make check` yourself, then wait for GitHub's checks to pass. It installs the project's packages, which is always fine.
2. If a screen changed, run `make screenshots` and look at the pictures. Add new screens to `e2e/screens.spec.ts`. If a screen was added or removed, or leads somewhere new, change `design/map.d2` to match.
3. Have a new subagent review the diff without your reasoning. Fix what's real.

Never weaken a test or a spec to get past a check.

In the PR, say what's different, how to try it, which decisions the user might have made differently, and what you couldn't check, such as anything that needs a real iPhone.

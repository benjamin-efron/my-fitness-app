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

## The map

`design/map.d2` shows every screen in the app, what each one is for, and how the user gets between them. The user approves how the app is organized by looking at this map, because specs describe screens one at a time and don't show whether they make sense together. The app became confusing as features each added their own screens and links, and no one saw the whole.

**Before changing a screen or adding one,** read the map. Find the area it belongs to, what already leads there, and where the user goes next. Use an existing screen if one has that purpose. A new screen needs a purpose you can say in one short sentence, and one obvious place to live. If it needs links from several places, or you can't write the sentence, rethink it.

**When the app changes,** change the map in the same pull request, so it always shows the app as it is. Run `make d2-render` and look at `design/map.png`: crossing lines and screens with many ways in usually mean the app got harder to follow, not just the drawing. GitHub posts the map before and after on the pull request. Nothing checks that it matches the app, so compare it with the code yourself.

- Keep it to screens and the taps between them. What happens on a screen belongs in its spec.
- Name screens and label arrows in the words the user sees.
- Back, Save and Done should return to the screen that opened this one, and then they need no arrow. Where they don't, draw it with the `surprise` class. Don't add new ones.
- Small additions that fit the map are yours to make. Moving an area, or changing what the home screen leads to, changes how the app is organized. Do it only when the roadmap or the user asks, and say so at the top of the PR. Linking a finished feature from home, as the roadmap says to, is fine.

## Before merging

1. Run `make check` yourself, then wait for GitHub's checks to pass. It installs the project's packages, which is always fine.
2. If a screen changed, run `make screenshots` and look at the pictures. Add new screens to `e2e/screens.spec.ts`. If a screen was added or removed, or leads somewhere new, update the map.
3. Have a new subagent review the diff without your reasoning. Fix what's real.

Never weaken a test or a spec to get past a check.

In the PR, say what's different, how to try it, which decisions the user might have made differently, and what you couldn't check, such as anything that needs a real iPhone.

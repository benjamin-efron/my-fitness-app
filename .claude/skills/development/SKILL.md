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

## Working side by side

Sometimes the user works through something with you in the session. Skip the roadmap then. They lead, and which of these they want, and when, is up to them:

- **Talking it through.** They think out loud and change their mind. Say what you'd do and why, and explain design choices with concrete examples, since they don't think of themselves as a designer.
- **Prototypes.** Rough HTML pages to compare ideas beside the real app. Read `prototypes/CLAUDE.md` before making any.
- **Reviewing the plan.** They may read the map and specs closely before you build.
- **Trying it themselves.** They may want to use it on their iPhone before it merges. Ask if they haven't said.

## Building

Being asked to build something covers everything through merging, unless the user is working through it with you. The OpenSpec skills stop between steps to ask or confirm. Keep going instead.

- Each OpenSpec change fits in one PR and is archived in it, so the specs on `main` always match the app. Work that doesn't change behavior doesn't need one. Run it as `npx openspec`.
- After writing or tidying a spec, run the `review-spec` workflow until it passes. Fix everything blocking, and use your judgment on its suggestions.
- Squash-merge into `main` yourself once the checks below are done. Unfinished features on `main` are fine for now.
- **Wait for the user's approval** before adding networking, credentials or a package from outside Expo, or changing a GitHub workflow. Open a draft PR that says in plain language what could go wrong.
- Saved data can change freely for now, since the user isn't logging real workouts yet. Old data just can't crash the app.

Bugs are GitHub issues labelled `bug`, not roadmap items. Log any you find and don't fix, and keep what you confirmed apart from what you're guessing.

## The maps

The maps in `design/` show the app's screens, what each one is for, and how the user gets between them. They're how the user sees and approves the way the app is organized. Specs describe screens one at a time, so they don't show whether the screens make sense together, and the app became confusing as features each added their own screens and links without anyone seeing the whole.

**How they're organized.** `map.d2` is the whole app. An area with many screens of its own is a single box there, and has its own map: `program.d2` is inside Program, and `workout.d2` inside Workout. Each screen is on one map only. The app map still has an arrow for every way into an area, saying where it lands if that isn't the area's first screen. The notes at the top of `map.d2` say how to read the boxes and arrows.

**Every change starts from them,** even one that seems to have nothing to do with them. Adding a link, moving a button to another screen or changing where Back goes all change the map, and that should never be a side effect. Know where your change sits, what leads there and where the user goes next. If the map has to change, decide that first, then build it.

**Fit the change to the map.** Use an existing screen if one has that purpose. A new screen needs a purpose you can say in one short sentence, and one obvious place to live. If it needs links from several places, or you can't write the sentence, rethink it.

**Changing them is your job,** with or without the user there. Change the map in the same pull request as the app, so it always shows the app as it is, and say in the PR what changed and why. The exception is reorganizing: move an area, or change what the home screen leads to, only when the roadmap or the user asks. Linking a finished feature from home, as the roadmap says to, is fine.

- Keep them to screens and the taps between them. What happens on a screen belongs in its spec.
- Name screens and label arrows in the words the user sees.
- Back, Save and Done should return to the screen that opened this one, and then they need no arrow. Where they don't, draw it with the `surprise` class. Don't add new ones.
- Give an area its own map when its screens start to crowd the app map.
- After a change, run `make d2-render` and look at the pictures. Crossing lines and screens with many ways in usually mean the app got harder to follow, not just the drawing.
- Nothing checks that the maps match the app, so compare them with the code yourself.

## Before merging

1. Run `make check` yourself, then wait for GitHub's checks to pass. It installs the project's packages, which is always fine.
2. If a screen changed, run `make screenshots` and look at the pictures. Add new screens to `e2e/screens.spec.ts`. Check that the maps still match the app, even if you didn't mean to change how screens connect.
3. Have a new subagent review the diff without your reasoning. Fix what's real.

Never weaken a test or a spec to get past a check.

In the PR, say what's different, how to try it, which decisions the user might have made differently, and what you couldn't check, such as anything that needs a real iPhone.

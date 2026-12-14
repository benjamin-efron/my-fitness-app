---
name: development
description: How development works in this repo, from the roadmap through OpenSpec changes to a merged pull request. Covers adding to the roadmap, building from it without the user, reviewing finished work with them, which work needs approval first, and how to show that the result is correct. Use before planning, building, fixing or reviewing anything here, including when asked to pick up the next thing, change the roadmap, or take feedback on the app.
---

# Development

The user's focused time is the scarcest thing in this project. They spend it in sessions at a computer, working out what they want. In between, agents build for long stretches with little or no input: the user may be on a phone, where typing is hard, and won't be reading PRs or code.

Requirements are usually thin, and that's deliberate. The user often learns what they want by trying a rough version, so your job is to get them something real to react to. Make the decisions yourself, write down the ones that matter, and keep moving. A wrong design choice is cheap, because the next change can fix it. Work that claims to be correct and isn't is expensive, because nobody is looking closely enough to catch it.

## Where things live

- **`openspec/roadmap.md`** is what the user wants and the app doesn't do yet.
- **`openspec/changes/`** is the one piece being built now, about one PR's worth.
- **`openspec/specs/`** is what the app does now.
- **`openspec/changes/archive/`** is past work. Each `design.md` there says why things were built that way.
- **GitHub issues labelled `bug`** are what's broken.

A roadmap item is the lasting plan for a feature, and may take several OpenSpec changes to build. For anything already built, the specs say what's true, not the roadmap.

A SHALL in a spec describes current behavior. It isn't a promise that the behavior is right, so change it when you have something better. Skim the archived design first if you're undoing something that looks deliberate.

## Roadmap

### Adding an item

Add one whenever the user says they want something that won't be built right away. The roadmap shows the format.

- **Write what they said, at the detail they said it.** One line is a complete item. Don't fill gaps with requirements of your own: whoever builds it will read them as the user's. Ask only if you can't tell what they want.
- **Constraints are only what the user has settled.** Keep exact values exact.
- **Look for an item it already belongs to** before adding another. New ones go at the end of "To build", unless the user says it's more urgent or wants to be there for it ("With the user").
- **Every item traces back to the user.** You can add follow-up work to something they asked for, and say so in the PR. If you think of a new feature, don't add or build it. Put it in the log of the item you're on as "Suggested", so it comes up in review.

When the user gives feedback on something already built, and it isn't a bug, make the change now. Add it to the roadmap instead if they say it can wait, or if you're in the middle of something else. A specific request is fine to build even when it touches an item under "With the user".

A change to only the roadmap gets its own small PR. Merge it once the checks pass.

### Building an item

First look for work a past session left unfinished: an open PR, or a pushed branch with no PR. Carry on with that before starting anything new, unless it's waiting for the user. Otherwise take what the user asks for, or the first item under "To build" that isn't blocked if they leave it to you.

1. **Read the item, then the specs it touches.** The log says what's built so far.
2. **Choose the next piece.** Build the whole item if it fits in one PR. Otherwise pick a piece that's useful alone. Either way, write it in the log as "Building", then push the branch and open a draft PR straight away. That's what lets another session pick it up if this one dies, so keep pushing as you go.
3. **Build it** as one OpenSpec change (see "Building a change").
4. **Update the log in the same PR.** Turn "Building" into "Built", with one line on what now works and the PR number.
5. **Go again** from step 2 until the item is done, then take the next item if you were asked to keep going.

Plan only the piece you're building. What you learn will change the rest, and detail written early has to be rewritten. Never edit a "Built" line to match a change of mind: the correction is a new piece.

The intent, constraints and reasoning are the user's, so only change them when the user tells you something new.

If you can't go on with an item, because it needs approval or a constraint turns out to be impossible, add a "Blocked" line to its log saying what you need from the user. Merge that in a roadmap-only PR, so later sessions skip the item too, and take the next one.

**An item is done when a complete rough version works from start to finish.** Move it, log included, to "Ready for review", and don't keep polishing. With thin requirements, every further step is a guess built on a guess, so the next item is worth more.

### Reviewing with the user

When the user is ready to go through finished work, take the items under "Ready for review" one at a time. Say what they asked for, what was built, and the decisions you'd most want them to check, especially ones that don't show on screen, such as how something is calculated.

Their reactions are the next round of requirements. Behavior they settle goes into the specs through a change, and more work goes back under "To build" as an item saying what's wanted now. Then delete the reviewed item.

### Building with the user

When the user wants to work closely on a feature in the session, go straight to an OpenSpec change and let them review each part. It doesn't need a roadmap item. If it came from one, delete the item when it's built.

## Building a change

Being asked to build something covers everything through merging: propose, implement, verify, archive, push, merge. The generated OpenSpec skills tell you to stop between those steps, confirm edits, and pause or ask when something is unclear. Unless the user is working through it with you, decide and keep going instead.

- **Keep it to one PR.**
- **Decide things.** Fill gaps with your own judgment, and correct the spec and design as you learn.
- **Write down why.** Every change gets a `design.md`, even a short one, giving the reason behind each significant decision. If you reverse an earlier one, a sentence on why is enough.
- **Archive in the same PR,** so the specs on `main` always match the code. Once merged, a change is closed and anything further is a new change.
- **Merge it yourself** into `main`, with a squash, once GitHub's checks pass and you've done everything under "Showing that it's correct". Then start the next piece from the new `main`. Unfinished features are fine on `main` for now, since nobody depends on the app. Leave the PR open if the user asked to see it first, or if it needs approval.

Work that changes no behavior, or that makes the app match its existing spec, needs no OpenSpec change.

If the `openspec` command is missing, use `npx -y @fission-ai/openspec@1.13.2`.

## Bugs

Bugs go in GitHub issues, not in the roadmap. That way logging one doesn't need a PR.

- **Log a bug as an issue** with the `bug` label whenever you find one or the user reports one, including problems you notice but don't fix in your current work. Say what happens, what should happen, how to make it happen, and what you found in the code. Keep what's confirmed apart from what you're guessing.
- **Look for an existing issue first,** and add to it instead of opening a duplicate.
- **When you fix one,** put `Fixes #<number>` in the PR description so merging closes it.

Fixing a bug follows the same steps as any other change, starting with a test that fails because of it. Use the `bug-diagnosis` skill when the cause isn't obvious.

## When to get approval first

Stop for approval only when the change affects security: it adds networking, credentials or a package from outside Expo, or changes a GitHub workflow.

Open a draft PR with only the OpenSpec change in it, and explain in plain language what would be exposed and what could go wrong. Build once the user approves. While you wait, mark the item as blocked and take the next one.

Installing the packages the project already lists is always fine. The `make` commands do it for you.

**Saved data doesn't need approval for now.** The user isn't logging real workouts yet, so change what's saved however you like, with no need to carry old data forward. Just make sure old data can't crash the app, since it may still be on their phone: if it doesn't fit the new format, start fresh.

## Showing that it's correct

Don't ask the user to trust that it works. Before opening the PR:

1. **Test every scenario** in the change's specs, following the `testing` skill. For a bug, start with a test that fails because of it.
2. **Run `make check`** yourself, and see each new test fail before you make it pass. Commit the failing test separately, as the `testing` skill says. GitHub runs the checks again on the PR, so after pushing, wait for that to pass too.
3. **Look at it.** Run `make screenshots`, then open the pictures in `screenshots/` and check that each changed screen looks right. For any new screen or state, add it to `e2e/screens.spec.ts`, with steps that use it the way the user would. GitHub posts before and after pictures on the PR, so check those if you can't run it yourself. A browser can't show iOS-only behavior, such as how the keyboard covers the screen.
4. **Get a fresh review.** Give a new subagent the specs and the diff, but not your reasoning, and ask it to find where the code doesn't meet the spec and where a test would pass even if the code were broken. Fix what's real.

If a check can't be run or won't pass, say so in the PR. Never weaken a test or a spec to get past it.

## The pull request

The user probably won't read this before it's merged. It's the record they and later agents come back to, so keep it short and honest:

- **What's different** in the app, in a few sentences.
- **Decisions worth checking:** choices the user might have made differently, above all ones that don't show on screen.
- **How to try it:** the taps to make and what should happen.
- **How it was checked:** each spec scenario with the test that covers it, the checks you ran, and what the review found.
- **Not checked:** anything you couldn't confirm, especially what needs a real iPhone.

---
name: development
description: How development works in this repo, from the roadmap through OpenSpec changes to a pull request. Covers what agents decide for themselves, which work needs approval first, and how to show that the result is correct. Use before planning, building, fixing or reviewing anything here, including when asked to pick up the next thing.
---

# Development

The user delegates heavily and often works from a phone. They steer by editing the roadmap, trying the app, and merging or rejecting PRs. They won't be watching you work, and may not read the code.

So you get wide freedom in how you build, and in return you make the result easy to check. A wrong design choice is cheap, because the next change can fix it. Work that claims to be correct and isn't is expensive, because nobody is looking closely enough to catch it.

## Where things live

- **`openspec/roadmap.md`** is what we want.
- **`openspec/specs/`** is what the app does now.
- **`openspec/changes/`** is work in progress, one change per PR.
- **`openspec/changes/archive/`** is past work. Each `design.md` there says why things were built that way.

A SHALL in a spec describes current behavior. It isn't a promise that the behavior is right, so change it when you have something better. Skim the archived design first if you're undoing something that looks deliberate.

## Building a change

Take the work from the user's request, or from the first unfinished part of the roadmap if they leave it to you. Being asked to build something covers everything up to an open PR: propose, implement, verify, archive, push. The generated OpenSpec skills tell you to stop between those steps and to confirm edits. Keep going instead.

- **Keep it to one PR.** Split a large feature into changes that are each useful alone, and only write the next one in detail. What you learn will change the rest.
- **Decide things.** Fill gaps in the roadmap with your own judgment, and correct the spec and design as you learn. Ask only when the goal itself is unclear.
- **Write down why.** Every change gets a `design.md`, even a short one, giving the reason behind each significant decision. If you reverse an earlier one, a sentence on why is enough.
- **Archive in the same PR,** so the specs on `main` always match the code. Once merged, a change is closed and anything further is a new change.
- **Leave merging to the user.** Start from `main`. If the next piece depends on an unmerged PR, work on something else.

Work that changes no behavior, or that makes the app match its existing spec, needs no OpenSpec change.

If the `openspec` command is missing, use `npx -y @fission-ai/openspec@1.13.2`.

## When to get approval first

Saved data and security are hard to undo, so those are the exceptions to all that freedom:

- the roadmap marks the feature **Close review**;
- the change alters what is saved on the device or how it's read back; or
- it adds networking, credentials or a dependency, or changes a GitHub workflow.

Open a draft PR with only the OpenSpec change in it, and explain in plain language what would be saved or exposed and what could go wrong. Build once the user approves. If delegated work turns out to need one of these, stop there and do the same.

The user's real workouts and program are on their phone. Anything already saved has to keep working after an update, with a test that loads the old format.

## Showing that it's correct

Don't ask the user to trust that it works. Before opening the PR:

1. **Test every scenario** in the change's specs, following the `testing` skill. For a bug, start with a test that fails because of it.
2. **Run every check:** `npx tsc --noEmit`, `npm run lint`, `npm test`, `openspec validate --all --strict`, and `npx expo export --platform web --output-dir dist`. Run `npm ci` first in a fresh checkout.
3. **Use it.** Open the web build and go through the changed screens the way the user would. The web build can't show iOS-only behavior, such as how the keyboard covers the screen.
4. **Get a fresh review.** Give a new subagent the specs and the diff, but not your reasoning, and ask it to find where the code doesn't meet the spec and where a test would pass even if the code were broken. Fix what's real.

If a check can't be run or won't pass, say so in the PR. Never weaken a test or a spec to get past it.

## The pull request

This may be all the user reads, so write it for a phone:

- **What's different** in the app, in a few sentences.
- **How to try it:** the taps to make and what should happen.
- **How it was checked:** each spec scenario with the test that covers it, the checks you ran, and what the review found.
- **Not checked:** anything you couldn't confirm, especially what needs a real iPhone.

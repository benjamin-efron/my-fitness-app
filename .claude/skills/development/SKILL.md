---
name: development
description: How development works in this repo, from the roadmap through OpenSpec changes to a pull request. Covers what agents decide for themselves, which work needs approval first, and how to show that the result is correct. Use before planning, building, fixing or reviewing anything here, including when asked to pick up the next thing.
---

# Development

The user delegates heavily and often works from a phone. They steer by editing the roadmap, trying the app, and merging or rejecting PRs. They won't be watching you work, and may not read the code.

So you get wide freedom in how you build, and in return you make the result easy to check. A wrong design choice is cheap, because the next change can fix it. Work that claims to be correct and isn't is expensive, because nobody is looking closely enough to catch it.

## Where things live

- **`openspec/roadmap.md`** is what we want.
- **GitHub issues labelled `bug`** are what's broken.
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

## Bugs

Bugs go in GitHub issues, not in the roadmap. That way logging one doesn't need a PR, and the roadmap stays a list of features to build.

- **Log a bug as an issue** with the `bug` label whenever you find one or the user reports one, including problems you notice but don't fix in your current work. Say what happens, what should happen, how to make it happen, and what you found in the code. Keep what's confirmed apart from what you're guessing.
- **Look for an existing issue first,** and add to it instead of opening a duplicate.
- **When you fix one,** put `Fixes #<number>` in the PR description so merging closes it.

Fixing a bug follows the same steps as any other change, starting with a test that fails because of it. Use the `bug-diagnosis` skill when the cause isn't obvious.

## When to get approval first

Stop for approval only when:

- the roadmap marks the feature **Close review**; or
- the change affects security: it adds networking, credentials or a package from outside Expo, or changes a GitHub workflow.

Open a draft PR with only the OpenSpec change in it, and explain in plain language what would be exposed and what could go wrong. Build once the user approves. If delegated work turns out to need one of these, stop there and do the same.

**Saved data doesn't need approval for now.** The user isn't logging real workouts yet, so change what's saved however you like, with no need to carry old data forward. Just make sure old data can't crash the app, since it may still be on their phone: if it doesn't fit the new format, start fresh.

## Showing that it's correct

Don't ask the user to trust that it works. Before opening the PR:

1. **Test every scenario** in the change's specs, following the `testing` skill. For a bug, start with a test that fails because of it.
2. **Run `make check`.** GitHub runs it again on the PR, so after pushing, wait for that to pass too.
3. **Look at it.** Run `make screenshots`, then open the pictures in `screenshots/` and check that each changed screen looks right. For any new screen or state, add it to `e2e/screens.spec.ts`, with steps that use it the way the user would. GitHub posts before and after pictures on the PR, so check those if you can't run it yourself. A browser can't show iOS-only behavior, such as how the keyboard covers the screen.
4. **Get a fresh review.** Give a new subagent the specs and the diff, but not your reasoning, and ask it to find where the code doesn't meet the spec and where a test would pass even if the code were broken. Fix what's real.

If a check can't be run or won't pass, say so in the PR. Never weaken a test or a spec to get past it.

## The pull request

This may be all the user reads, so write it for a phone:

- **What's different** in the app, in a few sentences.
- **How to try it:** the taps to make and what should happen.
- **How it was checked:** each spec scenario with the test that covers it, the checks you ran, and what the review found.
- **Not checked:** anything you couldn't confirm, especially what needs a real iPhone.

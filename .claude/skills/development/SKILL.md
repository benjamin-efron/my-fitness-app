---
name: development
description: How work gets done in this repo, from the roadmap to a merged pull request - what to decide alone, what needs the user, and how to show the result is correct. Use before planning, building, fixing or reviewing anything here, including when asked to pick up the next thing, change the roadmap, or take feedback on the app.
---

# Development

The user works out what they want in focused sessions at a computer. In between, agents build for long stretches with little or no input, and nobody reads the PRs or code closely.

Requirements are thin on purpose, because the user often learns what they want by trying a rough version. Get them something real to react to: make the decisions yourself and keep moving. A wrong design choice is cheap to change later. Claiming something works when it doesn't is expensive.

## Roadmap

Each project has its own roadmap, `mobile/openspec/roadmap.md` for the app and `backend/openspec/roadmap.md` for the backend. It holds what the user wants and that project doesn't do yet. Work that needs both gets an item in each, and is built as two changes in two PRs, usually the backend's first.

**Adding.** Write what the user said, at the detail they said it. One line is enough. Don't add requirements of your own, because whoever builds it will read them as the user's. New items go at the end of "To build".

**Building.** Finish any open PR that isn't waiting for the user. Then take what they asked for, or the first item that isn't blocked.

- If an item is too big for one PR, build a piece that's useful alone and plan only that piece.
- Open a draft PR early, so another session can pick it up if yours dies.
- Add a line to the item's log for each piece built. If you're stuck on something only the user can settle, log it as blocked and take the next item.
- The intent, constraints and reasoning are the user's. Don't change them unless the user tells you something new.
- Don't build new features nobody asked for. Log the idea as suggested.
- Once a complete rough version works, stop polishing. If the user can see the change by using the app, move the item to "Ready for review". If they can't, such as tooling, tests or how data is stored, check it yourself and delete the item.

**Reviewing with the user.** Go through "Ready for review" one item at a time. Say what to try in the app, and point out the decisions they'd most want to check. Put what they settle into the specs, add any new work to the roadmap, and delete the item. Then go through "To decide": move what they want to "To build", and delete the rest.

## Working side by side

Sometimes the user works through something with you in the session. Skip the roadmap then. They lead, and which of these they want, and when, is up to them:

- **Talking it through.** They think out loud and change their mind. Say what you'd do and why, and explain design choices with concrete examples, since they don't think of themselves as a designer.
- **Prototypes.** Rough HTML pages to compare ideas beside the real app. Read `mobile/prototypes/CLAUDE.md` before making any.
- **Reviewing the plan.** They may read the map and specs closely before you build.
- **Trying it themselves.** They may want to use it on their iPhone before it merges. Ask if they haven't said.

## Building

Read the project's `CLAUDE.md` first. It says how to try things there, what tends to go wrong and what to check before merging.

Being asked to build something covers everything through merging, unless the user is working through it with you. The OpenSpec skills stop between steps to ask or confirm. Keep going instead.

- Each OpenSpec change fits in one PR and is archived in it, so the specs on `main` always match the code. Every capability in a project's code has a spec, including ones with nothing on screen, so adding or rewriting one needs a change even if every screen stays the same. Tidying code whose spec stays true doesn't, and neither does work on tooling. "What needs a spec" in the `spec-guidelines` skill has the details. Run it as `npx openspec`, in the project's folder.
- After writing or tidying a spec, run the `review-spec` workflow until it passes. Like all of these workflows, it has to be told the project, such as `{ project: 'backend', name: 'add-sign-in' }`. Fix everything blocking, and use your judgment on its suggestions.
- Once the spec passes, run the `plan-tests` workflow. A fresh agent adds the test cases the task list missed, if any.
- Once the change is built and `make check` passes, run the `review-build` workflow. Three fresh agents check the code: one against the spec, one for bugs and one for security. Fix everything blocking and run it again until it passes. **Only the user can accept a security problem that blocks.** If you think the reviewer is wrong, say why in `answers`, which is a list, and run it again. If it still blocks, open a draft PR that explains the attack without giving a real secret away, and wait. If they accept it, write what they accepted in the change's `design.md`, under "Accepted by the user". Use your judgment on its suggestions, and add any you're unsure about to "To decide" in the roadmap.
- Once the code passes, run the `write-tests` workflow. A fresh agent writes the tests the build missed, if any, and another fixes the code once if they find bugs.
- If the code changed at all after its last security review, such as for a suggestion, a new test or "Before merging" below, run `review-build` again with `securityOnly: true`. The `build` workflow does this for its own changes, but not for yours.
- Squash-merge into `main` yourself once the checks below are done. Unfinished features on `main` are fine for now.
- Every change to the app starts from the maps in `mobile/design/`. Follow the `maps` skill.
- If something needs the user's approval, as `CLAUDE.md` lists, open a draft PR that says in plain language what could go wrong, and wait.
- The app's saved data can change freely for now, since the user isn't logging real workouts yet. Old data just can't crash anything.

Bugs are GitHub issues labelled `bug`, not roadmap items. Log any you find and don't fix, and keep what you confirmed apart from what you're guessing.

An agent can pick up any open bug, unless it's also labelled `not-ready`. That's for the rare bug an agent shouldn't start, such as one that needs a decision only the user can make, or that they're working on themselves. Leave those alone until the user removes the label or asks for that bug. If you add the label, say in the issue what it's waiting for.

### Building without the user

The `build` workflow takes a roadmap item, or anything else you ask for, to working code. Separate agents plan it, fix its spec until `review-spec` passes, add the tests the plan missed, build it, send it back to the builder until `review-build` passes, write the tests the build missed, check the security of anything that changed since its last review, and run `make check` at the end. It's there so these checks always run, not to limit how you use it. Everything around that is yours:

1. Pick the item, and start a fresh branch. The agents leave their work uncommitted in your checkout.
2. Run `build` with the project and the item's name, such as `{ project: 'mobile', task: 'Screen titles' }`. If it needs both projects, run it once for each, in separate branches and PRs.
3. Read what it returns, and check the work yourself. Even `BUILT` only means its agents think it's finished. `DO NOT MERGE` means `make check` fails, or the code has a security problem or wasn't checked for them. `reason` says which, and `check` and `security` have the details. `NEEDS USER` can't be merged either: it stopped partway, and `problems` lists what was wrong by then. Otherwise `problems` lists what's left, or `reason` says why it stopped.
4. If something isn't right, now or in a later review, run `build` again and say what's wrong, rather than fixing it yourself. If only the user can settle it, log the item as blocked.
5. Do "Before merging" below, log any bugs it found, update the roadmap, archive the change, and merge.

### Cleaning up the specs

Two workflows bring one project's specs back in line with the `spec-guidelines` skill. Neither checks that the specs match the code. Run them when the user asks, usually because the guidelines changed or the specs drifted.

- **`organize-specs`** looks at all of a project's specs at once, for capabilities with no spec and promises in the wrong one.
- **`tidy-specs`** looks at how each spec is written, one at a time. Pass it `specs`, a spec's name or a list of them, or leave that out for all of them.

**Changing nothing is a normal result for both.** They only fix clear problems that are medium-sized or larger. Don't fix smaller ones by hand either, or each cleanup would undo bits of the last one.

For a large cleanup, organize first, so nobody tidies text that's about to move. Then tidy the specs it changed, in a separate PR.

1. Start a fresh branch. The agents edit the specs directly, without an OpenSpec change, because the code doesn't change. They leave their work uncommitted.
2. `organize-specs` always stops at `NEEDS APPROVAL` first. Show the user the moves, what it left alone, its questions, and anything in `problems`, which the plan forgot. Once they approve, run it again with `{ plan }`, including any changes they asked for.
3. If it ends as `UNFINISHED`, fix what `problems` lists yourself before committing. Running it again wouldn't notice a promise that's already lost, because it compares with the last commit.
4. If `tidy-specs` returns anything in `forOrganizing`, it involves more than one spec. Commit the tidying, then pass it to `organize-specs` as the `request`.
5. Log anything real in `appProblems` as a bug, then do "Before merging" below. In the PR, list which specs were added, split, merged or deleted, and every promise that was cut.

## Before merging

1. Run `make check` yourself, then wait for GitHub's checks to pass. It installs the project's packages, which is always fine.
2. Do what "Before merging" in the project's `CLAUDE.md` says.
3. Have a new subagent review the diff without your reasoning. Fix what's real.

Never weaken a test or a spec to get past a check.

In the PR, say what's different, how to try it, which decisions the user might have made differently, and what you couldn't check.

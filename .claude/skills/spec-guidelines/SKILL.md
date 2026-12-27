---
name: spec-guidelines
description: What needs a spec in this repo and what a good one looks like, with a test and examples for each guideline. Use when deciding which specs a change needs, and when writing, changing or reviewing a spec, including the spec part of an OpenSpec change.
---

# Spec guidelines

A spec says what one capability of the app can be counted on to do. The user reads it to check that it's what they want, so it has to be short and make sense without seeing the app or its code.

A **requirement** states a rule. Its **scenarios** are examples of that rule in action.

## What needs a spec

**Every capability in the app's code has a spec, whether or not the user can see it.** A capability is one job the app does, that the user or other code relies on. Some have screens, like logging a workout. Others only work behind the scenes, like working out muscle group tiers or, if the app had them, making backups.

- **Size:** you can name the job in a few words, and it has rules of its own. It's usually bigger than a function or a file, and often smaller than a whole area of the app. A helper that only serves one capability is part of that one.
- **What counts:** the code the app runs, in `mobile/src/`, and the data in `mobile/data/`. Tests, scripts, screenshots, prototypes, workflows and settings don't need a spec, and neither does code in `mobile/src/` that only serves them, such as sample data.

**Test:** take each piece of app code a change adds or rewrites. Which spec says what it can be counted on to do? If none does, the change adds to an existing spec or writes a new one. That includes older code that never had a spec, once a change rewrites it.

"Nothing changes on screen" is never a reason to skip a spec. Neither is having the rules in `design.md`, `CLAUDE.md` or code comments: `design.md` is archived with its change, and nobody checks the app against the others. Renaming or tidying code whose spec stays true needs no spec change.

For a capability behind the scenes, whoever counts on it is the code that uses it. Say what that code can rely on, including the parts that are easy to leave out: what happens when something fails, when two things happen at once, and with nothing there or with old or damaged data. Its Purpose says what relies on it.

## 1. Requirements state the rule, and scenarios show it

This is the most important one. The requirement is the promise itself, so it has to hold up without its examples.

**Test:** if you deleted all the scenarios, would the requirement still tell you the rule? If a scenario is the only place a rule appears, add the rule to the requirement.

- **Fails:** the requirement says "Home SHALL show what's next", and only the scenarios reveal that an unfinished workout comes before the next day.
- **Passes:** the requirement says "Home SHALL show the unfinished workout or, without one, the first day not done this week", and a scenario shows it with Day 2.

Make a scenario specific enough to check, with real exercises and numbers where they matter: "WHEN the plan is 10 reps and the user does 9", not "WHEN the user does fewer reps than planned".

## 2. Titles say what the app promises

This goes for requirements and scenarios. Someone who reads only the titles should come away knowing the rules.

**Test:** does the title alone say what the app does or what the user can do? If it only names a topic or a situation, it fails. You can tell because it leaves you asking "so what happens?"

| Fails | Passes |
|---|---|
| Browsing exercises | Any exercise can be found by name |
| The user picks which day to do | Any day with exercises can be started |
| Fixing the reps of an earlier set | Correcting a set leaves the others alone |
| No workouts yet | With no workouts yet, the way to start one is offered |

A title doesn't need every detail. The body has those.

## 3. Say what the app does, not how it looks or how it's built

Describe behavior: what the user can do, what they can find out, what's kept, and how a number is worked out. Leave out taps, buttons, gestures, layout and which screen leads to which. Those live in the code and the maps, and change without the promise changing.

Leave out how information looks too: colors, shapes, patterns, and how a chart or bar is drawn. Say what the user can tell from it. That holds even when the look carries meaning.

**Test:** if the screens were redesigned, with different controls in different places and everything drawn another way, would this still be true? If not, say what the user gets from it instead, or cut it.

| Fails | Passes |
|---|---|
| One tap on a muscle group narrows the list to it | The list can be narrowed to one muscle group |
| Small changes take one tap | Small changes don't need typing |
| Finished sets turn green with a check mark | Finished sets can be told apart from the ones still to do |
| A red button at the bottom discards the workout, after a popup | Discarding a workout asks first |

Rules the user can't see on a screen do belong, such as "a week runs from Monday to Sunday".

The same goes for how the code is built. Leave out names of files, functions, tables and libraries, and the steps the code takes. Those live in the code and in `design.md`.

**Test:** if the code were rewritten another way, with a different library, would this still be true? If not, say what can be relied on instead, or cut it.

| Fails | Passes |
|---|---|
| `runBackup` writes to a temporary file and then renames it | A backup that's interrupted leaves the last one intact |
| Tiers are cached in a map keyed by muscle group | Changing a set updates the tier of every group it works |

## 4. Say each thing once

This covers the whole of `mobile/openspec/specs/`, not just one file.

**Test:** if you deleted this requirement or scenario, would the specs lose a promise? If not, delete it.

- **Two scenarios, one promise.** "Day 1 is done, so Day 2 is next" and "Days 1 and 2 are done, so Day 3 is next" show the same rule. Keep one. "Day 2 is done but Day 1 isn't, so Day 1 is next" shows something new, so it stays.
- **A shared promise.** When several capabilities rely on another one, its promises go in its own spec. Theirs keep only what's particular to them.
- **Two specs, one promise.** If the calibration spec says an exercise is listed only if it passes every filter, the gym spec doesn't need a scenario saying other filters still apply.

Mentioning another rule in passing, or pointing to the spec that has it, isn't repeating it. When you change a requirement, cut whatever it no longer needs.

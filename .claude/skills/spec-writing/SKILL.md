---
name: spec-writing
description: How to write specs in this repo - what belongs in one, and how to keep it short enough to read. Use when writing or changing a spec, including the spec part of an OpenSpec change.
---

# Spec writing

A spec is what the user can count on. The user reads it to check that it's what they want.

**What belongs.** Ask: if the app did this differently, would the user call it broken, or just different?

- Broken: put it in the spec. That includes rules they can't see by using the app, such as how a number is worked out.
- Just different: leave it out. Screens and how they connect go in the map. Taps, buttons and layout stay in the code, unless the interaction is the promise, such as logging a set in one tap.

**Requirements** say the rule. **Scenarios** are one example of it, with real exercises and numbers so it can be checked.

**Titles** of both say what the app promises, so that reading only the titles tells you the rules. The example goes in the body. If a title could be followed by "so what happens?", it names a situation:

- "Any day with exercises can be started", not "The user picks which day to do"
- "Correcting a set leaves the others alone", not "Fixing the reps of an earlier set"

**Say each thing once.** Before adding a scenario, look for one that already makes the same promise. When you change a requirement, cut what it no longer needs.

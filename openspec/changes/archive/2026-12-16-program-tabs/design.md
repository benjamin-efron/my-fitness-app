# Design

## Context

See proposal.md for why. `src/app/program/edit.tsx` is one route that swaps five views in state, which is why Back leaves it from any of them. It and `days.tsx` each load the program into their own state and write it all back on Save.

## Goals / Non-Goals

**Goals:** every box in `design/program.d2` is a real screen or tab, reusing the current components where they fit.

**Non-Goals:**

- A shared program store or a new way of saving. That's "Cleaner saved data" on the roadmap.
- Styling beyond what the new layout needs.
- Changing what the picker filters, or its defaults.

## Decisions

**Routes.** Each screen gets its own, with its title set by `Stack.Screen`:

| Screen | Route |
|---|---|
| Program, with its tabs | `/program`, or `/program?tab=days` |
| A muscle group | `/program/group/[group]` |
| Pick an exercise | `/program/pick`, or `/program/pick?group=calves` |
| Weekly target | `/program/exercise/[id]` |
| Warmup | `/program/warmups` |

`edit.tsx` and `days.tsx` go away. Real routes make Back and swiping back work without any code. Fixing Back inside the one-route editor was the alternative, but it would mean handling the swipe by hand.

**Tabs are state on one page**, drawn as a row of buttons at the top. The router's own tabs are meant for moving around a whole app, and sit at the bottom. No native segmented control is installed, and plain buttons also work in the browser, which the screenshots and prototypes rely on.

**Adding closes two screens.** Adding from the picker dismisses both the target and the picker, so it lands on the tab or muscle group underneath. Changing an existing target reached from the picker does the same. Opened from anywhere else, saving goes back once.

**Saving stays simple.** Each screen reads the program when it comes into view and saves the whole program on each change. The target screen reads it again just before saving, and waits for the save before going back. The Days tab works each change out from its latest state, not from what was last drawn, so quick taps all count. Nothing can be changed until the program has loaded, so a slow read can't replace it with an empty one.

**Undo remembers one program.** Removing keeps a copy of the program from before, in memory, along with what was removed. The screen that comes into view offers it. The next save or leaving the screen clears it. Asking first was the alternative, but it interrupts every removal, and confirmations can't be tried in the browser.

**The target form shows its effect directly under the weekly sets**, so the keyboard for reps and weight doesn't cover it. It reuses `TierBar`'s preview. As today, an exercise being changed is left out of the solid part of the bar so it isn't counted twice.

**Kept on the Days tab:** estimated time, mental effort, sets per muscle group, and "Make weekly target". The prototype skipped these only to stay simple.

**Deleted once unused:** `MuscleGroupTierDetail`, and the compact form of `DaySummary`.

## Risks / Trade-offs

- [Leaving a screen in the instant before a change is written could show the old program, and a change made from it would undo the first] → Accepted for now. The window is tiny, and the roadmap's storage cleanup is where to fix it.
- [Changes reach Home, Workout and This week straight away, with no draft to try things in] → An unfinished workout keeps its own copy of the plan. Drafts are on the roadmap.
- [Many tests are rewritten at once, so behavior could be dropped unnoticed] → Go through the old tests one by one, and move each to the new screen or note which spec change retired it.
- [Swiping back, the keyboard and tall screens can't be checked in a browser] → The user tries them on an iPhone before merging.

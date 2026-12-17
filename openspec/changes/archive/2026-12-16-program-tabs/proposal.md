# Proposal

## Why

Changing the program is confusing. Program and Weekly plan look almost the same but only one can be edited, four screens share one header, and Back from three of them drops every unsaved change. The user plans by weekly sets per muscle group, and no screen is built around them.

## What Changes

- Program becomes one page with three tabs: Exercises, Muscle groups and Days. There's no separate editor.
- Exercises comes first, to start from the ones the user likes. Muscle groups then shows what they missed: the groups that need sets are at the top, and each one opens a page showing what works it and offering to add more.
- Picking an exercise, its weekly target, and the warmup each become a screen with its own title, and Back goes back one step.
- Changes are kept as they're made. Removing an exercise or a day can be undone.
- A new exercise starts at 3 sets a week, changed by tapping.
- While setting a target, the bars show only the muscle groups that exercise works, by name.
- "Program Builder" is called "Program" everywhere.
- Removed: the "Set counts" picker, the unnamed bars and their details sheet on Program, and the list of every day at once.

The maps are `design/program.d2` and `design/map.d2`. A table of sets per muscle group across the days comes next, as its own change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `program-builder`: how the program is laid out, when changes are kept, undoing a removal, and what's shown while setting a target
- `muscle-group-tiers`: exact numbers for chosen groups goes away, and bars can have names

## Impact

- `src/app/program/`: the overview, editor and Day Plan are replaced by one page and four screens
- `src/app/index.tsx`, `src/app/workout/`, `src/app/week/`: links to Program are renamed, and lead to the Days tab where they led to the Day Plan
- Tests for the current Program screens, and `e2e/screens.spec.ts`
- What's saved keeps its format, so existing programs still work

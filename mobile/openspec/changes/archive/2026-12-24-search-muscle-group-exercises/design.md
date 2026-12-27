# Design

## Context

Calibration's first screen has a search field. While it has text, the screen lists matches from all 856 exercises, with the ones the gym can't do in a section of their own.

A muscle group's page has two tabs, "Not calibrated" and "Calibrated (N)". The first has a bar of filters above its list, which start as the gym's equipment. The filters don't affect the second.

## Goals / Non-Goals

**Goals:** find an exercise by name on a muscle group's page, on either tab.

**Non-Goals:**
- Changing the order exercises are listed in. That's the roadmap item "Better exercise order".
- Changing how names are matched, such as finding Pull-Up from "pull up". `searchByName` stays as it is.
- Touching the program's exercise picker. The roadmap item "Shared filters in Program's exercise picker" does that.
- Changing `data/`, which the user is working on.

## Decisions

### 1. One search for the whole page, above the tabs

The field goes above the tabs and narrows both. The text stays when switching tabs.

- *Ruled out: a field inside "Not calibrated" only, beside the filters.* Someone looking for an exercise they've already calibrated would find nothing, with no hint of where it is.
- *Ruled out: a field for each tab.* It's two searches to keep track of on one screen.
- *Ruled out: the navigation header's own search bar.* Calibration's first screen has its field in the page, and the two should look the same.

The number in "Calibrated (N)" counts only matches while searching. That's how someone on "Not calibrated" sees that the exercise is on the other tab.

### 2. Search and filters apply together

"Not calibrated" lists what matches the search and passes the filters. The page narrows the group's exercises by name first, then splits them into the tabs, and gives `FilterBar` the narrowed list as `exercises`. Its count, and the counts in the filter sheet, then agree with the list without more code.

- *Ruled out: ignoring the filters while searching, with a section for what the gym can't do, like the first screen.* That screen shows no filters. Here they're in plain sight, so ignoring them would look broken. The filter to remove is right there.

"Clear filters" only clears filters, since the search field has its own clear button.

### 3. Say truthfully why nothing is listed

`FilterBar` says "No exercises match these filters." whenever nothing is left and a filter is on. With a gym saved, one always is, so it would blame the filters for a mistyped name. Change its condition to `left === 0 && exercises.length > 0`: the filters are to blame only if there was something for them to hide.

| Tab | Situation | Message |
|---|---|---|
| Not calibrated | The search matches some, and filters hide them all | "No exercises match these filters." from `FilterBar` |
| Not calibrated | The search matches none | "Nothing left to calibrate here has “zzz” in its name." |
| Calibrated | The search matches none | "Nothing calibrated here has “zzz” in its name." |
| Calibrated | No search, nothing calibrated | "Nothing calibrated for this muscle group yet.", as today |

The second and third are the `empty` text of `ExerciseSections`, with the search trimmed as on the first screen. On "Not calibrated", pass `empty` only while searching and only when no name matches, or both messages would show at once.

This also changes one case without a search: with every exercise of a group calibrated and a filter on, the page used to blame the filters wrongly. It now shows only "0 exercises", as it already does with no filter on. Nothing asks for a new message there.

### 4. The search lasts as long as the page

It's `useState` in the page. The page stays open under the calibration form, so the search is still there on return. Each muscle group opens a new page, so it starts empty. Nothing is saved, and the equipment memory in `src/data/calibrationFilters.ts` has no part in it.

### 5. Share the search field from `src/exerciseFilters/`

Move the first screen's `TextInput` and its `search` style into `src/exerciseFilters/SearchField.tsx`, with the props `label` (used as both placeholder and accessibility label), `value` and `onChange`. Export it from `index.ts`, and use it on both screens. That folder is for what narrows a list of exercises and the controls for it, so the program's picker can use it later.

- *Ruled out: copying the field.* Two copies of the same props and style would drift apart.

The label on a group's page names the group, such as "Search biceps exercises", from `displayName(group).toLowerCase()`. It tells the user what's being searched, and it differs from "Search all exercises" on the screen underneath.

### 6. Go back to the top when the search or filters change

`ExerciseSections` scrolls to the top whenever `topWhenChanged` is a different value. "Not calibrated" now needs that for two things, so pass a `useMemo` of `{ filters, query }` that depends on both. An object made on every render would jump to the top each time, including on return from calibrating. The same goes for passing the narrowed list. "Calibrated" gets `topWhenChanged={query}`.

## Risks / Trade-offs

- [The page has one more row above the list] → The first screen has the same field, and it only takes one row.
- [The filter sheet's counts are lower while searching, and the search isn't visible there] → They match what the user sees on closing it.
- [Jest doesn't lay out or scroll lists, so tests can't show decision 6 working] → Follow it closely, and check it by hand in a browser if possible.

## What was tried

The muscle group page was changed as these decisions say in a throwaway copy. The first screen was left as it was there, so swapping its field for the shared one (decision 5) is untried, and so is scrolling (decision 6). Types passed, and so did every test in `src/app/calibrate/index.test.tsx`, along with a quick test of searching, filters, tabs, calibrating and leaving. Nobody has seen how it looks.

## Where to look

This is a starting point. Look further before building.

- `src/app/calibrate/group/[group].tsx`: the page that gets the search.
- `src/app/calibrate/index.tsx`: the search field to share, and the wording for a search that finds nothing.
- `src/exerciseFilters/index.ts`: what other code may import from the folder.
- `src/exerciseFilters/filters.ts`: `searchByName`, which already ignores capital letters and outer spaces, and returns everything for an empty search. It shouldn't change.
- `src/exerciseFilters/FilterBar.tsx`: the count and the message in decision 3.
- `src/exerciseFilters/FilterSheet.tsx`: counts from the same `exercises`. It shouldn't change.
- `src/components/ExerciseSections.tsx`: `empty` and `topWhenChanged`. It shouldn't change.
- `src/app/calibrate/index.test.tsx`: tests for all of Calibration's screens, including this page, with helpers and made-up exercises. The page has no test file of its own.
- `src/components/ExerciseFilterControls.tsx`: the program picker's older search and filters. Leave it alone.

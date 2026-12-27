# Proposal

## Why

Calibration's first screen can search every exercise by name, but a muscle group's page can't. Those pages are long: upper back has 327 exercises and chest has 265. Finding one the user already has in mind means scrolling, or going back to search everything.

## What Changes

- A muscle group's page in Calibration gets a search field. It narrows the exercises for that group by name, both the ones still to calibrate and the calibrated ones.
- The search works together with the filters. Removing or clearing filters leaves the search alone.
- The search stays after calibrating an exercise, and ends when the user leaves the muscle group.
- When nothing is listed, the page says whether that's because of the search or the filters.

The order exercises are listed in doesn't change, and neither does the search on Calibration's first screen.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `exercise-calibration`: adds searching within a muscle group. Renames "Searching covers every exercise", which would no longer be true of every search. What it promises stays the same.
- `exercise-filters`: says how a search and filters work together, and what the user is told when either leaves nothing.

## Impact

- `src/app/calibrate/group/[group].tsx`, and `src/exerciseFilters/`, which gets a search field shared by both Calibration screens.
- `src/app/calibrate/index.tsx` uses that shared field, and looks and works as before.
- No tables change, and there are no new packages.

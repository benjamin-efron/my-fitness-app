# Tasks

## 1. Tiers and bars

- [x] 1.1 Work out how full each of the five steps is, in place of the single fill. Verify with tests in `tiers.test.ts` for no sets, part of the first step, exactly reaching a tier, tier 5, and a group with only indirect sets, and one checking that adding a set never shortens the bar
- [x] 1.2 Draw the five steps in `TierBar`, with an exercise's share striped. Verify with tests for the spec's scenarios about bars and stripes
- [x] 1.3 Add the tiers' names and benefits, and write exact numbers as "3.75 of 6 effective sets toward Baseline". Verify with tests, including tier 5

## 2. Program

- [x] 2.1 Show tier names on the Muscle groups tab, a muscle group's page and the weekly target, with the benefit on the muscle group's page. Verify with screen tests for each
- [x] 2.2 Make "What tiers mean", opened by a "?" on the Muscle groups tab and the weekly target. Verify with screen tests that it opens from both and lists all five, and that closing it keeps a half-typed target

## 3. This week

- [x] 3.1 Remove the bars and their details from light and big weeks, with the three components only they used and the code that previewed extra sets. Rename `drillIn.ts`. Verify that This week's other tests pass unchanged and that nothing still refers to the drill-in

## 4. Pictures, maps and specs

- [x] 4.1 Add a picture of "What tiers mean" to `e2e/` and run `make screenshots`. Verify by looking at every Program and This week picture, and at the bars 375 points wide
- [x] 4.2 Once the code is written, compare the app with the maps in `design/`. Either update them or confirm they still match, and say which in the PR
- [x] 4.3 Update the roadmap: remove "Drill-in as a sheet or a screen", and change "Days in the muscle group drill-in" to be about a muscle group's page in Program. Verify that it no longer mentions the drill-in

## 5. Checking it together

- [x] 5.1 Run `make check`, and go through the prototype's four tasks in the real app with `make prototype tiers`
- [x] 5.2 Have a new subagent review the diff without the reasoning, and fix what's real
- [x] 5.3 The user approves it for merging
- [x] 5.4 Archive the change. Add tier names to the Purpose of `muscle-group-tiers`, and put its requirements in the order the user meets them. Verify that nothing else in it changed
- [x] 5.5 Delete `prototypes/tiers/`
- [x] 5.6 Take muscle group tiers off "Tidy each area" in the roadmap and add it to the areas that are done. Verify that Calibration is first in the list

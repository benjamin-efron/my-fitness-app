## Context

The roadmap marks Calibration coverage "Delegate". It asks for a summary on the calibration list of how many of the 12 muscle groups have a calibrated exercise, naming the ones that don't; a sheet like the drill-in listing every group, missing first, with the calibrated exercises that work it directly and indirectly; one tap from a group to filter the list to it; and for this to live in the muscle group folder beside the drill-in, showing coverage rather than tiers.

## Goals / Non-Goals

**Goals:** see at a glance what's missing; see per group what works it; get from a missing group to its exercises in one tap.

**Non-Goals:** tiers or bars for calibrations (there are no weekly sets); suggesting which exercise to calibrate; showing coverage anywhere but the calibration list.

## Decisions

### Covered means worked directly

A group counts as covered only when a calibrated exercise has it as a primary muscle. Secondary muscles are common in the database (221 exercises list `biceps` as secondary, 180 `shoulders`), so a handful of compound lifts would mark nearly every group covered while leaving, say, forearms without a single exercise aimed at them. That would hide exactly what the user wants to find when planning a first program. Groups worked only indirectly still show their exercises in the sheet, marked "indirect", and sort between the empty groups and the covered ones, so the partial coverage isn't lost. The sheet says what covered means in one line at the top.

This reads the roadmap's "have a calibrated exercise" as "have one that works it directly". If indirect should count, it's a one-line change in `coverageRows`.

### Order

Rows: groups with nothing, then groups worked only indirectly, then covered groups by fewest direct exercises, ties alphabetically by identifier as in the drill-in. That puts the most useful thing to calibrate next at the top. Exercises within a group are alphabetical by name, so the order doesn't depend on the list's sort or the database's order. An exercise listing a group as both primary and secondary (none do today) is shown once, as direct, since repeating it adds nothing when there are no sets to count.

### The summary stays short

The list must keep most of the screen, so the card is two lines at most: a count, and the missing names in the sheet's order (worst first), cut to two lines if long; the sheet has the rest. With nothing covered it asks for a first calibration instead of naming all 12 groups, and with everything covered it has only the count. A "›" hints that it can be tapped, which the drill-in's bars don't have, because this card reads as text and could otherwise look static.

### Reusing the drill-in's pieces

`coverageRows` is a pure function beside `drillInRows`, `CoverageSheet` copies the drill-in's slide-up `Modal` (page sheet, Done at the top, swipe down closes it), and `CalibrationCoverage` owns the open state like `TappableTierSummary`, so the screen drops in one component with three props. The sheet takes ready-made rows so the summary and the sheet can't disagree. Opening it closes the keyboard, as the drill-in does, because the search field may have it open.

### Filtering from the sheet

The sheet hands the picked group back through `onShowGroup`, and the screen sets its muscle group filter to exactly that group, replacing any others, because the point is to look at that one group's exercises. That also switches on the existing primary-matches-first sort, so exercises aimed at the group come first. Search text, equipment and "Hide calibrated" are left alone: they're the user's own narrowing, and "Hide calibrated" on is a sensible way to see what's left to calibrate.

### Kept current

The summary reads the screen's existing `calibratedIds`, which the screen already re-reads on every focus, so returning from a calibration updates it with no new loading.

## Risks / Trade-offs

- The sheet's swipe-down and look are iOS behaviors a browser can't show; the screenshots show it as a full-window overlay.
- If a group isn't among the filter's options, the "Muscles" button would read "Any" while filtering by it. All 12 groups appear in the real database, so this can't happen today.
- Muscle group names are long enough that 9 or more missing groups get cut off at two lines on a narrow phone; the sheet lists them all.

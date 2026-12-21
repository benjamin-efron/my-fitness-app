# Design

## Context

A saved light or big week is read in three places outside the This week screen: Home's "what's next" (`whatsNext`), Workout's day picker, and the debug tools. All three fall back to the program's days when no week is saved, so removing the week means keeping that fallback and deleting the rest.

## Goals / Non-Goals

**Goals:**
- Delete the feature completely, with nothing left behind that only it used.

**Non-Goals:**
- Changing how the program's days are picked, counted or shown.
- Keeping anything for "Adjust the week as it goes". It starts fresh.

## Decisions

- **Saved weeks are left in storage.** No code reads the `week` key any more, so it can't crash anything, and "Clear All" in the debug tools removes it. Deleting it at startup would be code kept only for data that doesn't matter.
- **Dead code goes too.** `loggedSetsInWeek` in `src/data/history.ts` is only used by light weeks, so it's removed with its tests. The muscle group tier module stays, because Program uses it.
- **Three requirements are removed and added again under new titles.** OpenSpec won't let a modified requirement drop a scenario, or archive it. Added requirements land at the end of a spec, so after archiving, the workout tracker's and debug tools' replaced requirements are moved back to where the old ones were.
- **The `flexible-weeks` spec is deleted after archiving.** Archiving removes its requirements but leaves the file with its purpose.

## Risks / Trade-offs

- [A test elsewhere sets up a saved week] → It still passes, since the week is ignored, but it tests nothing. Remove any such setup along with the week's own tests.

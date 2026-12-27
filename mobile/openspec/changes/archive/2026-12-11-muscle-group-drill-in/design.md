## Context

The roadmap marks Muscle group drill-in "Delegate". It asks for a drill-in that shows, per muscle group, its tier, its sets, what the next tier needs and which exercises give it sets, with the missing and low groups easy to spot, reachable from the program editor and the overview, and one tap back to the program with nothing lost. It suggests trying a sheet that slides up first, with a full screen as the fallback. It also asks for the bars and the drill-in to live together in their own folder, imported through one entry file, so other screens can reuse them, without adding options no screen uses yet.

## Goals / Non-Goals

**Goals:** a tappable summary that opens the drill-in; rows that show what the program has and is missing; nothing in the editor lost by looking; one module for everything tier-related.

**Non-Goals:** the Day Plan breakdown per group (the roadmap leaves it for after the first version); suggesting exercises; decoupling the module from programs; making the views configurable.

## Decisions

### One module folder with one entry file

Everything tier-related moves to `src/muscleGroupTiers/`: the math (`tiers.ts`, moved from `src/data/muscleGroupTiers.ts`), `TierBar`, the summary, the detail view, and the new drill-in pieces, each with its test beside it. Code outside the folder imports from `@/muscleGroupTiers` (its `index.ts`) only; files inside import each other relatively. That makes the folder the unit to reuse, like a Java package with one public surface, and lets its insides move without touching the screens. It's a folder, not an npm package, as the user asked. Moved with `git mv` so history follows.

`dayPlan.ts` and `exerciseOptions.ts` only need `MUSCLE_GROUPS`, but they import it from the entry file too, so there is one way in. The cost is that they load the views as well, which is fine in this app.

The module still takes a program pool (`ProgramExerciseTarget[]`) and the exercise list directly. The user said that's fine for now.

### A slide-up sheet

The drill-in is a React Native `Modal` with `animationType="slide"` and `presentationStyle="pageSheet"`, which on iOS is the card that slides up with the screen behind it peeking out at the top. Swiping it down reaches the app as `onRequestClose`, which closes it, and a "Done" button at the top does the same for anyone who doesn't know the swipe. Because the sheet sits over the screen instead of replacing it, the screen underneath keeps all its state: the editor's unsaved pool, which view it's on, and a half-typed form. A full screen of its own would have meant passing the unsaved pool through navigation and back, which is the reason the roadmap suggests the sheet first.

Opening the sheet closes the keyboard first, so a keyboard opened by the add or edit form isn't left floating over the sheet.

### The open/closed state lives in the module

`TappableTierSummary` draws the summary inside one button and owns whether the sheet is open, so a screen drops in one component instead of wiring up state and a modal. It takes the tiers to draw and, separately, the pool the drill-in describes. They differ in the editor: while an entry is edited, the bars leave it out of the solid fill and draw it as a preview, but the drill-in should show the program as confirmed.

No hint was added to the summary saying it can be tapped, to keep the bars looking as they did; it dims slightly while pressed. A hint is an easy follow-up if the tap isn't found.

### What the editor's drill-in shows

The whole in-memory pool, with an entry being edited at its confirmed value, and nothing from an open form's weekly sets field. The drill-in answers "what does my program have", and an unconfirmed number isn't in the program yet; the bars' preview already shows what it would do. Saying this in the spec keeps a later change from mixing the two.

### Rows: missing and low first

Rows sort by tier ascending, then effective sets ascending, then name. A group with no sets is always tier 1 with 0 effective sets, so the groups with nothing come first without a separate rule, then the lowest tiers. Tier comes before effective sets because effective sets aren't comparable across tiers (indirect sets count for less at higher tiers). The header counts the groups with nothing, since those are the most actionable.

Each row reads the numbers off `computeMuscleGroupTiers` and adds only the list of exercises that give the group sets, so the drill-in can't disagree with the bars. "N more effective sets to reach tier T" is the existing threshold minus effective sets. Exercise lines put direct sets before indirect, since direct sets count in full at every tier, then the biggest contributors. An exercise that lists a group as both primary and secondary (none do today) would get one line for each, matching how the math counts it.

The direct and indirect split is shown only when there are indirect sets, because otherwise it repeats the effective number. Weekly sets read "sets/wk" as on the overview's rows. Every number is rounded to two decimals, and "set" or "sets" is picked from the rounded number: part sets come from discounted indirect sets, and the weekly sets field also takes decimals, whose sums pick up floating-point tails like 0.30000000000000004.

Tier 5 has no next tier, but a group can land in it well short of 12 effective sets (8 direct sets is enough to leave tier 4), which leaves a partly filled bar. So a tier 5 row says how many more effective sets fill it, and "Top tier" only once the bar is full.

### Readable names

Rows use `displayName`, the same as the Set counts chips, so groups read the same everywhere.

## Risks / Trade-offs

- The sheet's swipe-down and its look are iOS behaviors a browser can't show. The screenshots show the sheet as a full-window overlay; the real sheet needs checking on an iPhone.
- The summary has no visible "tap me" cue. If it isn't discoverable, add one.
- Data files import the views through the entry file. If that ever matters (for example, a plain Node script needing `MUSCLE_GROUPS`), the entry could re-export the math from a lighter file.

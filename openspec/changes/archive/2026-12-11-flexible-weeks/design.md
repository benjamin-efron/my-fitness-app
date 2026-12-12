## Context

The roadmap marks Flexible weeks "Delegate" and "still rough": on a low-energy week, fit the program into fewer sessions and still reach the bottom of a tier; on a high-energy week, add work to push chosen muscle groups up a tier; neither should require redesigning the program. The program is one standing plan: weekly targets per exercise (`exercises[].weeklySets`) and the Day Plan (`days[]`) that splits them across numbered days. Tiers come from weekly sets per muscle group through `computeMuscleGroupTiers`. Finished workouts are saved with the day they came from and the sets logged, and History already groups them into Monday-to-Sunday weeks.

## Goals / Non-Goals

**Goals:** a light or big week in a few taps, worked out from the program without editing it; the workout tracker then offers that week's days; the next week starts back on the usual plan with nothing to undo.

**Non-Goals:** editing a light or big week by hand; adding sessions in a big week; planning weeks ahead or looking back at past adjustments; changing the program from a week; a light week that only drops some groups to a lower tier.

## Decisions

### A week adjustment, saved apart from the program

A light or big week is saved under its own AsyncStorage key, `week`, as `{ weekStart, kind, days, sessions?, pushedGroups?, updatedAt }`. `days` has the Day Plan's shape, so the workout tracker can start a workout from it exactly as from the program. The program is never written, which keeps "neither should require redesigning the program" literal: there is nothing to change back.

`weekStart` is this week's Monday as a local calendar date, `YYYY-MM-DD` (such as `2026-12-07`), from History's `startOfWeek`, so "this week" means the same thing on both screens. It's a date rather than an instant: an ISO time of local midnight is a different instant in another time zone, so travelling would have silently dropped the saved week. A saved week whose `weekStart` isn't the current Monday's date reads as none, so every week starts back on the usual plan without a cleanup step; "Back to my usual plan" removes the key sooner. Like the gym, the saved week is read defensively: anything that doesn't fit reads as no week at all rather than part of one, so a broken save can only mean "usual plan". That includes a `weekStart` in any other format, no days, and a kind whose fields don't match it (a light week needs its sessions, a big week at least one known muscle group).

### Both weeks start from the days

Light and big weeks start from the **usual week**: what the Day Plan places for each exercise, not the weekly targets' set counts. The Day Plan may place fewer or more sets than a target (it shows the mismatch but never blocks saving), and the days are what the user actually does. Starting from the targets made a "light" week heavier than the usual week when a target was above its days, and added exercises that were on no day. Tiers, the "down from" figure, the push options and the pushing exercise all come from the same placed sets, so what the screen shows matches the days that get saved.

### Light week: the fewest sets that keep each planned tier

"Bottom of a tier" is read per muscle group: a group the program puts at tier T keeps tier T, with as few sets as possible. Nothing drops a tier, so a light week never quietly undoes what the program is for.

The trim starts from what's left to do this week: each exercise's sets on the days minus the sets already logged for it in workouts that started this week, never below 0, rounded up to a whole set since days hold whole sets. Rounding up never lowers a tier. Sets already logged count towards the tiers, including exercises no longer in the program, so a light week chosen on Thursday after two workouts only asks for what's still missing.

It then removes one set at a time, always trying the exercise with the most sets left first (the later one in program order on a tie, since programs tend to list main lifts first), skipping any removal that would drop a group below its planned tier, until no single set can go. Taking from the biggest exercise first spreads the cut instead of emptying one exercise. This is greedy, not a true minimum: indirect sets count at different rates per tier, so in rare cases a different order could cut one more set. It's deterministic, easy to test and explain, and close enough for a week.

### Light week sessions

The user picks how many sessions, from 1 up to one fewer than the program's training days (days with at least one exercise), one fewer by default, since a light week is about fewer sessions. The most is also capped at the sessions the trimmed sets can fill without leaving one empty, so "More sessions" never offers a session that would be dropped, and the saved `sessions` is the number of days actually saved. A program with one training day gets one session and still gets the trim.

Sets are placed in program order. Each exercise is split as evenly as possible, bigger pieces first, across as many sessions as it has days in the program (no more than the sessions and its own sets), so an exercise done twice a week stays twice a week when it can. Each piece goes to the session with the fewest sets so far that doesn't already have the exercise, lowest number on a tie, which keeps sessions about the same size. Every exercise of a light week is on at least one day, since the usual week only holds exercises on days; `placeInSessions` still puts an exercise with no day in one session. Sessions that end up with nothing are left out, so the count shown is the count to do.

If everything left can go, the screen says nothing is left to do and offers nothing to save.

### Big week: one tier up, on days that already have the exercise

Each ticked group is pushed exactly one tier above its planned tier. One tier is the smallest step that means something on the bars, and asking for more would mean another control. Groups are handled in muscle group order, and the extra sets go one at a time to the exercise of the usual week that lists the group as a primary muscle and has the most sets on the days (first in program order on a tie) until the group reaches its goal. The biggest direct exercise is already the user's main lift for the group, and direct sets always count in full, so the push needs the fewest sets. Sets added for one group count for the next, so ticking chest and triceps doesn't stack two sets of extra pressing where one was enough.

A group can't be ticked when it's already at tier 5, or when no program exercise on any day works it as a primary muscle, since indirect sets alone can stall below a tier and there'd be nowhere to put the sets. Each such row says why.

Extra sets go onto days that already have the exercise, one at a time to whichever of those days has the fewest sets so far, lowest number on a tie. No session is added, matching "add extra work" rather than "add workouts", and an empty day stays empty.

The preview's bars show the usual week's tiers with the extra sets as the existing hatched proposal overlay, so the push is visible at a glance; the drill-in shows the program plus the extras.

### Previews before saving

Both choices preview exactly what will be saved: the sessions or days as cards like the workout tracker's day picker, and the tier summary, which opens the drill-in. Nothing is saved until "Use this light week" or "Use this big week", which then goes back, as saving My Gym does. A flag set before the save's first await ignores a second tap that lands before the button re-renders as disabled, so a double tap saves once and goes back once; "Back to my usual plan" has the same guard. Opening the screen with a week saved preselects it, with its sessions or groups, and recomputes the preview from today's data.

### The workout tracker picks from this week's days

When a week is saved and the program is split into days, the day picker's cards come from the week's days, with a line naming the week. Day numbers are positions in that list ("Day 1" of a light week), and workouts are saved exactly as before, so History and saved data don't change. The "no program" and "not split" states still come from the program, so a week can't hide a program that's gone. Entries for exercises no longer in the program are left out, and if none of the week's days has anything left, the picker falls back to the program's days.

### Home screen

"This week" sits right after History: both are about the current week, and it's something chosen at the start of a week, more often than calibrating or building the program.

## Risks / Trade-offs

- A program edited mid-week doesn't update a saved week. Its days are kept as saved until the week ends or the user saves again; exercises removed from the program drop out of the picker.
- The light week is computed when it's saved. Workouts logged afterwards aren't taken off it, so after a light week's first session the user picks the next one; saving again recalculates from what's left.
- The greedy trim may, in rare indirect-set cases, keep one set more than strictly needed.
- The screen header's title is set on this screen only; other screens still show their route name until the roadmap's screen titles are done.

## Context

The roadmap marks History "Delegate". It asks two questions to be answered at a glance, how often am I working out and how much am I doing each week, through the days worked out and, for each week, the tier each muscle group reached from the sets actually done, using the existing muscle group bars and drill-in. History goes on the home screen once it works.

## Goals / Non-Goals

**Goals:** see at a glance which days had workouts and how each week's muscle groups did; reuse the tier math and views unchanged in meaning; never change saved data.

**Non-Goals:** a list of each workout's sets (the "Workout saved" summary already shows one); editing or deleting finished workouts; comparing a week against the program's plan; charts over time.

## Decisions

### A week is Monday to Sunday, local time

The app has no calendar week yet: a program's "weekly" sets aren't tied to dates, and Day Plan days are numbered, not weekdays. So a week here is Monday at midnight to the end of Sunday in the phone's local time, the common training-week convention. A workout belongs to the day it started (`startedAt`), so one that runs past midnight stays with the day it began. Converting to local time matters: a workout at 6 PM in California is the next day in UTC.

A workout whose `startedAt` doesn't read as a time is left out rather than crashing the screen or landing in a made-up week.

### One screen of week cards, newest first

Everything is on `/history`, newest week first, because the recent weeks are the ones that matter most. Each week with workouts is a card with:

- "Week of Dec 7", adding the year only when it isn't this year;
- "3 workouts · 26 sets";
- seven day markers, M to S, filled in on days a workout started. This answers "how often" at a glance, and the pattern of days reads across cards;
- the muscle group tier bars for that week, which open the drill-in.

The weeks run from the earliest workout's week through the current week, so a week with nothing yet shows as nothing. Runs of empty weeks collapse into one line, "No workouts for 2 weeks · Nov 23 – Dec 6", so a long break shows as a break without a wall of empty cards. A line at the top, "6 workouts in 4 weeks", gives the overall rate.

There's no separate per-week screen: a card already holds everything about its week, and the drill-in is the detail. Fewer screens, as the roadmap asks.

### Tiers from sets actually logged

The tier math takes a list of exercises with weekly sets. For a week, each exercise's weekly sets is the number of sets logged for it across that week's workouts. That goes through `computeMuscleGroupTiers` unchanged, so sets are attributed to muscle groups exactly as the program builder does: direct for primary muscles, indirect for secondary ones, with the same discounts. Planned sets don't count, a skipped exercise adds nothing, and exercises missing from the exercise database drop out as they do everywhere else. Each logged set counts as one hard set, the app's unit of work, whatever its reps or weight.

To feed logged sets in, the tier code now takes `WeeklySets` (`exerciseId` and `weeklySets`) instead of a full `ProgramExerciseTarget`. A program's targets still fit that shape, so no caller changes. This is the first step of the "decouple from programs" the muscle-group-tiers spec left for later.

### The drill-in, reused with its own words

The drill-in's rows, tiers and numbers are unchanged. Three optional props let a screen word it for its context: the button's label ("Show muscle groups for the week of Dec 7", so each week's button is distinct for VoiceOver and tests), the sheet's title ("Week of Dec 7", so it's clear which week is open), and the line for a group with nothing ("Nothing you logged this week works this." instead of "Nothing in your program works this yet."). Exercise lines still read "sets/wk", which is literally true for one week's sets.

### Reading the time

The screen reads the current time through a one-line `src/data/clock.ts`, so tests can fix "now" with a module mock that can't leak into other test files. The week grouping itself takes the time as an argument. Screenshots fix the browser's clock with Playwright's `page.clock`, through a new optional `now` on a screen entry, so the pictures don't change from day to day.

### Read only

History reads `workouts` through `getFinishedWorkouts()` and nothing else, every time the screen comes into view, so coming back after finishing a workout shows it. It writes nothing. A saved list that can't be read already reads as empty, which shows the empty state.

### Empty state and home screen

With no finished workout, the screen says "No workouts yet. Finished workouts show up here, week by week." with a "Start workout" button, so the next step is one tap. "History" goes on the home screen right below "Start workout", since checking the week is the next most common thing after training.

## Risks / Trade-offs

- Every week card draws 12 bars. With many months of workouts the list gets long; it's a plain scroll view, which is fine for a few hundred weeks and can become a virtualized list if needed.
- A workout that started in one week and finished in the next counts in the first.
- Changing the phone's time zone can move a workout to a neighbouring day, since days are local.
- The day markers and layout are first guesses that the owner may want to change.

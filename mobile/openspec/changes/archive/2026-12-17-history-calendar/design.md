# Design

## Context

See proposal.md for why. `buildHistory` in `src/data/history.ts` turns finished workouts into a list of weeks and gaps for the screen. `src/data/flexibleWeek.ts` also calls it, only to get this week's sets per exercise for a light week. The saved workouts already hold everything the calendar shows.

## Goals / Non-Goals

**Goals:** one way of showing a finished workout, used by both screens that need it.

**Non-Goals:**

- A screen for each workout. History stays one page, so Back always returns to the screen that opened it.
- A calendar package. It's a grid of seven days, and `history.ts` already does the date arithmetic safely across clock changes.

## Decisions

**Work out one month at a time.** `history.ts` gets a function that takes the workouts, a month and the current time. It returns the month's weeks, each with seven days, the workouts on each day, and the week's workouts and sets. The list of weeks and gaps goes. Light weeks get a small function of their own that adds up this week's sets per exercise, so they no longer depend on how History is laid out.

**Rows are whole weeks.** Days from the months either side are dimmed, but still marked and tappable, so a row's marks always match its count. The prototype hid them, which could leave a count of 3 beside one mark. Tapping one shows its workouts and stays on the same month.

**Each week shows its sets in small text under its workouts.** The prototype had only workouts. The spec already promises both, and sets are how the user sees roughly how much they did. A week that hasn't started shows nothing, and one with no workouts shows 0.

**There's a workout showing whenever there can be.** Opening History or changing month picks the latest day worked out in that month or, with none, the latest in the dimmed days around it. With none there either, this month shows the latest workout of all, so the one just finished is there even on the 1st, and an earlier month says it has no workouts. The prototype showed nothing after changing month until a day was tapped.

**Months run from the first workout's to this one.** The arrows stop working at each end. If a workout is dated after today, because the phone's clock was changed, months run through that one instead, so it can still be reached.

**One component shows a finished workout's exercises,** in `src/components/FinishedWorkoutExercises.tsx`: each exercise's name with its sets one per line, or "Skipped". "Workout saved" uses it in place of its run-together lines. Each screen keeps its own heading.

**The month and the day being shown aren't saved.** Opening History always starts from this month, since what's being checked is usually recent. Coming back to the app does too on a new day, so this week's count is never last week's. On the same day it keeps the user's place.

**Days are labelled in words for VoiceOver,** such as "Wednesday, Dec 9: worked out", as the day markers are today.

## Risks / Trade-offs

- [Seven days and a count are tight on the narrowest iPhones] → Days share the width evenly and the count column has a fixed width. Check at 375 points wide as well as the size used for the pictures.
- [The calendar changes height between months with 4, 5 and 6 rows, which moves the workout below] → Accepted. The arrows sit above the calendar, so they stay under the thumb.
- [Seeing a long stretch takes a tap for each month] → Accepted, and chosen by the user over a list. A list could be added later.

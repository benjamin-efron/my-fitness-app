# Tasks

## 1. Working out a month

- [ ] 1.1 Add up this week's sets per exercise in a function of its own, and have light weeks use it. Verify that the existing tests for light weeks pass unchanged
- [ ] 1.2 Work out a month's weeks, with each day's workouts and each week's workouts and sets. Verify with tests in `src/data/history.test.ts` for a week split between two months, a week off, a week not started yet, two workouts on one day, a workout that runs past midnight, and planned sets that weren't done
- [ ] 1.3 Work out which months can be shown and which day each one starts on. Verify with tests for the first and last month, a month with workouts only in the days around it, a month with none, and a workout dated after today

## 2. Showing a finished workout

- [ ] 2.1 Make the component that lists a finished workout's exercises, and use it on "Workout saved". Verify with tests for sets with and without weight, and for a skipped exercise

## 3. The calendar

- [ ] 3.1 Replace the list of weeks with this week's count and the calendar, titled "History", and remove the code only the list used. Verify with screen tests for the scenarios about weeks and months, for the arrows stopping at each end, and for having no workouts yet
- [ ] 3.2 Show the picked day's workouts under the calendar. Verify with screen tests for the latest one showing on opening, picking another day, changing month, and a day with two workouts
- [ ] 3.3 Update the sample workouts and History pictures in `e2e/`, with a week split between two months and a picture of an earlier month, and run `make screenshots`. Verify by looking at the History and "Workout saved" pictures, and at History 375 points wide

## 4. Maps and specs

- [ ] 4.1 Once the code is written, compare the app with the maps in `design/`. Either update them or confirm they still match, and say which in the PR
- [ ] 4.2 Add looking back at past workouts to the Purpose of the `history` spec, and take History out of the places that use the bars in the Purpose of `muscle-group-tiers`. Verify that no other spec still says History shows muscle groups

## 5. Checking it together

- [ ] 5.1 Run `make check`, and go through the prototype's four tasks in the real app with `make prototype history`
- [ ] 5.2 Have a new subagent review the diff without the reasoning, and fix what's real
- [ ] 5.3 The user tries it on an iPhone
- [ ] 5.4 Archive the change, then put the requirements in `history` in the order the user meets them, since new ones land at the end. Verify that only the order changed
- [ ] 5.5 Delete `prototypes/history/` and put `prototypes/sample-data.json` back as it was. Verify with `git status`
- [ ] 5.6 Take History off "Tidy each area" in the roadmap and add it to the areas that are done. Verify that muscle group tiers is first in the list

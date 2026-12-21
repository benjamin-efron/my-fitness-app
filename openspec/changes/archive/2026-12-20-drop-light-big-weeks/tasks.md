# Tasks

## 1. Remove light and big weeks from the app

- [x] 1.1 Delete `src/app/week/`, `src/data/flexibleWeek.ts`, `src/data/weekStorage.ts` and their tests. Verify: `grep -rn "flexibleWeek\|weekStorage\|/week'" src` finds nothing.
- [x] 1.2 Home: remove the "This week" link and the saved week from loading "what's next"; update the comment that lists the links. Verify: `src/app/index.test.tsx` passes with no week set up.
- [x] 1.3 `whatsNext`: drop the `week` input and the `week` fields on its results, so it always uses the program's days and counts every workout this week. Verify: `src/data/whatsNext.test.ts` passes, with a test that a workout finished last Sunday doesn't make Day 1 done, seen failing first if it isn't already covered.
- [x] 1.4 Workout: always offer the program's days, and remove the light or big week line from the day picker. Verify: `src/app/workout/index.test.tsx` passes with no week set up.
- [x] 1.5 Debug tools: remove the "This week" kind from `debugData` and its tests. Verify: `src/data/debugData.test.ts` passes and lists five kinds.
- [x] 1.6 Remove `loggedSetsInWeek` from `src/data/history.ts` and its tests, if nothing else uses it. Verify: `npx tsc --noEmit` passes.

## 2. Screens, map and roadmap

- [x] 2.1 Remove the `week-choose`, `week-light`, `week-big` and `workout-pick-light-week` screens from `e2e/screens.spec.ts`, and `weekSampleData` from `e2e/sample-data.ts`. Make the `debug` screen stop expecting "Clear This week". Verify: `make screenshots` passes; look at the home and debug pictures.
- [x] 2.2 Remove the This week box and its three arrows from `design/map.d2`. Verify: `make d2-render`, and look at the map.
- [x] 2.3 Remove "Drop light and big weeks" from `openspec/roadmap.md`, and This week from the list in "Tidy each area", leaving Home as the last area. Keep "Adjust the week as it goes".
- [x] 2.4 Edit the purpose of `openspec/specs/muscle-group-tiers/spec.md` to say only the program uses the tiers, and replace its two requirements about how the bars are drawn (in this change's delta). Verify: run `review-spec` on `muscle-group-tiers` after archiving.

## 3. Check

- [x] 3.1 Run `make check`, and have a new subagent review the diff. Fix what's real.

## Workflow follow-up

- After the user tries it, archive the change in the same PR.
- After archiving, delete `openspec/specs/flexible-weeks/`, and move "Any of the program's days with exercises can be started" and "What's saved can be seen for each kind of data" back to the top of their specs, and "How far each group is through the tiers can be seen and compared" back above "Exact numbers say what they count toward". Run `npx openspec validate --all --strict`.
- Squash-merge.

# Design

## Context

Home (`src/app/index.tsx`) has a "what's next" card above six links. The card comes from `whatsNext` in `src/data/whatsNext.ts`. To work it out, Home reads the program, the unfinished workout and the finished workouts. It reads them again whenever the screen comes back into view or the app comes back to the front. Almost all of Home's code and tests are for the card. See proposal.md for why it goes.

## Goals / Non-Goals

**Goals:**
- Home is only links. It reads nothing saved and keeps no state.
- Remove the code that only the card used, and the tests that covered it.

**Non-Goals:**
- Reordering or regrouping Home's links. The user compared a grouped list (prototype B) and chose today's layout (prototype A).
- A "Resume workout" label. It came up in prototype A, but the user wants Home to show no information, so the first link stays "Start workout". `/workout` already resumes an unfinished workout.
- Showing this week's workout count on Home. History already shows it.

## Decisions

- **Delete `whatsNext.ts` outright.** Only Home imports it. `startOfWeek` in `src/data/history.ts` stays, because History uses it. `currentTime` in `src/data/clock.ts` stays too, because History and the workout screens use it.
- **Drop the `useFocusEffect`, the `AppState` listener and the `orElse` guard.** All three only existed to load the card's data. With nothing to load, broken saved data can't affect Home at all.
- **Set the header with `<Stack.Screen options={{ title: 'Home' }} />`**, the way every other screen sets its own. The rejected alternative was setting it in `_layout.tsx`, which would be the only screen titled there.
- **Rename the link to "Calibration"**, matching the screen's own title and the other links, which are all plain names.
- **Keep the links and their order.** Rewrite the header comment so it explains only the order: Start workout first, because it's used most; History next; Calibration, Program and My Gym for setting up; Debug tools last. Drop the mentions of the card and of resuming.
- **Shrink the test file to match.** Remove the `useFocusEffect` capture, the `router.push` mock, the AsyncStorage mock, the exercise and clock mocks, the sample program and `finishedOn`: only the card's tests used them. Keep a light `Link` stub, with a one-line comment instead of the long explanation. The remaining tests cover the link order, where each link goes, and the header title.
- **Retire the spec** with `retire_capabilities: true`, because both requirements are removed. Home's links and where they lead are described by the map.
- **Remove both extra Home screenshots.** `home` already shows the only state Home has.

## Risks / Trade-offs

- [Nothing on Home says a workout is unfinished] → "Start workout" still drops the user straight back into it, as the workout tracker's spec promises.
- [Nothing on Home says when the program isn't usable] → Workout already says what's missing and links to where it's fixed. Program is one tap from Home.

## Where to look

A starting point; whoever builds this should look further.

- `src/app/index.tsx`: Home. Most of it goes.
- `src/app/index.test.tsx`: its tests, mostly about the card.
- `src/data/whatsNext.ts` and `whatsNext.test.ts`: deleted.
- `e2e/screens.spec.ts`: the `home-next-day` and `home-workout-in-progress` entries go. Check whether `historySampleData`, `historyNow` and `workoutSampleData` are still used by other screens before touching them; they are expected to be.
- `design/map.d2`: Home's box and its arrows.
- `openspec/roadmap.md`: the "Tidy each area" item.
- Leave alone: `src/data/history.ts` (`startOfWeek`), `src/data/clock.ts`, and `src/app/program/index.tsx`'s `?tab=days`, which Workout still links to.

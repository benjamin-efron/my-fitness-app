# Tasks

`design.md` has the reasons, and says how `Animated.View` behaves in Jest.

## 1. Make what an exercise adds easy to see

- [x] 1.1 In `src/muscleGroupTiers/TierBar.test.tsx`, replace the tests about stripes, drop `stripeColors()`, and use `added` instead of `striped`. See these fail:
  - "draws what an exercise adds hollow, in the color of the tier reached": chest at 8 sets, 2 without the exercise. Step 1 is only solid. Steps 2 to 4 are only added, in tier 4's color, each with a middle in `colors.cardBackground` that's 2 points in on every side
  - "starts the hollow part right where the solid part ends": chest at 4 sets, 3 without. Step 2 is half solid and half added, and the middle is 0 points in on the left and 2 on the other sides
  - "shows sets that don't reach a tier in gray": calves at 1 set, 0 without. Step 1 is half added, in tier 0's color, with its middle
  - "shows the smallest share there is": chest at 8 direct and 1 indirect, 8 direct without. Step 5 is 12.5% added, with its middle
  - "adds nothing when the exercise adds nothing": chest at 3 sets, with and without. No step has an added part
- [x] 1.2 Draw the added part in `TierBar.tsx` with plain views, as decision 1 in `design.md` says, and remove the SVG. Rename `striped` to `added` everywhere, including `src/components/WeeklyTargetForm.test.tsx` and the comment in `src/components/TargetEffect.tsx`. Verify that the tests in both files pass, and that neither "stripe" nor `react-native-svg` is left in `src/`. Leave the package in `package.json`.

## 2. Move the bars as the sets change

- [x] 2.1 Set Reanimated's Jest resolver in `package.json`, as decision 5 says. Verify that `make test` still passes.
- [x] 2.2 Write `src/hooks/useReduceMotion.test.ts` and see these fail, then write `src/hooks/useReduceMotion.ts`, as decision 4 says, and see them pass:
  - "avoids motion until iOS has answered"
  - "allows motion once iOS says Reduce Motion is off"
  - "follows the setting when it changes while the app is open", in both directions
  - "keeps a change that arrives before the first answer"
  - "avoids motion if the setting can't be read"
  - "stops listening once the screen closes"
- [x] 2.3 Write these tests and see them fail:
  - In `TierBar.test.tsx`, "moves only when asked to": with `animate`, the solid and added parts have a 250 ms transition of width and color. Without it, the duration is 0
  - In `TierBar.test.tsx`, "keeps the same parts as the sets change": with `animate`, chest goes from 3 to 4 to 2 sets with 2 without, drawn again in the same bar. Its widths and colors are right each time, and no part of a step is added or removed, only resized
  - In `WeeklyTargetForm.test.tsx`, "moves the bars as the sets change": with Reduce Motion off, the parts of chest's bar have a 250 ms transition
  - In `WeeklyTargetForm.test.tsx`, "changes the bars at once with Reduce Motion on": the duration is 0, both when it was on from the start and when it's turned on while the form is open
  - In `WeeklyTargetForm.test.tsx`, "ends at the last number after quick taps": three taps on plus and one on minus. The number, the tier names and the bar all show the final count
  - In `src/app/program/index.test.tsx` and `src/app/program/group/[group].test.tsx`, "keeps its bars still": every part has a duration of 0
- [x] 2.4 Add `animate` to `TierBar` and turn it on in `TargetEffect` unless Reduce Motion is on, as decisions 2 to 4 say. In a comment on `animate`, say in a sentence or two why only the weekly target uses it. Verify that the tests from 2.3 pass, along with every other test in `src/muscleGroupTiers/`, `src/components/` and `src/app/program/`.

## 3. Check the whole app

- [x] 3.1 Add a screen named `program-target-small-share` to `e2e/screens.spec.ts`: with `sampleData`, open Pull-Up from Program and tap "One more set a week" once, to 5 sets. Chest's last step then has only an eighth filled, all of it added. Run `EXPO_OFFLINE=1 make screenshots`. In that picture, `program-target` and `program-target-preview`, check that the hollow parts stand out from the solid and the empty ones. In `program-groups` and `program-group`, check that the bars look as they did before.
- [x] 3.2 Look at the bar in a browser in all six colors (tiers 0 to 5), each with a solid part, a full hollow step and an eighth of a step, at 375 points wide. Use throwaway code that isn't left in the project. Fix anything hard to tell apart.
- [x] 3.3 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 3.4 Run `make coverage` and test what matters among the lines it lists. Then run `EXPO_OFFLINE=1 make check` and see it pass.

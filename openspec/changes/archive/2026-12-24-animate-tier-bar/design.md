# Design

## Context

See `proposal.md` for why. `TierBar` draws a group's five steps. Given `without` (the same group without one exercise), it splits each step into a solid part and the part the exercise adds. Only `TargetEffect`, on the Weekly target screen, passes `without`.

**The bug's cause, as far as it can be confirmed without an iPhone.** The added part is an SVG `Pattern` with `patternTransform="rotate(45)"`. In the installed `react-native-svg` 15.16.0, `paintPattern` in `apple/Brushes/RNSVGPainter.mm` gives Core Graphics the svg's own view box transform and never reads the pattern's. The two gradient functions in the same file do use theirs. So on iOS the line stays upright. It's centered on the tile's edge, so half of its 2 points is cut off, leaving marks 1 point wide every 4 points. Drawn that way in a browser, it looks like what the user described. Browsers do turn the pattern, which is why the screenshots look right.

The approach below was tried in a throwaway copy: in the browser, in Jest and in an iOS export. None of it has run on an iPhone.

## Goals / Non-Goals

**Goals:**

- Drawing that can't differ between iOS and the web screenshots
- Motion that's over quickly, and never decides what the bar ends up showing

**Non-Goals:**

- "All muscle groups on one screen" and "Muscle groups in the same order every time", which are separate roadmap items
- Changing the bar's size, the tier colors or how tiers are worked out
- Removing the `react-native-svg` package

## Decisions

### 1. The added part is hollow: a box in the tier's color with a white middle

The solid part stays as it is. The added part is a plain `View` in the tier's color, as wide as its share. Inside it is a second plain `View` in `colors.cardBackground`, placed absolutely 2 points in from the top, right and bottom. It's also 2 points in from the left, except where the same step has a solid part, where it's 0. The two parts then meet exactly where the exercise's share starts.

**Why it's safe on iOS:** it's only rectangles with a background color, a percentage width and fixed offsets, which React Native lays out with the same engine on both platforms. The solid part and the step's rounded, clipped corners already use these. There's no SVG, pattern, rotation, border or transparency.

**Why it's easy to see:** white is well apart from every tier's color, including the gray of no tier yet, and from the empty track's light gray. The smallest share whole sets can add is an eighth of a step, checked over 0 to 20 direct and 0 to 30 indirect sets. That's about 7 points on an iPhone 375 points wide, which leaves a white middle at least 3 points wide inside the color. That was compared in all six colors.

Ruled out:

- **A lighter tint of the tier's color.** In the gray of no tier yet, it nearly disappears against the empty track, and a small share in light blue is faint too.
- **Upright stripes made of views.** A small share is one or two marks, so it's the same bug again. It also takes many views per bar.
- **Diagonal stripes made of rotated views.** These would probably work, but take many views and depend on more that can't be checked here.
- **A `View` with `borderWidth`.** It looks the same, but a border keeps a box at least 4 points wide, so an empty part would still show while animating.
- **Rounded corners on the hollow part.** They leave notches where it meets the solid part.

### 2. Reanimated's CSS transitions move the bar

Each part is an `Animated.View` from `react-native-reanimated`, with `transitionProperty: ['width', 'backgroundColor']`, `transitionTimingFunction: 'ease-out'` and `transitionDuration` 250 ms, or 0 when it shouldn't move.

- **The ordinary style always holds the final state.** The transition only covers getting there, so the bar can't end up in the wrong place, and tests can read its width as before.
- **Quick taps need no code.** A new width or color retargets the transition from what's on screen. Tried in the browser with seven taps 60 ms apart, the bar never jumped or queued, and settled 250 ms after the last tap. Reanimated's iOS code also starts from the value on screen. The number, the tier names and Save don't wait for it.
- **Nothing moves on mount**, since a transition needs an earlier value.
- **Screenshots stay reliable.** On the web these are real CSS transitions, and `e2e/screens.spec.ts` already takes pictures with `animations: 'disabled'`, which finishes them.

Ease-out, because a slow start on every tap would make quick taps feel sluggish. 250 ms is long enough to follow and short enough to feel calm. No bounce or flash, and nothing extra for reaching a tier: the color changing with the bar is the signal.

When a change covers two steps, both move at the same time instead of one after the other. One set rarely does that, and it's over in 250 ms.

Ruled out:

- **Shared values with `withTiming`.** They need an effect, and the bar's position would live outside React's styles. In the screenshots they'd be caught halfway.
- **React Native's `LayoutAnimation`.** It animates everything that changes in that update, including the text.
- **React Native's `Animated`.** It can't animate widths on the native side, and needs more code for each part.

**The solid part is always drawn, and so is the added part when `without` is given, even at 0 width.** A part that appears or disappears would have nothing to move from or to. An empty part gets no `testID`, so "this part isn't there" still works in tests, including the existing ones.

### 3. Only the bars under the weekly sets move

`TierBar` gets an optional `animate` prop, off by default. Only `TargetEffect` turns it on, unless Reduce Motion is on.

| Where | Moves? | Why |
|---|---|---|
| Weekly target, as the sets change | Yes | The user is looking at the bar and caused the change, and this is the jump the roadmap means |
| Weekly target, when it opens | No | Nothing changed. Filling up from empty would suggest it did, every time |
| Program's Muscle groups tab | No | Its numbers change while another screen is in front. The rows also sort by progress, so bars would move while their rows trade places |
| A muscle group's page | No | Its numbers change while the user is on their way back to it, half seen under the screen sliding away. Undo changes it in view, but that's a correction and not progress, so it's put back at once |

### 4. Reduce Motion is read from iOS, and followed while the app is open

A new hook, `src/hooks/useReduceMotion.ts`, returns whether to avoid motion. It starts as `true`, asks `AccessibilityInfo.isReduceMotionEnabled()`, and listens for `reduceMotionChanged`. Three details matter:

- Starting at `true` means nothing moves until iOS says it may. If asking fails, it stays `true`.
- If a change arrives before the first answer, the change wins.
- It stops listening when the screen closes, and ignores a late answer.

`TargetEffect` calls it once and passes the result to its bars. It has to come before `TargetEffect`'s early `return null`, like any hook. With Reduce Motion on, the duration is 0, which gives today's behavior.

Reanimated's own `useReducedMotion` was ruled out: it's read once when the app starts, so changing the setting wouldn't work until the app is restarted. Its CSS transitions also don't check the setting themselves.

### 5. Jest needs Reanimated's resolver

Without it, any test that loads the tier bars fails with "Native part of Worklets doesn't seem to be initialized". Set `"resolver": "react-native-reanimated/jest/resolver"` under `jest` in `package.json`. The resolver in `react-native-worklets/jest` isn't enough. With it, the whole suite ran, and only tests about the stripes themselves failed.

In Jest, `Animated.View` behaves a little differently:

- `props.style` is an array, so flatten it with `StyleSheet.flatten` before reading a width. `toHaveStyle` already works.
- The transition settings are taken out of `style`. They're in `props.jestInlineStyle`, which is an array too. Tests that use the real router differ: `expo-router/testing-library` replaces Reanimated with plain views, so there the settings stay in `style`. `barMotion` in `src/testing/barMotion.ts` reads both.
- Nothing moves: the final widths are there at once.

`jest-expo` already mocks `AccessibilityInfo`, with Reduce Motion off. `jest.restoreAllMocks()` doesn't undo changes to that mock, so tests that change it have to set it back.

### 6. "Striped" becomes "added"

Nothing is striped any more, so the `striped` testIDs and the comments that mention stripes say `added` instead.

## Where to look

A starting point. Whoever builds this should look further.

- `src/muscleGroupTiers/TierBar.tsx`: the bar. Most of the change is here.
- `src/muscleGroupTiers/TierBar.test.tsx`: its tests. `stripeColors()` looks for SVG elements, so it goes.
- `src/components/TargetEffect.tsx`: the only place that passes `without`. Its comment mentions stripes.
- `src/components/WeeklyTargetForm.tsx` and its test: the plus and minus buttons, which already count every quick tap. The component doesn't change, but the test uses `effect-striped-` testIDs.
- `src/hooks/`: where the new hook goes.
- `src/muscleGroupTiers/tiers.ts`: how full each step is. Shouldn't change.
- `src/components/ProgramGroups.tsx` and `src/app/program/group/[group].tsx`: the bars that don't move. Shouldn't change.
- `src/constants/theme.ts`: `tierColors` and `cardBackground`. Shouldn't change.
- `package.json`: the Jest resolver. `react-native-svg` stays.
- `e2e/screens.spec.ts`: `program-target` and `program-target-preview` show the bars being set.
- `data/`: the user is working on it in another session. Don't touch it.

## Risks / Trade-offs

- [Neither the look nor the motion has been seen on an iPhone] → The look uses only what the solid part already uses. The motion can't change where the bar ends up. The pull request should ask the user to try both.
- [This is the first time the app's own code uses Reanimated] → It's the version Expo SDK 58 lists for Expo Go, and the iOS export builds.
- [Hollow could read as "empty"] → Its colored edge and white middle set it apart from the gray track, and the solid part continues straight into it. It's a cheap thing to change if the user reads it differently.
- [Animating widths makes iOS lay out the bars on each frame] → It's at most ten small views for each group the exercise works, for a quarter of a second.

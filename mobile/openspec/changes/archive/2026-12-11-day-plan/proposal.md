## Why

The roadmap's next feature, Day Plan. The program today is only a weekly pool: how many sets of each exercise per week. To train from it, those sets have to land on actual workout days, and each day has to be a sensible size, which nothing shows yet. The Workout Tracker, next on the roadmap, also needs days to pick from.

## What Changes

- A new Day Plan screen at `/program/days`, opened from "Plan days" on the overview. Pick a day (Day 1, Day 2, … up to 7), then tap + and − on each exercise to place its sets on that day. Days can be added and removed. A program never split starts with 3 empty days. Only taps, so no keyboard.
- Each exercise row says how its sets across all days compare to its weekly target ("3 of 6 weekly sets placed · 3 left to place", "5 of 4 … · 1 over"), and offers "Make weekly target 5" to change the target to match.
- Each day is summed up: total sets, estimated time, sets per muscle group (direct and indirect), and mental effort as counts of the calibration thumbs ratings. The time model is the archived design's, except that a precise calibration time is scaled from the calibration set's reps to the target's: reps × seconds per rep (from a precise time, or 3/4/5 by calibration bucket, 4 with none; 10 reps when none are set), plus rest.
- The overview gets a "Days" section: one card per day with its sets, time and exercises, a list of exercises whose days don't add up, and "Plan days".
- The stored program gets `days`. Removing an exercise in the Weekly Plan editor takes it off every day.

## Capabilities

### Modified Capabilities

- `program-builder`: the overview, saving from the Weekly Plan editor and program storage change; Day Plan editor, Day Plan reconciliation and Day summary are added.

## Impact

New `src/app/program/days.tsx`, `src/components/DaySummary.tsx` and `src/data/dayPlan.ts`. Changes to `src/app/program/index.tsx`, `src/app/program/edit.tsx`, `src/data/programStorage.ts` (adds `days`), `src/data/calibrationStorage.ts` (adds `getCalibrations` to read several at once) and one warning color in `src/constants/theme.ts`. Saved programs from before this read as not split into days; nothing is lost. No new packages.

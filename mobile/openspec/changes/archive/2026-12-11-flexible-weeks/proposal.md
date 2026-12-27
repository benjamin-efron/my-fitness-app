## Why

The roadmap's next feature, Flexible weeks: "On a low-energy week, fit the program into fewer sessions and still reach the bottom of a tier. On a high-energy week, add extra work to push chosen muscle groups into a higher tier. Neither should require redesigning the program." Today the only way to train less or more for a week is to edit the program and change it back afterwards.

## What Changes

- A new "This week" link on the home screen, right below "History", opens `/week`, titled "This week".
- `/week` offers two choices for the current week only:
  - **Light week**: the fewest sets that keep every muscle group at the tier the program gives it, counting what's already been logged this week, placed into fewer sessions (1 up to one fewer than the program's days; one fewer by default). It previews the sessions and the tier bars.
  - **Big week**: tick muscle groups to push up one tier. Extra sets go to the program exercise that works each group most directly, on days that already have it; no session is added. It previews the days, with the extra sets marked, and the tier bars.
- "Use this light week" or "Use this big week" saves the choice under a new `week` key. The program is never changed. A saved week only counts in the week it was made for, so every week starts back on the usual plan, and "Back to my usual plan" clears it sooner.
- The workout tracker's day picker shows this week's days instead of the program's when a week is saved, with a line such as "Light week: 2 sessions" or "Big week: Chest, Lats".

## Capabilities

### New Capabilities

- `flexible-weeks`: the home screen link, the `/week` screen, the light week and big week calculations, and the saved week.

### Modified Capabilities

- `workout-tracker`: "Choosing a day" uses this week's days when a week is saved; its out-of-scope line about which days can be started changes to match.
- `history`: the home screen's links now include "This week" after "History".

## Impact

Adds `src/data/flexibleWeek.ts`, `src/data/weekStorage.ts` and `src/app/week/index.tsx`, with tests, a link in `src/app/index.tsx`, and a small change to `src/app/workout/index.tsx`. Adds one new storage key, `week`; no existing key or saved shape changes, and workouts are saved as before. Adds screens and sample data to `e2e/`. No new packages.

## Why

The roadmap's Later list has "Debug tools on the home screen that can clear one kind of saved data at a time, such as calibration, the program or workouts, without wiping everything." While trying the app, the only way to start one feature over today is to delete the app, which wipes every other feature's data too.

## What Changes

- A new "Debug tools" link on the home screen, last, below My Gym, opens `/debug`.
- `/debug` lists each kind of saved data with what's saved now: the unfinished workout, workout history, this week's light or big week, calibration, the program and My Gym. Each row has a Clear button, disabled when nothing is saved.
- Tapping Clear asks first, inside the row: "Clear every calibration? This can't be undone." with "Cancel" and "Yes, clear". Only one question shows at a time. After clearing, the row reads "Nothing saved" and the screen says what was cleared.
- A "Clear everything" button at the bottom asks the same way, then removes every saved key, including any the app no longer uses.

## Capabilities

### New Capabilities

- `debug-tools`: the home screen link, the `/debug` screen, and the summaries and clears in `src/data/debugData.ts`.

### Modified Capabilities

- `my-gym`: "My Gym" is no longer the home screen's last link; "Debug tools" comes after it.

## Impact

Adds `src/data/debugData.ts` and `src/app/debug/index.tsx`, with tests, and a link on the home screen. Reads every existing storage key and removes them on request; no key's format changes. Adds two debug screens to `e2e/`. No new packages.

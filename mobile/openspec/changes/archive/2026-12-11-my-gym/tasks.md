## 1. Spec and tests

- [x] 1.1 Spec delta: new `my-gym` capability; "My gym only" in `exercise-calibration` and `program-builder`; the home screen link order in `history`
- [x] 1.2 Tests for the gym storage and helpers, the filter, the My Gym screen, both lists and the home screen link, committed failing

## 2. Build

- [x] 2.1 `src/data/gym.ts` and `src/data/gymStorage.ts`: what needs no gear, what a gym makes available, saving and reading the `gym` key
- [x] 2.2 `gymOnly` in the shared filters and a "My gym only" switch in `ExerciseFilterControls`
- [x] 2.3 `/calibrate` and the exercise picker read the gym with calibration status and narrow by it
- [x] 2.4 `/gym` screen: tick rows, Select all, Clear all, Save my gym
- [x] 2.5 "My Gym" on the home screen

## 3. Checks

- [x] 3.1 Screens of My Gym new and saved, and of both lists narrowed to a gym
- [x] 3.2 Update the main specs to match, and the roadmap

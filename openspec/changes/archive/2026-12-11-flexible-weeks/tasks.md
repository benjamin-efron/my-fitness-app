## 1. Spec and tests

- [x] 1.1 Spec delta: new `flexible-weeks` capability; this week's days in `workout-tracker`'s day picker; the home screen link order in `history`
- [x] 1.2 Tests for the light and big week calculations, the saved week, the `/week` screen, the day picker and the home screen link, committed failing

## 2. Build

- [x] 2.1 `src/data/flexibleWeek.ts`: this week's logged sets, the light week trim and sessions, the big week's extra sets and where they go, and the lines that describe a week
- [x] 2.2 `src/data/weekStorage.ts`: saving, reading and clearing the `week` key, read defensively and only for the current week
- [x] 2.3 `/week` screen: the two choices, sessions, muscle group ticks, previews, saving and going back to the usual plan
- [x] 2.4 `/workout` picks from this week's days when a week is saved
- [x] 2.5 "This week" on the home screen

## 3. Checks

- [x] 3.1 Screens of `/week` with nothing chosen, a light week, a big week with two groups ticked, and the day picker on a light week
- [x] 3.2 Update the main specs to match, and the roadmap

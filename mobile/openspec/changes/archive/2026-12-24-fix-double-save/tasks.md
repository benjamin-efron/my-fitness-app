# Tasks

All tests go in `src/app/calibrate/[id].test.tsx`. Read Risks in `design.md` first: `await fireEvent.press` on Save hangs while a save is held.

## 1. Ignore a second tap on Save

- [x] 1.1 Write these tests and see them fail:
  - "saves and goes back once when Save is tapped twice": both taps while the save is held, then one transaction and one `router.back()`
  - "ignores a tap on Save after it has saved": tap again once it has gone back, and it's still one `router.back()`
  - "stays open when saving fails, and can be saved again": the first save fails and doesn't go back, then the second saves the same values and goes back once. Before the fix, this fails only because the error isn't caught
- [x] 1.2 Add the guard to `handleSave`, as both decisions in `design.md` say. Verify that the new tests and every test already in the file pass.

## 2. Check the whole app

- [x] 2.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 2.2 Run `make coverage` and test what matters among the lines it lists. Then run `make check` and see it pass.

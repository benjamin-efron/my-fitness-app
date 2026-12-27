# Tasks

## 1. Home is only links

- [x] 1.1 In `src/app/index.test.tsx`, write these tests and see the new ones fail: "shows Home as the header title"; "lists Start workout, History, Calibration, Program, My Gym and Debug tools, in that order"; "each link opens its screen" (`/workout`, `/history`, `/calibrate`, `/program`, `/gym`, `/debug`). Remove the "what's next" tests and the mocks and helpers only they used. Verify with `npx jest src/app/index.test.tsx` failing on the title and the Calibration label.
- [x] 1.2 Rewrite `src/app/index.tsx`: remove the card, `cardFor`, `orElse`, the focus and app-state reloads and their imports. Set the title to "Home" with `Stack.Screen`, rename the link to "Calibration", and update the header comment. Verify with `npx jest src/app/index.test.tsx` passing.
- [x] 1.3 Delete `src/data/whatsNext.ts` and `src/data/whatsNext.test.ts`, and check that nothing else imports them. Verify with `npx tsc --noEmit` and `make test` passing.

## 2. Screenshots

- [x] 2.1 Remove the `home-next-day` and `home-workout-in-progress` screens from `e2e/screens.spec.ts`, and any sample data or constant left unused. Run `make screenshots`, and look at `home.png`: the header says Home, there's no card, and the links read Start workout, History, Calibration, Program, My Gym, Debug tools. Delete the two stale pictures from `screenshots/`.

## 3. Map and roadmap

- [x] 3.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`, and update them, or confirm they still match. Then run `make build-map` and look at the PNGs.
- [x] 3.2 In `openspec/roadmap.md`, remove the "Tidy each area" item, since Home was the last area. Verify that no other item refers to it.

## 4. Checks

- [x] 4.1 Run `npx openspec validate --all --strict` and `make check`, and both pass.

## Workflow follow-up

- An independent subagent reviews the diff. Fix what's real.
- The user tries it on their iPhone.
- Archive the change in the same PR (`retire_capabilities: true` deletes `openspec/specs/home-screen/`), then squash-merge.

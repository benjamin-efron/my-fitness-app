# Design

## Decisions

- **RepDB over other sources.** It's free, may be used inside apps with credit, and was right on the common lifts checked. ExRx doesn't allow storing its data. MusclesWorked, today's source, has the errors this fixes.
- **Converted outside this repo.** `scripts/convert_repdb_2026_12_24.py` in the sibling `db_fetch_notebook` project reads the untouched download and writes `data/exercises.json`. Both are dated, so the mapping can be changed and run again. Never edit the JSON by hand.
- **Lower back is indirect core.** `research/12-exercise-analysis.md` has hinges working core indirectly, and none of the 12 groups is lower back. As direct core work, deadlifts would stand in for ab work. A 13th group was ruled out because it changes tiers.
- **Same equipment kinds as before.** Specific machines become `machine`, and anything to hang from, hold or step onto becomes `bodyweight`, including pull-up bars, dip stations, benches, boxes and the bench for Nordic curls. My Gym's list and descriptions stay as they are. Exercises for odd gear, such as sleds and balance domes, are left out. `none` has no exercises now, but the app still understands it.
- **Adductors, hip flexors, serratus and shins aren't counted.** None of the 12 groups fits them. Five exercises that work nothing else are left out, such as Hip Adduction.
- **RepDB's mistakes are corrected in the script.** Its `FIXES` list has each one, such as Wide-Stance Leg Press, so running it again keeps them.
- **RepDB's roles are kept where they differ from the research.** `research/12-exercise-analysis.md` has triceps direct in presses, and forearms direct in deadlifts and pull-ups. RepDB mostly doesn't. Changing that moves two groups' tiers, so it's the user's to decide.
- **Holds stay in.** The app counts reps, so they don't fit well yet. The user wants them kept, with a roadmap item to support them. Yoga, pilates and balance poses are left out.
- **No conversion of saved data.** The user agreed to start fresh.
- **The repo stays public for now.** RepDB allows use in apps but not republishing as a dataset. The user chose to credit it now and take it out of the public repo later.

## Where to look

A starting point; look further when building.

- `data/exercises.json`: replaced whole.
- `src/data/exercises.ts`, `src/data/exercises.test.ts`: loading, and where the data's tests go.
- `src/muscleGroupTiers/tiers.ts`: the 12 groups. Shouldn't change.
- `src/data/equipmentDescriptions.ts`: needs a description for every kind of equipment. Shouldn't change.
- `e2e/sample-data.ts`, `e2e/screens.spec.ts`, `prototypes/sample-data.json`: name exercises by id.

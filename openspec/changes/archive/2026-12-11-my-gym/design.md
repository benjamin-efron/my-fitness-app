## Context

The roadmap marks My Gym "Delegate" and "still rough": record what equipment is available, and use it to narrow exercise lists to what can be done. Every exercise in the database has exactly one equipment value, from 14: band, barbell, bodyweight, cable, dumbbell, ez_bar, kettlebell, landmine, machine, none, plate, smith_machine, suspension and trap_bar. Two lists offer exercises, `/calibrate` and the Program Builder's picker, and they already share their search and filter code.

## Goals / Non-Goals

**Goals:** say once what equipment is at hand; have both exercise lists offer only what can be done, with one tap to see everything; change nothing for someone who never sets a gym up.

**Non-Goals:** more than one gym (home and commercial, travel); equipment details such as weight ranges or how many dumbbells; swapping exercises already in the program for ones the gym can do; narrowing anything other than the two lists.

## Decisions

### One screen of tick rows, saved with one button

`/gym` is a single screen with a row per kind of equipment, ticked or not, by readable name in alphabetical order, the order the Equipment filter's chips use. The options come from the exercise database in code, like the filter's, so new equipment in the data shows up without a change here.

Ticks are saved with an explicit "Save my gym", not on every tap. Saving is what sets a gym up, so a gym with nothing ticked ("only bodyweight") can be saved on purpose, which a save-on-tap screen couldn't tell apart from never having opened it. Leaving without saving changes nothing, matching the calibration form and the program editor. After saving, the screen goes back, as the calibration form does.

Rows start unticked the first time, with "Select all" and "Clear all" beside them. A commercial gym has nearly everything and a home gym very little, so neither default suits everyone, but either is one tap and a few changes away.

### Equipment that needs no gear is always included

`none` and `bodyweight` need nothing, so every gym has them. They aren't rows: the screen says "Always included: Bodyweight, No equipment" and they are never saved. Bodyweight exercises can't be hidden by the gym, which is right, since a gym without the floor doesn't exist.

### Saved as its own key, read defensively

The gym is saved under a new AsyncStorage key, `gym`, as `{ equipment: string[], updatedAt: string }`, through `src/data/gymStorage.ts`. Duplicates and the always-included values are dropped on save. On read, anything that doesn't fit, including text that isn't JSON or a list holding something other than strings, reads as no gym at all rather than a partial one, so a broken save can only mean "not set up" and never hides exercises by mistake. No existing key changes.

The pure parts (which equipment needs no gear, what a gym makes available) live in `src/data/gym.ts`, so the shared filter code doesn't have to import storage.

### "My gym only": a switch in the shared filters, on by default

Narrowing is a `gymOnly` flag in the shared `ExerciseFilters`, applied by `applyExerciseFilters` when the screen passes in the gym's available equipment. An exercise passes when every one of its equipment values is available; with one value per exercise that is the same as "any", but "every" stays right if the data ever lists two.

`ExerciseFilterControls` shows the switch only when the screen has a gym, directly under the search field, above the screen's own switch ("Hide calibrated" or "Calibrated only"). It is on whenever a list opens, because saving a gym is asking for narrowed lists; the switch is the visible escape hatch. Its state is screen state, never saved, like every other filter. Showing a group from the coverage sheet leaves it as it was, like the Equipment filter and "Hide calibrated", since all three are about what to calibrate next rather than which group.

The lists read the gym with the calibration status they already read: `/calibrate` each time it comes into view, so saving a gym and coming back takes effect, and the picker each time it opens. Both are set in one state update, so the list doesn't flash wider and then narrow.

### The Equipment filter keeps all its options

The Equipment filter still offers every kind of equipment in the database and narrows within the gym. Hiding the options the gym lacks would leave an earlier selection active but invisible once "My gym only" turned back on. The cost is that picking equipment the gym lacks lists nothing until "My gym only" is turned off, which the switch right above makes clear.

### Nothing already chosen is touched

The gym only changes what the two lists offer. A program exercise the gym can't do stays in the program, the editor's pool, the overview, the Day Plan and workouts; a calibrated one keeps its calibration and still counts in the coverage summary. In the picker such an exercise isn't offered while "My gym only" is on, but it can still be edited from the pool. Swapping exercises for the gym is a bigger idea for later.

### Home screen

"My Gym" goes last on the home screen. It's set up once and rarely changed, unlike training, checking history, calibrating and building the program, which come before it.

## Risks / Trade-offs

- One gym only. Someone training in two places has to switch the toggle off, or re-tick, when they move.
- A gym that lacks everything the program uses still shows the full program; nothing warns that the program can't be done there.
- The screen header shows the route's name, as several other screens do, until the roadmap's screen titles are done.

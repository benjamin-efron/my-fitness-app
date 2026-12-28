---
name: maps
description: How the maps in mobile/design/ work, and how to fit a change into the app's screens. Use when planning, building or reviewing any change to the app in mobile/, even one that doesn't seem to touch how screens connect. Not for the backend, which has no screens or maps.
---

# The maps

The maps in `mobile/design/` show the app's screens, what each one is for, and how the user gets between them. They're how the user sees and approves the way the app is organized. Specs describe one capability at a time, so they don't show whether the screens make sense together, and the app became confusing as features each added their own screens and links without anyone seeing the whole.

**How they're organized.** `map.d2` is the whole app. A feature with more than one screen gets its own map, and is a single box on the app map: `program.d2` is inside Program, and `workout.d2` inside Workout. A feature with a single screen is just a box on the app map. Each screen is on one map only. The app map still has an arrow for every way into an area, saying where it lands if that isn't the area's first screen. The notes at the top of `map.d2` say how to read the boxes and arrows.

**Every change starts from them,** even one that seems to have nothing to do with them. Adding a link, moving a button to another screen or changing where Back goes all change the map, and that should never be a side effect. Know where your change sits, what leads there and where the user goes next. If the map has to change, decide that first, then build it.

**Fit the change to the map.** Use an existing screen if one has that purpose. A new screen needs a purpose you can say in one short sentence, and one obvious place to live. If it needs links from several places, or you can't write the sentence, rethink it.

**Changing them is your job,** with or without the user there. Change the map in the same pull request as the app, so it always shows the app as it is, and say in the PR what changed and why. The exception is reorganizing: move an area, or change what the home screen leads to, only when the roadmap or the user asks. Linking a finished feature from home, as the roadmap says to, is fine.

- Keep them to screens and the taps between them. What happens on a screen belongs in its spec.
- Name screens and label arrows in the words the user sees.
- Back, Save and Done should return to the screen that opened this one, and then they need no arrow. Where they don't, draw it with the `surprise` class. Don't add new ones.
- When a feature grows a second screen, give it its own map in the same pull request.
- After a change, run `make build-map` in `mobile/` and look at the PNGs beside each map. Crossing lines and screens with many ways in usually mean the app got harder to follow, not just the drawing.
- Nothing checks that the maps match the app, so compare them with the code yourself.

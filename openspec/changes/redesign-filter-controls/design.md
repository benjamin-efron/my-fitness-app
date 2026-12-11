## Context

`ExerciseFilterControls` is shared by the calibration list and the Program Builder picker, so this redesign lands in one place. It had two horizontal `ScrollView`s of pills: 12 muscle groups and 14 equipment types, with only three or four of each visible on a phone.

## Decisions

**Two summary buttons that each open an inline panel.** The pills failed for three reasons: most options were off screen, the rows had no names, and a selection scrolled out of view was invisible. A button per filter fixes the last two on its own: it names the filter and always says what's selected, even when its panel is closed. The panel fixes the first by showing every option at once as wrapping chips, the same look as the Set counts chips on the Program overview. Three alternatives were weighed:

- *Show every option, always, as wrapping chips.* Simplest, but 26 chips is five or six rows above the list on every visit, when most visits filter by nothing.
- *A bottom sheet or modal.* The most iOS-like, but the picker is itself presented over the editor, so it would be a sheet over a sheet, and a modal hides the list, so you can't watch it narrow as you tap.
- *A single "Filters" button with both groups in one panel.* One fewer button, but the panel is as tall as option one, and the button can only summarize both filters as a count.

**One panel open at a time.** Two open panels push the list most of the way off the screen. Opening one closes the other, and tapping the open one's button, or "Done", closes it.

**Summaries say names, not just counts.** "Chest, Lats" tells you what the list is showing; "2 selected" makes you open the panel to find out. Past two names it becomes "Chest +2" to fit a half-width button.

**Clear per panel.** Undoing four taps one by one is the kind of effort the roadmap says to avoid. Clear only appears when that filter has a selection, so it never does nothing.

**Option order.** Muscle groups follow `MUSCLE_GROUPS`, the order the Set counts chips use, so the same 12 names sit in the same places across the app; any group in the data that isn't in that list goes last, so new data still shows up. Equipment has no such list, and with all of it visible at once alphabetical is the easiest to scan. The old order came from the muscle-count sort of the exercises, which meant nothing to a reader; it was only kept fixed so the two screens matched, and both orders here are fixed too.

**The single-group toggle stays where it was relative to the filters**: under the buttons (and under an open panel), shown only while exactly one muscle group is selected.

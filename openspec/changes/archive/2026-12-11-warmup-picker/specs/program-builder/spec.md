## MODIFIED Requirements

### Requirement: Weekly Plan editor

`/program/edit` SHALL load the stored program, if any, into an in-memory pool of exercise targets and an in-memory warmup selection; with nothing stored it SHALL start with an empty pool and no warmups selected. The editor SHALL show exactly one of five views at a time:

- **Pool** (the initial view): an "Add exercise" action, the list of programmed exercises (or "No exercises in your program yet." when empty), the Warmup section (see "Warmup routine selection"), and the Save action.
- **Picker**: the exercise picker.
- **Add form**: the weekly target form for a newly picked exercise.
- **Edit form**: the weekly target form for an exercise already in the pool.
- **Warmups**: the warmup page (see "Warmup routine selection").

The muscle-group tier summary view SHALL stay visible at the top of the editor in every view except the warmup page, since warmups don't count toward tiers.

Nothing SHALL be written to storage until Save. Leaving the editor without saving discards all changes.

Tapping the tier summary in any view that shows it SHALL open the muscle group drill-in (see `muscle-group-tiers`) for the program as it stands in the editor: the whole in-memory pool, with an entry that is being edited at its last confirmed value, and without the weekly sets typed into an open add or edit form, which are not confirmed yet. The drill-in opens over the editor, so closing it SHALL return to the same view with everything in progress unchanged, including values typed into an open form.

#### Scenario: Editing an existing program

- **WHEN** the editor opens with a stored program
- **THEN** the pool lists that program's exercises with their targets, the Warmup section lists the stored warmups, and the tier summary reflects the pool

#### Scenario: New program

- **WHEN** the editor opens with nothing stored
- **THEN** the pool is empty and every muscle group's bar is at tier 1 with no fill

#### Scenario: Checking the program while adding an exercise

- **WHEN** the pool is empty, the add form for Bench Press is open with `4` typed into weekly sets, and the user taps the tier summary
- **THEN** the drill-in's `chest` row reads "Nothing in your program works this yet.", and after Done the add form is still open with `4` in weekly sets and its preview still on the bars

#### Scenario: Checking the program while editing an exercise

- **WHEN** the edit form is open for Bench Press, stored at 6 weekly sets, the user changes weekly sets to `2`, and taps the tier summary
- **THEN** the drill-in's `chest` row lists "Bench Press · 6 sets/wk"

#### Scenario: Checking the program from the picker

- **WHEN** the picker is open and the user taps the tier summary, then Done
- **THEN** the drill-in opened, and after Done the picker is still shown

### Requirement: Editor scrolling and closing the keyboard

Below the tier summary, which stays pinned at the top, the editor's pool view, add form and edit form SHALL scroll as one page, so that Save at the bottom of a long pool can always be reached and the summary's live overlay stays in view while typing. The picker view SHALL NOT be inside that scrolling page, because its exercise list scrolls on its own.

While a field in the add or edit form has the keyboard open, the keyboard SHALL close when the user taps the Done keyboard toolbar, taps anywhere on the page that isn't a button or field, or drags the page. Closing the keyboard SHALL NOT depend on the toolbar alone. A tap on a button such as Confirm SHALL act on the first tap even while the keyboard is open. The keyboard's height SHALL be added to the scrollable area, so the form's Confirm and Cancel can be scrolled into view above the keyboard.

#### Scenario: Long program

- **WHEN** the pool and the chosen warmups are taller than the screen
- **THEN** the user can scroll down to Save

#### Scenario: Tapping outside the fields

- **WHEN** the keyboard is open for Weekly sets and the user taps the form's background
- **THEN** the keyboard closes

#### Scenario: Dragging the page

- **WHEN** the keyboard is open and the user drags the page
- **THEN** the keyboard closes

#### Scenario: Confirming with the keyboard open

- **WHEN** the keyboard is open and the user taps Confirm
- **THEN** the target is confirmed on that first tap

#### Scenario: Picker

- **WHEN** the picker is open
- **THEN** its exercise list scrolls on its own and is not inside the editor's scrolling page

### Requirement: Warmup routine selection

Warmups are chosen on their own page, kept apart from the program's exercises so it's clear which warmups are in the program.

The pool view SHALL include a "Warmup" section, below the programmed exercises, that lists only the chosen warmups by name in warmup-menu order, or reads "No warmup chosen yet." when none are chosen. The section SHALL end with an action that opens the warmup page, labeled "Choose warmups" when none are chosen and "Change warmups" otherwise. The pool view SHALL NOT show warmups that aren't chosen.

The warmup page SHALL be titled "Choose warmups" and list every warmup exercise from the warmup menu, each showing its name and its fixed instructions with an on/off toggle that starts at the current selection. The user may select any number of them. The program has a single warmup routine. Warmup exercises SHALL have no sets, reps, weight, or rest entry; their instructions are static copy. A "Done" action SHALL return to the pool view. The page SHALL scroll when it is taller than the screen.

Opening the warmup page, changing warmups and returning SHALL leave the pool, and any changes to it not yet saved, as they were. Warmup changes, like pool changes, are kept in memory until Save.

#### Scenario: Selecting warmups

- **WHEN** the user opens the warmup page and turns on "Cat-Cow" and "Arm Circles"
- **THEN** the in-memory warmup selection is `cat_cow` and `arm_circles`

#### Scenario: Deselecting a warmup

- **WHEN** the user turns a selected warmup back off
- **THEN** it is removed from the selection

#### Scenario: Stored selection restored

- **WHEN** the editor opens with a stored program whose warmups include `hip_circles`
- **THEN** the Warmup section lists "Hip Circles / Leg Swings", its action reads "Change warmups", and on the warmup page, which scrolls on its own without the muscle group bars, the "Hip Circles / Leg Swings" toggle is on

#### Scenario: No warmups chosen

- **WHEN** the editor opens with no warmups chosen
- **THEN** the Warmup section reads "No warmup chosen yet.", its action reads "Choose warmups", and no warmup toggle is shown in the pool view

#### Scenario: Chosen warmups in menu order

- **WHEN** the user turns on "Cat-Cow" and then "Arm Circles" and taps Done
- **THEN** the Warmup section lists "Arm Circles" before "Cat-Cow"

#### Scenario: Unsaved exercises kept

- **WHEN** the user adds Bench Press to the pool, then opens the warmup page, turns on "Cat-Cow", and taps Done
- **THEN** Bench Press is still in the pool, "Cat-Cow" is listed in the Warmup section, and Save stores both

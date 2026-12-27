## ADDED Requirements

### Requirement: Editor scrolling and closing the keyboard

Below the tier summary, which stays pinned at the top, the editor's pool view, add form and edit form SHALL scroll as one page, so that Save at the bottom of a long pool can always be reached and the summary's live overlay stays in view while typing. The picker view SHALL NOT be inside that scrolling page, because its exercise list scrolls on its own.

While a field in the add or edit form has the keyboard open, the keyboard SHALL close when the user taps the Done keyboard toolbar, taps anywhere on the page that isn't a button or field, or drags the page. Closing the keyboard SHALL NOT depend on the toolbar alone. A tap on a button such as Confirm SHALL act on the first tap even while the keyboard is open. The keyboard's height SHALL be added to the scrollable area, so the form's Confirm and Cancel can be scrolled into view above the keyboard.

#### Scenario: Long program

- **WHEN** the pool and warmup list are taller than the screen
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

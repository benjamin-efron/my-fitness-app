## Context

My Gym lists 12 kinds of equipment to tick, named from the raw ids in `data/exercises.json`. The database has no descriptions, and the roadmap asks for a short one per piece, opened with a question mark or a long press, with pictures later.

## Goals / Non-Goals

**Goals:** say what each piece of equipment is, in a sentence or two, without leaving the screen or getting in the way of ticking.

**Non-Goals:** pictures, descriptions anywhere but My Gym, and exercise descriptions. Those are separate Later ideas.

## Decisions

### Both a "?" button and a long press

The roadmap offers either. The "?" button is the one people can see and VoiceOver can reach, so it's the main way. The long press is added on the row as a shortcut for anyone who tries it, since a long press does nothing else there. A long press never ticks the row, because React Native fires either the press or the long press, not both.

### Shown inline under the row, not in a popup

The description opens under its row inside the same card. A popup or sheet would cover the list and need closing before the next tick, and react-native-web can't show an `Alert`, so it would also be missing from the PR screenshots. Inline text keeps the row's checkbox in view and shows up in the screenshots.

### Each row opens on its own

Rows don't close each other, so two pieces can be read side by side, such as barbell and smith machine. The open set lives in screen state only, like the other transient filters, so each visit starts closed and nothing new is saved.

### The "?" sits after the checkbox, outside it

The checkbox stays one tap target covering the name and box, as before, and the "?" is a separate button to its right. Nesting a button inside the checkbox would make one interactive element hold another, which screen readers handle badly. Putting it at the far right also keeps it away from the name, where most taps to tick land.

### Descriptions written by hand, for every id in the database

There's no source in the data, and 14 short descriptions are quicker to write and check than to fetch. Bodyweight and no equipment get one too, though My Gym doesn't show them as rows, so any later screen can use them. A test checks every equipment id in the database has a description, so new data can't leave a row without one by accident. If one is ever missing, the row just has no "?".

The machine description says that ticking it assumes the usual range of machines, because the data tags 223 different machines with one id.

### A shared `InfoButton`

The "?" is its own component, taking a name, whether it's open and what to do on press, while the screen places the text. Exercise descriptions, the next Later idea after this one, can reuse it on exercise cards once they have a source.

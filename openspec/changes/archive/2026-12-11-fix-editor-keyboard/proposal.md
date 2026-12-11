## Why

Issue #5: on an iPhone, after typing a number into the program builder's weekly target form, there was no way to close the keyboard. The form has a Done toolbar above the keyboard, but on Ben's phone nothing closed it. The number pads have no return key, so the toolbar was the only way out, and the keyboard covered Confirm.

While looking at it: the editor's pool view doesn't scroll at all, so a program with several exercises plus the warmup list pushes Save below the bottom of the screen.

## What Changes

- The editor's pool view and both weekly target forms sit in a scroll view below the tier summary, which stays pinned at the top.
- Besides the Done toolbar, a tap outside the fields closes the keyboard, and so does dragging the page.
- The keyboard's height is added to the scrollable area, so Confirm can be scrolled into view above it.
- The picker is unchanged: its exercise list already scrolls on its own.

## Capabilities

### Modified Capabilities

- `program-builder`: how the editor scrolls and how the keyboard is closed.

## Impact

`src/app/program/edit.tsx` and its tests. No storage change and no new packages.

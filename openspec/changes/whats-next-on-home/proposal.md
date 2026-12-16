## Why

The home screen is only a list of links. The roadmap asks for it to show what's next, such as "Day 2 is next", so the next workout is visible without opening anything.

## What Changes

- A card at the top of the home screen says what's next and opens the workout tracker when tapped:
  - "Day 2 in progress" while a workout is unfinished.
  - Otherwise "Day N is next": the first of this week's days with exercises that no workout this week has done yet, with its exercises and sets. The days are this week's light or big week when one is in use, as the workout tracker offers them.
  - "This week's days are done" once every day with exercises has been done this week.
  - When there's no program, or it isn't split into days, the card says so and leads to where that's fixed.
- The card is read again whenever home comes back into view, so finishing a workout updates it.
- The links below it stay as they are.

## Capabilities

### New Capabilities

- `home-screen`: what the home screen shows, starting with what's next.

## Impact

`src/app/index.tsx`, a new `src/data/whatsNext.ts`, their tests, and home screenshots. Nothing saved changes. No new packages.

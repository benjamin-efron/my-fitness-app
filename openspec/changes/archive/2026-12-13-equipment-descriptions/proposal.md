## Why

The roadmap's Later list has "On My Gym, a way to see what each piece of equipment is, such as a question mark to tap or a long press that shows a short description. A picture of each piece later, but not yet." Some of the equipment names on My Gym, such as landmine, suspension or plate, don't say clearly what they mean, so it's hard to know what to tick.

## What Changes

- Each equipment row on `/gym` gets a small "?" button beside its checkbox. Tapping it shows a one or two sentence description under the row, and tapping again hides it.
- A long press on a row does the same, without ticking it.
- Descriptions for all 14 kinds of equipment in the exercise database, written by hand in `src/data/equipmentDescriptions.ts`.
- The "?" button is a shared component, `InfoButton`, so exercise descriptions (another Later idea) can open the same way.

## Capabilities

### Modified Capabilities

- `my-gym`: a new requirement for equipment descriptions.

## Impact

Adds `src/data/equipmentDescriptions.ts` and `src/components/InfoButton.tsx`, with tests, and changes the rows on `src/app/gym/index.tsx`. Nothing saved changes. Adds one My Gym screen to `e2e/`. No new packages.

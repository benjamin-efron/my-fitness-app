## Why

The roadmap's first item, Warmup picker. In the Weekly Plan editor every warmup toggle sits right under the program's exercises, so it's hard to tell whether a warmup is in the program or not.

## What Changes

- The pool view shows a "Warmup" section that lists only the chosen warmups, in menu order, or "No warmup chosen yet.", with a "Choose warmups" or "Change warmups" button.
- That button opens a warmup page with all six toggles and a Done button that goes back to the pool. The page leaves out the muscle group bars, since warmups don't count toward them.
- Choosing warmups keeps every unsaved change to the program's exercises, and Save stores both as before.
- `WarmupSelector` is now controlled by the editor, which removes the remount workaround that seeded it after the program loaded.

## Capabilities

### Modified Capabilities

- `program-builder`: Weekly Plan editor (a fifth view), Editor scrolling (wording), Warmup routine selection (its own page).

## Impact

Changes to `src/app/program/edit.tsx` and `src/components/WarmupSelector.tsx`, with their tests, and one new screenshot (`program-warmups`). No storage change and no new packages.

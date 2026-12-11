## Why

The roadmap's next feature, Calibration coverage. Before there's a program, nothing shows what the calibrated exercises cover, so it's hard to plan a first program or to know which exercise to calibrate next.

## What Changes

- A compact card at the top of the calibration list says how many of the 12 muscle groups are covered by a calibrated exercise and names the missing ones ("7 of 12 muscle groups covered", "Missing: Calves, Core, Forearms, Biceps, Quads").
- Tapping it slides up a sheet, like the muscle group drill-in, listing every muscle group with the missing ones first, each with the calibrated exercises that work it directly and those that work it indirectly, or "No calibrated exercise works this yet."
- Each group in the sheet has a "Show exercises" button that closes the sheet and filters the list to that group, so the next exercise to calibrate is easy to find.
- A group counts as covered when a calibrated exercise works it directly. Calibration has no weekly sets, so this shows coverage, not tiers.

## Capabilities

### Modified Capabilities

- `muscle-group-tiers`: adds the coverage rows, the coverage summary and the coverage sheet to the module.
- `exercise-calibration`: the calibration list shows the coverage summary and filters to a group picked in the sheet.

## Impact

Adds `coverage.ts`, `CoverageSheet.tsx` and `CalibrationCoverage.tsx` to `src/muscleGroupTiers/`, exported through its `index.ts`, and uses `CalibrationCoverage` in `src/app/calibrate/index.tsx`. Adds two screens and a sample with more calibrations to `e2e/`. Nothing saved changes. No new packages.

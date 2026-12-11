# SimpleFitnessApp

A personal workout tracking app for iOS built with Expo + React Native. Targets iOS only via Expo Go during prototyping. No networking — everything is local.

## Tech Stack

Exact versions are in `package.json`.

- **Expo** with Expo Router (file-based routing, `src/app/` directory)
- **React Native** and **React**
- **TypeScript**
- **AsyncStorage** for all persistence (JSON blobs)
- **react-native-reanimated** and **react-native-gesture-handler** already installed

## Running the App

```bash
make start        # start the app for Expo Go: scan the QR code, or press i for the simulator
make check        # check types, lint, tests, specs and the iOS build
make screenshots  # take a picture of each screen, into screenshots/
make update       # move to the newest Expo, then run every check
```

Keep Makefile commands to one word. Anything complex goes in a Python script in `scripts/`, using only the standard library. Don't write Bash scripts.

## Project Structure

```
src/
  app/           # Expo Router pages and layouts (file = route)
  components/    # Shared UI components
  hooks/         # Custom hooks
  constants/     # Theme, colors, etc.
e2e/             # The screens to take pictures of, and sample data for them
scripts/         # Python scripts, run through the Makefile
.archive/        # Old files kept for reference: ignore unless pointed there
data/            # Static JSON data (exercise database lives here)
```

## Research

`spec.md` docs across this repo's features cite formulas/rationale from a `research/` directory that lives one level above this project's root (i.e. `../research/` relative to here, a sibling of `my-fitness-app/`, not inside this repo). Check citations there when a spec references a `research/NN-*.md` source.

## Data & Storage

- **Exercise database**: static JSON file at `data/exercises.json`. Read-only reference data — not persisted via AsyncStorage.
- **All app state** (calibration results, program, workout history) is stored via AsyncStorage as JSON blobs.
- No backend, no networking, no auth.

Install AsyncStorage when needed:
```bash
npx expo install @react-native-async-storage/async-storage
```

## How Development Works

Before planning, building or fixing anything, read `.claude/skills/development/SKILL.md`.

- `openspec/roadmap.md`: what we want the app to become
- `openspec/specs/`: what the app does today

## Development Approach

- **Vibe-coded prototyping phase** — prioritize shipping working UI over perfect architecture
- iOS only — do not add Android-specific code or workarounds
- Use Expo Go for development; no native build needed yet
- Avoid over-abstracting — keep data flow simple and co-located until patterns emerge naturally
- Use `src/constants/theme.ts` for colors and typography — currently a minimal placeholder stub, not a finished design system; see the file's header comment

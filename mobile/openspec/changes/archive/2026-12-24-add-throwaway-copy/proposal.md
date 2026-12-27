# Proposal

## Why

An agent planning a change often has to change code to confirm a bug or try an approach. Most already copy the project by hand to do it, though their instructions don't say they can. A half-made fix left in the real project means the builder can't see its new test fail first.

## What Changes

- `make copy` makes a throwaway copy of the project outside it, in about a second, and prints where it is and how to use it. The copy includes work that isn't committed.
- The script behind it also runs test files in a copy, stopping them if they hang, and deletes a copy.
- Making a copy deletes ones made more than a day ago, so a forgotten one doesn't stay.
- The planner's instructions let it change code in a copy, and only there. `CLAUDE.md` lists the command, so every other agent sees it too.

## Capabilities

### New Capabilities

None. This is tooling, which doesn't have specs, so the change sets `skip_specs`.

### Modified Capabilities

None. No code in `src/` or `data/` changes.

## Impact

- New: `scripts/project_copy.py`, using only the standard library.
- Changed: `Makefile`, the command table in `CLAUDE.md`, and the Limits section of `.claude/agents/spec-writer.md`.
- No new packages.

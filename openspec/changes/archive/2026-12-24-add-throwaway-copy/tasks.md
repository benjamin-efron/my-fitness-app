# Tasks

The repo has no tests for its Python scripts, so try this one by hand and report what you tried. Do the risky tries on a clone of the project in a temporary folder, with a small made-up `node_modules` where packages could be deleted.

## 1. The script

- [x] 1.1 Write making a copy in `scripts/project_copy.py`, and add `make copy` to the `Makefile`, as decisions 1 to 4 in `design.md` say. Verify by comparing a copy with the project:
  - an uncommitted change and a new untracked file are in it, and ignored files aren't
  - a file deleted but not committed is left out, without an error
  - `src/app/calibrate/[id].tsx` is there, and the links in `.claude/skills/` are still links that work
  - two copies made one after the other both exist, and a change in one isn't in the other or the project
  - it works when the temporary folder is reached through a symlink (set `TMPDIR` to one)
  - running it from inside a copy stops with a clear message
  - it works in a Git worktree whose `node_modules` is a link, and the copy's `node_modules` links to the real folder
  - the first line `make copy` prints is the copy's path and nothing else, since make normally prints the command it runs first
  - with a space in the temporary folder's path, the printed `test` and `delete` commands work when pasted as they are, from a folder outside the project (once 1.2 and 1.3 are written)
- [x] 1.2 Write deleting, as decisions 4 and 5 say. Verify:
  - deleting a copy leaves every file in the `node_modules` it links to
  - it refuses the project, a folder with no marker, a folder with the script's prefix but no marker, and a folder whose marker names another folder, and all of them are still there afterwards
  - making a copy deletes one whose marker is two days old, and keeps a new one and an old folder with the prefix but no marker
  - an old folder with the prefix whose marker can't be read is kept, and doesn't stop a new copy being made. Make the marker a folder to try it, since root can read any file
- [x] 1.3 Write running tests, as decision 6 says. Verify:
  - `src/app/calibrate/[id].test.tsx` runs and passes, and a failing test gives a failing exit code
  - breaking a file in the copy's `src/` makes its test fail there, while the same test still passes in the project
  - `-t "name"` after the files reaches Jest, and runs only the test with that name
  - several files that loop forever are stopped at the limit, with a message, and no Jest process or worker is left. Lower the limit while trying it
  - the same when the script gets SIGTERM, and on Ctrl+C
  - it refuses a folder that isn't a copy, and explains itself when given no file
- [x] 1.4 With a made-up project whose `node_modules` can be lost, verify that `npm ci` and `make test` in its copy both fail and delete nothing, including after `package.json` changes in the copy.

## 2. The docs

- [x] 2.1 Add the row to `CLAUDE.md` and the lines to `.claude/agents/spec-writer.md`, as decision 7 says. Verify by following only those lines and what `make copy` prints to make a copy, run a test in it and delete it.

## 3. Check the whole project

- [x] 3.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 3.2 Run `make check` and see it pass. Verify that `git status` shows only the files this change is meant to touch, that `node_modules` still has as many packages as before, and that no copies from trying things are left.

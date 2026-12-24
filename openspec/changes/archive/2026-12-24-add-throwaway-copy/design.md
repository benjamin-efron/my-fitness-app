# Design

## Context

The roadmap item has the request and a strategy. While planning, a rough version of the script was tried on Linux against a clone of the project, with Python 3.13, Node 22 and npm 10.9. "Tried" below means that. Nothing was tried on macOS, which is what the user has.

The copy's `node_modules` is a link to the real one, so anything that writes through it changes the real packages.

## Goals / Non-Goals

**Goals:**
- It can't damage the project or its installed packages, and never deletes anything it didn't make.
- An agent can use it from what `make copy` prints, without reading instructions anywhere else.

**Non-Goals:**
- Git in the copy, so `make coverage` doesn't work there.
- Protecting the real packages from someone editing files inside the copy's `node_modules`. The output says not to.
- A test framework for the Python scripts. This one is tried by hand.

## Decisions

### 1. One script, with one make command

`make copy` runs `scripts/project_copy.py` with no arguments, which makes a copy. The script has two other modes, run directly as `scripts/coverage.py`'s are:

    python3 scripts/project_copy.py                      Make a copy
    python3 scripts/project_copy.py test COPY FILE...    Run test files in it
    python3 scripts/project_copy.py delete COPY          Delete it

`make copy` prints the copy's path alone on the first line. Below it come the `test` and `delete` commands, ready to paste, with the full paths of the script and the copy (use `shlex.quote`), the time limit, and that `node_modules` is the project's own and mustn't be changed. That's what keeps the docs thin.

The `test` command it prints names a real test file as an example, so it works when pasted. It also says that make commands don't work in a copy, because the error make gives there doesn't explain why.

If packages are out of date, `make copy` runs `npm ci` first like the other commands, so its output comes before the path. Run directly without packages installed, the script stops and says to use `make copy`.

**Don't call the script `copy.py`.** Python looks in a script's own folder first, so it would replace the standard library's `copy` for every script in `scripts/`.

Ruled out: a make command for each mode. Paths with `[id]` in them are awkward to pass through make, and it would need more rows in `CLAUDE.md`.

### 2. What gets copied

Everything `git ls-files -z --cached --others --exclude-standard` lists, run in the project:

- `-z`, split on the null character. Without it Git quotes unusual names.
- Put the names in a `set`, because Git lists a file several times during a merge conflict.
- Copy a name only if it's a file or a symlink. That skips deleted files, and folders that are their own Git repository.
- Skip a name whose folder is a symlink in the project. When a folder is replaced with a link, Git still lists its old files, and copying them would write through the link.
- Copy symlinks as symlinks (`shutil.copy2(..., follow_symlinks=False)`). Most of `.claude/skills/` is relative links to `.agents/skills/`, which work in the copy.
- Leave out `package-lock.json` (decision 3), the marker (decision 4), and `node_modules`. Git's ignore rule only matches a folder, so it would list `node_modules` in a worktree where that's a link.

Then link `node_modules` to the project's, resolved first in case that's a link too. Make the folder with `tempfile.mkdtemp`, and resolve the temporary folder before that, because on macOS it's reached through a symlink and Jest compares real paths.

### 3. No `package-lock.json` in the copy, so `npm ci` can't delete the real packages

Tried with a tiny made-up project whose `node_modules` was a link: `npm ci` emptied the real folder. `make` runs that same command in a copy once `package.json` changes there. Without a lock file:

- `npm ci` stops before deleting anything.
- `make test`, and every other make command that needs packages, stops with "No rule to make target 'package-lock.json'".
- `npm install`, `uninstall` and `prune` were safe without `--force`: npm removed the link itself and gave the copy its own folder. So a new package can even be tried there.

Two things still reach the real packages, so the output says not to do either. `npm install <package> --force` installs into them through the link. Adding a `package-lock.json` to the copy means `npm ci`, or a make command that runs it, empties them.

Jest, types, lint, the iOS export and `openspec validate` all worked in the copy without the lock file, and changed nothing in the real `node_modules`.

Ruled out:
- Only telling agents not to install. One mistake would delete the user's packages.
- `dry-run=true` in an `.npmrc`. It stopped the deletion, but `make` would carry on and touch a file in the real packages, and npm says it removed things when it didn't.
- Leaving out the `Makefile`. `npm ci` would still work, and an agent may want to change the `Makefile`.

### 4. A marker proves a folder is one of these copies

Right after making the folder, write a file in it called `.throwaway-copy` containing the folder's own resolved path. A folder is a copy only if that file exists and names that same folder. `test` and `delete` resolve the path they're given and refuse anything else. Making a copy also refuses to run from inside a copy, with a clear message. Only running the script directly shows it, because `make copy` stops there earlier (decision 3).

Checking the path inside, not just that the marker exists, matters when files are copied around: a marker copied into the real project doesn't make the project deletable. If the marker can't be read, it isn't a copy. In a shared temporary folder, another user's copy raises an error that has to be caught.

Ruled out: going by the folder's name alone, since anyone can make a folder with that name.

### 5. Deleting

`shutil.rmtree` on the copy. It removes links without following them.

Before making a copy, delete older ones: folders in the temporary folder whose names start with the script's prefix, that pass the marker check, and whose marker was written more than a day ago. Use a fixed prefix, not one built from the project folder's name. Ignore errors here, since another agent may be deleting the same one, and it mustn't stop the new copy being made. A copy cut off halfway has a marker already, so it gets deleted the same way.

### 6. Running tests

Run `npx jest --runTestsByPath FILE...` in the copy, with at least one file required, and pass on Jest's exit code. Anything after the files goes to Jest too, such as `-t "name"` (tried). `--runTestsByPath` is needed because Jest otherwise reads `[id]` as a pattern and finds nothing.

Stop it after 90 seconds, and say so. An agent's own commands are usually stopped after 120, and the whole suite took 28 in a copy.

Start Jest with `start_new_session=True`, so it and its workers form a group. In a `finally`, always stop the group with `os.killpg` and SIGKILL, then `wait()` for it. Tried with three files that each loop forever: three workers were running, and none were left. Two details:

- Ignore `ProcessLookupError` from `killpg`, which means everything already exited, and `PermissionError`, which macOS gives when only finished processes are left.
- Turn SIGTERM and SIGHUP into `sys.exit`, so the `finally` runs when an agent's command is cancelled or the terminal is closed (tried). Ctrl+C already works, since Python raises an error for it. Nothing can be done about SIGKILL.

Jest's cache stays shared in the temporary folder. A second copy reuses it, which took the same test file from 7 seconds to 2.

### 7. The docs

- `CLAUDE.md`: one row for `make copy`: it makes a throwaway copy of the project, and says how to run tests in it and delete it. Use it to try a code change without touching the project.
- `spec-writer.md`: in Limits, say that it can change any code in a copy from `make copy`, never in the project, and that `design.md` should have what it learned rather than the code it wrote. One or two sentences, with nothing about how to use the command.
- No other agent's file. They all read `CLAUDE.md`, so a line there would repeat the row.

## Where to look

A starting point. Look further before building.

- `scripts/coverage.py`: the closest script to follow, with several modes, a docstring that doubles as the help, and make running only one mode.
- `Makefile`: `copy` needs the `node_modules/.package-lock.json` prerequisite the others have, an entry in `.PHONY`, and a one-line comment.
- `CLAUDE.md`: the command table.
- `.claude/agents/spec-writer.md`: the Limits section.
- `package.json`: its `jest` settings work in a copy as they are, so it shouldn't change.
- `openspec/roadmap.md`: has the full request. Don't change it.

## Risks / Trade-offs

- [macOS ships Python 3.9 as `python3`] → Avoid newer features, such as `match`, `X | None` in annotations, and `process_group=` in `subprocess`.
- [macOS couldn't be tried] → Everything used is in Python's standard library on both. Say in the build summary that the temporary folder, stopping Jest and `npm` were only tried on Linux.
- [Python or a tool follows the link and writes to the real packages] → Tasks compare the real `node_modules` before and after. Try anything that installs packages on a made-up project, never on this one.

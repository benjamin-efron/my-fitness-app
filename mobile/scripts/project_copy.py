"""Make a throwaway copy of the whole repo, to try code changes without touching the real one.

    python3 scripts/project_copy.py                      Make a copy. `make copy` runs this.
    python3 scripts/project_copy.py test COPY FILE...    Run the app's test files in a copy, by their path in mobile/.
                                                         Anything after them goes to Jest.
    python3 scripts/project_copy.py delete COPY          Delete a copy.

A copy has everything Git would, including work that isn't committed. Its node_modules is a
link to the project's, so making one is quick. Making a copy deletes any over a day old.
"""

import os
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

SCRIPT = Path(__file__).resolve()
ROOT = SCRIPT.parent.parent.parent  # The whole repo, because packages are installed at its top.

PREFIX = "throwaway-copy-"
# A file in each copy, holding the copy's own path. It proves that the folder is a copy, so
# nothing else is ever deleted, even if this file ends up somewhere else.
MARKER = ".throwaway-copy"

# With package-lock.json in the copy, `npm ci` would empty the project's own node_modules
# through the link, and make runs `npm ci` by itself when package.json changes.
LEFT_OUT = {"package-lock.json", MARKER}

DAY = 24 * 60 * 60
TIME_LIMIT = 90  # seconds. An agent's own commands are usually stopped after 120.


def is_copy(folder):
    try:
        return (folder / MARKER).read_bytes() == os.fsencode(folder)
    except OSError:
        return False


def find_copy(path):
    folder = Path(path).resolve()
    if not is_copy(folder):
        sys.exit(f"{folder} isn't a copy made by this script, so nothing was done.")
    return folder


def files_to_copy():
    """The project's files, by path: what Git has, and new files it doesn't ignore."""
    command = ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"]
    listed = subprocess.run(command, cwd=ROOT, check=True, stdout=subprocess.PIPE).stdout
    # A set, because Git lists a file several times during a merge conflict.
    for name in {os.fsdecode(name) for name in listed.split(b"\0") if name}:
        path = Path(name)
        if name in LEFT_OUT or "node_modules" in path.parts:
            continue
        # When a folder was replaced with a link, Git still lists the files it had. Copying
        # them would write through the link.
        if any((ROOT / parent).is_symlink() for parent in path.parents):
            continue
        # Skips deleted files, and folders that are their own Git repository.
        if (ROOT / path).is_symlink() or (ROOT / path).is_file():
            yield path


def delete_old_copies(temporary):
    for folder in temporary.glob(f"{PREFIX}*"):
        try:
            if is_copy(folder) and time.time() - (folder / MARKER).stat().st_mtime > DAY:
                shutil.rmtree(folder)
        except OSError:
            pass  # Another agent may be deleting it too.


def make():
    if is_copy(ROOT):
        sys.exit("This is already a throwaway copy. Make another from the project itself.")
    packages = (ROOT / "node_modules").resolve()
    if not packages.is_dir():
        sys.exit("The project's packages aren't installed. Run `make copy`, which installs them first.")

    # On macOS the temporary folder is reached through a link, and Jest compares real paths.
    temporary = Path(tempfile.gettempdir()).resolve()
    delete_old_copies(temporary)
    copy = Path(tempfile.mkdtemp(prefix=PREFIX, dir=temporary))
    (copy / MARKER).write_bytes(os.fsencode(copy))
    for path in files_to_copy():
        (copy / path).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / path, copy / path, follow_symlinks=False)
    (copy / "node_modules").symlink_to(packages)
    # npm puts a package in here instead when mobile/ needs a different version of it.
    if (ROOT / "mobile/node_modules").is_dir():
        (copy / "mobile/node_modules").symlink_to((ROOT / "mobile/node_modules").resolve())

    script = f"python3 {shlex.quote(str(SCRIPT))}"
    folder = shlex.quote(str(copy))
    print(f"""{copy}

That's a throwaway copy of the project. Change any code in it.

Run the app's test files in it, by their path in mobile/, such as this one. They're stopped after {TIME_LIMIT} seconds:
    {script} test {folder} src/app/index.test.tsx

For the backend's, run `npx vitest run <file>` in the copy's backend/ folder instead.

Delete it when you're done:
    {script} delete {folder}

Its node_modules is the project's own, so don't change anything in there. Don't add a
package-lock.json or use npm's --force either, because both can change or delete the
project's packages. Without that file or Git, make commands don't work in it, but npx does.""")


def test(path, *arguments):
    copy = find_copy(path)
    if not arguments or arguments[0].startswith("-"):
        sys.exit("Name the test files to run, by their path in the copy's mobile/ folder, before any options for Jest.")

    # Without this, being cancelled or closing the terminal would skip the `finally` below.
    for stop in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(stop, lambda number, _: sys.exit(128 + number))
    # Without --runTestsByPath, Jest reads the brackets in a path like [id] as a pattern.
    # Its own session puts Jest and its workers in one group, so they can be stopped together.
    jest = subprocess.Popen(
        ["npx", "jest", "--runTestsByPath", *arguments],
        cwd=copy / "mobile",
        stdin=subprocess.DEVNULL,
        start_new_session=True,
    )
    try:
        code = jest.wait(timeout=TIME_LIMIT)
    except subprocess.TimeoutExpired:
        sys.exit(f"\nThe tests were still running after {TIME_LIMIT} seconds, so they were stopped.")
    except KeyboardInterrupt:
        sys.exit(128 + signal.SIGINT)
    finally:
        try:
            os.killpg(jest.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass  # They've all finished. macOS gives the second error for that.
        jest.wait()
    sys.exit(code)


def delete(path):
    copy = find_copy(path)
    shutil.rmtree(copy)
    print(f"Deleted {copy}")


if __name__ == "__main__":
    mode, arguments = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ("", [])
    if not mode:
        make()
    elif mode == "test" and arguments:
        test(*arguments)
    elif mode == "delete" and len(arguments) == 1:
        delete(*arguments)
    else:
        sys.exit(__doc__)

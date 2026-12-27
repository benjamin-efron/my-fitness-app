"""Check that everything still works. `make check` runs it.

    python3 scripts/check.py          Check the whole repo
    python3 scripts/check.py mobile   Only the checks for one project
"""

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MOBILE = ROOT / "mobile"

# Each check's folder and command.
CHECKS = {
    # Lists the app's screens for the next check, so a link to a missing screen fails it.
    # Git ignores that list, so without this it's out of date, or missing on GitHub.
    "Screen list": (MOBILE, "npx expo customize tsconfig.json"),
    "Types": (MOBILE, "npx tsc --noEmit"),
    "Lint": (MOBILE, "npm run lint"),
    "Tests": (MOBILE, "npm test -- --silent"),
    "Specs": (MOBILE, "npx openspec validate --all --strict"),
    "Maps": (ROOT, "make check-map"),
    "iOS build": (MOBILE, "npx expo export --platform ios --output-dir dist"),
}


def run(command, folder=ROOT):
    """Run a command quietly and return its result."""
    return subprocess.run(
        command.split(),
        cwd=folder,
        env={**os.environ, "CI": "1", "NO_COLOR": "1"},  # CI keeps Expo from asking questions
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )


def last_lines(result, count=40):
    lines = (result.stdout + result.stderr).strip().splitlines()
    return "\n".join(f"    {line}" for line in lines[-count:])


def run_checks(checks=CHECKS):
    """Run every check, and return the names of the ones that failed."""
    failed = []
    for name, (folder, command) in checks.items():
        result = run(command, folder)
        passed = result.returncode == 0
        print(f"  {'✓' if passed else '✗'} {name}", flush=True)
        if not passed:
            failed.append(name)
            if folder != ROOT:
                command = f"(cd {folder.relative_to(ROOT)} && {command})"
            print(f"\n{last_lines(result)}\n\n    See it all: {command}\n", flush=True)
    return failed


if __name__ == "__main__":
    checks = CHECKS
    if len(sys.argv) > 1:
        checks = {name: check for name, check in CHECKS.items() if check[0] == ROOT / sys.argv[1]}
        if not checks:
            sys.exit(f"There are no checks for {sys.argv[1]}.")
    failed = run_checks(checks)
    if failed:
        sys.exit(f"\nThese need fixing: {', '.join(failed)}.")
    print("\nEverything works.")

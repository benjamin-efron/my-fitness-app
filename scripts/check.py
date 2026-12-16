"""Check that the app still works. Run it with `make check`."""

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

CHECKS = {
    # Lists the app's screens for the next check, so a link to a missing screen fails it.
    # Git ignores that list, so without this it's out of date, or missing on GitHub.
    "Screen list": "npx expo customize tsconfig.json",
    "Types": "npx tsc --noEmit",
    "Lint": "npm run lint",
    "Tests": "npm test -- --silent",
    "Specs": "npx -y @fission-ai/openspec@2.4.1 validate --all --strict",
    "Maps": "python3 scripts/maps.py check",
    "iOS build": "npx expo export --platform ios --output-dir dist",
}


def run(command):
    """Run a command quietly and return its result."""
    return subprocess.run(
        command.split(),
        cwd=ROOT,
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
    for name, command in checks.items():
        result = run(command)
        passed = result.returncode == 0
        print(f"  {'✓' if passed else '✗'} {name}", flush=True)
        if not passed:
            failed.append(name)
            print(f"\n{last_lines(result)}\n\n    See it all: {command}\n", flush=True)
    return failed


if __name__ == "__main__":
    failed = run_checks()
    if failed:
        sys.exit(f"\nThese need fixing: {', '.join(failed)}.")
    print("\nEverything works.")

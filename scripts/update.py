"""Move the app to the newest Expo, then check that everything still works.

Run it with `make update`. Only package.json and package-lock.json change, and
nothing is committed.
"""

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACKAGE_JSON = ROOT / "package.json"
PACKAGE_FILES = ["package.json", "package-lock.json"]

CHECKS = {
    "Types": "npx tsc --noEmit",
    "Lint": "npm run lint",
    "Tests": "npm test -- --silent",
    "Expo setup": "npx -y expo-doctor",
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


def must_run(command):
    """Run a command and return what it printed. Stop if it fails."""
    result = run(command)
    if result.returncode != 0:
        stop(f"`{command}` failed:\n\n{last_lines(result)}")
    return result.stdout


def last_lines(result, count=10):
    lines = (result.stdout + result.stderr).strip().splitlines()
    return "\n".join(f"    {line}" for line in lines[-count:])


def stop(message):
    sys.exit(f"\n{message}\n\n{undo_help()}")


def undo_help():
    return f"To undo: git restore {' '.join(PACKAGE_FILES)}, then make start"


def out_of_date_packages():
    """Ask Expo which packages don't match the installed version of Expo."""
    # This command "fails" when anything is out of date, so judge it by its output.
    result = run("npx expo install --check --json")
    try:
        return json.loads(result.stdout)["dependencies"]
    except (ValueError, KeyError):
        stop(f"Couldn't read Expo's list of versions:\n\n{last_lines(result)}")


def set_versions(expo_version, packages):
    """Write the new versions into package.json."""
    package_json = json.loads(PACKAGE_JSON.read_text())
    package_json["dependencies"]["expo"] = f"~{expo_version}"
    for package in packages:
        group = package_json[package["packageType"]]
        group[package["packageName"]] = package["expectedVersionOrRange"]

    # Expo doesn't manage the test library, but it has to keep up with Expo.
    newest = must_run("npm view @testing-library/react-native version").strip()
    package_json["devDependencies"]["@testing-library/react-native"] = f"^{newest}"

    PACKAGE_JSON.write_text(json.dumps(package_json, indent=2) + "\n")


def clean_install():
    """Install from nothing. Upgrading in place trips over the old versions."""
    shutil.rmtree(ROOT / "node_modules", ignore_errors=True)
    (ROOT / "package-lock.json").unlink(missing_ok=True)
    must_run("npm install")


def run_checks():
    """Run every check, and return the names of the ones that failed."""
    failed = []
    for name, command in CHECKS.items():
        result = run(command)
        passed = result.returncode == 0
        print(f"  {'✓' if passed else '✗'} {name}", flush=True)
        if not passed:
            failed.append(name)
            print(f"\n{last_lines(result)}\n\n    See it all: {command}\n", flush=True)
    return failed


def main():
    if must_run(f"git status --porcelain -- {' '.join(PACKAGE_FILES)}"):
        sys.exit(f"Commit or undo your changes to {' and '.join(PACKAGE_FILES)} first.")

    expo_version = must_run("npm view expo version").strip()
    print(f"Updating to Expo {expo_version}. This takes a few minutes.", flush=True)

    # Peer conflicts are expected while only Expo is new. The clean install below
    # still catches any that remain.
    must_run(f"npm install expo@{expo_version} --legacy-peer-deps")
    set_versions(expo_version, out_of_date_packages())
    clean_install()

    if not must_run(f"git status --porcelain -- {' '.join(PACKAGE_FILES)}"):
        print("Already up to date.")
        return

    print("Installed. Checking that everything still works:", flush=True)
    failed = run_checks()
    if failed:
        stop(f"Updated, but these need fixing: {', '.join(failed)}.")
    print(f"\nUpdated, and everything works. Try it with make start, then commit.\n{undo_help()}")


if __name__ == "__main__":
    main()

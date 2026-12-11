"""Move the app to the newest Expo, then check that everything still works.

Run it with `make update`. Only package.json and package-lock.json change, and
nothing is committed.
"""

import json
import shutil
import sys

from check import CHECKS, ROOT, last_lines, run, run_checks

PACKAGE_JSON = ROOT / "package.json"
PACKAGE_FILES = ["package.json", "package-lock.json"]

# Only worth running when Expo itself has changed.
UPDATE_CHECKS = {**CHECKS, "Expo setup": "npx -y expo-doctor"}


def must_run(command):
    """Run a command and return what it printed. Stop if it fails."""
    result = run(command)
    if result.returncode != 0:
        stop(f"`{command}` failed:\n\n{last_lines(result)}")
    return result.stdout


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
    failed = run_checks(UPDATE_CHECKS)
    if failed:
        stop(f"Updated, but these need fixing: {', '.join(failed)}.")
    print(f"\nUpdated, and everything works. Try it with make start, then commit.\n{undo_help()}")


if __name__ == "__main__":
    main()

"""Move to the newest Expo and OpenSpec, then check that everything still works.

Run it with `make update`. It changes the app's packages, OpenSpec's skills and the
OpenSpec version this repo asks for, and commits nothing. If everything works, it
also installs that OpenSpec on this computer, since the skills run `openspec`.
"""

import json
import re
import shutil
import sys

from check import CHECKS, ROOT, last_lines, run, run_checks

PACKAGE_JSON = ROOT / "package.json"
OPENSPEC = "@fission-ai/openspec"
# Files that name the OpenSpec version to use.
OPENSPEC_PINS = ["scripts/check.py", ".claude/skills/development/SKILL.md"]
# OpenSpec writes its skills to .agents, and links to them from .claude.
SKILL_FOLDERS = [".agents/skills", ".claude/skills"]
CHANGED = ["package.json", "package-lock.json", *OPENSPEC_PINS, *SKILL_FOLDERS]


def must_run(command):
    """Run a command and return what it printed. Stop if it fails."""
    result = run(command)
    if result.returncode != 0:
        stop(f"`{command}` failed:\n\n{last_lines(result)}")
    return result.stdout


def stop(message):
    sys.exit(f"\n{message}\n\n{undo_help()}")


def undo_help():
    return (
        "To undo, run these, then make start:\n"
        f"    git restore {' '.join(CHANGED)}\n"
        f"    git clean -fd {' '.join(SKILL_FOLDERS)}"
    )


def changes():
    """What's different from the last commit, in the files this changes."""
    return must_run(f"git status --porcelain -- {' '.join(CHANGED)}")


def update_openspec_files(version):
    """Ask for this version of OpenSpec everywhere, and let it rewrite its own skills."""
    for name in OPENSPEC_PINS:
        path = ROOT / name
        text, count = re.subn(rf"{OPENSPEC}@[\w.-]*\w", f"{OPENSPEC}@{version}", path.read_text())
        if count == 0:
            stop(f"{name} doesn't say which OpenSpec to use any more. Fix OPENSPEC_PINS in scripts/update.py.")
        path.write_text(text)
    must_run(f"npx -y {OPENSPEC}@{version} update")


def install_openspec(version):
    """Install this version of OpenSpec on this computer, unless it's already there."""
    if shutil.which("openspec") and run("openspec --version").stdout.strip() == version:
        return False
    result = run(f"npm install -g {OPENSPEC}@{version}")
    if result.returncode != 0:
        sys.exit(f"\nCouldn't install OpenSpec {version} on this computer:\n\n{last_lines(result)}")
    print(f"Installed OpenSpec {version} on this computer.")
    return True


def update_checks(openspec_version):
    """The usual checks with the new OpenSpec, and one only worth running when Expo has changed."""
    checks = {name: re.sub(rf"{OPENSPEC}@\S+", f"{OPENSPEC}@{openspec_version}", command) for name, command in CHECKS.items()}
    return {**checks, "Expo setup": "npx -y expo-doctor"}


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
    if changes():
        sys.exit(f"Commit or undo your changes to these first:\n\n{changes()}")

    expo_version = must_run("npm view expo version").strip()
    openspec_version = must_run(f"npm view {OPENSPEC} version").strip()
    print(f"Updating to Expo {expo_version} and OpenSpec {openspec_version}. This takes a few minutes.", flush=True)

    update_openspec_files(openspec_version)

    # Peer conflicts are expected while only Expo is new. The clean install below
    # still catches any that remain.
    must_run(f"npm install expo@{expo_version} --legacy-peer-deps")
    set_versions(expo_version, out_of_date_packages())
    clean_install()

    if not changes():
        if not install_openspec(openspec_version):
            print("Already up to date.")
        return

    print("Updated. Checking that everything still works:", flush=True)
    failed = run_checks(update_checks(openspec_version))
    if failed:
        stop(f"Updated, but these need fixing: {', '.join(failed)}.")
    install_openspec(openspec_version)
    print(f"\nUpdated, and everything works. Try it with make start, then commit.\n{undo_help()}")


if __name__ == "__main__":
    main()

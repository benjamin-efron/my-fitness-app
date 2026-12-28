"""Move to the newest Expo and OpenSpec, then check that everything still works.

Run it with `make update`. It changes the app's packages and the skills OpenSpec
writes, and commits nothing.
"""

import json
import shutil
import sys

from check import CHECKS, ROOT as MOBILE, last_lines, run, run_checks

# The top of the repo, where packages are installed, and OpenSpec and its skills are shared.
ROOT = MOBILE.parent
ROOT_PACKAGES = ROOT / "package.json"
MOBILE_PACKAGES = MOBILE / "package.json"
OPENSPEC = "@fission-ai/openspec"
# OpenSpec writes its skills to .agents, and links to them from .claude.
SKILL_FOLDERS = [".agents/skills", ".claude/skills"]
CHANGED = ["package.json", "mobile/package.json", "package-lock.json", *SKILL_FOLDERS]

# Only worth running when something has changed.
UPDATE_CHECKS = {
    **CHECKS,
    "Expo setup": "npx -y expo-doctor",
    # The projects share a lockfile, so this moves the backend's packages too.
    "Backend": "make -C ../backend check",
}


def must_run(command):
    """Run a command and return what it printed. Stop if it fails."""
    result = run(command, ROOT)
    if result.returncode != 0:
        stop(f"`{command}` failed:\n\n{last_lines(result)}")
    return result.stdout


def stop(message):
    sys.exit(f"\n{message}\n\n{undo_help()}")


def undo_help():
    return (
        "To undo, run these at the top of the repo, then make start in mobile/:\n"
        f"    git restore {' '.join(CHANGED)}\n"
        f"    git clean -fd {' '.join(SKILL_FOLDERS)}"
    )


def changes():
    """What's different from the last commit, in the files this changes."""
    return must_run(f"git status --porcelain -- {' '.join(CHANGED)}")


def out_of_date_packages():
    """Ask Expo which packages don't match the installed version of Expo."""
    # This command "fails" when anything is out of date, so judge it by its output.
    result = run("npx expo install --check --json")
    try:
        return json.loads(result.stdout)["dependencies"]
    except (ValueError, KeyError):
        stop(f"Couldn't read Expo's list of versions:\n\n{last_lines(result)}")


def set_versions(expo_version, openspec_version, packages):
    """Write the new versions into both package.json files."""
    package_json = json.loads(MOBILE_PACKAGES.read_text())
    package_json["dependencies"]["expo"] = f"~{expo_version}"
    for package in packages:
        group = package_json[package["packageType"]]
        group[package["packageName"]] = package["expectedVersionOrRange"]

    # Expo doesn't manage the test library, but it has to keep up with Expo.
    newest = must_run("npm view @testing-library/react-native version").strip()
    package_json["devDependencies"]["@testing-library/react-native"] = f"^{newest}"

    MOBILE_PACKAGES.write_text(json.dumps(package_json, indent=2) + "\n")

    # An exact version, because OpenSpec's skills are written for it.
    root_json = json.loads(ROOT_PACKAGES.read_text())
    root_json["devDependencies"][OPENSPEC] = openspec_version
    ROOT_PACKAGES.write_text(json.dumps(root_json, indent=2) + "\n")


def update_skills():
    """Let OpenSpec rewrite its own skills.

    It only updates skills in the folder that has openspec/ in it. Ours are at the top, where
    every project shares them, so give it a link to the app's while it runs.
    """
    link = ROOT / "openspec"
    link.symlink_to(MOBILE / "openspec")
    try:
        must_run("npx openspec update")
    finally:
        link.unlink()


def clean_install():
    """Install from nothing. Upgrading in place trips over the old versions."""
    for folder in (ROOT, MOBILE):
        shutil.rmtree(folder / "node_modules", ignore_errors=True)
    (ROOT / "package-lock.json").unlink(missing_ok=True)
    must_run("npm install")


def main():
    if changes():
        sys.exit(f"Commit or undo your changes to these first:\n\n{changes()}")

    expo_version = must_run("npm view expo version").strip()
    openspec_version = must_run(f"npm view {OPENSPEC} version").strip()
    print(f"Updating to Expo {expo_version} and OpenSpec {openspec_version}. This takes a few minutes.", flush=True)

    # Peer conflicts are expected while only Expo is new. The clean install below
    # still catches any that remain.
    must_run(f"npm install expo@{expo_version} --workspace mobile --legacy-peer-deps")
    set_versions(expo_version, openspec_version, out_of_date_packages())
    clean_install()
    update_skills()

    if not changes():
        print("Already up to date.")
        return

    print("Updated. Checking that everything still works:", flush=True)
    failed = run_checks(UPDATE_CHECKS)
    if failed:
        stop(f"Updated, but these need fixing: {', '.join(failed)}.")
    print(f"\nUpdated, and everything works. Try it with make start, then commit.\n{undo_help()}")


if __name__ == "__main__":
    main()

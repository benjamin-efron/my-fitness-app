"""Show the packages that changed since main, and their known security holes. It's information, not a check.

    python3 scripts/audit.py    `make audit` runs this.

It covers every project, and includes work that isn't committed. `npm audit` shows the holes in
every package, including ones that were there before.
"""

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REGISTRY = "https://registry.npmjs.org/"


def run(*command):
    return subprocess.run(command, cwd=ROOT, capture_output=True, text=True)


def git(*args):
    result = run("git", *args)
    if result.returncode:
        sys.exit(f"Git failed, so nothing was checked: git {' '.join(args)}\n{result.stderr}")
    return result.stdout


def packages(lock):
    """Every installed package in a package-lock.json, by where it's installed. Leaves out our own projects."""
    return {place: entry for place, entry in lock["packages"].items() if "node_modules/" in place and not entry.get("link")}


def identity(place, entry):
    """What makes it the same package as before, wherever it's installed."""
    name = entry.get("name") or place.rpartition("node_modules/")[2]
    return name, entry.get("version", "?"), entry.get("resolved", ""), entry.get("integrity", "")


KINDS = ("dependencies", "devDependencies", "optionalDependencies")


def check_up_to_date(lock):
    """Stop if a package.json asks for something that package-lock.json doesn't have yet."""
    for project, entry in lock["packages"].items():
        if "node_modules/" not in project:
            file = ROOT / project / "package.json"
            wanted = json.loads(file.read_text()) if file.exists() else {}
            if any(wanted.get(kind, {}) != entry.get(kind, {}) for kind in KINDS):
                sys.exit(f"package-lock.json doesn't match {file.relative_to(ROOT)}, so nothing was checked. Run `npm install`.")


def asked_for(lock):
    """Where the packages that our own package.json files name are installed, and which files those are."""
    places = {}
    for project, entry in lock["packages"].items():
        if "node_modules/" not in project:
            for kind in KINDS:
                for name in entry.get(kind, {}):
                    # A project has its own copy only if it can't share the one at the top.
                    own = f"{project}/node_modules/{name}"
                    place = own if own in lock["packages"] else f"node_modules/{name}"
                    places.setdefault(place, []).append(str(Path(project) / "package.json"))
    return places


def audit():
    """What `npm audit` finds in every package, by name."""
    # Someone's own settings could leave packages out, or keep it from asking about any of them.
    everything = ["--include=dev", "--include=optional", "--include=peer", "--offline=false"]
    result = run("npm", "audit", "--json", "--package-lock-only", *everything)
    try:
        # It exits with 1 when it finds a hole, so only the report says whether it worked.
        return json.loads(result.stdout)["vulnerabilities"]
    except (ValueError, KeyError):
        sys.exit(f"npm audit failed, so the holes weren't checked:\n{result.stdout}{result.stderr}")


def main():
    base = git("merge-base", "HEAD", "origin/main").strip()
    before = json.loads(git("show", f"{base}:package-lock.json"))
    now = json.loads((ROOT / "package-lock.json").read_text())

    check_up_to_date(now)

    old = {identity(place, entry) for place, entry in packages(before).items()}
    # Ones that aren't only for development, since a hole in those matters more.
    shipped = {identity(place, entry) for place, entry in packages(before).items() if not entry.get("dev")}
    named = asked_for(now)
    old_named = {(place, file) for place, files in asked_for(before).items() for file in files}
    new = {}
    for place, entry in packages(now).items():
        same = identity(place, entry)
        newly_named = any((place, file) not in old_named for file in named.get(place, []))
        if same not in old or newly_named or (not entry.get("dev") and same not in shipped):
            new[place] = entry
    if not new:
        print("No packages were added or changed since this branch left main.")
        return

    old_names = {name for name, *_ in old}
    lines = set()
    builds = {}  # Some packages come as one for each kind of computer, so those share a line.
    for place, entry in new.items():
        name, version, source, _ = identity(place, entry)
        about = ["changed" if name in old_names else "new"]
        if identity(place, entry) in old:
            about = ["already installed"]
            if not entry.get("dev") and identity(place, entry) not in shipped:
                about.append("NO LONGER ONLY USED IN DEVELOPMENT")
        if place in named:
            about.append(f"asked for in {', '.join(named[place])}")
        if entry.get("dev"):
            about.append("only used in development")
        if entry.get("hasInstallScript"):
            about.append("RUNS A SCRIPT WHEN IT'S INSTALLED")
        if source and not source.startswith(REGISTRY):
            about.append(f"COMES FROM {source}")
        if name.startswith("@") and ("os" in entry or "cpu" in entry):
            builds.setdefault((name.split("/")[0], version, ", ".join(about)), set()).add(name)
        else:
            lines.add(f"  {name} {version}: {', '.join(about)}")
    for (scope, version, about), names in builds.items():
        what = f"{scope}/* {version}, {len(names)} builds for different computers" if len(names) > 1 else f"{min(names)} {version}"
        lines.add(f"  {what}: {about}")
    print("Packages added or changed since main:")
    print("\n".join(sorted(lines)), flush=True)

    holes = set()
    mixed = False
    for name, found in audit().items():
        versions = {identity(place, new[place])[1] for place in found["nodes"] if place in new}
        for hole in found["via"]:
            # A name instead of details means the hole is in that other package, which has its own entry.
            if versions and isinstance(hole, dict):
                mixed = mixed or len(found["nodes"]) > len([place for place in found["nodes"] if place in new])
                affected = f"{name} {', '.join(sorted(versions))}"
                holes.add(f"  {affected}: {hole['severity']}, {hole['title']} (in {hole['range']})\n    {hole['url']}")
    if holes:
        print(f"\nKnown holes in them ({len(holes)}):")
        print("\n".join(sorted(holes)))
        if mixed or any("," in hole.split(":")[0] for hole in holes):
            print("\nnpm mixes up different versions of a package, so check that the version is in the range.")
    else:
        print("\nNone of them has a known hole.")


if __name__ == "__main__":
    main()

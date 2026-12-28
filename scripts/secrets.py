"""Look for secrets, and anything else that shouldn't be in a public repo, with Gitleaks.

    python3 scripts/secrets.py changed      What changed since main, including work not committed
                                            yet. `make secrets` runs this.
    python3 scripts/secrets.py all          Every commit this branch has. GitHub runs this.
    python3 scripts/secrets.py staged       What's about to be committed. A Git hook runs this.
    python3 scripts/secrets.py push REMOTE  What's about to be pushed. A Git hook runs this, and
                                            Git tells it what's being pushed.

It says where each one is, but never prints it. .gitleaks.toml has the rules. It fails if it
can't finish looking, so passing always means that it looked.
"""

import hashlib
import io
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# The same version everywhere, so a hook and GitHub always agree. To move to a newer one, copy
# the new checksums from the checksums.txt of its release.
VERSION = "8.30.1"
CHECKSUMS = {
    "darwin_arm64": "b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5",
    "darwin_x64": "dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709",
    "linux_arm64": "e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080",
    "linux_x64": "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
}
# Outside the repo, so every checkout and worktree shares it.
GITLEAKS = Path.home() / ".cache" / "simplefitness" / f"gitleaks-{VERSION}"

FOUND = 3  # Gitleaks normally exits with 1 both when it finds something and when it breaks.


def gitleaks():
    """The path of Gitleaks, downloading it the first time."""
    if GITLEAKS.exists():
        return GITLEAKS
    machine = {"aarch64": "arm64", "x86_64": "x64", "amd64": "x64"}.get(platform.machine().lower(), platform.machine())
    system = f"{platform.system().lower()}_{machine}"
    if system not in CHECKSUMS:
        sys.exit(f"There's no checksum for Gitleaks on {system}. Add it to CHECKSUMS in scripts/secrets.py.")
    url = f"https://github.com/gitleaks/gitleaks/releases/download/v{VERSION}/gitleaks_{VERSION}_{system}.tar.gz"
    try:
        with urllib.request.urlopen(url, timeout=60) as response:
            archive = response.read()
    except OSError as error:
        sys.exit(f"Couldn't download Gitleaks, so nothing was checked: {error}")
    if hashlib.sha256(archive).hexdigest() != CHECKSUMS[system]:
        sys.exit("The Gitleaks download doesn't match its checksum, so it wasn't used and nothing was checked.")
    with tarfile.open(fileobj=io.BytesIO(archive)) as files:
        program = files.extractfile("gitleaks").read()
    GITLEAKS.parent.mkdir(parents=True, exist_ok=True)
    # Moved into place once it's complete, in case two checkouts download it at once.
    with tempfile.NamedTemporaryFile(dir=GITLEAKS.parent, delete=False) as file:
        file.write(program)
    os.chmod(file.name, 0o755)
    os.replace(file.name, GITLEAKS)
    return GITLEAKS


def git(*args, env=None):
    result = subprocess.run(["git", *args], cwd=ROOT, env=env, capture_output=True, text=True)
    if result.returncode:
        sys.exit(f"Git failed, so nothing was checked: git {' '.join(args)}\n{result.stderr}")
    return result.stdout.strip()


def scan(*args, env=None):
    """Run Gitleaks on this repo, and return what it found."""
    # Gitleaks reads what Git prints, and finds nothing in it if someone's settings add colors.
    env = dict(env or os.environ)
    count = int(env.get("GIT_CONFIG_COUNT") or 0)
    env[f"GIT_CONFIG_KEY_{count}"] = "color.diff"
    env[f"GIT_CONFIG_VALUE_{count}"] = "false"
    env["GIT_CONFIG_COUNT"] = str(count + 1)
    with tempfile.TemporaryDirectory() as folder:
        report = Path(folder) / "report.json"
        command = [gitleaks(), "git", *args, "--config", ROOT / ".gitleaks.toml", "--redact", "--no-banner"]
        command += ["--no-color", "--exit-code", str(FOUND), "--report-format", "json", "--report-path", report, ROOT]
        result = subprocess.run(command, cwd=ROOT, env=env, capture_output=True, text=True)
        log = re.sub(r"\x1b\[\d*m", "", result.stderr)  # It uses colors even with --no-color.
        # It can also log an error and still exit as if it had looked at everything.
        if result.returncode not in (0, FOUND) or re.search(r"\b(ERR|FTL)\b", log) or not report.exists():
            sys.exit(f"Gitleaks failed, so this wasn't checked:\n{log}")
        return json.loads(report.read_text() or "[]") or []


def scan_commits(*commits):
    """Scan each of these commits, so a secret that a later one deletes is still found."""
    git("rev-list", "--max-count=1", *commits)  # Fails if Git doesn't know them.
    # Without first-parent, Git shows nothing for a merge, which can have changes of its own.
    # Without text, it leaves out any file that it takes for a binary one.
    return scan(f"--log-opts=--text --diff-merges=first-parent {' '.join(commits)}")


def scan_uncommitted():
    """Scan everything that isn't committed, including new files, without staging it."""
    with tempfile.TemporaryDirectory() as folder:
        # Stage it all in a copy of Git's index, and keep what that saves out of the repo too.
        index = Path(folder) / "index"
        real = ROOT / git("rev-parse", "--git-path", "index")
        if real.exists():
            shutil.copy(real, index)
        objects = Path(folder) / "objects"
        objects.mkdir()
        env = {
            **os.environ,
            "GIT_INDEX_FILE": str(index),
            "GIT_OBJECT_DIRECTORY": str(objects),
            "GIT_ALTERNATE_OBJECT_DIRECTORIES": str(ROOT / git("rev-parse", "--git-path", "objects")),
        }
        git("add", "--all", env=env)
        return scan("--staged", env=env)


def changed():
    base = git("merge-base", "HEAD", "origin/main")
    # What's staged can differ from the files themselves, so look at both.
    return scan_commits("HEAD", f"^{base}") + staged() + scan_uncommitted()


def every_commit():
    if git("rev-parse", "--is-shallow-repository") == "true":
        sys.exit("This checkout doesn't have every commit, so they can't be checked. Run `git fetch --unshallow`.")
    return scan_commits("HEAD")


def staged():
    return scan("--staged")


def push(remote):
    # Git gives a line for each branch or tag: its name here, its commit, and the same for the remote's.
    commits = [line.split()[1] for line in sys.stdin.read().splitlines() if line.strip()]
    commits = [commit for commit in commits if commit.strip("0")]  # All zeros means it's being deleted.
    return scan_commits(*commits, "--not", f"--remotes={remote}") if commits else []


def show(findings):
    places = {}
    for finding in findings:
        place = f"{finding['File']}:{finding['StartLine']}"
        if finding["Commit"]:
            place += f" in commit {finding['Commit'][:8]}"
        places.setdefault(place, {})[finding["RuleID"]] = finding["Description"]
    for place, rules in places.items():
        print(f"\n{place}")
        for rule, description in rules.items():
            print(f"  {rule}: {description}")
    print("""
None of these can be in this public repo. Read such values from environment variables instead.
- In a commit that isn't pushed yet: take it out of that commit too, since deleting it in a
  later one still publishes it.
- Already pushed: it's public, so tell the user right away. A real secret has to be replaced.
- Fine to publish, such as a made-up value: end its line with a gitleaks:allow comment that
  says why, in the same commit that adds the line. If that commit is already pushed, add
  <full commit>:<file>:<rule>:<line> to .gitleaksignore instead, for each rule listed above,
  under a # comment that says why.
Never skip the check with --no-verify.""")


if __name__ == "__main__":
    modes = {"changed": changed, "all": every_commit, "staged": staged, "push": push}
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode not in modes or len(sys.argv) != (3 if mode == "push" else 2):
        sys.exit(__doc__)
    findings = modes[mode](*sys.argv[2:])
    if findings:
        show(findings)
        sys.exit(1)
    if mode in ("changed", "all"):
        print("No secrets found.")

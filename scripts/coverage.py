"""Show which code no test runs. It's information, not a check: nothing has to reach a number.

    python3 scripts/coverage.py changed       Lines changed since main that no test runs. `make coverage` in mobile/ runs this.
    python3 scripts/coverage.py file PATH...  Every line in these files that no test runs.
    python3 scripts/coverage.py all           How much of each file in mobile/src/ the tests run, least first.

Paths start from mobile/, such as src/data/gym.ts. Every mode runs the whole test suite, so a test anywhere counts.
"""

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

# The app. Everything here runs in it, and every path starts from it.
ROOT = Path(__file__).resolve().parent.parent / "mobile"

# App code is under src/. Tests, and helpers used only by tests, aren't.
CODE = re.compile(r"^src/.+\.(ts|tsx)$")
NOT_CODE = re.compile(r"(\.test\.(ts|tsx)$|^src/testing/)")


def is_code(path):
    return bool(CODE.match(path)) and not NOT_CODE.search(path)


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, check=True, capture_output=True, text=True).stdout


def changed_lines():
    """Each app file changed since this branch left main, with the lines that are new or changed.

    Includes work that isn't committed yet, and new files Git doesn't track yet.
    """
    base = git("merge-base", "HEAD", "origin/main").strip()
    changed = {}
    path = None
    for line in git("diff", "--unified=0", "--no-renames", "--relative", base).splitlines():
        if line.startswith("+++ "):
            path = line[6:] if line.startswith("+++ b/") else None
        elif line.startswith("@@") and path:
            start, _, count = re.match(r"@@ -\S+ \+(\d+)(,(\d+))? @@", line).groups()
            count = 1 if count is None else int(count)
            changed.setdefault(path, set()).update(range(int(start), int(start) + count))
    for path in git("ls-files", "--others", "--exclude-standard").splitlines():
        lines = (ROOT / path).read_text(errors="replace").count("\n") + 1 if (ROOT / path).is_file() else 0
        changed[path] = set(range(1, lines + 1))
    return {path: lines for path, lines in changed.items() if is_code(path) and lines and (ROOT / path).exists()}


def run_tests(paths):
    """Run every test, measuring only these files. Return the coverage of each, and whether the tests passed."""
    with tempfile.TemporaryDirectory() as folder:
        command = ["npx", "jest", "--silent", "--coverage", "--coverageReporters=json", f"--coverageDirectory={folder}"]
        command += [f"--collectCoverageFrom={path}" for path in paths]
        result = subprocess.run(command, cwd=ROOT, env={**os.environ, "CI": "1"}, capture_output=True, text=True)
        report = Path(folder) / "coverage-final.json"
        if not report.exists():
            sys.exit(f"The tests didn't produce a coverage report.\n\n{result.stdout}{result.stderr}")
        coverage = json.loads(report.read_text())
    by_path = {os.path.relpath(file, ROOT): data for file, data in coverage.items()}
    return by_path, result.returncode == 0


def uncovered(data):
    """The lines no test runs, and the lines with a branch no test takes."""
    runs = {}
    for id, place in data["statementMap"].items():
        line = place["start"]["line"]
        runs[line] = max(runs.get(line, 0), data["s"][id])
    for id, place in data["fnMap"].items():
        if data["f"][id] == 0:
            runs[place["decl"]["start"]["line"]] = 0
    lines = {line for line, count in runs.items() if count == 0}

    branches = set()
    for id, branch in data["branchMap"].items():
        for index, count in enumerate(data["b"][id]):
            place = branch["locations"][index] if index < len(branch["locations"]) else {}
            line = place.get("start", {}).get("line") or branch["loc"]["start"]["line"]
            if count == 0 and line not in lines:
                branches.add(line)
    return lines, branches


def ranges(lines):
    """Group line numbers into runs, such as [(3, 5), (9, 9)]."""
    runs = []
    for line in sorted(lines):
        if runs and line == runs[-1][1] + 1:
            runs[-1][1] = line
        else:
            runs.append([line, line])
    return runs


def show(path, lines, branches):
    """Print each run of untested lines, and each branch no test takes, with its code."""
    source = (ROOT / path).read_text(errors="replace").splitlines()
    text = lambda line: source[line - 1].strip() if line <= len(source) else ""
    rows = [(start, f"{start}" if start == end else f"{start}-{end}", text(start)) for start, end in ranges(lines)]
    rows += [(line, f"{line}", f"{text(line)}    (a path through this line is never taken)") for line in branches]
    for _, label, code in sorted(rows):
        print(f"  {label:>9}  {code}")


def changed():
    files = changed_lines()
    if not files:
        print("No app code in mobile/src/ has changed since this branch left main.")
        return True
    coverage, passed = run_tests(sorted(files))
    untested = 0
    for path, wanted in sorted(files.items()):
        data = coverage.get(path)
        if data is None:
            continue
        lines, branches = uncovered(data)
        lines, branches = lines & wanted, branches & wanted
        if lines or branches:
            untested += 1
            print(f"\n{path}")
            show(path, lines, branches)
    if not untested:
        print(f"Every changed line in {len(files)} file(s) is run by a test.")
    else:
        print("\nThese are the lines you changed that no test runs. Not every one needs a test.")
    return passed


def file(*paths):
    if not paths:
        sys.exit("Name the files: python3 scripts/coverage.py file src/data/gym.ts")
    for path in paths:
        if not (ROOT / path).is_file():
            sys.exit(f"There's no file at {path}")
    coverage, passed = run_tests(paths)
    for path in paths:
        print(f"\n{path}")
        lines, branches = uncovered(coverage.get(path, {"statementMap": {}, "fnMap": {}, "branchMap": {}}))
        if lines or branches:
            show(path, lines, branches)
        else:
            print("  Every line is run by a test.")
    return passed


def whole_project():
    paths = [path for path in git("ls-files", "src").splitlines() if is_code(path)]
    coverage, passed = run_tests(paths)
    rows = []
    for path in paths:
        data = coverage.get(path)
        if not data or not data["statementMap"]:
            continue
        statements = {place["start"]["line"] for place in data["statementMap"].values()}
        missing = len(uncovered(data)[0] & statements)
        rows.append((100 * (len(statements) - missing) // len(statements), missing, path))
    print(f"{'Lines run':>9}  {'Not run':>7}  File")
    for percent, missing, path in sorted(rows):
        print(f"{percent:>8}%  {missing:>7}  {path}")
    return passed


if __name__ == "__main__":
    modes = {"changed": changed, "file": file, "all": whole_project}
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode not in modes:
        sys.exit(__doc__)
    if not modes[mode](*sys.argv[2:]):
        sys.exit("\nSome tests failed, so this may show less coverage than there really is. Run `make test` in mobile/.")

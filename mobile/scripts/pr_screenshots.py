"""Compare the maps of a pull request with main, and post them on it.

It can do the same for screenshots of the app, but that's off for now: see SCREENS.

GitHub runs this from .github/workflows/screenshots.yml, in two steps:

    pr_screenshots.py take <folder with main's code>
    pr_screenshots.py post <pull request number> <commit>

Pictures are stored on the pr-screenshots branch, so the comment can show them.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PICTURES = Path("pictures").resolve()
AFTER = PICTURES / "after"
BEFORE = PICTURES / "before"

# Off because every pull request took a picture of every screen. Before turning it
# back on, take only the screens the pull request changes, and let the workflow run
# for more than design/.
SCREENS = False

BRANCH = "pr-screenshots"
MARKER = "<!-- screenshots -->"


def run(*command, folder=None, check=True):
    return subprocess.run(command, cwd=folder, check=check, stdout=subprocess.PIPE, text=True)


def take(main_code):
    import maps
    from screenshots import ROOT, SIGN_IN, build, take as take_pictures

    main_code = Path(main_code).resolve() / "mobile"
    worked = True

    # Screens go first, because taking them empties the folder.
    if SCREENS:
        worked = build(ROOT, **SIGN_IN) and take_pictures(ROOT, AFTER)
        # If main can't be built or a screen is new, there's just less to compare with.
        if run("npm", "ci", folder=main_code, check=False).returncode == 0 and build(main_code, **SIGN_IN):
            take_pictures(main_code, BEFORE)

    worked = maps.take(ROOT, AFTER) and worked
    maps.take(main_code, BEFORE)

    if not worked:
        sys.exit("\nSome screens or maps failed. The comment on the pull request shows which.")


def screens(folder):
    """Names of the screens that worked."""
    return {file.stem for file in folder.glob("*.png") if not file.stem.endswith(".failed")}


def is_map(name):
    """Whether a picture is a map from design/ rather than a screen."""
    return not SCREENS or name.startswith("map")


def write_comment(url, commit):
    """Build the comment: what failed, then what changed, then everything else."""
    after, before = screens(AFTER), screens(BEFORE)
    failed = sorted(file.name.removesuffix(".failed.txt") for file in AFTER.glob("*.failed.txt"))
    changed = sorted(
        name
        for name in after & before
        if (AFTER / f"{name}.png").read_bytes() != (BEFORE / f"{name}.png").read_bytes()
    )
    new = sorted(after - before) if before or not SCREENS else []
    gone = sorted(before - after - set(failed))
    same = sorted(after - set(changed) - set(new))

    def picture(folder, file):
        return f'<img src="{url}/{folder}/{file}.png" width="{900 if is_map(file) else 300}">'

    def fold(title, contents):
        return f"<details><summary>{title}</summary>\n\n{contents}\n\n</details>"

    counts = [(failed, "failed"), (changed, "changed"), (new, "new"), (gone, "gone"), (same, "unchanged")]
    summary = ", ".join(f"{len(names)} {what}" for names, what in counts if names)
    if SCREENS and not before:
        summary += ". There was nothing on main to compare with"

    parts = [MARKER, "## Screenshots" if SCREENS else "## Map", f"{summary or 'Nothing was captured'}."]
    for name in failed:
        reason = (AFTER / f"{name}.failed.txt").read_text()
        parts += [f"### ❌ {name}", f"```\n{reason}\n```"]
        if (AFTER / f"{name}.failed.png").exists():
            parts.append(picture("after", f"{name}.failed"))
    for name in changed:
        if is_map(name):
            parts += [f"### {name}", "Before:", picture("before", name), "After:", picture("after", name)]
        else:
            parts += [f"### {name}", picture("after", name), fold("Before", picture("before", name))]
    for name in new:
        parts += [f"### {name} (new)", picture("after", name)]
    if gone:
        parts.append(f"No longer captured: {', '.join(gone)}.")
    if same:
        everything = "\n\n".join(f"**{name}**\n\n{picture('after', name)}" for name in same)
        parts.append(fold(f"{len(same)} unchanged", everything) if before else everything)
    if SCREENS:
        parts.append(f"<sub>Taken in a browser at {commit[:7]}, so iOS may differ slightly.</sub>")
    return "\n\n".join(parts)


def publish(repository, number, commit):
    """Save the pictures to the pr-screenshots branch, replacing this pull request's old ones."""
    address = f"https://x-access-token:{os.environ['GH_TOKEN']}@github.com/{repository}.git"
    name, email = "github-actions[bot]", "41898282+github-actions[bot]@users.noreply.github.com"

    for _ in range(3):  # another pull request may push at the same moment
        with tempfile.TemporaryDirectory() as folder:
            run("git", "init", "--quiet", folder=folder)
            fetched = run("git", "fetch", "--quiet", "--depth=1", address, BRANCH, folder=folder, check=False)
            if fetched.returncode == 0:
                run("git", "checkout", "--quiet", "-B", BRANCH, "FETCH_HEAD", folder=folder)
            else:
                run("git", "checkout", "--quiet", "--orphan", BRANCH, folder=folder)

            ours = Path(folder) / f"pr-{number}"
            shutil.rmtree(ours, ignore_errors=True)
            shutil.copytree(PICTURES, ours / commit)
            run("git", "add", "--all", folder=folder)
            run(
                *("git", "-c", f"user.name={name}", "-c", f"user.email={email}"),
                *("commit", "--quiet", "--allow-empty", "-m", f"Screenshots for #{number}"),
                folder=folder,
            )
            if run("git", "push", "--quiet", address, BRANCH, folder=folder, check=False).returncode == 0:
                return
    sys.exit("Couldn't save the pictures.")


def post(number, commit):
    repository = os.environ["GITHUB_REPOSITORY"]
    publish(repository, number, commit)
    url = f"https://raw.githubusercontent.com/{repository}/{BRANCH}/pr-{number}/{commit}"
    body = write_comment(url, commit)

    # Update the last comment if there is one, so the pull request doesn't fill up.
    pages = run("gh", "api", "--paginate", "--slurp", f"repos/{repository}/issues/{number}/comments").stdout
    comments = [comment for page in json.loads(pages) for comment in page]
    ours = [c for c in comments if c["user"]["type"] == "Bot" and MARKER in c["body"]]
    if ours:
        run("gh", "api", "--method=PATCH", f"repos/{repository}/issues/comments/{ours[0]['id']}", "-f", f"body={body}")
    else:
        run("gh", "api", f"repos/{repository}/issues/{number}/comments", "-f", f"body={body}")


if __name__ == "__main__":
    step, *details = sys.argv[1:]
    {"take": take, "post": post}[step](*details)

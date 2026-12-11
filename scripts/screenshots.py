"""Take a picture of each screen of the app, as it looks in a phone-sized browser.

Run it with `make screenshots`. The pictures go in screenshots/, and the list of
screens is in e2e/screens.spec.ts.
"""

import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def run(command, folder=ROOT, **settings):
    """Run a command, showing its output. Return whether it worked."""
    return subprocess.run(command.split(), cwd=folder, env={**os.environ, **settings}).returncode == 0


def build(app):
    return run("npx expo export --platform web --output-dir dist", app, CI="1")


def take(app, pictures):
    """Take pictures of a built app, using this copy's list of screens."""
    shutil.rmtree(pictures, ignore_errors=True)
    return run("npx playwright test", SCREENSHOT_APP=str(app), SCREENSHOT_DIR=str(pictures))


def main():
    # Downloads the browser the first time, and does nothing after that.
    if not run("npx playwright install chromium"):
        sys.exit("\nCouldn't get the browser. Pull requests take these screenshots too, so you can use those instead.")
    if not build(ROOT):
        sys.exit("\nThe app didn't build.")
    if not take(ROOT, ROOT / "screenshots"):
        sys.exit("\nSome screens failed. See screenshots/*.failed.png and *.failed.txt.")
    print("\nThe pictures are in screenshots/.")


if __name__ == "__main__":
    main()

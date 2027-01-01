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

# Made-up settings, so the pictures can show signing in. Nothing runs at these addresses:
# e2e/screens.spec.ts answers for them. Without them, today's app has no Account.
SIGN_IN = {
    "EXPO_PUBLIC_API_URL": "http://127.0.0.1:3000",
    "EXPO_PUBLIC_COGNITO_USER_POOL_ID": "us-east-1_example",
    "EXPO_PUBLIC_COGNITO_CLIENT_ID": "example",
    "EXPO_PUBLIC_COGNITO_ENDPOINT": "http://127.0.0.1:3002",
}


def run(command, folder=ROOT, **settings):
    """Run a command, showing its output. Return whether it worked."""
    return subprocess.run(command.split(), cwd=folder, env={**os.environ, **settings}).returncode == 0


def build(app, **settings):
    return run("npx expo export --platform web --output-dir dist", app, CI="1", **settings)


def take(app, pictures):
    """Take pictures of a built app, using this copy's list of screens."""
    shutil.rmtree(pictures, ignore_errors=True)
    return run("npx playwright test", SCREENSHOT_APP=str(app), SCREENSHOT_DIR=str(pictures))


def main():
    # Downloads the browser the first time, and does nothing after that.
    if not run("npx playwright install chromium"):
        sys.exit("\nCouldn't get the browser.")
    if not build(ROOT, **SIGN_IN):
        sys.exit("\nThe app didn't build.")
    if not take(ROOT, ROOT / "screenshots"):
        sys.exit("\nSome screens failed. See screenshots/*.failed.png and *.failed.txt.")
    print("\nThe pictures are in screenshots/.")


if __name__ == "__main__":
    main()

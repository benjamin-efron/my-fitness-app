"""Check and draw the maps of the app: the D2 files in design/.

    make check-map               Check that every map compiles. `make check` runs this
    make build-map               Check that every map compiles, and draw each one as an
                                 SVG and a PNG, next to its D2 file
    make render-map MAP=program  Draw one map and open it in the browser. Without MAP,
                                 it's the app map
"""

import re
import subprocess
import sys
import tempfile
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def maps(code=ROOT):
    return sorted((Path(code) / "design").glob("*.d2"))


def run(*command):
    return subprocess.run([str(part) for part in command], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)


def compile_map(file, svg):
    """Turn a map into an SVG. Return what's wrong with it, or nothing if it worked."""
    result = run("npx", "d2-svg", file, svg)
    return result.stdout.strip() if result.returncode else ""


def draw(svg, png):
    """Take a picture of an SVG, at its own size. Return what went wrong, or nothing if it worked."""
    width, height = re.search(r'viewBox="0 0 (\d+) (\d+)"', svg.read_text()).groups()
    result = run("npx", "playwright", "screenshot", f"--viewport-size={width},{height}", svg.resolve().as_uri(), png)
    return result.stdout.strip() if result.returncode else ""


def take(code, pictures):
    """Draw the maps in a copy of the app's code into a folder, for a pull request."""
    worked = True
    pictures.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        for file in maps(code):
            svg = Path(folder) / f"{file.stem}.svg"
            problem = compile_map(file, svg) or draw(svg, pictures / f"{file.stem}.png")
            if problem:
                worked = False
                (pictures / f"{file.stem}.failed.txt").write_text(problem)
    return worked


def check():
    with tempfile.TemporaryDirectory() as folder:
        problems = [problem for file in maps() if (problem := compile_map(file, Path(folder) / "map.svg"))]
    if problems:
        sys.exit("\n".join(problems))
    print("Every map compiles.")


def build():
    browser = run("npx", "playwright", "install", "chromium").returncode == 0
    for file in maps():
        svg = file.with_suffix(".svg")
        if problem := compile_map(file, svg):
            sys.exit(problem)
        print(svg.relative_to(ROOT))
        if browser:
            if problem := draw(svg, file.with_suffix(".png")):
                sys.exit(problem)
            print(file.with_suffix(".png").relative_to(ROOT))
    if not browser:
        print("\nCouldn't get the browser that makes PNGs, so there are only SVGs. Pull requests show the maps too.")


def render(name="map"):
    file = ROOT / "design" / f"{Path(name).stem}.d2"
    if not file.exists():
        names = ", ".join(map_file.stem for map_file in maps())
        sys.exit(f"There's no map called {name}. The maps are: {names}")
    svg = file.with_suffix(".svg")
    if problem := compile_map(file, svg):
        sys.exit(problem)
    webbrowser.open(svg.as_uri())
    print(f"Opened {svg.relative_to(ROOT)}")


if __name__ == "__main__":
    {"check": check, "build": build, "render": render}[sys.argv[1]](*sys.argv[2:])

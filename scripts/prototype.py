"""Show today's app in a web browser, beside any prototypes of how it could be.
Run these in mobile/:

    make prototype                        Just today's app
    make prototype one.html two.html     And a phone for each file
    make prototype program               And one for each HTML file in a folder

Files and folders are looked for in prototypes/. Git ignores what's put there, so
sketch freely, and delete a feature's prototypes once it's built.

A prototype is any HTML page. Its <title> goes above its phone, and these are optional:

    <meta name="description" content="What's different about this idea">
    <meta name="try" content="Something to do in every phone">    As many as you like

It can load files from its own folder, and the app's data from /data/, such as
/data/exercises.json. The sample program today's app starts with is at
/prototypes/sample-data.json.

This builds the app first, so "today" is the code you have now. Prototype changes
only need the page reloaded. Ctrl+C stops it.
"""

import argparse
import json
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote

from screenshots import MOBILE, build

ROOT = Path(__file__).resolve().parent.parent
PROTOTYPES = ROOT / "prototypes"
PORT = 8091


def find(paths):
    """Turn files and folders into a list of HTML files."""
    files = []
    for path in (PROTOTYPES / path for path in paths):
        found = sorted(path.glob("*.html")) if path.is_dir() else [path]
        if not found or not all(file.is_file() for file in found):
            sys.exit(f"No prototype at {path}")
        files += [file.resolve() for file in found]
    return files


class Handler(SimpleHTTPRequestHandler):
    prototypes = []

    def do_GET(self):
        if self.path == "/prototypes/list.json":
            body = json.dumps([f"/prototypes/{i}/{quote(file.name)}" for i, file in enumerate(self.prototypes)]).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()

    def translate_path(self, path):
        # Everything comes from one address, so the page can give today's app its sample data.
        folders = {f"/prototypes/{i}/": file.parent for i, file in enumerate(self.prototypes)}
        folders |= {"/prototypes/": PROTOTYPES, "/data/": MOBILE / "data"}
        if path == "/prototypes/":
            path += "compare.html"
        for prefix, folder in folders.items():
            if path.startswith(prefix):
                self.directory = str(folder)
                return super().translate_path(path[len(prefix) - 1:])
        self.directory = str(MOBILE / "dist")
        file = Path(super().translate_path(path))
        # The app's pages are files like program/pick.html, opened as /program/pick.
        for page in (file, file.with_name(f"{file.name}.html"), file / "index.html"):
            if page.is_file():
                return str(page)
        return str(MOBILE / "dist" / "index.html")

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("paths", nargs="*", type=Path, metavar="path", help="an HTML file in prototypes/, or a folder of them")
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument("--no-open", action="store_true", help="don't open the browser")
    options = parser.parse_args()
    Handler.prototypes = find(options.paths)

    if not build(MOBILE):
        sys.exit("\nThe app didn't build.")
    address = f"http://localhost:{options.port}/prototypes/"
    try:
        server = ThreadingHTTPServer(("127.0.0.1", options.port), Handler)
    except OSError:
        sys.exit(f"\nPort {options.port} is taken, probably by another `make prototype`. Stop that one first.")
    with server:
        print(f"\nOpen {address}\nPress Ctrl+C to stop.", flush=True)
        if not options.no_open:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()

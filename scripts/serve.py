"""Serve a built web app, such as dist/, the way expo-sqlite needs it in a browser.

    python3 scripts/serve.py dist --port 8090

expo-sqlite's web build needs SharedArrayBuffer, which a browser only allows on a
page sent with two cross-origin isolation headers, so every response here has them.
COEP is require-corp rather than credentialless, because Safari doesn't support
credentialless. It means a page can only load files from this server, which is all
the app does.

Pages are found the way the app links to them: /program/pick finds
program/pick.html, and an address with no file of its own gets index.html, which
works out the screen in the browser. `make screenshots` and `make prototype` use it.
"""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ISOLATION_HEADERS = {
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "require-corp",
}


def find_page(folder, file):
    """The file to send for `file`, a path inside the built app in `folder`."""
    file = Path(file)
    for page in (file, file.with_name(f"{file.name}.html"), file / "index.html"):
        if page.is_file():
            return str(page)
    return str(Path(folder) / "index.html")


class AppHandler(SimpleHTTPRequestHandler):
    """Serves a built app from `directory`, with the isolation headers on every response."""

    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm"}

    def translate_path(self, path):
        return find_page(self.directory, super().translate_path(path))

    def end_headers(self):
        for name, value in ISOLATION_HEADERS.items():
            self.send_header(name, value)
        super().end_headers()

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path, help="the built app, such as dist")
    parser.add_argument("--port", type=int, default=8090)
    options = parser.parse_args()
    if not (options.folder / "index.html").is_file():
        parser.error(f"There's no built app in {options.folder}. Build it first.")

    handler = partial(AppHandler, directory=str(options.folder.resolve()))
    with ThreadingHTTPServer(("127.0.0.1", options.port), handler) as server:
        print(f"Serving {options.folder} at http://127.0.0.1:{options.port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()

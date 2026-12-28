"""Print what the backend recorded about its requests, from the Grafana that `make apm` starts.

    python3 scripts/traces.py        The latest requests, newest first. `make traces` runs this.
    python3 scripts/traces.py ID     Everything about one of them. `make traces ID=...` runs this.

A request can take several seconds to show up.
"""

import json
import sys
import time
from datetime import datetime
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import urlopen

# Tempo is what stores the traces. Grafana passes requests on to it.
TEMPO = "http://127.0.0.1:3001/api/datasources/proxy/uid/tempo/api"
QUERY = (
    '{resource.service.name="simplefitness-backend" && kind=server}'
    " | select(span.http.response.status_code, span.error.type)"
    # Otherwise Tempo returns any that match, not the newest.
    " with (most_recent=true)"
)
HOURS = 24
LIMIT = 30


def get(path):
    try:
        with urlopen(f"{TEMPO}/{path}", timeout=10) as response:
            return json.load(response)
    except HTTPError as error:
        if error.code == 404:
            sys.exit("There's no trace with that ID. New ones can take several seconds to show up.")
        sys.exit(f"Grafana answered with an error: {error}\n{error.read().decode(errors='replace')}")
    except (URLError, OSError):
        sys.exit("Grafana isn't running. Start it with `make apm`, then send the backend some requests.")


def values(attributes):
    """Turn OpenTelemetry's list of attributes into a dictionary."""
    return {item["key"]: next(iter(item["value"].values()), None) for item in attributes or []}


def when(nanoseconds):
    return datetime.fromtimestamp(int(nanoseconds) / 1e9).strftime("%H:%M:%S")


def latest():
    now = int(time.time())
    query = {"q": QUERY, "start": now - HOURS * 3600, "end": now + 1, "limit": LIMIT}
    traces = get(f"search?{urlencode(query)}").get("traces") or []
    if not traces:
        print("No requests recorded yet. They can take several seconds to show up.")
        return
    rows = []
    for trace in traces:
        span = trace["spanSets"][0]["spans"][0]
        details = values(span.get("attributes"))
        error = details.get("error.type")
        rows.append((
            int(span["startTimeUnixNano"]),
            details.get("http.response.status_code", "-"),
            int(span.get("durationNanos", 0)) / 1e6,
            trace.get("rootTraceName", "?"),
            "" if error in (None, "nil") else f"  {error}",
            trace["traceID"].zfill(32),  # Tempo leaves out zeros at the start
        ))
    print(f"{'Time':8}  {'Status':>6}  {'Took':>9}  {'ID':32}  Request")
    for start, status, took, name, error, id in sorted(rows, reverse=True):
        print(f"{when(start):8}  {status:>6}  {took:>7.1f}ms  {id}  {name}{error}")


def one(id):
    if len(id) > 32 or not all(letter in "0123456789abcdefABCDEF" for letter in id):
        sys.exit(f"{id} isn't a trace ID. `make traces` lists them.")
    trace = get(f"v2/traces/{id}").get("trace") or {}
    spans = [
        span
        for resource in trace.get("resourceSpans", [])
        for scope in resource.get("scopeSpans", [])
        for span in scope.get("spans", [])
    ]
    if not spans:
        sys.exit("There's no trace with that ID. New ones can take several seconds to show up.")
    spans.sort(key=lambda span: int(span["startTimeUnixNano"]))
    parents = {span["spanId"]: span.get("parentSpanId") for span in spans}
    for span in spans:
        depth, parent = 0, span.get("parentSpanId")
        while parent in parents:
            depth, parent = depth + 1, parents[parent]
        indent = "    " * depth
        start = int(span["startTimeUnixNano"])
        took = (int(span["endTimeUnixNano"]) - start) / 1e6
        print(f"{indent}{when(start)}  {span['name']}  {took:.1f}ms")
        for name, value in values(span.get("attributes")).items():
            print(f"{indent}    {name}: {value}")
        for event in span.get("events", []):
            print(f"{indent}    {event['name']}")
            for name, value in values(event.get("attributes")).items():
                text = str(value).replace("\n", f"\n{indent}        ")
                print(f"{indent}        {name}: {text}")


if __name__ == "__main__":
    if len(sys.argv) > 2 or sys.argv[1:2] in (["-h"], ["--help"]):
        sys.exit(__doc__)
    one(sys.argv[1]) if len(sys.argv) == 2 else latest()

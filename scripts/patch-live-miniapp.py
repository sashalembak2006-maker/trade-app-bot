#!/usr/bin/env python3
"""Patch the live Prime Trade bundle so «Отримати сигнал» enforces the daily cap.

The production Mini App generates the signal in the browser and never asks the
API, so a server-side counter on another host does not run. This inserts the
guard into that click handler.
"""

from __future__ import annotations

import argparse
import pathlib
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
GUARD = (ROOT / "scripts" / "live-limit-guard.js").read_text(encoding="utf-8")
NEEDLE = "Wn=async re=>{if(!n)return;const me="
REPLACEMENT = "Wn=async re=>{if(!n)return;if(!window.__ptTakeSlot()){window.__ptShowLimit();return}const me="
MARKER = "window.__ptTakeSlot"
LIVE = "https://prime-trade-production.up.railway.app/assets/index-C7YJB1HE.js"


def load_source(path: str | None) -> str:
    if path:
        return pathlib.Path(path).read_text(encoding="utf-8")
    with urllib.request.urlopen(LIVE, timeout=30) as response:
        return response.read().decode("utf-8")


def strip_guard(source: str) -> str:
    marker = "/* Daily cap injected into the live Prime Trade Mini App."
    if not source.startswith(marker):
        return source
    end = source.find("})();")
    if end == -1:
        raise SystemExit("existing limit guard has no end marker")
    return source[end + len("})();") :].lstrip("\n")


def patch(source: str) -> str:
    source = strip_guard(source)
    if NEEDLE in source:
        if source.count(NEEDLE) != 1:
            raise SystemExit(f"expected exactly one signal handler, found {source.count(NEEDLE)}")
        source = source.replace(NEEDLE, REPLACEMENT, 1)
    elif REPLACEMENT not in source:
        raise SystemExit("signal handler not found")
    return GUARD + "\n" + source


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", help="local bundle instead of the live URL")
    parser.add_argument("-o", "--output", required=True)
    args = parser.parse_args()
    patched = patch(load_source(args.input))
    if MARKER not in patched or REPLACEMENT not in patched:
        raise SystemExit("patch did not apply")
    pathlib.Path(args.output).write_text(patched, encoding="utf-8")
    print(f"wrote {args.output} ({len(patched)} bytes)")


if __name__ == "__main__":
    main()

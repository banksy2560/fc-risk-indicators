#!/usr/bin/env python3
"""Print the next free catalogue id per prefix across all local git refs (weekly-scan helper).

Scans indicators/, controls/, typologies/ and CHANGELOG.md like the weekly scan setup step.
Removed ids in the changelog are included so they are never handed out again.
Usage: python3 tools/next_catalogue_ids.py [repo_root]
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

_SCRIPT = Path(__file__).resolve().parent
if str(_SCRIPT) not in sys.path:
    sys.path.insert(0, str(_SCRIPT))

from catalogue_ids import CATALOGUE_ID, format_catalogue_id, sorted_catalogue_ids  # noqa: E402

GREP_RE = r"\b(IND-[A-Z]{3}|CTL)-[0-9]+\b"
PATHS = ("indicators", "controls", "typologies", "CHANGELOG.md")


def collect_ids(root: Path) -> dict[str, int]:
    refs = subprocess.check_output(
        ["git", "for-each-ref", "--format=%(refname)", "refs/heads", "refs/remotes"],
        cwd=root,
        text=True,
    ).strip().splitlines()
    if not refs:
        return {}
    cmd = ["git", "grep", "-hoE", GREP_RE, *refs, "--", *PATHS]
    try:
        out = subprocess.check_output(cmd, cwd=root, text=True, stderr=subprocess.DEVNULL)
    except subprocess.CalledProcessError as exc:
        out = exc.output or ""
    mx: dict[str, int] = {}
    for line in out.splitlines():
        line = line.strip()
        if not line:
            continue
        m = CATALOGUE_ID.search(line)
        if not m:
            continue
        prefix, num = m.group(1), int(m.group(2))
        mx[prefix] = max(mx.get(prefix, 0), num)
    return mx


def main(root: Path) -> None:
    mx = collect_ids(root)
    nxt = [format_catalogue_id(p, mx[p] + 1) for p in sorted_catalogue_ids(mx)]
    for line in nxt:
        print(line)


if __name__ == "__main__":
    repo = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    main(repo)
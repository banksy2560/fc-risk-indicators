#!/usr/bin/env python3
"""Shared parsing, formatting and sorting for catalogue ids (IND-<CAT>-<n>, CTL-<n>)."""
from __future__ import annotations

import re

# Matches anywhere in text; group 1 is the prefix (IND-XXX or CTL), group 2 is the serial.
CATALOGUE_ID = re.compile(r"\b(IND-[A-Z]{3}|CTL)-(\d+)\b")
# Whole-string form for sort keys.
CATALOGUE_ID_FULL = re.compile(r"^(IND-[A-Z]{3}|CTL)-(\d+)$")


def format_serial(n: int) -> str:
    """Zero-pad below 1000 so existing three-digit ids stay canonical; no pad from 1000 up."""
    return f"{n:03d}" if n < 1000 else str(n)


def format_catalogue_id(prefix: str, n: int) -> str:
    return f"{prefix}-{format_serial(n)}"


def max_serial_in_text(text: str, prefix: str) -> int:
    mx = 0
    for m in CATALOGUE_ID.finditer(text):
        if m.group(1) == prefix:
            mx = max(mx, int(m.group(2)))
    return mx


def catalogue_id_sort_key(s: str):
    m = CATALOGUE_ID_FULL.match(s)
    if m:
        return (0, m.group(1), int(m.group(2)))
    return (1, s)


def sorted_catalogue_ids(ids):
    return sorted(ids, key=catalogue_id_sort_key)
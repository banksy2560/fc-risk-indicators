#!/usr/bin/env python3
"""Check the site's styles against docs/DESIGN-SYSTEM.md, so that off-scale values are caught before they ship.

Usage: python3 tools/check_design.py [root]

Reads tools/site_src (styles, scripts, pages) and the specification. No browser and no packages needed.
Fails on: a raw value where a token exists (space, type, weight, tracking, radius, duration, colour), a font
size without its paired line height, a size off the 4px grid, a width breakpoint that is not one of the four,
an inline style, a colour pair below its contrast minimum in either theme, or a token whose value differs
from the specification. tools/check_site.py checks the rendered result (target sizes, sideways scrolling).
"""
import pathlib, re, sys

WIDTHS = {"600", "840", "1200", "1600"}
SPACE = re.compile(r"^(margin|padding|scroll-margin|scroll-padding)(-(top|right|bottom|left|inline|block)(-(start|end))?)?$|^((row|column)-)?gap$|^border-spacing$")
OFFSET = {"top", "right", "bottom", "left", "inset"}
SIZE = re.compile(r"^(min-|max-)?(width|height)$|^flex(-basis)?$")
SPACE_VARS = r"var\(--(s-[1-8]|gut|stick|head-h|sat|sar|sab|sal|drawer|sheet|page|tap|icon|l-footnote|dtop,0px)\)"
# Not spacing: the visually hidden pattern, and a 1px marker that must take up no room.
PLUMBING = {".sr", ".stuck-sentinel", ".theme-label"}
SVG_TEXT = {".dia text"}  # drawn in SVG units, scaled with the diagram
TEXT = [("--ink", 4.5), ("--ink-2", 4.5), ("--ink-3", 4.5), ("--link", 4.5), ("--warn", 4.5), ("--flag", 4.5), ("--rule-strong", 3), ("--accent", 3)]
SPEC_TOKENS = re.compile(r"^--(s-\d|t-|l-|w-|tr-|radius|tap|chip-h|measure|page|d-|ink|link|accent|on-accent|rule-strong|warn$|flag$|flow-|bg$|panel)")


def rules(css):
    """Yield (media, selector, [(property, value)]) for every rule; comments are ignored."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    stack, start, i = [], 0, 0
    while i < len(css):
        if css[i] == "{":
            stack.append(" ".join(css[start:i].split()))
            start = i + 1
        elif css[i] == "}":
            body, head = css[start:i], stack.pop()
            if body.strip():
                pairs = [d.split(":", 1) for d in re.split(r";(?![^(]*\))", body) if ":" in d]
                yield " ".join(s for s in stack if s.startswith("@")), head, [(p.strip(), " ".join(v.split())) for p, v in pairs]
            start = i + 1
        elif css[i] == ";" and not stack:
            start = i + 1
        i += 1


def rgb(value):
    value = value.lstrip("#")
    value = "".join(c * 2 for c in value) if len(value) == 3 else value
    return [int(value[i:i + 2], 16) for i in (0, 2, 4)]


def luminance(colour):
    v = [c / 255 for c in colour]
    v = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v]
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]


def contrast(a, b):
    a, b = sorted((luminance(a), luminance(b)), reverse=True)
    return (a + .05) / (b + .05)


def main():
    root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent)
    src, problems, tokens = root / "tools" / "site_src", [], {}
    # app.css holds the tokens; any other stylesheet belongs to one page and may only use them.
    sheets = sorted((src / "assets").glob("*.css"), key=lambda f: (f.name != "app.css", f.name))
    parsed = [(sheet.name, *rule) for sheet in sheets for rule in rules(sheet.read_text(encoding="utf-8"))]
    for sheet, media, selector, pairs in parsed:
        where, given = f"{'' if sheet == 'app.css' else sheet + ' '}{media + ' ' if media else ''}{selector}", dict(pairs)

        def bad(prop, value, why):
            problems.append(f"{where} {{{prop}:{value}}}: {why}")

        for number in re.findall(r"([\d.]+)px", " ".join(re.findall(r"\([^()]*width[^()]*\)", media))):
            if number not in WIDTHS:
                bad("@media", number + "px", "not one of the breakpoints " + ", ".join(sorted(WIDTHS, key=int)))
        if re.search(r"(min|max)-width", media):
            bad("@media", media, "write widths as a range, such as (width>=840px), so two rules never both apply")
        if sheet != "app.css" and (selector.startswith("@font-face") or any(p.startswith("--") for p, _ in pairs)):
            problems.append(f"{where}: fonts and tokens belong in app.css")
        if selector.startswith("@font-face") or re.match(r"^(from|to|[\d.]+%)$", selector):
            continue
        themed = selector in (":root",) or selector.startswith("html")
        for prop, value in pairs:
            if prop.startswith("--"):
                if selector == ":root" and not media and sheet == "app.css":
                    tokens[prop] = value
                continue
            if SPACE.match(prop) and selector not in PLUMBING:
                rest = re.sub(SPACE_VARS, "", value)
                rest = re.sub(r"calc|max|100vw|\bauto\b|0px|(?<![\d.])(0|-1|2|3)(?![\d.a-z%])|[()+*/,\s-]", "", rest)
                if rest:
                    bad(prop, value, "use a --s- step")
            if prop in OFFSET and any(int(float(n)) % 4 and float(n) > 1 for n in re.findall(r"([\d.]+)px", value)):
                bad(prop, value, "off the 4px grid")
            if SIZE.match(prop) and any(float(n) % 4 for n in re.findall(r"([\d.]+)px", value) if float(n) >= 8):
                bad(prop, value, "off the 4px grid")
            if prop == "font" and value != "inherit":
                bad(prop, value, "set size, line height and weight with their tokens")
            if prop == "font-size" and selector not in SVG_TEXT:
                step = re.fullmatch(r"var\(--t-([a-z0-9]+)\)", value)
                if not step:
                    bad(prop, value, "use a --t- size")
                elif step[1] != "code" and given.get("line-height") not in (f"var(--l-{step[1]})", "var(--l-body)"):
                    bad(prop, value, f"needs line-height:var(--l-{step[1]}) in the same rule")
            if prop == "line-height" and not re.fullmatch(r"var\(--l-[a-z0-9]+\)", value):
                bad(prop, value, "use a --l- line height")
            if prop == "font-weight" and not re.fullmatch(r"var\(--w-[a-z]+\)", value):
                bad(prop, value, "use a --w- weight")
            if prop == "letter-spacing" and not re.fullmatch(r"0|var\(--tr-[a-z]+\)", value):
                bad(prop, value, "use a --tr- value or 0")
            if prop == "border-radius" and re.sub(r"var\(--radius(-[a-z]+)?\)|\b0\b|\s", "", value):
                bad(prop, value, "use a --radius token")
            if re.match(r"transition|animation", prop) and re.search(r"(?<![\w-])(?!0s)[\d.]+m?s\b", value):
                bad(prop, value, "use a --d- duration")
            if not themed and re.search(r"#(?!000\b|fff\b)[0-9a-f]{3,8}\b|rgba?\(", value, re.I):
                bad(prop, value, "use a colour token")

    for path in sorted([*(src / "assets").glob("*.js"), src / "layout.html", *(src / "pages").glob("*.html")]):
        text = path.read_text(encoding="utf-8")
        if re.search(r"\sstyle=[\"']", text):
            problems.append(f"{path.name}: inline style attribute (the Content-Security-Policy blocks it too)")
        for query in re.findall(r"matchMedia\('([^']*width[^']*)'\)", text):
            if re.search(r"(min|max)-width", query) or set(re.findall(r"([\d.]+)px", query)) - WIDTHS:
                problems.append(f"{path.name}: matchMedia('{query}') does not match the breakpoints")

    checked = 0
    strong = float(re.search(r"g\.fillStyle = wash\((\.\d+)\); links", (src / "assets" / "stream.js").read_text(encoding="utf-8"))[1])  # a lit stream
    for theme, side in (("light", 1), ("dark", 2)):
        def colour(name):
            value = tokens[name]
            pair = re.fullmatch(r"light-dark\((#[0-9a-f]+),(#[0-9a-f]+)\)", value)
            return rgb(pair[side] if pair else value)
        tint = [round(a * .1 + p * .9) for a, p in zip(colour("--accent"), colour("--panel"))]
        grounds = {"--bg": colour("--bg"), "--panel": colour("--panel"), "--panel-2": colour("--panel-2"), "--sel": tint}
        for name, least in TEXT:
            for ground, value in grounds.items():
                checked += 1
                ratio = contrast(colour(name), value)
                if ratio < least:
                    problems.append(f"{theme} theme: {name} on {ground} is {ratio:.2f}:1, needs {least}:1")
        checked += 1
        ratio = contrast(colour("--on-accent"), colour("--accent"))
        if ratio < 4.5:
            problems.append(f"{theme} theme: --on-accent on --accent is {ratio:.2f}:1, needs 4.5:1")

        solid = re.search(r"var\(--bg\) (\d+)%,transparent", tokens["--plate"])
        solid = int(solid[1]) / 100 if solid else 0
        # names in the flow sit on a plate that lets a little of the stream through; the brightest stream is the hard case
        for stream in ("--flow-a", "--flow-b", "--flow-c"):
            lit = [f * strong + b * (1 - strong) for f, b in zip(colour(stream), colour("--bg"))]
            plate = [b * solid + v * (1 - solid) for b, v in zip(colour("--bg"), lit)]
            for name in ("--ink", "--ink-3", "--link"):
                checked += 1
                ratio = contrast(colour(name), plate)
                if ratio < 4.5:
                    problems.append(f"{theme} theme: {name} on a name plate over {stream} is {ratio:.2f}:1, needs 4.5:1")

    spec = (root / "docs" / "DESIGN-SYSTEM.md").read_text(encoding="utf-8")
    listed = {m[1]: m[2] for m in re.finditer(r"^\| `(--[a-z0-9-]+)` \| `([^`]+)` \|", spec, re.M)}
    for name, value in tokens.items():
        if SPEC_TOKENS.match(name) and listed.get(name) != value:
            problems.append(f"docs/DESIGN-SYSTEM.md: {name} is {value} in app.css but {listed.get(name, 'not listed')} in the specification")
    for name in listed.keys() - tokens.keys():
        problems.append(f"docs/DESIGN-SYSTEM.md lists {name}, which app.css does not define")

    for line in problems:
        print("FAIL", line)
    print(f"design: {len(parsed)} rules, {checked} colour pairs, {len(listed)} specified tokens, {len(problems)} problems")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())

---
name: verify
description: Prove that a change to this repository works, end to end. Use after changing anything here (site code, content, tools, workflows or docs), before opening or updating a pull request, and when asked whether the library or the live site is healthy.
---

# Verify

The goal is evidence that the library is consistent and that a visitor can use the site, not a list of commands that ran. If something fails, find the cause, fix it and verify again.

## Run it

From the repository root, with `requirements.txt` installed:

```
python3 tools/validate.py . --strict      # content: 0 errors and 0 warnings
python3 tools/check_links.py .            # sources: 0 dead links
python3 tools/build_index.py .
python3 tools/build_site.py .             # the generated build/ and site/
python3 tools/check_design.py             # styles: 0 problems
node --test tools/test_auth.mjs           # sign-in gate and accounts: 0 failures
python3 tools/check_site.py --shots /tmp/shots
```

The Validate workflow runs the same checks and also fails if `build/` or `site/` was not regenerated, so commit both with the change that caused them.

`check_site.py` opens the built site in Chrome at 390 px and 1440 px and uses it: the landing page, search, details, deep links, old addresses, broken links, the product mapper, the 404 page and the dark theme. It fails on console errors, third-party requests, sideways scrolling, a control under 44 px and a missing draft notice. It also opens each page either side of every layout width.

`check_site.py` uses `serve_site.py`, which has no gate, so it proves nothing about who can get in. `test_auth.mjs` does: it asks for every page and data file while signed out, then signs up, signs in, resets a password and removes access. It runs the real gate against a stand-in for WorkOS, so it does not prove that the live service answers in the same way.

`check_design.py` reads the styles without a browser and fails on any value that is not in `docs/DESIGN-SYSTEM.md`.

## Then look

A script cannot tell whether a page is right, only that it works.

- **Look at the screenshots**, phone ones first. Check for text that is cut off, overlapping or hard to read, and for anything that no longer matches `docs/DESIGN-SYSTEM.md`.
- **Open what you changed.** For an entry, open it on the site and read it against its source and the evidence rules in `docs/PRODUCT.md`. For a new feature or a bug, use it the way a visitor would, and add a check to `check_site.py` when it is something that could break again.
- **Read the change against `docs/SECURITY.md`** if it touches site code, workflows, the ingest or dependencies.
- **For the ingest,** run `python3 tools/ingest.py --dry-run .`, which writes nothing. For a changed filter, run `--score` on a saved `ingest/new` file.
- **Check that prose still holds.** Search `README.md`, `site/README.md` and `docs/` for statements the change made untrue.

## When something cannot run here

- **No Chrome, or no way to install it:** do not count the browser check as done. Open the pull request as a draft. The Validate workflow runs the check, and its log lists every failure. To look at the pages, download its `site-screenshots` artifact, or open the preview that Vercel publishes for the pull request with a browser tool.
- **Source sites blocked by the network:** `check_links.py` reports a blocked site as a warning, so "0 dead" with no links marked ok proves nothing. Use the workflow's result.

After a merge, check on the live site that `/browse` and `/data/index.json` are closed when signed out (302 and 401), then sign in and use it. `check_site.py --base-url` cannot sign in, so it no longer works there.

## Report

Say what you ran and what it showed, what you looked at yourself, and what is still unproven and why. Never report a skipped or blocked check as a pass.

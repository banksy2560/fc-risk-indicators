# FC Risk Indicators: static site

Plain static site, no framework and no build step on the host. The generated output in this folder is committed and deployed as is. Two jobs only:

- `/` Landing page: the front door. Hero, typology preview, how the catalogue works, domains, the product mapper, draft status, questions, and links into the catalogue. The 3D model is self-hosted three.js; if WebGL or JavaScript is unavailable the static drawing stays. Old catalogue addresses of the form `/#…` and `/?…` are sent on to `/browse` with the hash and query kept.
- `/browse` Linkage: a hub-and-spoke diagram. The typology is a card in the centre, its indicators (what you would observe) on the left, its controls (what mitigates) on the right. Click an indicator to trace the controls linked to it in this typology, or a control to trace its indicators. A slim drawer holds descriptions, typology-specific context, false-positive notes, sources with status tags and "also used in N typologies" pivots. Search an indicator or control to get the same diagram with that item in the centre and every typology it appears in on the left. Domain chips, an instant list filter, and a "Consumer bank view" (product and channel) narrow the grouped typology list; active filters appear as chips. Copy link and CSV export act on what is displayed.
- `/product` Product mapper (consumer bank): pick one of 7 products, tick the channels (4), answer only the questions that apply, and see typologies as Strong / Possible / Base fit (specificity of fit, not risk). Also a 7 x 4 product-by-channel grid, manual include/exclude, "Open linkage", and a product pack CSV. Everything runs in the browser; state lives in the URL hash and `localStorage`. A fresh visit without a hash starts blank and offers Resume / Forget for the saved answers.
- `/about` status, how linking works, how the mapper works and its limits, citation tags, licences.

Old routes redirect (see `vercel.json`): `/typologies`, `/indicators`, `/controls`, `/explorer`, `/relationships`, `/coverage` go to `/browse`; the hash is kept, so `/controls#CTL-012` lands on `/browse#CTL-012`. Shared catalogue links that still use `/` (`/#ML-MULE`, `/?…`) are forwarded to `/browse` by the landing page, with the hash and query unchanged. The catalogue writes its state in the hash on `/browse`, and Copy link uses that path.

## Rebuild
```
pip install pyyaml
python3 tools/build_site.py          # single generator, re-runnable
python3 tools/validate.py . --strict
python3 tools/serve_site.py 8000     # local server; mimics cleanUrls and the vercel.json redirects
python3 tools/check_site.py          # uses the site in Chrome at phone and desktop size
```
`tools/build_site.py` reads `controls/`, `indicators/`, `typologies/`, `vocab.yaml` and `questionnaire/questions_v2.yaml`, and writes:
- `data/index.json` small index: typologies with exposure and consumer scope, indicator and control names, and every typology to indicator to control link. Search, the typology list, reverse views, the mapper and the grid all derive from it.
- `data/search.json` id, name, description and typology key terms; fetched lazily on first focus or keystroke in the Linkage search.
- `data/t/<ID>.json` one typology's linkage (nodes, per-link controls, contexts, sources), fetched on demand.
- `data/i/<ID>.json`, `data/c/<ID>.json` canonical indicator and control detail, fetched only for the reverse-view drawer.
- `data/questionnaire.json` questions, options, example profiles.
- `assets/<name>.<hash>.<ext>` content-hashed copies of `tools/site_src/assets/*`.
- `*.html` assembled from `tools/site_src/layout.html` and `tools/site_src/pages/*.html`. `pages/index.html` is the standalone landing page.
- `sitemap.xml` the public pages (`/`, `/browse`, `/product`, `/about`).
The build prints the size of each data file. It fails on any unresolved link, any tag value not in `vocab.yaml` (including `consumer_scope`), a question mapping outside its allowed dimensions, or a bad profile. Edit sources in `tools/site_src/`, never the generated files.

## Caching
Asset filenames carry a content hash and data URLs carry `?v=<data hash>`, so `/assets/*` and `/data/*` are cached as immutable and stale files cannot mix with new HTML (HTML is revalidated on every load by default).

## Deploy (Vercel)
Import the repo, set Root Directory to `site`, Framework Preset "Other", no build command.

## Motion
Only transform, opacity and clip-path animate; tokens are at the top of `app.css`. Nothing loops: the About diagram fades in and reveals its connectors once (clip-path) when it scrolls into view. Keyboard use (arrows, Enter, Esc) never animates. Under `prefers-reduced-motion` only short opacity fades remain. `data-motion="off"` on `<html>` disables motion.

## Design tokens
Light-first SaaS: cool slate ground, white panels, hairline borders, one indigo accent, and one sans family with tightly tracked headings. Hierarchy comes from weight, scale and space. Rounded panels and controls with hairlines and a light card shadow; no gradient text, glows, coloured shadows, uppercase labels or decorative badges. Dark theme remains available.

`app.css` starts with the tokens every page uses. Colour goes through `light-dark()`, so one token serves both themes:
- ground and surfaces: `--bg` (page), `--panel` (lifted: inputs, buttons, popovers, banner), `--panel-2` (hover, selected rows; `--surface-2` is an alias);
- text: `--ink` (headings and body), `--ink-2` (secondary), `--ink-3` (captions, meta; 4.5:1 or more on every surface);
- lines: `--rule` (hairline dividers), `--line` (button, tag and popover outlines), `--rule-strong` (input borders and other UI edges, 3:1 or more);
- `--accent` (selection bars, connectors, focus), `--link` (link text), `--on-accent`, `--warn` with `--warn-bg` and `--warn-line` (draft and status notices), `--scrim`, `--selection`, `--shadow-pop` (popovers and toast only, neutral).

Type: `--t-caption` 13px, `--t-footnote` 14px, `--t-body` 16px, `--t-title3` 20px, `--t-title2` 28px, `--t-title1` 36 to 56px; weights `--w-strong` 600, `--w-head` 700, `--w-display` 800; tracking `--tr-head` -0.02em and `--tr-display` -0.035em; line heights `--lh-tight`, `--lh-snug`, `--lh-body`. `--display` now points at the same sans as `--ui`. Space: a 4px grid (`--s-1` to `--s-8`). Radii: `--radius-sm` 8px (small buttons, tags), `--radius` 12px (buttons, inputs, popovers, notices), `--radius-lg` 16px (panels and sheets). `--tap` is 40px, 44px on touch screens; `--head-h` is the header height.

Shared controls: `.btn` (secondary: panel fill, hairline), `.btn.pri` (ink fill, so white on dark and near-black on light; at most one per view), `.btn.quiet` and `.linkbtn` (link-coloured text), `.btn.sm`, `.seg` (segmented control), `summary` (chevron disclosure), inputs and selects (panel fill, 3:1 border, 12px radius, drawn chevron), `.chip`, `.cite` / `.cite.warn`, `.notice` (warm-tinted panel), `.toast`.

Fonts: Public Sans (variable, weights 100 to 900, Latin subset; SIL OFL 1.1, see `tools/site_src/assets/fonts-ofl.txt`) is self-hosted, with a metric-matched local fallback so text does not jump when it loads. It was picked for legibility in dense data views (large x-height, tabular figures) and a strong 800 for headings. The landing page uses self-hosted Geist (SIL OFL 1.1, see `tools/site_src/assets/geist-ofl.txt`) and self-hosted three.js 0.187.0 (MIT, see `tools/site_src/assets/three-LICENSE.txt`). Icons and the share image (`icon.svg`, `apple-touch-icon.png`, `og.png`) are self-hosted and content-hashed. The site makes no third-party network requests.

Theme: the site is light unless the visitor picks otherwise in the header (Light, Dark, or System, which follows the device). The choice stays in this browser under `fc-theme` (`dark`, `light` or `system`); with nothing stored the site is light. `boot.js` in `<head>` sets `data-theme` and `theme-color` before first paint, so there is no flash of the wrong theme. Vercel sends a Content-Security-Policy that allows only same-origin scripts, styles, fonts, images and fetches.

Unknown paths get `404.html` (Vercel serves it automatically; `tools/serve_site.py` does the same locally). An unknown hash on `/` such as `/#NOPE-123` is forwarded to `/browse` and shows a not-found notice with a way back to the catalogue. The catalogue, product mapper, About and 404 pages keep the existing layout. Their site name links to the landing page.

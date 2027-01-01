# FC Risk Indicators: static site

Static pages behind a sign-in, with no framework and no build step on the host. The generated output in this folder is committed and deployed as is. Two jobs only:

- `/` Front page: the whole catalogue drawn as a flow, from domains through typologies and red flags to controls, with a box for "What are you seeing?". Below it: how to read the flow, the product mapper, draft status, questions, and every typology as a plain list of links. Picking anything moves to `/browse` without a page load. Old catalogue addresses of the form `/#…` and `/?…` are sent on to `/browse` with the hash and query kept (`old-links.js`).
- `/browse` Catalogue: the same flow, narrowed to what the address says. A domain shows its typologies; a typology shows its red flags and their controls; a red flag or a control shows every typology it belongs to. Pick a name to light its streams and read its details beside the flow, or in a sheet on a phone or tablet. On a phone a small flow stays at the top and follows the red flag being read. "Consumer bank view" (product and channel) narrows it. Copy link and CSV export act on what is displayed. The width of a stream counts links in the draft, never risk, and every flow says so.
- `/product` Product mapper (consumer bank): pick one of 7 products, tick the channels (4), answer only the questions that apply, and see typologies as Strong / Possible / Base fit (specificity of fit, not risk). A flow shows how each typology got into the pack: product, channel, fit, domain. Also a 7 x 4 product-by-channel grid, manual include/exclude, "Follow the flow", and a product pack CSV. Everything runs in the browser; state lives in the URL hash and `localStorage`. A fresh visit without a hash starts blank and offers Resume / Forget for the saved answers.
- `/about` status, how linking works, how the mapper works and its limits, citation tags, licences.
- `/fines` draft ranking of large financial-crime fines, in Australian dollars and the original currency, with the exchange-rate method and a primary source for each case.

Old routes redirect (see `vercel.json`): `/typologies`, `/indicators`, `/controls`, `/explorer`, `/relationships`, `/coverage` go to `/browse`; the hash is kept, so `/controls#CTL-012` lands on `/browse#CTL-012`. Shared catalogue links that still use `/` (`/#ML-MULE`, `/?…`) are forwarded to `/browse` by the front page, with the hash and query unchanged. The catalogue writes its state in the hash on `/browse`, and Copy link uses that path.

| Address after `/browse` | Shows |
|---|---|
| none | The whole catalogue |
| `#d=fraud` | One domain |
| `#ML-MULE`, `#ML-MULE&sel=IND-TXN-001` | One typology, and one red flag or control picked out in it |
| `#IND-TXN-001`, `#CTL-012` | A red flag or a control, with every typology it belongs to |
| `#q=cash+deposits` | Typed words, traced to the closest red flags |
| `#cb=product~channel`, or added to any of these with `&` | The consumer bank view |

## Tracing typed words
`trace.js` matches the words typed under "What are you seeing?" to red flag names and descriptions, how each shows up in a typology, and typology names. Word endings are ignored and rarer words count for more. `similar.js` is a short list of similar words, written by hand, and the page lists the ones it used. There is no AI model and nothing is sent anywhere: the words go in the address after the `#`. The closest seven are drawn and the rest are listed.

## Rebuild
```
pip install pyyaml
python3 tools/build_site.py          # single generator, re-runnable
python3 tools/validate.py . --strict
python3 tools/serve_site.py 8000     # local server; mimics cleanUrls and the vercel.json redirects
python3 tools/check_design.py        # styles follow docs/DESIGN-SYSTEM.md
python3 tools/check_site.py          # uses the site in Chrome at phone and desktop size
```
`tools/build_site.py` reads `controls/`, `indicators/`, `typologies/`, `vocab.yaml` and `questionnaire/questions_v2.yaml`, and writes:
- `data/index.json` small index: typologies with exposure and consumer scope, indicator and control names, and every typology to indicator to control link. Search, the typology list, reverse views, the mapper and the grid all derive from it.
- `data/search.json` id, name, description and typology key terms; fetched when someone first uses the box.
- `data/trace.json` each typology's red flags as worded there and how they show up; fetched when someone first uses the box.
- `data/t/<ID>.json` one typology (red flags, their controls, contexts, sources), fetched on demand.
- `data/i/<ID>.json`, `data/c/<ID>.json` canonical indicator and control detail, fetched when its details are opened.
- `data/questionnaire.json` questions, options, example profiles.
- `assets/<name>.<hash>.<ext>` content-hashed copies of `tools/site_src/assets/*`.
- `*.html` assembled from `tools/site_src/layout.html` and `tools/site_src/pages/*.html`. `flow-app.html` and `typology-list.html` are shared by `/` and `/browse`. A page can name its own `scripts`, `styles` and `head` scripts in the comment at its top.
- `proxy.js`, `api/` and `package.json` the sign-in gate and accounts. Written by hand here, not generated. See [Accounts](#accounts).
- `sitemap.xml` the main pages (`/`, `/browse`, `/product`, `/about`, `/fines`).
The build prints the size of each data file. It fails on any unresolved link, any tag value not in `vocab.yaml` (including `consumer_scope`), a question mapping outside its allowed dimensions, or a bad profile. Edit sources in `tools/site_src/`, never the generated files.

## Caching
Asset filenames carry a content hash and data URLs carry `?v=<data hash>`, so `/assets/*` and `/data/*` are cached as immutable and stale files cannot mix with new HTML (HTML is revalidated on every load by default).

## Deploy (Vercel)
Import the repo, set Root Directory to `site`, Framework Preset "Other", no build command.

## Accounts
Nobody sees a page or a data file without signing in. `proxy.js` runs before every request; what is open is listed at its top. The accounts are kept by [WorkOS](https://workos.com/docs/authkit), called from `api/auth/[action].js` without a package.

Set on Vercel, never in the repository: `WORKOS_API_KEY`, `WORKOS_CLIENT_ID` and `OWNER_EMAIL` (the account that sees People). A new API key signs everyone out. In WorkOS, set the password reset address to `/reset` on this site.

`/account` shows a visitor who they are signed in as. The owner also sees everyone with an account, their sign-in times over the last 90 days, and a button to remove or restore access.

`node --test tools/test_auth.mjs` checks all of it against a stand-in. `node tools/test_auth.mjs --serve 8100` serves the gated site with made-up people. `tools/serve_site.py` serves the pages with no gate.

## Motion
The flow (`stream.js`) is drawn on a canvas and its small marks keep moving left to right. It has a Pause, remembered in this browser under `fc-motion`, and stops by itself off screen and in a hidden tab. Everything else animates only transform and opacity, once. Keyboard use (arrows, Enter, Esc) never animates. Under `prefers-reduced-motion` the flow is drawn still and only short opacity fades remain. `data-motion="off"` on `<html>` disables motion.

## Design system
[docs/DESIGN-SYSTEM.md](../docs/DESIGN-SYSTEM.md) holds the rules for space, type, layout, colour, motion and component states, where each came from, and the values of the tokens at the top of `app.css`. `tools/check_design.py` fails on a value outside them.

The look is the flow: coral for the crime, pale for the red flag, sky blue for the control, on a dark plum page or a pale one. Panels and borders stay quiet so the flow carries the page. No glows, uppercase labels or decorative badges. Colour goes through `light-dark()`, so one token serves both themes.

Fonts: Funnel Sans for text and Funnel Display for headings (variable, weights 300 to 800, Latin subset; SIL OFL 1.1, see `tools/site_src/assets/fonts-ofl.txt`) are self-hosted, each with a metric-matched local fallback so text does not jump when it loads. Icons and the share image (`icon.svg`, `apple-touch-icon.png`, `og.png`) are self-hosted and content-hashed. The site makes no third-party network requests.

Theme: the site is dark unless the visitor picks otherwise in the header (Light, Dark, or System, which follows the device). The choice stays in this browser under `fc-theme` (`dark`, `light` or `system`); with nothing stored the site is dark. `boot.js` in `<head>` sets `data-theme` and `theme-color` before first paint, so there is no flash of the wrong theme. Vercel sends a Content-Security-Policy that allows only same-origin scripts, styles, fonts, images and fetches.

Unknown paths get `404.html` (Vercel serves it automatically; `tools/serve_site.py` does the same locally). An unknown hash on `/` such as `/#NOPE-123` is forwarded to `/browse` and shows a not-found notice with a way back to the catalogue. The site name on every page links to the front page.

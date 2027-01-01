# Financial Crime Risk Indicators Library

An open-source catalogue of financial crime **risk indicators (red flags)** organised by **typology**, each paired with **candidate controls** that can mitigate it. Covers money laundering, terrorist and proliferation financing, sanctions evasion, fraud, bribery and corruption, tax evasion, human trafficking, environmental crime, cyber-enabled crime and cross-cutting risk factors.

> **Status: v0.1 draft. Not reviewed.**
> Content was drafted with AI assistance and has **not** been validated by subject-matter experts. Most source citations were written from model knowledge and **have not been verified**: check any citation before relying on it. Entries added by the weekly scan (from 2026-11-27) cite documents the agent actually retrieved, with excerpts and snapshot hashes, but are still AI-drafted and unreviewed. Indicators are red flags, not proof of crime. Nothing here is legal or compliance advice, and no institution should treat it as a complete or approved risk assessment.

Current draft counts: **125 typologies, 2,239 canonical indicators, 179 controls**.

## AUSTRAC and Fintel Alliance source (draft, unverified)
A machine-extracted AUSTRAC / Fintel Alliance set of 2,224 indicators (AFI-0001 to AFI-2224) was mapped onto this catalogue by `tools/merge_austrac.py`. The extract is unverified. New entries are `status: draft`, citations are tagged `[unverified]`, and nothing is marked human-reviewed. AUSTRAC lists do not publish signal strength, so new indicators use `severity: medium` as a placeholder.

Of the 2,224 rows, 277 were merged into existing indicators as extra citations, 406 were clustered onto a newly added indicator, 1,476 became new draft indicators, and 65 were skipped because they were not observable red flags (demographics, product definitions, fragments, SMR grounds or control advice). One draft typology was added: `TX-PHOENIX`.

The extract covers AUSTRAC and Fintel Alliance publications from 2019 to 2026, including the illegal wildlife trafficking guide (2020), the casino sector indicators, the financial planners red-flags poster, and the 2026 ML/TF sector posters (including conveyancers and trust and company service providers). Remaining gaps: *Recognise and prevent money laundering in poker venues* is video only and has no indicator list; no standalone AUSTRAC or Fintel Alliance elder financial abuse or tax evasion guide published since 2019 was found.

## What this is (and isn't)
- A reusable **input** to an institution's own ML/TF/fraud risk assessment, control design and monitoring scenarios.
- **Typology is the unit of analysis.** Products, channels, payment rails and customer segments are exposure dimensions, not separate registers.
- **Not** a risk register, RCSA, scoring model or alternative methodology. It prescribes no residual-risk calculation and no worst-of aggregation. `severity` means indicative signal strength only.
- See [docs/PRODUCT.md](docs/PRODUCT.md) for who it is for and what counts as evidence, [DESIGN.md](DESIGN.md) for design principles, [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) for how the site looks and behaves, [docs/SECURITY.md](docs/SECURITY.md) for the threat model, [SCHEMA.md](SCHEMA.md) for the format and [docs/architecture.md](docs/architecture.md) for the research-agent design.
- **Public sources only.** Nothing internal to any employer or institution is used or accepted.

## Layout
```
controls/<family>.yaml        # canonical controls, each defined once
indicators/<category>.yaml    # canonical indicators, each defined once
typologies/<domain>/*.yaml    # typologies linking to indicators + controls
fines/largest.yaml            # draft ranking of large financial-crime fines, shown at /fines
sources/registry.yaml         # public authoritative sources and publications scanned
ingest/seen.json              # hash of each publication already seen, and when
ingest/new/                   # genuinely new items from a weekly ingest run
ingest/quarantine/            # sources that failed to fetch or parse
docs/PRODUCT.md               # who it is for, scope and evidence rules
docs/DESIGN-SYSTEM.md         # how the site looks and behaves, with every token
docs/SECURITY.md              # threat model and security principles
docs/architecture.md          # target design of the research agent that feeds this repo
CHANGELOG.md                  # one entry per scan / release
build/                        # generated reverse views (control -> typologies etc.), with current counts
tools/validate.py             # integrity + duplicate checks (needs pyyaml)
tools/merge_austrac.py        # maps the AUSTRAC / Fintel extract onto this catalogue
tools/check_links.py          # checks typology source URLs; fails on HTTP 404/410
tools/check_design.py         # site styles follow docs/DESIGN-SYSTEM.md
tools/check_site.py           # uses the built site in Chrome at phone and desktop size
tools/build_index.py          # regenerates build/
tools/ingest.py               # fetches public listings and de-duplicates them
```
Controls and indicators are **linked, not copied**: one control serves many indicators and typologies. See [SCHEMA.md](SCHEMA.md).

## Use
```
pip install pyyaml
python3 tools/validate.py .      # add --strict to fail on warnings
python3 tools/build_index.py .   # regenerate build/
```
To check a change end to end, including the site in a browser, follow [`.claude/skills/verify/SKILL.md`](.claude/skills/verify/SKILL.md). Claude Code runs it as `/verify`.

## Ingestion
The weekly scan's fetch and de-duplication run in GitHub Actions, not in the model. `tools/ingest.py` reads `sources/registry.yaml`, fetches each public feed or listing, and skips anything already recorded in `ingest/seen.json`. New items are written to `ingest/new/YYYY-MM-DD.json`. A failed source is quarantined and does not stop the run.

[`.github/workflows/ingest.yml`](.github/workflows/ingest.yml) runs every Sunday at 20:00 UTC (Monday morning in Sydney). If there are new publications it opens a pull request titled `Ingest: N new publications (YYYY-MM-DD)` and labelled `new-publications`. If there are none, it commits the seen-state or quarantine update to `main` and opens no pull request. An AI reviewer then drafts typologies and indicators from that pull request only, for human maker/checker review. See [docs/architecture.md](docs/architecture.md).

```
pip install -r requirements.txt
python3 tools/ingest.py .
```

## Citation status tags
Each typology `sources` entry carries a tag. **No citation has been confirmed by a human.**
- `[agent-retrieved YYYY-MM-DD]` an AI agent fetched and read the document on that date; the indicator stores a short verbatim excerpt and a snapshot hash. Not human-verified.
- `[agent-reviewed]` an AI agent searched for it and found a matching real document (a listed URL may not have been fetched). Still verify before relying on it.
- `[corrected, agent-reviewed]` the original title/year/publisher was wrong and was corrected by the same process.
- `[unverified]`, `[corrected, unverified]`: not confirmed by search; from model knowledge.
- `[too vague, unverified]`: names a body or topic but not a specific document.
- `[replacement suggested, unverified]`: the original could not be found; a nearest real document is suggested.

## Known limitations
- Controls and indicators were de-duplicated by AI clustering; borderline merges are listed in [REVIEW_QUEUE.md](REVIEW_QUEUE.md) for human review. Singleton indicators still carry some typology-flavoured wording.
- A few typologies have thin control coverage (e.g. institutional governance); gaps are noted in the review queue.
- Exposure tags (`exposure` in each typology) and indicator provenance fields are AI-inferred and unreviewed; they describe where a typology typically shows up, not any institution's assessed exposure.
- Detection bias: do not calibrate indicator weighting solely against your own suspicious matter report (SMR) or loss data.

## Contributing
Contributions welcome: SME review, corrections, new typologies, verified citations. Mark reviewed items `status: sme_reviewed` with `last_reviewed`. Reviewers should be independent of whoever drafted the content. Do not submit real customer, case or personal data.

## Licence
- Code (`tools/`): Apache-2.0, see [LICENSE](LICENSE).
- Content (`typologies/`, docs): CC-BY-4.0, see [LICENSE-CONTENT](LICENSE-CONTENT).

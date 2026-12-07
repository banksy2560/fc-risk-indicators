# Changelog

All content is AI-drafted and unreviewed unless a human has marked it `sme_reviewed`. Each scan is one "model run" in the sense of [docs/architecture.md](docs/architecture.md).

## 2026-12-07: weekly ingest review (PR #13)
Scope: only the 45 items in `ingest/new/2026-12-07.json` on pull request #13 (branch `ingest/2026-12-07`). No broad web search. AI-drafted and unreviewed. Snapshot hashes are SHA-256 of the extracted page text retrieved on 2026-12-07.

Added
- 1 typology: FR-CARGO (cargo fraud through carrier impersonation on online freight platforms), from Europol's 4 Dec 2026 release on its cargo fraud Spotlight report. Only the release was read, not the full report.
- 3 canonical indicators: IND-BEH-128 (super switch or rollover soon after an unsolicited call offering a free super review, including AI voice agents), IND-OWN-031 (established transport or logistics firm taken over by new controllers before a change in activity), IND-TYP-070 (carrier wins loads at keen rates then subcontracts or reroutes them mid-transit). IND-BEH-127 was retired on 2026-12-01, so the new behavioural id is IND-BEH-128 to avoid reusing it.
- 8 typology-indicator links: 4 in FR-CARGO (IND-CPT-026, IND-OWN-031, IND-TYP-070, IND-TXN-101), 2 in ML-PENSION (IND-BEH-128, IND-PRD-003), 1 in FR-SCOMP (IND-CPT-033). No new controls.

Updated
- Evidence and review blocks added to existing indicators: IND-CPT-026 and IND-TXN-101 (Europol cargo fraud), IND-PRD-003 (ASIC on lead generators doing fact-finding; description now mentions lead generators), IND-TYP-053 (Europol fuel VAT fraud; description now includes fuel and other hydrocarbons), IND-CPT-033 (UNODC: recruiters paid per victim supplied to scam compounds).
- TX-VATFRAUD: fuel and hydrocarbons added to the description and the IND-TYP-053 context; Europol fuel fraud release added as a source.
- ML-PENSION: ASIC 26-297MR, 26-299MR and 26-308MR added as sources.
- FR-SCOMP and HT-TRAFFICK: UNODC Global Report on Trafficking in Persons 2026 release added as a source.
- `sources/registry.yaml`: 6 publications recorded. `build/` and `site/` regenerated.

Screened, nothing extracted
- ASIC: director disqualifications, adviser and credit bans, penalties, a deputy chair appointment, the Hannover Life suit, the Shaw and Partners fine and the SMA conflicts release are enforcement or conduct items with no new red flags.
- UK NCA and Europol migrant smuggling actions (1-4 Dec 2026) and the Europol executive director and EU Most Wanted items report operational results only; HT-SMUGGLE already covers per-crossing fees and cash.
- FCA: claims management interim review (2 Dec 2026) is mainly conduct; its point on complex and offshore funding chains is covered by existing ownership indicators. Other FCA items (insolvencies, litigation funding, rules, speeches) have no red flags.
- EBA (statistics calendar, innovation factsheet, MREL dashboard, stablecoin market report, appeal decision), MAS (disclosure conviction, cyber incidents statement, crypto letter, ILP disclosures, FinTech Festival), HKMA ordinance, UNODC anti-corruption statement and the OFAC Iran-related designation notice have no new typology content.

Primary sources: Europol, Fake carriers, real losses (4 Dec 2026); Europol, 19 arrested in EUR 153 million fuel fraud crackdown (1 Dec 2026); ASIC 26-297MR (1 Dec 2026), 26-299MR (2 Dec 2026) and 26-308MR (4 Dec 2026); UNODC Global Report on Trafficking in Persons 2026 release (30 Nov 2026).

## 2026-12-01: AUSTRAC listing and courier-indicator merge

- SRC-AUSTRAC no longer reads `https://www.austrac.gov.au/media-release/rss.xml`. That feed's newest item is 26 Aug 2026. The weekly ingest now reads the server-rendered news and media releases listing at `https://www.austrac.gov.au/news-and-media/news-and-media-releases` (newest first). Akamai stalls ordinary HTTP/1.1 clients, so this source is fetched with curl over HTTP/2 and a browser User-Agent. A dry run parsed November 2026 items, including the 20 Nov, 11 Nov and 3 Nov releases. AUSTRAC has not been seeded before, so the first successful ingest records items already published as seen and does not report them again.
- Merged IND-BEH-127 into IND-BEH-122. The schema has no retired, alias or merged-id field (`status` is only draft, sme_reviewed or validated), so IND-BEH-127 was removed and every typology link now points at IND-BEH-122. The canonical wording covers cash, bank cards, gold or other valuables collected by a courier at the customer's home. FinCEN (3 Sep 2026) and Scamwatch (20 Nov 2026) evidence are both on IND-BEH-122. FR-IMP keeps a single link; FR-RECOV and FR-VULN already linked IND-BEH-122. No FR-APP or CY-* typology linked IND-BEH-127.

## 2026-12-01: monthly fallback scan (quarantined sources)
Scope: only the five sources the weekly ingest could not fetch on 2026-11-27 and 2026-11-30 (`ingest/quarantine/`): FATF, AUSTRAC, National Anti-Scam Centre / Scamwatch, INTERPOL and the DFAT Australian Sanctions Office. Their public pages were read by hand for publications dated about 1 Nov to 1 Dec 2026. AI-drafted and unreviewed. Snapshot hashes are SHA-256 of the extracted page text, because scripted downloads of these sites were still blocked or timed out.

Added
- 1 canonical indicator: IND-BEH-127 (customer hands cash or bank cards to a courier sent to their home by a caller), linked in FR-IMP.

Updated
- IND-BEH-007 (remote-access tools in session): Scamwatch evidence added (named screen-sharing apps used in fake tech-support scams), and newly linked in FR-IMP.
- FR-IMP: Scamwatch 2026-11-20 alert added as a source.
- ML-PMLN: AUSTRAC 2026-11-03 article added as a source (crime as a service; cash to crypto; shell companies as corporate money mules). No new links.
- `sources/registry.yaml`: 2 publications recorded. `build/` and `site/` regenerated.

Screened, nothing extracted
- FATF: scam compounds report (5 Nov 2026) already extracted on 2026-11-27; support for low-capacity countries (18 Nov 2026) has no indicators.
- AUSTRAC: Pacific FIU leaders on drug money (11 Nov 2026) and Comanchero OMCG US sanctions (20 Nov 2026) have no new red flags. The AUSTRAC media-release RSS feed's newest item is dated 26 Aug 2026, so it no longer lists new releases.
- Scamwatch / NASC: travel scams (16 Nov 2026) and buying and selling scams (3 Nov 2026) are consumer guidance already covered by FR-APP and FR-IMP.
- INTERPOL: November operations (migrant smuggling 10 Nov, vehicle trafficking 20 Nov, illicit food 25 Nov, Mediterranean border security 26 Nov, General Assembly 30 Nov) give operational results, not financial red flags.
- DFAT Australian Sanctions Office: November items are listings, delistings and a webinar notice, with no red flags.

Primary sources: Scamwatch, Scam alert: Microsoft pop-up IT support scams (20 Nov 2026); AUSTRAC, Shell companies, crypto and offshore transfers reveal the business of money laundering (3 Nov 2026).

## 2026-11-27: publication ingest
The repetitive fetch and de-duplication of the weekly scan now runs in code. `tools/ingest.py` reads `sources/registry.yaml`, fetches each public listing (RSS, Atom, HTML or JSON), and records a SHA-256 of the normalised URL and title in `ingest/seen.json`. The first successful fetch of a source seeds items already published. Later runs write only unseen items to `ingest/new/YYYY-MM-DD.json`. A source that fails goes to `ingest/quarantine/` and does not fail the run.

`.github/workflows/ingest.yml` runs that script every Sunday at 20:00 UTC and opens a pull request labelled `new-publications` when there is something new. `.github/workflows/validate.yml` runs `tools/validate.py --strict` and the build scripts on pull requests and on pushes to main. An AI reviewer still drafts typologies and indicators from the new items, for human maker/checker review.

## 2026-11-27: weekly scan, baseline run
Scope: global public sources on financial crime and fraud red flags, focused on the last 12 months. Sources used are in [sources/registry.yaml](sources/registry.yaml) (9 publications extracted, 11 more identified for the next run).

Added
- 6 typologies: ML-CUCKOO (cuckoo smurfing), OP-PAYTEXT (payment text field abuse), OP-SCAMBLE (unlawful online gambling apps and micro-laundering), CY-GUARANTEE (guarantee marketplaces and no-KYC laundering services), SANC-SETTLE (sanctions-evasion settlement networks and sanctions-linked stablecoins), FR-RECOV (fund-recovery and official-impersonation follow-on scams).
- 33 canonical indicators (IND-BEH-121..126, IND-CPT-063..067, IND-CUS-055..056, IND-DOC-070..071, IND-GEO-045..046, IND-OWN-030, IND-PRD-070..071, IND-TXN-162..173, IND-TYP-069), each with source, publication, retrieval date, snapshot hash, verbatim excerpt, taxonomy nodes and `review.state: unreviewed`.
- 1 control: CTL-178 operational-infrastructure spend anomaly monitoring.
- 55 typology-indicator links (38 in new typologies, 17 in existing ones).
- docs/architecture.md, sources/registry.yaml, this changelog; v0.3 optional evidence/review fields in SCHEMA.md; `agent-retrieved` citation tag.

Updated
- New links and sources in FR-SCOMP, FR-IMP, FR-VULN, SANC-CRYPTO, ML-TBML, OP-GAMBLE, ML-CASINO, CY-PAYFAC, OP-EXTORT.
- Newer source added (no new links) to ML-HAWALA, ML-PMLN (FATF 2026 PML/underground banking report), FR-ROM (FinCEN 2026 scam-centre alert) and FR-XBMULE (FATF 2026 scam-compound report).
- `build/` and `site/` regenerated.

Primary sources: FATF scam compounds (5 Nov 2026), FATF gaming and gambling red flags (9 Sep 2026), FATF PML/underground banking (3 Sep 2026), FinCEN FIN-2026-Alert005 scam centres (3 Sep 2026), FinCEN FIN-2026-Alert007 A7 network (1 Oct 2026), FINTRAC-2026-SB002 extortion (Apr 2026), AUSTRAC/Fintel Alliance Scambling report (Nov 2025), cuckoo smurfing guide (Jun 2021) and payment text fields guide (Nov 2021).

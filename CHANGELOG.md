# Changelog

All content is AI-drafted and unreviewed unless a human has marked it `sme_reviewed`. Each scan is one "model run" in the sense of [docs/architecture.md](docs/architecture.md).

## 2027-01-01: draft page of large financial crime fines
Added `/fines`, a draft and unverified ranking of 15 large financial-crime resolutions. Amounts are taken from the cited regulator, prosecutor or court releases, converted to Australian dollars at the Reserve Bank of Australia rate on the announcement date, and ranked by that AUD figure. The page is not a catalogue entry and no typology, indicator or control was changed.

## 2027-01-02: wording aligned to AUSTRAC terms
The library's own wording now uses AUSTRAC's current terms, because its readers are in Australia. No entry was added, removed or reviewed, and every status is unchanged.

- 245 pieces of wording in 16 controls, 64 indicators and 57 typologies, 11 display labels and 4 lines of the product mapper questions. Main changes: suspicious matter report, terrorism financing, AML/CTF, virtual asset, self-hosted wallet, remittance service provider, payer and payee, KYC information, enhanced customer due diligence, trust and company service provider.
- Not changed: IDs, file names, tag keys, quotes, source titles, `also_known_as` lists, and the 1,476 indicators added on 2027-01-01, which are AUSTRAC's own words.
- Search finds the renamed entries by their older names, such as crypto, unhosted, MSB, SAR and EDD.

## 2027-01-01: five child-exploitation indicators brought back to their sources
Scope: the five entries added on 2026-12-24 that the 2026-12-28 checker list marked as saying more than their quoted source. No new indicators, links or sources. Every touched entry stays `status: draft` and `review.state: unreviewed`; this was an AI check, not a human review.

Quotes added from the AUSTRAC 2022 guide, already cited on each entry
- IND-PRD-076: the low-value, high-frequency digital technology bullet is now quoted. The description keeps AUSTRAC's qualifier, products "that present a risk for child sexual exploitation".
- IND-TXN-189: the mobile phone bullet is now quoted. "Other people" is now "facilitators", as AUSTRAC has it.
- IND-TXN-190: the passage on the victim's age and small payments, and the $5 to $500 range, are now quoted. "May live in different places" is now "various Australian jurisdictions".

Narrowed to the FATF quote already on the entry
- IND-TXN-191: removed "to a higher-risk jurisdiction", which FATF's line does not say. Added its reason, that the consumer may be in a different time zone.
- IND-TXN-192: removed the customer's age and "a short run of payments that then stops". The quote covers only funds running down within hours, and the 2026-12-28 check found the rest in separate FATF bullets.

Not opened: the FATF 2025 report refused the page reader on 2027-01-01, so its two quotes were not checked again. They were last read on 2026-12-28. The new AUSTRAC quotes were read through a web reader, so they carry no snapshot hash.

## 2027-01-01: AUSTRAC / Fintel Alliance indicator extract (draft)
Machine-extracted, unverified. Mapped by `tools/merge_austrac.py` from 2,224 AFI rows. All new or updated entries stay `status: draft` and `review.state: unreviewed`. Citations are tagged `[unverified]`. No snapshot hashes: the extract did not include source bytes.

- Added 1 draft typology: TX-PHOENIX (illegal phoenix activity).
- Added 1,476 draft indicators. 277 AFI rows were merged into existing indicators as extra citations. 406 further rows were clustered onto a newly added indicator. 65 rows were skipped as not observable red flags.
- Catalogue counts: 125 typologies, 2,239 indicators, 179 controls.
- Remaining source gaps: poker venues item is video only; no standalone post-2019 elder financial abuse or tax evasion guide.

## 2026-12-31: weekly ingest review 2026-12-27 (PR #38)
Scope: 123 publications in `ingest/new/2026-12-27.json` only. First drafted on 2026-12-28, then checked against each cited document and corrected on 2026-12-31 before merging. Every added or updated entry is AI-drafted, `status: draft` and `review.state: unreviewed`; the check was an AI check, not a human review.

Added
- 6 canonical indicators: IND-TXN-193 (commercially unreasonable transfer of property formerly held by a designated person), IND-BEH-140 (continued involvement of a designated person in purportedly divested property) and IND-CUS-058 (transfer of a designated person's former property with no apparent business purpose, or to someone without relevant experience), from US Treasury OFAC *Sanctions Advisory: Guidance on Sham Transactions and Sanctions Evasion* (2026-03-31); IND-CPT-075 (transactions with an independent oil refinery that may be handling sanctioned oil), from OFAC *Sanctions Risk of Dealing with Teapot Oil Refineries* (2026-04-28); IND-TXN-194 (payment to a sanctioned state for safe passage through a strait), from OFAC *Sanctions Risks of Iranian Demands for Strait of Hormuz Passage* (2026-08-24); IND-TYP-073 (fake cryptocurrency escrow platform targeting holders of devalued digital tokens), from the INTERPOL Operation HAECHI VII release (2026-12-21).
- 6 typology-indicator links: 3 on SANC-OWNERSHIP (IND-TXN-193, IND-BEH-140, IND-CUS-058), 2 on SANC-OILCAP (IND-CPT-075, IND-TXN-194) and 1 on FR-ADV (IND-TYP-073).

Updated
- Evidence added to 6 existing indicators, with `evidence_basis` left as it was: IND-OWN-026, IND-CPT-052, IND-OWN-002 and IND-BEH-001 (OFAC sham transactions advisory), IND-DOC-056 ("zombie vessels", OFAC teapot refineries alert) and IND-BEH-100 (alleged cash collection and delivery, AFP Taskforce Avarus release, 2026-12-23).
- SANC-OILCAP context on IND-DOC-063 now includes blended and relabelled Iranian oil ("Malaysian blend").
- Sources and link references updated in SANC-OWNERSHIP, SANC-OILCAP, PF-MARITIME and FR-ADV.
- `sources/registry.yaml`: 5 publications recorded. `build/` and `site/` regenerated.

Corrected from the first draft on the ingest branch
- IND-CUS-057 renumbered to IND-CUS-058. The old id belonged to an entry removed on 2026-12-23, and removed ids are not used again. The name no longer says that the transferee lacks a business purpose, which OFAC says of the transfer.
- IND-CPT-075 narrowed to refineries. The first draft joined refineries, brokers, storage companies and local agencies, and its excerpt covered only the brokers. The rest is now context on SANC-OILCAP.
- IND-TXN-194 narrowed to the payment. Marine insurance and other services are now context. "Waterway" was removed. The PF-MARITIME link was removed, because the alert does not describe proliferation financing or vessel identity tactics.
- IND-TYP-073: excerpt extended to cover the whole pattern. The FR-RECOV link was removed, because the release does not say that the victims had lost money to an earlier scam.
- The OFAC passage on evasive answers moved from IND-BEH-002 to IND-BEH-001, which covers questions about ownership and control.
- IND-OWN-026 and IND-BEH-100 now quote the passages that show share transfers and cash couriering.
- The "Malaysian blend" passage became context, because it does not show the vessel-tracking mismatch that IND-DOC-063 describes.

Checks: the three OFAC PDFs match the recorded hashes. The hashes for the AFP and INTERPOL pages are of extracted text and could not be reproduced.

## 2026-12-27: wording brought back to the sources on three indicators
Scope: three entries where a trial of the `source-checker` agent found wording that went further than the cited document. Requested by the maintainer. No new indicators, links, evidence or sources. Every touched entry stays `status: draft` and `review.state: unreviewed`; this was an AI check, not a human review.

Reworded
- IND-TXN-175: Scamwatch describes messages from someone posing as a son or daughter, an account in someone else's name, an amount that may be just under $5,000 and possible later requests for more money. Removed "family member", "fast payment", "unfamiliar", "often" and "rapid". FR-APP and FR-IMP contexts match.
- IND-TXN-187: removed "to confirm that a transfer rail works". AUSTRAC gives a purpose only for the micro-transaction, and none for the test remittances under $10. The FR-IDT context no longer joins test payments to stolen identity documents, which AUSTRAC lists separately.
- IND-CPT-068: removed "counterparty firm", approaches to counterparties and absence from business registries. The FBI alert describes approaches to staff, and checking registries is its advice to readers. The PF-DPRKREV context now separates the tactics the FBI lists from its general warning signs.

## 2026-12-24: a landing page at the front door
No catalogue content changed.
- Added a landing page at `/`. The linkage catalogue moved to `/browse`. Older links, such as `/#ML-MULE`, `/controls#CTL-012` and `/?...`, still open the same entry.
- The page uses the shared header, draft notice, footer, theme choice and design system. `tools/check_design.py` now reads every stylesheet, and `tools/check_site.py` uses the landing page in both themes.
- Every figure on the page is counted from the catalogue when the site is built, and the browser check compares them.
- Removed the concept credit and "not the official website" line that came with the supplied page.
- The 3D model is self-hosted three.js. It loads after the page and is replaced by a drawing where the browser cannot show it.

## 2026-12-24: retrieved sources for the identity and child-exploitation briefings
Scope: the two 18 Dec 2026 research briefings, limited to primary documents retrieved on this date. Existing typology and indicator ids were kept. No new statistic was written that is not in a retrieved page or PDF. AIC T&I 718 could not be retrieved, so its Australia-Philippines value bands were not added. Every touched entry stays `status: draft` and `review.state: unreviewed`.

Added
- 17 canonical indicators: IND-BEH-137 (payments from a family member's or friend's account), IND-BEH-138 (travel spend, a pause, then new accounts opened online), IND-BEH-139 (spyware or surveillance apps), IND-TXN-187 (low-value test payment or remittance), IND-TXN-188 (payments to the same overseas recipient over months or years), IND-TXN-189 (SIM or phone purchases in a higher-risk country), IND-TXN-190 (young recipient paid by unrelated people), IND-TXN-191 (late-night or early-morning transfers to a higher-risk jurisdiction), IND-TXN-192 (young customer's funds depleted within hours), IND-PRD-076 (mobile wallets or frequent low-value digital spend), IND-PRD-077 (travel money card for a higher-risk country), IND-PRD-078 (repeated gift card, gaming credit or top-up payments), IND-PRD-079 (several payment channels used by one customer), IND-GEO-049 (transit-country spend then a higher-risk destination), IND-CPT-073 (remittances withdrawn immediately), IND-CPT-074 (high volume of payments to social media or creator platforms), IND-DOC-073 (stolen identity documents used to access an existing account).
- 24 typology-indicator links: 13 on HT-OCSE, 4 on HT-SEXTORT, 3 on FR-ATO, 2 on FR-IDT and 2 on ML-MULE. FR-ATO also gained AUSTRAC banking-indicator context on the existing IND-CUS-014 link.

Updated
- Snapshot hashes added to the AUSTRAC 2022 child-exploitation guide evidence on IND-BEH-133, IND-BEH-134, IND-BEH-135, IND-CPT-069, IND-CPT-070, IND-CPT-072, IND-GEO-047, IND-TXN-176, IND-TXN-179, IND-TXN-181 and IND-TXN-182. The PDF was downloaded on this date.
- HT-OCSE cites the retrieved FATF 2025 report, the 2026 AUSTRAC posters, the AUSTRAC banking indicators page and the NCA bank-initiative release. HT-OCSE context on IND-TXN-176 and IND-TXN-182 now includes AUSTRAC amount, rounding, Philippines and doll-supplier details from the 2022 guide.
- HT-SEXTORT cites the retrieved FATF report, the AUSTRAC 2022 guide and the Operation Huntsman article. IND-TXN-183 context now includes AUSTRAC's $50 to $1,500 total-payment range.
- ML-MULE cites the retrieved AUSTRAC 2024 student money-mule guide. The landing page is no longer tagged only as reviewed.
- FR-ATO and FR-IDT cite the AUSTRAC banking indicators page, updated 7 Dec 2026.
- `sources/registry.yaml`: publications recorded for the sources above. `build/` and `site/` regenerated.

Not added
- Session-cookie replay, behavioural-biometric shift, a limit increase immediately before a new payee, and a savings or offset sweep: still not in a retrieved primary document.
- AIC T&I 718 value and age findings: the AIC site did not respond.
- IND-TXN-177 was not restored under its old id. FATF's timing indicator is IND-TXN-191, with the AUSTRAC 2019 "no timing pattern" finding kept in the false-positive note.

Primary sources retrieved 2026-12-24: AUSTRAC / Fintel Alliance child sexual exploitation guide (Dec 2022); AUSTRAC student money-mule guide (Jun 2024); AUSTRAC banking suspicious-activity indicators (updated 7 Dec 2026); AUSTRAC CSE risk-indicator and myths posters (Sep 2026); AUSTRAC Operation Huntsman article (20 Apr 2023); FATF OCSE report (2025); UK NCA livestreaming bank initiative (18 May 2026).

## 2026-12-24: one design system for the site
No catalogue content changed.
- Added [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md): one spacing scale, one type scale and one set of layout widths, chosen from Apple's Human Interface Guidelines, Material 3, Fluent 2, Carbon, Atlassian and Ant Design. Every page and component now follows it.
- Added `tools/check_design.py`, which fails on a style outside those rules. The Validate workflow runs it. `tools/check_site.py` now also checks target sizes, and opens each page either side of every layout width.
- Fixed: the header did not line up with the linkage page; opening details on a laptop squeezed the diagram until words broke apart; some small text, field edges and the dark theme's filled buttons were below their contrast minimum; many controls were under 44 px with a mouse.

## 2026-12-24: browser checks and written principles
No catalogue content changed.
- Added `tools/check_site.py`, which uses the built site in Chrome at phone and desktop size, and a `verify` skill that puts every check in one place. The Validate workflow now runs the browser check on each pull request and keeps its screenshots.
- Added [docs/PRODUCT.md](docs/PRODUCT.md) (audience, scope and evidence rules) and [docs/SECURITY.md](docs/SECURITY.md) (threat model).
- Fixed: a damaged link, such as one ending in a stray `%`, left the linkage page loading forever. It now shows the not-found notice.
- `README.md` and `site/README.md` no longer repeat catalogue counts and file sizes, which had gone out of date. `build/REVERSE_INDEX.md` has the current counts.

## 2026-12-23: in-scope sources for the FINTRAC-only indicators
Scope: the 17 indicators from the 2026-12-18 briefing whose only evidence was the FINTRAC alert, after Canada left the key-market scope on 2026-12-14. Requested by the maintainer. Every touched entry stays `status: draft` and `review.state: unreviewed`.

Re-sourced (AUSTRAC evidence added; FINTRAC kept as a second source)
- From the AUSTRAC / Fintel Alliance financial crime guide (Dec 2022): IND-BEH-133, IND-BEH-134, IND-BEH-135, IND-CPT-069, IND-CPT-070, IND-CPT-072, IND-GEO-047, IND-TXN-176, IND-TXN-179, IND-TXN-181, IND-TXN-182.
- From the AUSTRAC / Fintel Alliance activity indicators (Nov 2019): IND-TXN-178.
- Reworded to match AUSTRAC: IND-CPT-069 (adult websites, adult content and related platforms), IND-CPT-072 (domain registration, hosting and file sharing), IND-TXN-176 ("generally under $500" in place of CAD 200), IND-TXN-178 (support-style descriptions, without the unsupported amount-mismatch claim), IND-TXN-182 (supplier payments with children's clothing, toys or accessories; AUSTRAC value range).
- HT-OCSE's AUSTRAC guide source is now tagged as retrieved.

Removed (no in-scope source found)
- IND-CPT-071 (creator-platform payouts), IND-PRD-074 (crypto bought with prepaid or credit cards), IND-TXN-180 (recurring crypto payments to one address): not in the AUSTRAC 2022 guide, the AUSTRAC 2019 indicators or FinCEN FIN-2021-NTC3. The FATF 2025 report could not be read; restore if it supports them.
- IND-TXN-177 (late-evening or early-morning transfers): AUSTRAC's 2019 indicators say there is no pattern in the timing of payments.
- IND-CUS-057 (toy or children's clothing purchases with no dependants): AUSTRAC ties these purchases to child-like doll buyers only; folded into IND-TXN-182.

AUSTRAC excerpts were checked through a web reader; no snapshot hashes, because the PDFs could not be downloaded from the authoring environment.

## 2026-12-22: corrections from the human-requested review of the 7, 14, 19 and 20 Dec batches
Scope: fixes from a review of live AI-drafted entries, requested by the maintainer. Every touched entry stays `status: draft` and `review.state: unreviewed`. No new indicators.

Removed
- IND-BEH-132 (customer continues after a payee-name no-match): duplicate of IND-CPT-019, which already carries the FR-APP and FR-IMP links. The AusPayPlus note reports abandoned payments at one institution and did not support "continuing is the exception". Link on FR-ATO removed.
- CTL-179 (third-party transfer lock on remotely opened accounts): the control had no evidence block and the cited HKMA circular of 4 Dec 2026 could not be found again. Removed from CY-NEOBANK and CY-SYNTHID, with the HKMA references. Restore only after a human retrieves the circular.
- IND-BEH-130 merged into IND-BEH-029 (weak AML governance): its AUSTRAC excerpt is now a second evidence item on IND-BEH-029, whose description now also covers high-risk relationships kept for revenue. XC-INSTITUTIONAL link removed.

Reworded
- IND-TXN-177: removed the "daytime for the recipient" rationale, which FINTRAC does not give.
- IND-GEO-048: the indicator now refers to jurisdictions named in sextortion reporting. FinCEN's list (US SAR subject locations, including the United States) moved to the HT-SEXTORT link context.
- IND-CPT-071: now only the creator-platform payout flag. FINTRAC lists payouts and domain or hosting purchases as separate flags; hosting payments stay with IND-CPT-072.
- IND-OWN-032: removed "or trades abroad with no local subsidiary", which comes from a separate FinCEN red flag; the description now follows the name-sharing red flag.
- IND-BEH-129 and IND-PRD-072 renamed as wagering-operator patterns; `evidence_basis: case_study` because they come from one court penalty, not published red flags.

Re-sourced
- OP-FUELSMUG and its 11 linked indicators (IND-TYP-071, IND-TXN-174, IND-DOC-072, IND-OWN-032, IND-TYP-053, IND-TXN-166, IND-TXN-001, IND-OWN-006, IND-GEO-046, IND-CUS-003, IND-BEH-026) now cite the official English FIN-2026-Alert003 with English excerpts in place of the Spanish translation. Excerpts were checked against the PDF through a web reader; no snapshot hash, because the PDF could not be downloaded from this environment.
- IND-TYP-072 now cites the full EFECTA 2026 report as its main source, alongside the press release.

Relinked
- IND-BEH-128 (super switch after an unsolicited AI call) moved from ML-PENSION to FR-IMP. ASIC treats this as possible misleading conduct, not money laundering or proven fraud.

Not changed
- IND-BEH-136 (formerly IND-BEH-131): its FCA excerpt is verbatim from the "What we found: the cell" section.
- Optional overlaps (IND-PRD-074 / IND-PRD-056, IND-TXN-176 / IND-TXN-091), IND-TXN-185 and IND-PRD-073, and the FINTRAC scope question for the 19 Dec batch, are left for the maintainer.

## 2026-12-21: linkage visual polish and typology browsing
The static site now opens in a light SaaS layout: slate ground, white panels, indigo accent, and the same self-hosted Public Sans. Typology browsing uses domain chips, an instant list filter, active-filter chips, and a grouped typology list instead of a horizontal tab strip. Indicator rows show signal strength and control rows show control type. Deep links, the unknown-hash not-found notice, `/product` and `/about` stay in place. Dark theme remains available.

## 2026-12-21: source links, ingest fetches and site fixes
Updated three typology citations whose previous URLs returned HTTP 404: the FinCEN deepfake alert on CY-SYNTHID, the FinCEN crypto-kiosk notice on CY-ATM, and the UNODC Global Study on Smuggling of Migrants on HT-SMUGGLE. Each replacement URL was retrieved on this date. Added `tools/check_links.py` and a CI link check that fails on HTTP 404/410 and warns on timeouts or regulator 403s.

Weekly ingest: FATF is fetched with headed Chrome because Cloudflare returns HTTP 403 to requests and curl. OFAC recent actions are read from `/recent-actions/index.json` because the HTML listing is now filled in the browser. NASC / Scamwatch already uses the Scamwatch RSS with curl. DFAT remains out of the weekly key-market scan.

The linkage view shows a not-found notice for an unknown hash. Typology tabs keep the full title on touch screens. CI rebuilds `build/` and `site/` and fails if the committed output is stale. The site sends a Content-Security-Policy header and publishes `sitemap.xml`. README catalogue counts now match the current 124 typologies, 747 indicators and 180 controls.

## 2026-12-21: weekly ingest review (PR #21)
Scope: only the 47 items in `ingest/new/2026-12-20.json` on pull request #21 (branch `ingest/2026-12-20`). No broad web search. AI-drafted and unreviewed. Snapshot hashes are SHA-256 of the extracted page text retrieved on 2026-12-21.

Added
- 4 canonical indicators: IND-BEH-131 (unsolicited recruitment outreach directing crypto or fintech staff to clone and run unverified code), IND-CPT-068 (purported recruiting or counterparty firm operates from a newly registered or lookalike domain with sparse digital footprint), IND-TXN-175 (urgent transfer pitched just below daily bank limit after family-impersonation contact), IND-TYP-072 (money laundering-as-a-service infrastructure reused to facilitate sanctions circumvention).
- 1 control: CTL-180 (endpoint detection and ban on executing external recruitment code on corporate or BYOD devices), from FBI IC3 Alert I-121726-PSA (17 Dec 2026).
- 9 typology-indicator links: 2 in PF-DPRKREV (IND-BEH-131, IND-CPT-068), 1 in FR-APP (IND-TXN-175), 2 in FR-IMP (IND-TXN-175, IND-CPT-019), 1 in ML-PMLN (IND-TYP-072), 2 in SANC-ENABLERS (IND-TYP-072, IND-TYP-038) and 1 in OP-TOBACCO (IND-CUS-012).

Updated
- Evidence and review blocks added to 4 existing v0.1 indicators from the new sources: IND-CPT-019 (NASC child-impersonation scam alert, 15 Dec 2026), IND-CUS-012 (AUSTRAC illicit tobacco payment-platform reporting cases, 15 Dec 2026), IND-TYP-038 and IND-OWN-001 (Europol EFECTA 2026 release, 16 Dec 2026).
- Typology `sources` updated with `[agent-retrieved 2026-12-21]` citations on PF-DPRKREV, FR-APP, FR-IMP, ML-PMLN, SANC-ENABLERS and OP-TOBACCO.

Skipped (no new financial crime indicator or typology content)
- Routine regulatory/reform notices, market statistics, corporate/consumer announcements and individual enforcement or criminal notices without new indicator patterns (AUSTRAC reform/education/Pacific plenary notices, ASIC 26-318MR/319MR/320MR/321MR, NCA/AFP operational arrests and convictions, FCA Beauforce/Equifax/retail regulation notices, Europol fugitive/photo/Akira takedown notices, MAS MoU and individual prohibition order, OFSI minor guidance edits, SFC market data, DIA NZ reporting update).

## 2026-12-18: identity takeover, money mules and online child sexual exploitation

Scope: two verified research briefings (identity takeover, identity cloning and money muling; financial indicators of online child sexual exploitation). Indicators were added only where the pattern was not already in the catalogue and a primary document was retrieved on this date. No new statistic was written that is not in a retrieved page or PDF. AUSTRAC HTML and the FATF OCSE report returned HTTP/2 errors or HTTP 403, so those URLs are tagged `[agent-reviewed]` and are not given excerpts. SRC-FINTRAC and SRC-AUSPAYPLUS are registered with `enabled: false` so the weekly key-market ingest does not start scanning them.

Added
- 1 typology: HT-SEXTORT (financially motivated sexual extortion), from FinCEN FIN-2025-NTC2 (8 Sep 2025) and the sextortion section of the FINTRAC Project Shadow alert (Nov 2025). Live-streaming, recorded material, travel and child-like dolls stay on HT-OCSE.
- 26 canonical indicators: IND-TXN-176 to IND-TXN-186, IND-BEH-132 to IND-BEH-136, IND-PRD-073 to IND-PRD-075, IND-GEO-047, IND-GEO-048, IND-CPT-069 to IND-CPT-072, IND-CUS-057. IND-TXN-186, IND-BEH-136 and IND-CPT-072 were renumbered on 2026-12-20 because the weekly ingest on main had already used IND-TXN-175, IND-BEH-131 and IND-CPT-068.
- 34 typology-indicator links: 18 new links on HT-OCSE, 7 on HT-SEXTORT (including existing IND-TXN-001 and IND-TXN-055), 4 on ML-MULE (including existing IND-CPT-060), 3 on CY-ATOMULE, 1 on FR-XBMULE and 1 on FR-ATO.

Updated
- FR-ATO, FR-IDT, CY-SYNTHID and CY-ATOMULE cite the FinCEN identity-trend press release (18 Dec 2026). It reports account takeover as the fastest-growing identity-related fraud typology. It does not list new operational red flags, so no indicator was drafted from it.
- FR-ATO links IND-BEH-132 (customer continues after a Confirmation of Payee no-match), from the Australian Payments Plus note of 8 Jul 2026.
- ML-MULE cites the FCA multi-firm review (23 Sep 2026) and the AUSTRAC international-student mule page. The AUSTRAC page was not retrieved. Context on IND-CUS-002 and IND-BEH-020 records the student and pre-travel pattern without a new indicator. IND-TXN-002 now carries the FCA finding that crypto cash-outs were fewer and larger in value.
- HT-OCSE description now covers travel and child-like dolls and points to HT-SEXTORT. Context on IND-TXN-091 and IND-TXN-004 was widened from the FINTRAC alert. IND-PRD-056 is linked for privacy coins and instant exchanges.

Already in the catalogue, so not given a new id
- Identity takeover and cloning: virtual-camera and injection checks (IND-DOC-016, IND-DOC-005), synthetic or thin-file identities (IND-DOC-009, IND-DOC-006), shared devices and addresses (IND-BEH-012, IND-GEO-011), remote-access tools (IND-BEH-007), unfamiliar logins (IND-BEH-008), credential stuffing (IND-BEH-009), SIM swap (IND-BEH-010), contact change then payment (IND-BEH-011, IND-CUS-014), wallet provisioning (IND-PRD-029), new payee and drain (IND-TXN-064), pass-through (IND-TXN-001), many victims to one account (IND-TXN-003, IND-CPT-007), overseas access (IND-PRD-048) and fraud recalls (IND-CPT-060).
- Session-cookie replay, behavioural-biometric shift, limit-increase-then-payee, savings-offset sweep, and probe-then-sweep were in the identity briefing but not in a document retrieved this run, so they were not added as new canonical indicators.

Not extracted
- AUSTRAC child sexual exploitation guide (Dec 2022), the 2026 activity-indicators page, the international-student mule page, and the FATF OCSE report (HTTP 403). Dollar bands and corridor statistics that appear only in those documents were not copied in. FINTRAC's "often below CAD 200" is used where that sentence was on the retrieved alert.
- Egmont IEWG report: URL cited as `[agent-reviewed]` on HT-OCSE. No separate indicators.

Primary sources retrieved 2026-12-18: UK FCA, Money mules: mule activity and cashing out findings (23 Sep 2026); FINTRAC Project Shadow operational alert (Nov 2025); FinCEN FIN-2025-NTC2 (8 Sep 2025); Australian Payments Plus, Confirmation of Payee anniversary note (8 Jul 2026); FinCEN press release on identity-related suspicious activity (18 Dec 2026).

## 2026-12-14: key-market ingest scope
The weekly scan now reads only Australia, the UK, the US, Hong Kong, Singapore, New Zealand, Interpol, FATF, UNODC and Europol. Canada (FINTRAC), Egmont, the EBA, Wolfsberg and DFAT were removed. A title/URL pre-filter drops routine notices before they reach the pull request. Details are in the pull request.

Removed, because their only evidence was FINTRAC:
- IND-TXN-172, Recurring instalment-style payments to unknown parties following threats
- IND-TXN-173, Spending on short-term lodging, car hire and fuel near incident locations far from the customer's base

No typology or control was left without an in-scope source or a remaining link. Wolfsberg-only and Egmont-only citations were removed. Joint FATF or Interpol publications that also name Egmont were kept.

## 2026-12-14: weekly ingest review (PR #14)
Scope: only the 47 items in `ingest/new/2026-12-14.json` on pull request #14 (branch `ingest/2026-12-14`). No broad web search. AI-drafted and unreviewed. Snapshot hashes are SHA-256 of the extracted page text retrieved on 2026-12-14, or of the PDF bytes for the FinCEN alert and the HKMA circular.

Added
- 1 typology: OP-FUELSMUG (cross-border fuel smuggling and fuel excise evasion, or fiscal fuel theft), from the Spanish translation of FinCEN FIN-2026-Alert003 (30 Jun 2026; listed by the ingest on 11 Dec 2026). The English alert was not already in the repo. Excerpts are verbatim Spanish; the English alert is the official version.
- 7 canonical indicators: IND-BEH-129 (high-risk gambling customer recruited as a paid affiliate or referrer), IND-BEH-130 (high-risk relationships kept for commercial value despite known criminal links), IND-PRD-072 (cash paid into betting accounts by retail-outlet QR code without identifying the depositor), IND-TYP-071 (fuel sale payments from a foreign buyer without an import permit), IND-TXN-174 (same-day payments to a refinery for fuel exports, then matching inbound payments from unpermitted or newly formed firms), IND-DOC-072 (fuel declared as waste oils, lubricants, additives or other goods outside excise), IND-OWN-032 (small new company shares a name with a foreign company or trades abroad with no local subsidiary).
- 1 control: CTL-179 (third-party transfer lock on remotely opened accounts until authoritative identity re-verification), from the HKMA circular on iAM Smart step-up authentication (4 Dec 2026).
- 17 typology-indicator links: 11 in OP-FUELSMUG (4 new indicators and IND-TYP-053, IND-TXN-166, IND-TXN-001, IND-OWN-006, IND-GEO-046, IND-CUS-003, IND-BEH-026), 2 in ML-CASINO (IND-BEH-129, IND-PRD-072), 1 in XC-INSTITUTIONAL (IND-BEH-130), 1 in EC-WASTE (IND-DOC-052), 1 in FR-SCOMP (IND-PRD-001) and 1 in ML-REALESTATE (IND-PRD-001).

Updated
- Evidence and review blocks added to existing indicators: IND-BEH-029 (AUSTRAC: board and senior management oversight failures); IND-TYP-053, IND-TXN-166, IND-TXN-001, IND-OWN-006, IND-GEO-046, IND-CUS-003 and IND-BEH-026 (FinCEN fuel alert); IND-DOC-052 (Europol hazardous waste network; description widened to cover shipments declared as leaving for treatment abroad that never leave); IND-PRD-001 (NCA: scam-centre money used to buy London property without a mortgage).
- CTL-179 added to the IND-TXN-011 link in CY-NEOBANK and the IND-DOC-016 link in CY-SYNTHID, with the HKMA circular as a reference and a source on both typologies.
- New sources: AUSTRAC Entain penalty on ML-CASINO and XC-INSTITUTIONAL (and a reference on the IND-BEH-029 link); Europol waste release on EC-WASTE; NCA UWO release on FR-SCOMP and ML-REALESTATE.
- `sources/registry.yaml`: 5 publications recorded. `build/` and `site/` regenerated.

Screened, nothing extracted
- FinCEN FBAR deadline extension, OFAC recent actions (7-10 Dec 2026; designation lists and general licences), MAS 5-cent coin letter, MAS simplified insurance advice framework and MAS-NFRA roundtable, HKMA RMB liquidity facility, credit card and reputation risk SPM revisions and the SFC-HKMA product survey, and EBA prudential, resolution and data items (7-9 Dec 2026) have no financial crime indicators.
- MAS/SPF joint statement (4 Dec 2026) is a conviction of a former REIT manager CEO for failing to disclose material information to the exchange. It is listed-company disclosure misconduct with no financial crime red flag for this library.
- EBA online banking consumer factsheet (8 Dec 2026) and the EBA financial education repository give consumer tips (verify a provider is authorised, be wary of sponsored influencer content) with no indicator an institution can monitor; unregistered operators are already covered in FR-PONZ.
- FINTRAC/SPVM money laundering search of a Quebec jewellery business (page dated 8 Dec 2026, in French) gives no method details. NCA people smuggling arrest (9 Dec 2026), cannabis ferry concealment, meth conspiracy charges, drug-facilitated sexual assault operation and cyber exercise, and Europol hate-speech, MEDUSA and suspect-identification items report operations only; HT-SMUGGLE and OP-DRUGS already cover them.
- FCA: Hunter Jones asset freeze (11 Dec 2026) is an unauthorised loan-note promotion case already covered by FR-PONZ; the Grosvenor Funding refusal of Annex 1 registration (bridging lenders) states no red flags; listing rules, tokenisation, home and travel insurance and the website blog have no financial crime content.
- ASIC: debt collection report REP 850 (26-315MR) is consumer conduct; the Millinium AFS licence suspension (26-313MR) is for missed audit and financial-report lodgements; the other ASIC items (bans, a disqualification, a discontinued charge, reporting penalties, managed fund consultation) have no new red flags.
- UNODC Myanmar opium survey (10 Dec 2026) is cultivation data with no financial indicators; UNODC Mozambique youth cyber resilience has none.
- Not fetched by the ingest (quarantined on 2026-12-14): FATF (HTTP 403), NASC / Scamwatch and DFAT (no publications parsed).

Primary sources: AUSTRAC, Entain ordered to pay $185 million penalty (10 Dec 2026); FinCEN FIN-2026-Alert003, Spanish translation (30 Jun 2026); Europol, hazardous waste trafficking network (10 Dec 2026); UK NCA, Luxury London properties forfeited following two further UWOs (8 Dec 2026); HKMA, Circular on Adoption of iAM Smart Step-up Authentication (4 Dec 2026).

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

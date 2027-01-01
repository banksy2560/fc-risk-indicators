# Human review queue

Borderline merges made by AI clustering. Each typology link keeps its `legacy_id` (v0.1 id), so any merge can be split out. Reviewers should be independent of the drafting process.

## Indicator merges to confirm
- **Behavioural:** FR-APP-003 into "unable to explain purpose" cluster; ML-MULE-004 / HT-TRAFFICK-006 with FR-VULN-002 (coached or accompanied); HT-FORCEDLAB-002 and CY-GIGPLAT-005 into third-party-controlled account; CY-NEOBANK-006 into remote access; ML-HVG-004 with ML-REALESTATE-004; ML-MULE-002 with ML-SHELL-008; OP-CYBERPROC-005 with CY-ATOMULE-001.
- **Transaction:** CY-NEOBANK-003 and CY-PREPAID-002 into many-unrelated-senders; ML-REALESTATE-005 into high-value cash purchases; TF-HAWALA-003 and OP-DRUGS-001 into split cash deposits; CY-UNHOSTED-006 into cash-then-onward; TF-NPO-004 and ML-NPO-003 into pass-through; PF-CORRESP-007 into sudden volume; CY-GIGPLAT-008 with CY-PREPAID-001; informal cash-supplier cluster (EC-LOGGING-004, EC-MINING-003, EC-WASTE-005, EC-WILDLIFE-006).
- **Customer / ownership:** CY-SYNTHID-008 into shared contact details; ML-MULE-003 into profile mismatch; HT-TRAFFICK-008 into revenue vs staffing; ML-MULE-009 into multiple identities; EC-FISHING-004 into layered structures; PF-CORRESP-004 and ML-CASHBIZ-006 into "BO cannot be identified"; OP-DRUGS-009 into new entity with large flows; PF-MARITIME-004 into short-lived entities.
- **Counterparty / geographic:** XC-TXN-BEHAVIOUR-011 into adverse media; ML-CASHBIZ-005 and ML-GATEKEEPER-002 into third-party payments; CY-UNHOSTED-008 and ML-CORRBANK-002 into high-risk jurisdiction; CY-PAYFAC-007 into unrelated-jurisdiction; delivery-to-forwarder cluster; BC-KICKBACK-007 with FR-INSD-007; OP-GAMBLE-001 with unlicensed-operator cluster.
- **Document / product / typology-specific:** ML-TBML-002 and PF-TRADEFIN-004 in trade-document inconsistency; OP-COUNTER-001 with OP-TOBACCO-005; TF-EXTORT-007 with TF-NPO-007; five-way mixer cluster (CY-DARKNET-004, CY-RANSOM-005, CY-NFTGAME-008, CY-MIXER-004, CY-DEFI-008).

## Control merges to confirm
- "Customer enquiry" (about 14 explain/justify/purpose variants) and "Profile-versus-activity deviation" (about 40 variants) are broad merges.
- "Typology-based scenario design" absorbed about 15 near-synonym groups, including one-off rules (straw purchase, gift card, youth account).
- "Product-specific misuse surveillance" bundles insurance, securities, safe-deposit and prepaid mechanisms; "Sector-tailored EDD" absorbs NPO, MSB, dealer, waste and sports EDD. Consider splitting.
- Family `corrective_response` has a single control; consider folding into `investigation_reporting`.

## Control gaps (no suitable catalogue control)
- IND-BEH-029 (weak AML governance): no independent programme-effectiveness testing control.
- IND-BEH-030 (alert backlog): no alert-queue ageing and capacity-forecasting control.
- Institutional-governance indicators lean on CTL-175 (sampling QA) as the only detective option.

- No control for order-book / spoofing surveillance (OP-MKTABUSE).
- No control for licensing or change-in-control fit-and-proper review (XC-COMPLICITFI).
- No control for court-record and legal-dispute verification (ML-SHAMLEGAL).
- No control for safe-deposit-box access logging (ML-FREEPORT) or transfer-pricing / arm's-length benchmarking (TX-TRANSFERPRICE).
- No control for cross-border real-time freeze or recall coordination between institutions (FR-XBMULE); closest are CTL-103 and CTL-107.
- No control for scam-compound infrastructure or telecoms-spend monitoring (FR-SCOMP); closest are CTL-042 and CTL-053.
- No control for unified fraud and AML risk view across silos (themes from FATF fraud-priority commentary, unconfirmed).
- Controls linked as "closest fit" for the above are approximate; refine when new controls are added.

## Added in this release (AI-drafted, unreviewed, sources unverified)
FR-SCOMP, FR-XBMULE, OP-MKTABUSE, XC-COMPLICITFI, ML-SHAMLEGAL, ML-SPORTS, ML-FREEPORT, ML-PENSION, TX-TRANSFERPRICE. Source: coverage gaps from the reference review and approved by the maintainer.

## Added by weekly scan 2026-11-27 (AI-drafted, unreviewed, sources retrieved)
Maker/checker pending for 33 new indicators (`review.state: unreviewed`), 6 new typologies (ML-CUCKOO, OP-PAYTEXT, OP-SCAMBLE, CY-GUARANTEE, SANC-SETTLE, FR-RECOV), 1 new control (CTL-178) and new links in FR-SCOMP, FR-IMP, FR-VULN, SANC-CRYPTO, ML-TBML, OP-GAMBLE, ML-CASINO, CY-PAYFAC, OP-EXTORT. See [CHANGELOG.md](CHANGELOG.md).
- Check that the AUSTRAC cuckoo smurfing (2021) and payment text field (2021) guides are still current; their landing pages were updated in March 2026.
- CTL-178 partly fills the FR-SCOMP telecoms/infrastructure-spend control gap above; confirm or refine.
- IND-TXN-172 and IND-TXN-173 were removed in December 2026. Their only evidence was a FINTRAC bulletin, and Canada is outside the key-market scope.
- SANC-SETTLE is drawn from one source (FinCEN); add UK, EU or Australian sanctions authority material before approval.

## Added by monthly fallback scan 2026-12-01 (AI-drafted, unreviewed, sources retrieved)
Maker/checker pending for the Scamwatch evidence merged into IND-BEH-122 (`review.state: unreviewed`), new Scamwatch evidence on the existing indicator IND-BEH-007, the updated FR-IMP link and a new source on ML-PMLN. See [CHANGELOG.md](CHANGELOG.md).
- The Scamwatch consumer alert is additional evidence on IND-BEH-122, alongside the FinCEN scam-centre alert. Confirm that combined basis before approval.
- IND-BEH-007 is a v0.1 indicator. The `evidence` and `review` blocks added to it cover only the new Scamwatch source, not the original draft.
- Snapshots for this run hash the extracted page text. The ingest Action could not fetch these sources, and scripted downloads from the box were also blocked, so check them against the live pages.

## Added by weekly ingest review 2026-12-07 (AI-drafted, unreviewed, sources retrieved)
Maker/checker pending for the new typology FR-CARGO, 3 new indicators (IND-BEH-128, IND-OWN-031, IND-TYP-070, `review.state: unreviewed`), new evidence on IND-CPT-026, IND-TXN-101, IND-PRD-003, IND-TYP-053 and IND-CPT-033, and new links in FR-CARGO, ML-PENSION and FR-SCOMP. See [CHANGELOG.md](CHANGELOG.md).
- FR-CARGO rests on one Europol news release; read the full Spotlight report before approval.
- IND-BEH-128 comes from ASIC warnings about lead generation, which ASIC treats as possible misleading conduct rather than proven fraud. Confirm it belongs in ML-PENSION or move it to a conduct or scam typology.
- IND-PRD-003, IND-TXN-101, IND-TYP-053, IND-CPT-026 and IND-CPT-033 are v0.1 indicators. Their new `evidence` and `review` blocks cover only the new sources, and two canonical descriptions were widened (IND-PRD-003 lead generators; IND-TYP-053 fuel). Check the wider wording still fits the other typologies that link them.
- IND-TXN-101 was written for cash businesses; its description now also covers sales receipts without matching supplier or carrier costs.

## Added by weekly ingest review 2026-12-14 (AI-drafted, unreviewed, sources retrieved)
Maker/checker pending for the new typology OP-FUELSMUG, 7 new indicators (IND-BEH-129, IND-BEH-130, IND-PRD-072, IND-TYP-071, IND-TXN-174, IND-DOC-072, IND-OWN-032, `review.state: unreviewed`), the new control CTL-179, new evidence on IND-BEH-029, IND-TYP-053, IND-TXN-166, IND-TXN-001, IND-OWN-006, IND-GEO-046, IND-CUS-003, IND-BEH-026, IND-DOC-052 and IND-PRD-001, and new links in OP-FUELSMUG, ML-CASINO, XC-INSTITUTIONAL, EC-WASTE, FR-SCOMP, ML-REALESTATE, CY-NEOBANK and CY-SYNTHID. See [CHANGELOG.md](CHANGELOG.md).
- OP-FUELSMUG rests on one source, the Spanish translation of FinCEN FIN-2026-Alert003. Its excerpts are verbatim Spanish. Check them against the official English alert, and consider citing the English version and FinCEN's May 2025 oil smuggling alert (FIN-2025-Alert002) before approval. The red flags are US-Mexico specific (SENER and CNE permits, IEPS tax); the canonical wording is generalised to any import permit and fuel excise.
- Domain choice: OP-FUELSMUG sits in `other_predicate` beside OP-TOBACCO (excise goods smuggling). It could instead go in `tax_evasion` beside TX-VATFRAUD.
- IND-BEH-129, IND-BEH-130 and IND-PRD-072 come from a single court-ordered penalty (AUSTRAC v an online wagering operator). They describe control failures the court found, not typologies AUSTRAC published as red flags. IND-BEH-130 is an institutional indicator; confirm it is not already covered by IND-BEH-029.
- CTL-179 overlaps CTL-072 (staged limits for new accounts) and CTL-001 (trusted digital identity). It is kept separate because the HKMA model is a full block on third-party transfers until an authoritative identity check passes, not a limit. Merge it if reviewers prefer. It is linked only in CY-NEOBANK and CY-SYNTHID; FR-XBMULE or ML-MULE may also fit.
- IND-DOC-052 was written for duty-suspended goods (OP-TOBACCO); its description now also covers waste declared as shipped abroad for treatment that never leaves. Check it still fits OP-TOBACCO, or split out a waste-specific indicator.
- IND-PRD-001 now has NCA evidence from a case where a foreign national convicted abroad bought London property without a mortgage. The NCA describes the funds as allegedly laundered; the UWO cases ended in settlements, not convictions in the UK.
- IND-TYP-053, IND-TXN-001, IND-OWN-006, IND-CUS-003, IND-BEH-026, IND-BEH-029, IND-DOC-052 and IND-PRD-001 are v0.1 indicators. Their new `evidence` and `review` blocks cover only the new sources, not the original drafts. `taxonomy_nodes` on these indicators now list every typology that links them.

## 2026-12-21 scan (PR #21)
- Maker/checker review pending for 4 new canonical indicators (IND-BEH-131, IND-CPT-068, IND-TXN-175, IND-TYP-072), 1 new control (CTL-180), updated evidence blocks on 4 existing indicators (IND-CPT-019, IND-CUS-012, IND-TYP-038, IND-OWN-001) and 9 new typology-indicator links across PF-DPRKREV, FR-APP, FR-IMP, ML-PMLN, SANC-ENABLERS and OP-TOBACCO. See [CHANGELOG.md](CHANGELOG.md).
- IND-BEH-131 and IND-CPT-068 (FBI IC3 I-121726-PSA, TraderTraitor CITA Lab campaign) are linked to PF-DPRKREV. Reviewers may also consider linking them to CY-ATO or OP-CYBERPROC if the repo expands to non-DPRK recruitment-lure crypto heists.
- CTL-180 (endpoint detection and ban on executing external recruitment code on corporate or BYOD devices) is an information-security/endpoint control placed in `controls/data_and_technology.yaml`. Confirm whether it stays distinct from CTL-177 (privileged access and user-activity monitoring).
- IND-TXN-175 (urgent transfer just under a common daily limit after a message from someone posing as the customer's child) references AUD 5,000 as an example from the Australian NASC alert; canonical wording is generalised to any daily transfer limit. Confirm it is distinct enough from IND-TXN-063 (first high-value payment to new payee under time pressure).
- IND-TYP-072, IND-TYP-038 and IND-OWN-001 cite the Europol EFECTA 2026 press release (16 Dec 2026). Once the full EFECTA 2026 PDF is ingested or reviewed, consider replacing or supplementing the press-release excerpts with page-level report citations.
- IND-CPT-019, IND-CUS-012, IND-TYP-038 and IND-OWN-001 are v0.1 indicators; their new `evidence` and `review` blocks cover only the 2026-12-21 sources, not the original v0.1 drafts.

## 2026-12-22 corrections (human-requested review)
- Restore CTL-179 only after a human retrieves the HKMA iAM Smart step-up circular (cited as 4 Dec 2026) and adds an evidence block.
- New FinCEN English and EFECTA report excerpts have no snapshot hashes; check them against the PDFs before approval.
- Done 2026-12-23: the 17 FINTRAC-only indicators were re-sourced to AUSTRAC (12) or removed (5). Check the new AUSTRAC excerpts against the PDFs, which have no snapshot hashes.
- Maintain an Australian jurisdiction list for IND-GEO-048 from current AUSTRAC, AFP and FinCEN reporting (TBC).

## 2026-12-24 retrieved-source update for the identity and child-exploitation briefings
- Maker/checker pending for 17 new indicators and the new links on HT-OCSE, HT-SEXTORT, FR-ATO, FR-IDT and ML-MULE. See [CHANGELOG.md](CHANGELOG.md).
- IND-TXN-191 (late-night or early-morning transactions) rests on FATF 2025, and since 2027-01-01 covers timing only. AUSTRAC's 2019 activity indicators said there is no pattern in payment timing; the sentence after it is about payments on one day, consecutive days or weeks apart, and the report does not mention time of day. Confirm the indicator should stay, with that qualifier, or be withdrawn.
- IND-TXN-192 no longer mentions the customer's age or payments that then stop, because its FATF quote covers neither. If a reviewer wants them back, quote the FATF bullets that give them.
- IND-TXN-190 describes a young recipient receiving payments. Confirm the wording stays victim-centred and that staff guidance on HT-OCSE is enough.
- FATF excerpts have no snapshot hash because the PDF returned HTTP 403 to scripted download. Check them against the report before approval.
- AIC T&I 718 was not retrieved. Do not add its value bands until the paper is read.
- IND-BEH-138 uses a student-departure pattern from the AUSTRAC 2024 guide. Confirm it is not already covered by IND-BEH-020.

## Added 2027-01-01: AUSTRAC / Fintel Alliance extract (AI-drafted, unverified)
Maker/checker pending for TX-PHOENIX and 1,476 new draft indicators. Mapping decisions are in `ingest/austrac-fintel-map.json`. See [CHANGELOG.md](CHANGELOG.md).
- New indicators use `severity: medium` because the source lists do not rate signal strength.
- Controls on new links are existing catalogue controls chosen by indicator category, or reused from an earlier link of the same indicator. Confirm or replace.
- Phrase and cluster merges are AI judgements. Split any merge that joined distinct patterns.
- 65 AFI rows were skipped (demographics, definitions, fragments, SMR grounds, control advice). Restore any that a reviewer treats as a red flag.
- TX-PHOENIX overlaps TX-PAYROLL on labour-hire and successor-company patterns. Confirm it should stay separate.
- Conveyancer poster rows were mapped to ML-REALESTATE. TCSP poster rows were mapped to ML-TCSP.

## Data quality
- Singleton indicators kept original wording and some generic default `detection_type` / `data_sources` / `false_positive_notes`.
- All citations are unverified (see README).

## Added by weekly scan 2026-12-27 (AI-drafted, unreviewed, sources retrieved)
Maker/checker pending for 6 new canonical indicators (`IND-TXN-193`, `IND-BEH-140`, `IND-CUS-058`, `IND-CPT-075`, `IND-TXN-194`, `IND-TYP-073`), 6 evidence updates (`IND-OWN-026`, `IND-CPT-052`, `IND-OWN-002`, `IND-BEH-001`, `IND-DOC-056`, `IND-BEH-100`) and 6 new typology links across `SANC-OWNERSHIP`, `SANC-OILCAP` and `FR-ADV`. See [CHANGELOG.md](CHANGELOG.md).
- `IND-DOC-056`: the "zombie vessels" evidence stays here, because reporting a scrapped vessel's details is a form of the identity spoofing that the entry already covers. Confirm, or split it into its own indicator.
- `IND-TXN-194`: no typology covers payments to a sanctioned state's maritime bodies. `SANC-OILCAP` is the nearest. Confirm the link, or move it if a better typology is added.
- `IND-CPT-075` and `IND-TXN-194`: the names leave out the source's country (China and Iran) and place (Shandong Province, Strait of Hormuz). Both are in the link context.
- `IND-CPT-075`: brokers with a generic stated business purpose are context only. `IND-DOC-046` (generic or inconsistent business activity) could be linked to `SANC-OILCAP` instead.
- `IND-TYP-073` rests on one INTERPOL media release, which refers to a Purple Notice issued by NCB Abuja. Add FIU or regulator guidance when published.
- `IND-BEH-100`: the AFP release reports allegations before the courts. `ML-BULKCASH` does not link this indicator and could.
- `IND-TXN-134` (asset transfers shortly before or after designation) could take the OFAC passage on transfers completed close in time to a designation.
- OFAC's 2026-12-27 ingest batch included 100 items backfilling 2002-2026 recent actions; triage focused on the 2026 advisories and alerts (Sham Transactions, Teapot Oil Refineries, Strait of Hormuz Passage; Iran FFI notice 2026-10-05 and Cuba alert 2026-09-29 reviewed with no new standalone indicators). HK SFC cybersecurity resilience press release `26PR217` (2026-12-21) was reviewed at press-release level; revisit if the three underlying circulars are ingested directly.

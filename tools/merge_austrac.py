#!/usr/bin/env python3
"""Map the AUSTRAC / Fintel Alliance indicator extract onto this catalogue.

The extract is machine-made and unverified. This script:
  - skips items that are not observable red flags
  - maps each remaining item to an existing typology (or a draft typology)
  - merges an item into an existing indicator when the pattern is essentially the same
  - otherwise adds a draft indicator
  - attaches the AUSTRAC / Fintel citation, marked unverified
  - links existing controls only where the mapping is already used in this catalogue

Usage:
  python3 tools/merge_austrac.py . --source /path/to/austrac-fintel [--dry-run]

Re-running is safe: AFI ids already recorded in ingest/austrac-fintel-map.json are left alone
unless --force is passed. --force rebuilds from the current YAML, so run it only on a clean tree.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict
from copy import deepcopy
from pathlib import Path

import yaml

_SCRIPT = Path(__file__).resolve().parent
if str(_SCRIPT) not in sys.path:
    sys.path.insert(0, str(_SCRIPT))
from catalogue_ids import format_catalogue_id, max_serial_in_text  # noqa: E402

ADDED_IN = "2027-01-01-austrac"
RETRIEVED = "2027-01-01"
SOURCE_ID = "SRC-AUSTRAC"
DEFAULT_SOURCE = Path("/cursor/stores/bot/fc-research/austrac-fintel")

CAT_FILE = {
    "customer": "indicators/customer.yaml",
    "transaction": "indicators/transaction.yaml",
    "geographic": "indicators/geographic.yaml",
    "product_channel": "indicators/product_channel.yaml",
    "behavioural": "indicators/behavioural.yaml",
    "ownership_structure": "indicators/ownership_structure.yaml",
    "document": "indicators/document.yaml",
    "counterparty": "indicators/counterparty.yaml",
    "typology_specific": "indicators/typology_specific.yaml",
}
CAT_PREFIX = {
    "customer": "IND-CUS",
    "transaction": "IND-TXN",
    "geographic": "IND-GEO",
    "product_channel": "IND-PRD",
    "behavioural": "IND-BEH",
    "ownership_structure": "IND-OWN",
    "document": "IND-DOC",
    "counterparty": "IND-CPT",
    "typology_specific": "IND-TYP",
}
# Existing catalogue controls already used for this kind of observation. No new controls.
CAT_CONTROLS = {
    "customer": ["CTL-023", "CTL-014"],
    "transaction": ["CTL-037", "CTL-042"],
    "geographic": ["CTL-045", "CTL-023"],
    "product_channel": ["CTL-150", "CTL-042"],
    "behavioural": ["CTL-170", "CTL-042"],
    "ownership_structure": ["CTL-005", "CTL-023"],
    "document": ["CTL-002", "CTL-023"],
    "counterparty": ["CTL-032", "CTL-048"],
    "typology_specific": ["CTL-171", "CTL-042"],
}
CAT_DETECT = {
    "customer": ["kyc_review", "investigator_judgement"],
    "transaction": ["transaction_monitoring"],
    "geographic": ["transaction_monitoring", "kyc_review"],
    "product_channel": ["kyc_review", "transaction_monitoring"],
    "behavioural": ["customer_behaviour", "investigator_judgement"],
    "ownership_structure": ["kyc_review"],
    "document": ["document_review"],
    "counterparty": ["screening", "transaction_monitoring"],
    "typology_specific": ["investigator_judgement", "transaction_monitoring"],
}
CAT_DATA = {
    "customer": ["kyc_profile"],
    "transaction": ["account_transactions"],
    "geographic": ["account_transactions", "kyc_profile"],
    "product_channel": ["account_transactions", "onboarding_logs"],
    "behavioural": ["kyc_profile", "account_transactions"],
    "ownership_structure": ["kyc_profile"],
    "document": ["kyc_files"],
    "counterparty": ["account_transactions", "adverse_media"],
    "typology_specific": ["account_transactions", "kyc_profile"],
}

# Crime type -> default typology. Sector lists are refined by indicator text.
CRIME_TYPOLOGY = {
    "Illegal phoenix activity": "TX-PHOENIX",
    "Child sexual exploitation": "HT-OCSE",
    "NDIS fraud": "FR-PROC",
    "Cuckoo smurfing": "ML-CUCKOO",
    "Technology-facilitated abuse / Payment text misuse": "OP-PAYTEXT",
    "Emergency and disaster payment fraud": "FR-PROC",
    "Forced sexual servitude / Modern slavery": "HT-TRAFFICK",
    "Digital currency / Virtual asset crime": "CY-UNHOSTED",
    "Ransomware": "CY-RANSOM",
    "Trade-based money laundering": "ML-TBML",
    "Money mules": "ML-MULE",
    "Scambling / Online gambling scams & micro-laundering": "OP-SCAMBLE",
    "Investment scams": "FR-PONZ",
    "Fraud / Identity takeover": "FR-ATO",
    "Terrorism financing / NPO abuse": "TF-NPO",
    "Terrorism financing": "TF-LONEACTOR",
    "ML/TF (Real estate sector)": "ML-REALESTATE",
    "ML/TF (Real estate sector – Tranche 2)": "ML-REALESTATE",
    "ML/TF (Bullion sector)": "ML-HVG",
    "ML/TF (Precious metals & stones – Tranche 2)": "ML-HVG",
    "ML/TF (Gambling / Bookmakers)": "ML-CASINO",
    "ML/TF (Online wagering)": "ML-CASINO",
    "ML/TF (Pubs and clubs)": "ML-CASINO",
    "ML/TF (Financial planners)": "ML-INSSEC",
    "ML/TF (Life insurance)": "ML-INSSEC",
    "ML/TF (Securities and derivatives)": "ML-INSSEC",
    "ML/TF (Superannuation)": "ML-PENSION",
    "ML/TF (Accountants – Tranche 2)": "ML-GATEKEEPER",
    "ML/TF (Legal professionals – Tranche 2)": "ML-GATEKEEPER",
    "ML/TF (Remittance sector)": "CY-MVTS",
    "ML/TF (Non-bank lenders)": "ML-LOANBACK",
    "ML/TF (Banking sector)": None,  # content / cross-cutting
    "Money laundering": None,
    "General ML/TF & suspicious activity": None,
    "COVID-19 fraud & ML": None,
    "Illegal wildlife trafficking": "EC-WILDLIFE",
    "ML/TF (Casino sector)": "ML-CASINO",
    "ML/TF (Conveyancers – Tranche 2)": "ML-REALESTATE",
    "ML/TF (Trust and company service providers – Tranche 2)": "ML-TCSP",
}

# Keyword refinements, applied after the crime-type default. First match wins.
TEXT_TYPOLOGY = [
    (r"\bcuckoo\b", "ML-CUCKOO"),
    (r"\bmule|money mule|international student", "ML-MULE"),
    (r"\bransom", "CY-RANSOM"),
    (r"\bmixers?\b|\btumbl|\bprivacy coins?\b|chain.?hop", "CY-MIXER"),
    (r"wildlife|reptile|poach|exotic pet", "EC-WILDLIFE"),
    (r"\bcasino\b|electronic gaming|\begm\b", "ML-CASINO"),
    (r"conveyanc", "ML-REALESTATE"),
    (r"trust and company service|\btcsp\b", "ML-TCSP"),
    (r"\bunhosted|peer-to-peer exchange|p2p exchange", "CY-UNHOSTED"),
    (r"\bcrypto atm|kiosk", "CY-ATM"),
    (r"\bdefi\b|bridge|cross-chain", "CY-DEFI"),
    (r"\bscambl", "OP-SCAMBLE"),
    (r"payment text|payment description|free.?text", "OP-PAYTEXT"),
    (r"child sexual|live.?distance|live.?stream.*abuse|child.?like doll", "HT-OCSE"),
    (r"sexual servitude|forced labour|modern slavery|traffick", "HT-TRAFFICK"),
    (r"\bndis\b", "FR-PROC"),
    (r"emergency or disaster|disaster payment", "FR-PROC"),
    (r"phoenix", "TX-PHOENIX"),
    (r"trade.?based|over- or under-invoic|bill of lading|letter of credit", "ML-TBML"),
    (r"\breal estate|property purchase|conveyanc", "ML-REALESTATE"),
    (r"\bbullion|precious metal|precious stone", "ML-HVG"),
    (r"\bcasino|wager|betting|poker|pubs and clubs", "ML-CASINO"),
    (r"superannuation|pension|rollover", "ML-PENSION"),
    (r"life insurance|financial planner|securities and derivatives", "ML-INSSEC"),
    (r"\bremittance|money transfer business", "CY-MVTS"),
    (r"not-for-profit|\bnpo\b|charit", "TF-NPO"),
    (r"terroris", "TF-LONEACTOR"),
    (r"investment scam|ponzi|guaranteed return", "FR-PONZ"),
    (r"identity takeover|account takeover|stolen identity", "FR-ATO"),
    (r"\bstructuring\b|just below.{0,20}threshold|under \$10,?000|just below \$10,000", "ML-STRUCT"),
    (r"shell compan|front compan", "ML-SHELL"),
    (r"hawala|informal value", "ML-HAWALA"),
    (r"loan.?back|early loan payout|repay the entire loan", "ML-LOANBACK"),
]

# High-precision merges onto existing indicators. First match wins.
PHRASE_RULES = [
    (r"\badverse media\b", "IND-CUS-003"),
    (r"known crime organisation|linked to a known crime|prior regulatory, criminal", "IND-CUS-004"),
    (r"identification information that is false|false, misleading, vague|forged or fake documentation|stolen, forged or fake", "IND-DOC-005"),
    (r"inconsistenc(?:y|ies) in (?:information|identification)|differs from the identification", "IND-DOC-006"),
    (r"stolen identity documents", "IND-DOC-073"),
    (r"reluctant to provide (?:id|identification|kyc)|refuses? (?:and/or |or )?reluctant to provide ident|declines to provide identification", "IND-BEH-002"),
    (r"cannot explain (?:wealth|source)|can.?t explain source of funds|unable to provide a reasonable explanation for (?:their )?source", "IND-BEH-003"),
    (r"sources? of (?:funds|wealth).{0,50}inconsistent|lifestyle inconsistent with income|wealth or spending inconsistent", "IND-CUS-001"),
    (r"activity inconsistent with (?:their |the )?(?:customer )?profile|does not (?:match|correlate with) (?:the )?(?:customer )?profile", "IND-TXN-013"),
    (r"directed by a third party|accompanied.{0,20}third party|appears to act on behalf of others|coached, pressured", "IND-BEH-004"),
    (r"account (?:controlled|operated|used) by (?:someone|a person) other", "IND-BEH-005"),
    (r"beneficial owner(?:ship)?.{0,40}(?:cannot|difficult|hard|opaque)|difficult to identify (?:the )?(?:true )?beneficial|opaque beneficial ownership", "IND-OWN-005"),
    (r"nominee director|nominee shareholder", "IND-OWN-001"),
    (r"complex (?:company|trust|layered)|multiple layers of related companies|unusually complex financial network", "IND-OWN-002"),
    (r"cash.deposits?.{0,40}(?:under|below) \$10,?000|under the \$10,000 reporting|just below.{0,20}threshold", "IND-TXN-006"),
    (r"cash deposits.{0,50}(?:multiple branches|across (?:the )?(?:same or )?multiple|different locations|various branches)", "IND-TXN-007"),
    (r"same depositor conducting multiple deposits into third party|one card or phone number used to make cash deposits", "IND-TXN-169"),
    (r"cash deposits matching an incoming international|expecting an overseas transfer instead receives domestic", "IND-TXN-168"),
    (r"cash deposits.{0,30}(?:far from|different state)", "IND-GEO-046"),
    (r"(?:use of |through |via |using )?(?:mixers?|tumblers?|privacy coins?|chain-hopping)", "IND-PRD-056"),
    (r"unhosted wallets?", "IND-TXN-056"),
    (r"same external wallet|same (?:external )?wallet address", "IND-TYP-001"),
    (r"over- or under-invoic", "IND-TXN-020"),
    (r"trade documents inconsistent|discrepanc(?:y|ies) on official documentation", "IND-DOC-020"),
    (r"non-face-to-face|limited face-to-face|avoids face-to-face|remote buyers", "IND-PRD-002"),
    (r"cash-intensive business", "IND-CUS-013"),
    (r"non-residents?, particularly from high-risk|non-resident customer", "IND-CUS-017"),
    (r"politically exposed|\bpep\b", "IND-CUS-016"),
    (r"rapid(?:ly)? (?:pass|move|forward)|pass-through of received|funds immediately (?:withdrawn|transferred)", "IND-TXN-001"),
    (r"unrelated third part(?:y|ies)|payments from or to unrelated", "IND-CPT-058"),
    (r"many unrelated (?:senders|payers)|multiple (?:unrelated )?senders", "IND-TXN-004"),
    (r"low-value test|test remittances under \$10", "IND-TXN-187"),
    (r"gift cards?, gaming credits|prepaid mobile", "IND-PRD-078"),
    (r"multiple payment channels, products or platforms", "IND-PRD-079"),
    (r"family member.?s or friend.?s account|account of a family member or friend", "IND-BEH-137"),
    (r"spyware", "IND-BEH-139"),
    (r"payment text.{0,40}(?:threat|sexual|coerc)", "IND-DOC-071"),
    (r"very low-value payments.{0,30}messages|payments can be as low as \$0\.01", "IND-TXN-170"),
    (r"post office box|mail-drop|virtual or shared", "IND-DOC-007"),
    (r"(?:high(?:er)?-risk|conflict) (?:jurisdiction|countr(?:y|ies)|destination)", "IND-GEO-018"),
    (r"no evidence of real operations|little or no real activity|no online presence", "IND-CUS-011"),
    (r"recent(?:ly)? change of (?:contact|address)|addresses changed soon after", "IND-CUS-014"),
    (r"shared contact details|common across a number of newly created accounts", "IND-CUS-007"),
    (r"early (?:loan|mortgage) (?:payout|repay)|repay the entire loan amount quickly", "IND-TXN-116"),
    (r"large (?:single )?premium.{0,30}early surrender", "IND-TXN-109"),
    (r"deposit(?:s|ed)? then (?:withdrawn|transferred) .{0,20}little play", "IND-PRD-043"),
    (r"reluctan(?:t|ce) to disclose beneficial", "IND-BEH-001"),
    (r"asks for unreasonable anonymity|requests to be anonymous", "IND-PRD-006"),
    (r"offers to pay higher fees", "IND-BEH-015"),
    (r"personal account used for business|business account.{0,20}personal", "IND-CUS-043"),
]

SKIP_EXACT = {
    "predominantly male",
    "of the same ethnic background or community",
    "aged between 30 and 80 years of age.",
    "age 30 years old and under.",
    "aged approximately 30 and under",
    "australian expatriates",
    "australian exporters",
    "international investors",
    "migrants wishing to settle in australia.",
    "an alloy with at least 2% in weight of any of these substances.",
    "another object of personal adornment",
    "are multiple indicators present?",
    "has the behaviour changed over time?",
    "a section to log in and sign up.",
    "affiliate and partner casinos.",
    "business name of the victim.",
    "time and date of payment if successful.",
    "any images or copies of ransom notes.",
    "the average amount paid is $250.",
    "is committing a crime",
    "isn't who they claim to be",
    "could be the victim of a crime.",
    "assistance or support",
    "financial assistance",
    "travel-related. payment methods",
    "days/weeks between payments. amounts",
    "terms: gift, resent, deal",
    "player/competitor/participant;",
    "a manager/agent of a player or coach",
}

SKIP_RE = [
    (r"^predominantly male\b", "demographic-only, not an observable financial pattern"),
    (r"ethnic background or community", "demographic-only, not an observable financial pattern"),
    (r"^aged? (?:between |approximately )?\d+", "age-only demographic, not an observable financial pattern"),
    (r"^age \d+", "age-only demographic, not an observable financial pattern"),
    (r"goldsmith or silversmith wares", "product definition, not a red flag"),
    (r"^an alloy with", "product definition, not a red flag"),
    (r"on its own, one of these indicators may not", "guidance commentary, not a red flag"),
    (r"^are multiple indicators present", "review prompt, not a red flag"),
    (r"^has the behaviour changed", "review prompt, not a red flag"),
    (r"ensuring ongoing monitoring of the ip", "control recommendation, not a red flag"),
    (r"setting standards that required a 100 per cent match", "control recommendation, not a red flag"),
    (r"verification of supporting documents$", "control recommendation, not a red flag"),
    (r"verification of contact details$", "control recommendation, not a red flag"),
    (r"^occupation or title listed as director$", "too generic to act on without other facts"),
    (r"^(?:implement alerts|request and assess additional information|conduct re-identification)", "control recommendation, not a red flag"),
    (r"^(?:online payment platforms|money remitters|online domestic transfers|debit and credit card (?:purchases|transactions)|face-to-face transactions via bank branch tellers)\.?$", "channel list fragment, not a standalone red flag"),
    (r"^examples of reptile species keywords:", "keyword list, not a standalone red flag"),
]

STOP = set(
    "a an and are as at be by for from has have in into is it its of on or that the their them they "
    "this to was were with which who when while than then also not no may can more most other such "
    "via per use used using up out over under after before between within across through all any each "
    "both one two our your you we if but so these those there here being been customer customers "
    "account accounts transaction transactions funds payment payments".split()
)

NEW_TYPOLOGIES = {
    "TX-PHOENIX": {
        "path": "typologies/tax_evasion/tx-phoenix.yaml",
        "domain": "tax_evasion",
        "name": "Illegal phoenix activity",
        "description": (
            "A company is deliberately liquidated or abandoned to avoid paying tax, employee entitlements "
            "or other debts, and a successor company continues the same business with the same controllers, "
            "workers or clients. Labour-hire and payroll structures are a recurring setting."
        ),
        "sectors": ["banking", "payments", "corporate_services"],
        "stage": ["placement", "integration"],
        "exposure": {
            "channels": ["online_banking", "branch"],
            "payment_rails": ["cash", "payroll_expense", "fast_payments"],
            "customer_segments": ["sme", "professional_intermediary"],
            "products": ["transaction_account"],
            "basis": "ai_inferred",
            "rationale": "Labour-hire and payroll companies moving receipts through short-lived entities and cash withdrawals.",
            "consumer": {
                "relevant": False,
                "products": [],
                "channels": [],
                "basis": "ai_inferred",
                "rationale": "Illegal phoenix activity is an employer or labour-hire scheme; consumer accounts are incidental.",
            },
        },
    }
}


def norm(s: str) -> str:
    return " ".join(str(s or "").split())


def fold(s: str) -> str:
    return re.sub(r"[^a-z0-9$]+", " ", norm(s).lower()).strip()


def tokens(s: str) -> set[str]:
    return {t for t in fold(s).split() if t not in STOP and len(t) > 2}


def tok_name(s: str) -> set[str]:
    return set(re.sub(r"\W+", " ", s.lower()).split())


def load_yaml(path: Path):
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def dump_scalar(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    s = str(v)
    if s == "" or s.lower() in {"null", "true", "false", "yes", "no"} or re.search(r"[:#\[\]{},&*!|>'\"%@`]|^\s|\s$", s) or "\n" in s:
        return json.dumps(s, ensure_ascii=False)
    return s


def emit_item(obj) -> str:
    """Emit one catalogue list item with keys indented under '- '."""
    dumped = emit(obj, 1)
    lines = dumped.splitlines()
    lines[0] = "- " + lines[0].lstrip()
    return "\n".join(lines) + "\n"


def emit(obj, indent=0) -> str:
    sp = "  " * indent
    if isinstance(obj, dict):
        lines = []
        for k, v in obj.items():
            if isinstance(v, (dict, list)):
                if not v:
                    lines.append(f"{sp}{k}: {'{}' if isinstance(v, dict) else '[]'}")
                else:
                    lines.append(f"{sp}{k}:")
                    lines.append(emit(v, indent + 1))
            else:
                lines.append(f"{sp}{k}: {dump_scalar(v)}")
        return "\n".join(lines)
    if isinstance(obj, list):
        lines = []
        for item in obj:
            if isinstance(item, dict):
                inner = emit(item, indent + 1).splitlines()
                first = inner[0].lstrip()
                lines.append(f"{sp}- {first}")
                for rest in inner[1:]:
                    lines.append(rest)
            elif isinstance(item, list):
                lines.append(f"{sp}-")
                lines.append(emit(item, indent + 1))
            else:
                lines.append(f"{sp}- {dump_scalar(item)}")
        return "\n".join(lines)
    return f"{sp}{dump_scalar(obj)}"


def split_indicator_file(text: str) -> tuple[str, list[tuple[str, str]]]:
    parts = re.split(r"(?m)^- id: ", text)
    header = parts[0]
    entries = []
    for part in parts[1:]:
        iid = part.splitlines()[0].strip()
        entries.append((iid, "- id: " + part if not part.startswith("- id: ") else part))
        # keep original block including trailing newline
        block = "- id: " + part
        entries[-1] = (iid, block if block.endswith("\n") else block + "\n")
    return header, entries


def next_ids(root: Path) -> dict[str, int]:
    nxt = {}
    changelog = (root / "CHANGELOG.md").read_text(encoding="utf-8") if (root / "CHANGELOG.md").exists() else ""
    for _cat, prefix in CAT_PREFIX.items():
        mx = 0
        for path in (root / "indicators").glob("*.yaml"):
            mx = max(mx, max_serial_in_text(path.read_text(encoding="utf-8"), prefix))
        mx = max(mx, max_serial_in_text(changelog, prefix))
        nxt[prefix] = mx + 1
    return nxt


def load_catalogue(root: Path):
    indicators = {}
    for path in sorted((root / "indicators").glob("*.yaml")):
        for item in load_yaml(path)["indicators"]:
            indicators[item["id"]] = item
    typologies = {}
    typ_paths = {}
    for path in sorted((root / "typologies").glob("*/*.yaml")):
        t = load_yaml(path)["typology"]
        typologies[t["id"]] = t
        typ_paths[t["id"]] = path
    controls = {}
    for path in sorted((root / "controls").glob("*.yaml")):
        for item in load_yaml(path)["controls"]:
            controls[item["id"]] = item
    return indicators, typologies, typ_paths, controls


def skip_reason(item: dict) -> str | None:
    text = norm(item["indicator"])
    key = fold(text)
    if key in {fold(x) for x in SKIP_EXACT}:
        return "not an observable red flag (demographic, definition, fragment, SMR ground or review prompt)"
    for pat, reason in SKIP_RE:
        if re.search(pat, text, re.I):
            return reason
    if len(text) < 18:
        return "fragment too short to stand as an indicator"
    return None


def map_category(item: dict) -> str:
    raw = item["category"]
    text = item["indicator"].lower()
    if raw == "geographic" or re.search(r"\b(jurisdiction|countr(?:y|ies)|overseas|offshore|cross-border|high-risk destination)\b", text):
        if raw == "geographic":
            return "geographic"
    if raw == "product or channel":
        return "product_channel"
    if raw == "transactional":
        if re.search(r"\b(invoice|bill of lading|document|letter of credit|passport|identification document)\b", text):
            return "document"
        return "transaction"
    if raw == "financial":
        if re.search(r"\b(wealth|income|profile|occupation|source of funds|source of wealth)\b", text):
            return "customer"
        return "transaction"
    if raw == "customer/behavioural":
        if re.search(r"\b(beneficial owner|nominee|trust|company structure|layered|shell)\b", text):
            return "ownership_structure"
        if re.search(r"\b(document|passport|identification|licence|invoice)\b", text):
            return "document"
        if re.search(r"\b(reluctant|refus|evasive|secretive|coached|accompanied|directed|obstruct|pressure|urgent|third party)\b", text):
            return "behavioural"
        return "customer"
    # other
    if re.search(r"\b(invoice|bill of lading|document|letter of credit|passport)\b", text):
        return "document"
    if re.search(r"\b(beneficial owner|nominee|trust structure|shell)\b", text):
        return "ownership_structure"
    if re.search(r"\b(counterparty|beneficiary|third part|unrelated)\b", text):
        return "counterparty"
    if re.search(r"\b(jurisdiction|countr(?:y|ies)|overseas|offshore)\b", text):
        return "geographic"
    if re.search(r"\b(wallet|crypto|prepaid|channel|atm|platform)\b", text):
        return "product_channel"
    if re.search(r"\b(cash|transfer|deposit|withdraw|payment|loan)\b", text):
        return "transaction"
    if re.search(r"\b(reluctant|refus|evasive|secretive)\b", text):
        return "behavioural"
    return "typology_specific"


def map_typology(item: dict, existing: set[str]) -> str:
    text = item["indicator"]
    crime = item["crime_type"]
    default = CRIME_TYPOLOGY.get(crime)
    # Crime-specific defaults win unless a more specific keyword appears and the crime type is a sector/generic list.
    sectorish = default is None or crime.startswith("ML/TF") or crime in {
        "Money laundering",
        "General ML/TF & suspicious activity",
        "COVID-19 fraud & ML",
        "Digital currency / Virtual asset crime",
        "Terrorism financing",
        "Forced sexual servitude / Modern slavery",
    }
    if sectorish:
        for pat, tid in TEXT_TYPOLOGY:
            if re.search(pat, text, re.I) and (tid in existing or tid in NEW_TYPOLOGIES):
                return tid
    if default:
        return default
    # Cross-cutting fallback for generic ML/TF lists
    cat = map_category(item)
    return {
        "geographic": "XC-GEOGRAPHY",
        "product_channel": "XC-PRODUCT",
        "ownership_structure": "XC-OWNERSHIP",
        "document": "XC-ONBOARDING-DOC",
        "transaction": "XC-TXN-BEHAVIOUR",
        "behavioural": "XC-CUSTOMER",
        "customer": "XC-CUSTOMER",
        "counterparty": "XC-TXN-BEHAVIOUR",
        "typology_specific": "XC-TXN-BEHAVIOUR",
    }[cat]


# Catch-all catalogue entries. Merge onto these only through a phrase rule.
CATCH_ALL = {
    "IND-TXN-013",  # Activity inconsistent with customer profile
    "IND-TXN-043",  # No apparent economic or lawful rationale
    "IND-CUS-001",
    "IND-CUS-002",
    "IND-BEH-003",
}


def phrase_match(text: str, indicators: dict, allowed: set[str] | None = None) -> str | None:
    # Mixer mentions inside a longer mixed list are not the same as a mixer indicator.
    mixer_primary = bool(re.search(r"\b(?:mixers?|tumblers?|privacy coins?|chain-hopping)\b", text, re.I))
    mixer_onlyish = mixer_primary and len(tokens(text)) <= 18
    for pat, iid in PHRASE_RULES:
        if allowed is not None and iid not in allowed:
            continue
        if iid not in indicators:
            continue
        if iid == "IND-PRD-056" and not mixer_onlyish:
            continue
        if re.search(pat, text, re.I):
            return iid
    return None


def best_existing(text: str, indicators: dict, allowed: set[str] | None = None) -> tuple[str | None, float]:
    """Merge only when the AFI text is essentially the same pattern as an original indicator."""
    at = tokens(text)
    ft = fold(text)
    if len(at) < 4:
        return None, 0.0
    best_id, best = None, 0.0
    for iid, ind in indicators.items():
        if allowed is not None and iid not in allowed:
            continue
        if iid in CATCH_ALL:
            continue
        name_t = tokens(ind["name"])
        desc_t = tokens(ind.get("description", ""))
        pool = name_t | desc_t
        if len(name_t) < 3 or not pool:
            continue
        shared = at & pool
        if len(shared) < 4:
            continue
        cover = len(name_t & at) / len(name_t)
        jacc = len(at & pool) / len(at | pool)
        # also accept near-identical wording
        name_fold = fold(ind["name"])
        close_text = ft == fold(ind.get("description", "")) or ft == name_fold
        score = 1.0 if close_text else max(cover if cover >= 0.85 else 0.0, jacc)
        if score > best:
            best, best_id = score, iid
    if best >= 0.78:
        return best_id, best
    return None, best


def cluster_key_match(a: str, b: str) -> bool:
    if fold(a) == fold(b):
        return True
    ta, tb = tokens(a), tokens(b)
    if not ta or not tb:
        return False
    inter = len(ta & tb)
    if inter < 4:
        return False
    jacc = inter / len(ta | tb)
    contain = inter / min(len(ta), len(tb))
    return jacc >= 0.60 or (contain >= 0.85 and jacc >= 0.50)


def make_name(text: str, used: set[str]) -> str:
    s = norm(text)
    s = s[0].upper() + s[1:] if s else s
    s = re.sub(r"\s+", " ", s)
    if len(s) > 92:
        cut = s[:92].rsplit(" ", 1)[0]
        s = cut.rstrip(".,;:") 
    base = s
    n = 2
    while True:
        nt = tok_name(s)
        clash = False
        for other in used:
            ot = tok_name(other)
            if nt and ot and len(nt & ot) / len(nt | ot) >= 0.85:
                clash = True
                break
        if not clash:
            used.add(s)
            return s
        s = f"{base} ({n})"
        n += 1


def citation_source(item: dict) -> str:
    title = item["source_title"]
    pub = item["publisher"]
    date = item["pub_date"]
    url = item["source_url"]
    ref = item.get("reference") or ""
    ref_bit = f", {ref}" if ref else ""
    return f"{pub}, {title} ({date}) <{url}>{ref_bit} [unverified]"


def evidence_block(item: dict) -> dict:
    excerpt = norm(item["indicator"])
    if len(excerpt) > 280:
        excerpt = excerpt[:277].rstrip() + "..."
    pub_date = str(item["pub_date"])
    return {
        "source_id": SOURCE_ID,
        "authority": item["publisher"],
        "source_type": "fiu",
        "publication": item["source_title"],
        "url": item["source_url"],
        "published": pub_date,
        "retrieved": RETRIEVED,
        "excerpt": excerpt,
        "extraction_confidence": "unassessed",
        "reference": item.get("reference") or "",
        "citation_status": "unverified",
        "afi_id": item["id"],
    }


def controls_for(tid: str, category: str, iid: str, typologies: dict, indicators: dict) -> list[str]:
    chosen: list[str] = []
    # Reuse controls already linked to this indicator in any typology.
    for t in typologies.values():
        for link in t.get("indicators") or []:
            if link.get("ref") == iid and link.get("controls"):
                chosen = list(link["controls"])
                break
        if chosen:
            break
    # Reuse controls already used on this typology for the same category.
    if not chosen:
        t = typologies.get(tid)
        if t:
            for link in t.get("indicators") or []:
                other = indicators.get(link.get("ref"))
                if other and other.get("category") == category and link.get("controls"):
                    chosen = list(link["controls"][:3])
                    break
    if not chosen:
        chosen = list(CAT_CONTROLS[category])
    # High canonical severity needs two controls, even if an older link used one under a lower in-typology severity.
    sev = (indicators.get(iid) or {}).get("severity", "medium")
    if sev == "high":
        for extra in CAT_CONTROLS[category]:
            if extra not in chosen:
                chosen.append(extra)
            if len(chosen) >= 2:
                break
    return chosen


def ensure_review(ind: dict) -> None:
    if "review" not in ind:
        ind["review"] = {
            "state": "unreviewed",
            "workflow": "maker_checker_pending",
            "maker": None,
            "checker": None,
            "decided": None,
        }


def add_evidence(ind: dict, item: dict) -> bool:
    ev = evidence_block(item)
    existing = ind.setdefault("evidence", [])
    for old in existing:
        if old.get("afi_id") == item["id"]:
            return False
        if old.get("url") == ev["url"] and fold(old.get("excerpt", "")) == fold(ev["excerpt"]):
            return False
    existing.append(ev)
    ensure_review(ind)
    nodes = ind.setdefault("taxonomy_nodes", [])
    return True


def new_indicator(iid: str, item: dict, category: str, name: str) -> dict:
    desc = norm(item["indicator"])
    return {
        "id": iid,
        "name": name,
        "description": desc,
        "category": category,
        # AUSTRAC lists do not publish signal strength. Medium is the catalogue placeholder pending review.
        "severity": "medium",
        "detection_type": list(CAT_DETECT[category]),
        "data_sources": list(CAT_DATA[category]),
        "false_positive_notes": (
            "The source lists this as a possible indicator, not proof. Legitimate activity can look the same; "
            "review against the customer profile and other facts."
        ),
        "status": "draft",
        "provenance": "ai_drafted",
        "evidence_basis": "regulator_typology",
        "confidence": "unassessed",
        "taxonomy_nodes": [],
        "evidence": [evidence_block(item)],
        "review": {
            "state": "unreviewed",
            "workflow": "maker_checker_pending",
            "maker": None,
            "checker": None,
            "decided": None,
        },
        "added_in": ADDED_IN,
    }


def write_indicator_files(root: Path, original: dict, updated: dict, new_by_cat: dict[str, list[dict]]) -> None:
    changed_ids = {iid for iid, ind in updated.items() if ind != original.get(iid)}
    files = {}
    for cat, rel in CAT_FILE.items():
        files[cat] = root / rel
    # rewrite only files that gained or changed entries
    touched = set()
    for iid in changed_ids:
        touched.add(updated[iid]["category"] if iid in updated else original[iid]["category"])
        # category file is by filename, not always equal to category field; find by id prefix
    prefix_file = {v: CAT_FILE[k] for k, v in CAT_PREFIX.items()}
    files_to_write = set()
    for iid in changed_ids:
        prefix = iid.rsplit("-", 1)[0]
        files_to_write.add(prefix_file[prefix])
    for cat, items in new_by_cat.items():
        if items:
            files_to_write.add(CAT_FILE[cat])

    for rel in files_to_write:
        path = root / rel
        text = path.read_text(encoding="utf-8")
        header, entries = split_indicator_file(text)
        out = [header if header.endswith("\n") else header + "\n"]
        seen = set()
        for iid, block in entries:
            seen.add(iid)
            if iid in changed_ids:
                block = emit_item(updated[iid])
            out.append(block if block.endswith("\n") else block + "\n")
        # append new indicators that belong in this file
        cat = next(c for c, r in CAT_FILE.items() if r == rel)
        for ind in new_by_cat.get(cat, []):
            out.append(emit_item(ind))
        path.write_text("".join(out), encoding="utf-8")


def typology_source_present(t: dict, url: str) -> bool:
    return any(url in str(s) for s in t.get("sources") or [])


def write_typology(path: Path, t: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("typology:\n" + emit(t, 1) + "\n", encoding="utf-8")


def append_typology_updates(path: Path, t_old: dict, t_new: dict) -> None:
    """Rewrite a typology file from the updated object. Existing files are small enough."""
    write_typology(path, t_new)


def load_source(source: Path) -> list[dict]:
    js = source / "indicators.json"
    if js.exists():
        return json.loads(js.read_text(encoding="utf-8"))
    raise SystemExit(f"indicators.json not found in {source}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    root = Path(args.root).resolve()
    items = load_source(args.source)
    indicators, typologies, typ_paths, controls = load_catalogue(root)
    original_inds = deepcopy(indicators)
    original_typs = deepcopy(typologies)
    original_ids = set(original_inds)

    ledger_path = root / "ingest" / "austrac-fintel-map.json"
    prior = {}
    if ledger_path.exists() and not args.force:
        prior = {row["afi_id"]: row for row in json.loads(ledger_path.read_text()).get("items", [])}

    used_names = {ind["name"] for ind in indicators.values()}
    ids = next_ids(root)
    new_by_cat: dict[str, list[dict]] = defaultdict(list)
    created_typologies = []
    decisions = []
    clusters: list[dict] = []  # {text, category, typology, indicator_id, afi_ids}

    # Ensure new typologies exist in memory
    for tid, spec in NEW_TYPOLOGIES.items():
        if tid not in typologies:
            t = {
                "id": tid,
                "name": spec["name"],
                "domain": spec["domain"],
                "description": spec["description"],
                "exposure": spec["exposure"],
                "stage": spec["stage"],
                "sectors": spec["sectors"],
                "sources": [],
                "indicators": [],
            }
            typologies[tid] = t
            typ_paths[tid] = root / spec["path"]
            created_typologies.append(tid)

    existing_typ_ids = set(typologies)

    stats = defaultdict(int)
    for item in items:
        afi = item["id"]
        if afi in prior and not args.force:
            decisions.append(prior[afi])
            stats["already"] += 1
            continue
        reason = skip_reason(item)
        if reason:
            decisions.append({"afi_id": afi, "decision": "skip", "reason": reason, "indicator": item["indicator"]})
            stats["skipped"] += 1
            continue
        category = map_category(item)
        typology = map_typology(item, existing_typ_ids)
        if typology not in typologies:
            decisions.append({"afi_id": afi, "decision": "skip", "reason": f"no typology {typology}", "indicator": item["indicator"]})
            stats["skipped"] += 1
            continue

        match_id = phrase_match(item["indicator"], original_inds, original_ids)
        match_how = "phrase" if match_id else None
        score = 1.0 if match_id else 0.0
        if not match_id:
            match_id, score = best_existing(item["indicator"], original_inds, original_ids)
            match_how = "overlap" if match_id else None

        # cluster with a previously accepted new indicator
        cluster_hit = None
        if not match_id:
            for cl in clusters:
                if cluster_key_match(item["indicator"], cl["text"]):
                    cluster_hit = cl
                    break

        if match_id:
            ind = indicators[match_id]
            add_evidence(ind, item)
            node = f"{typologies[typology]['domain']}/{typology}"
            nodes = ind.setdefault("taxonomy_nodes", [])
            if node not in nodes:
                nodes.append(node)
            # link to typology if missing
            t = typologies[typology]
            linked = {lk["ref"] for lk in t.get("indicators") or []}
            if match_id not in linked:
                t.setdefault("indicators", []).append(
                    {
                        "ref": match_id,
                        "context": norm(item["indicator"]),
                        "controls": controls_for(typology, ind["category"], match_id, typologies, indicators),
                        "references": [citation_source(item)],
                    }
                )
                stats["links_added"] += 1
            else:
                # attach reference on the existing link
                for lk in t["indicators"]:
                    if lk["ref"] == match_id:
                        refs = lk.setdefault("references", [])
                        cite = citation_source(item)
                        if cite not in refs:
                            refs.append(cite)
                        break
            if not typology_source_present(t, item["source_url"]):
                t.setdefault("sources", []).append(citation_source(item))
            decisions.append(
                {
                    "afi_id": afi,
                    "decision": "merge",
                    "indicator_id": match_id,
                    "typology": typology,
                    "how": match_how,
                    "score": round(score, 3),
                    "indicator": item["indicator"],
                }
            )
            stats["merged"] += 1
            continue

        if cluster_hit:
            iid = cluster_hit["indicator_id"]
            ind = indicators[iid]
            add_evidence(ind, item)
            cluster_hit["afi_ids"].append(afi)
            t = typologies[typology]
            linked = {lk["ref"] for lk in t.get("indicators") or []}
            if iid not in linked:
                t.setdefault("indicators", []).append(
                    {
                        "ref": iid,
                        "context": norm(item["indicator"]),
                        "controls": controls_for(typology, category, iid, typologies, indicators),
                        "references": [citation_source(item)],
                    }
                )
                stats["links_added"] += 1
            if not typology_source_present(t, item["source_url"]):
                t.setdefault("sources", []).append(citation_source(item))
            node = f"{t['domain']}/{typology}"
            if node not in ind.setdefault("taxonomy_nodes", []):
                ind["taxonomy_nodes"].append(node)
            decisions.append(
                {
                    "afi_id": afi,
                    "decision": "cluster",
                    "indicator_id": iid,
                    "typology": typology,
                    "indicator": item["indicator"],
                }
            )
            stats["clustered"] += 1
            continue

        prefix = CAT_PREFIX[category]
        iid = format_catalogue_id(prefix, ids[prefix])
        ids[prefix] += 1
        name = make_name(item["indicator"], used_names)
        ind = new_indicator(iid, item, category, name)
        t = typologies[typology]
        node = f"{t['domain']}/{typology}"
        ind["taxonomy_nodes"] = [node]
        indicators[iid] = ind
        new_by_cat[category].append(ind)
        t.setdefault("indicators", []).append(
            {
                "ref": iid,
                "context": norm(item["indicator"]),
                "controls": controls_for(typology, category, iid, typologies, indicators),
                "references": [citation_source(item)],
            }
        )
        if not typology_source_present(t, item["source_url"]):
            t.setdefault("sources", []).append(citation_source(item))
        clusters.append({"text": item["indicator"], "category": category, "typology": typology, "indicator_id": iid, "afi_ids": [afi]})
        decisions.append(
            {
                "afi_id": afi,
                "decision": "add",
                "indicator_id": iid,
                "typology": typology,
                "category": category,
                "indicator": item["indicator"],
            }
        )
        stats["added"] += 1
        stats["links_added"] += 1

    # Drop empty new typologies
    for tid in list(created_typologies):
        if not typologies[tid].get("indicators"):
            created_typologies.remove(tid)
            typologies.pop(tid, None)

    summary = {
        "source": str(args.source),
        "retrieved": RETRIEVED,
        "added_in": ADDED_IN,
        "counts": {
            "afi_items": len(items),
            "merged_into_existing": stats["merged"],
            "clustered_with_new": stats["clustered"],
            "added_new_indicators": stats["added"],
            "skipped": stats["skipped"],
            "already_mapped": stats["already"],
            "typology_links_added": stats["links_added"],
            "new_typologies": created_typologies,
        },
        "items": decisions,
    }

    print(json.dumps(summary["counts"], indent=2))
    if args.dry_run:
        dry = root / "ingest" / "austrac-fintel-map.dry-run.json"
        dry.parent.mkdir(exist_ok=True)
        dry.write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"dry-run wrote {dry}")
        return 0

    # Write indicators
    write_indicator_files(root, original_inds, indicators, new_by_cat)

    # Write typologies that changed or are new
    for tid, t in typologies.items():
        old = original_typs.get(tid)
        if old != t:
            write_typology(typ_paths[tid], t)

    ledger_path.parent.mkdir(exist_ok=True)
    ledger_path.write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {ledger_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

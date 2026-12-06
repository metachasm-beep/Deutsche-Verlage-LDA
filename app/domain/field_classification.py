"""
Canonical 8-Field / DDC Macro-Discipline Classifier & IPW Balancing Engine.

Maps German National Library (DNB) MARC21 records, Sachgruppen (post-2004 3-digit DDC &
pre-2004 2-digit DNB Sachgruppen), BISAC subject headings, and German/English prose into
8 balanced macro-fields / industries so analytics can audit field skew per archival tier
and compute exact Inverse Probability Weighting (IPW 1/8 parity) and Field Fixed Effects.
"""
from __future__ import annotations

import re
from typing import Dict, List, Optional, Tuple

FIELD_DEFINITIONS: List[Dict[str, str]] = [
    {
        "id": "religion_theology",
        "label": "Religion & Theology",
        "short_label": "Religion / Theol.",
        "ddc_range": "DDC 200–299",
    },
    {
        "id": "philosophy_psychology",
        "label": "Philosophy, Psych & Self-Help",
        "short_label": "Phil. / Psych.",
        "ddc_range": "DDC 100–199",
    },
    {
        "id": "social_politics_edu",
        "label": "Social Sci, Politics & Education",
        "short_label": "Social / Pol. / Edu.",
        "ddc_range": "DDC 300–329, 350–399",
    },
    {
        "id": "law_econ_business",
        "label": "Law, Economics & Business",
        "short_label": "Law / Econ / Biz",
        "ddc_range": "DDC 330–349, 650–659",
    },
    {
        "id": "medicine_health",
        "label": "Medicine & Health Sciences",
        "short_label": "Medicine / Health",
        "ddc_range": "DDC 610–619",
    },
    {
        "id": "natural_sci_tech",
        "label": "Natural Sci, CS & Engineering",
        "short_label": "STEM / Tech / CS",
        "ddc_range": "DDC 000–099, 500–609, 620–649, 660–699",
    },
    {
        "id": "literature_arts_lang",
        "label": "Literature, Fiction, Lang & Arts",
        "short_label": "Lit. / Fiction / Arts",
        "ddc_range": "DDC 400–499, 700–899, B, K",
    },
    {
        "id": "history_geography",
        "label": "History, Biography & Geography",
        "short_label": "History / Geog.",
        "ddc_range": "DDC 900–999",
    },
]

CANONICAL_FIELD_IDS: Tuple[str, ...] = tuple(f["id"] for f in FIELD_DEFINITIONS)
FIELD_ID_TO_META: Dict[str, Dict[str, str]] = {f["id"]: f for f in FIELD_DEFINITIONS}
FIELD_ID_TO_IDX: Dict[str, int] = {fid: idx for idx, fid in enumerate(CANONICAL_FIELD_IDS)}

# Official pre-2004 DNB 2-digit Sachgruppen -> 8 canonical macro-fields
_LEGACY_DNB_SG_TO_FIELD: Dict[str, str] = {
    "01": "natural_sci_tech", "02": "natural_sci_tech", "03": "natural_sci_tech",
    "04": "natural_sci_tech", "05": "natural_sci_tech", "06": "social_politics_edu",
    "07": "literature_arts_lang", "08": "literature_arts_lang", "09": "philosophy_psychology",
    "10": "philosophy_psychology", "11": "philosophy_psychology",
    "12": "religion_theology", "13": "religion_theology",
    "14": "social_politics_edu", "15": "social_politics_edu", "16": "social_politics_edu",
    "17": "law_econ_business", "18": "law_econ_business", "19": "law_econ_business",
    "20": "social_politics_edu", "21": "social_politics_edu", "22": "social_politics_edu",
    "23": "social_politics_edu", "24": "social_politics_edu", "25": "social_politics_edu",
    "26": "natural_sci_tech", "27": "natural_sci_tech", "28": "natural_sci_tech",
    "29": "natural_sci_tech", "30": "natural_sci_tech", "31": "natural_sci_tech",
    "32": "natural_sci_tech", "33": "medicine_health", "34": "medicine_health",
    "35": "natural_sci_tech", "36": "natural_sci_tech", "37": "natural_sci_tech",
    "38": "natural_sci_tech", "39": "natural_sci_tech", "40": "natural_sci_tech",
    "41": "law_econ_business", "42": "natural_sci_tech", "43": "natural_sci_tech",
    "44": "natural_sci_tech", "45": "literature_arts_lang", "46": "literature_arts_lang",
    "47": "literature_arts_lang", "48": "literature_arts_lang", "49": "literature_arts_lang",
    "50": "literature_arts_lang", "51": "literature_arts_lang", "52": "literature_arts_lang",
    "53": "literature_arts_lang", "54": "literature_arts_lang", "55": "literature_arts_lang",
    "56": "literature_arts_lang", "57": "literature_arts_lang", "58": "literature_arts_lang",
    "59": "literature_arts_lang", "60": "history_geography", "61": "history_geography",
    "62": "history_geography", "63": "history_geography", "64": "history_geography",
    "65": "history_geography",
}

_BISAC_PREFIX_TO_FIELD: Dict[str, str] = {
    "REL": "religion_theology", "BIB": "religion_theology",
    "PHI": "philosophy_psychology", "PSY": "philosophy_psychology",
    "SEL": "philosophy_psychology", "OCC": "philosophy_psychology", "FAM": "philosophy_psychology",
    "SOC": "social_politics_edu", "POL": "social_politics_edu", "EDU": "social_politics_edu",
    "STU": "social_politics_edu", "LAN": "literature_arts_lang",
    "BUS": "law_econ_business", "LAW": "law_econ_business",
    "MED": "medicine_health", "HEA": "medicine_health",
    "SCI": "natural_sci_tech", "TEC": "natural_sci_tech", "COM": "natural_sci_tech",
    "MAT": "natural_sci_tech", "NAT": "natural_sci_tech", "ARC": "literature_arts_lang",
    "FIC": "literature_arts_lang", "LIT": "literature_arts_lang", "ART": "literature_arts_lang",
    "MUS": "literature_arts_lang", "POE": "literature_arts_lang", "DRA": "literature_arts_lang",
    "JUV": "literature_arts_lang", "YAF": "literature_arts_lang", "CGN": "literature_arts_lang",
    "PHO": "literature_arts_lang", "PER": "literature_arts_lang", "DES": "literature_arts_lang",
    "HUM": "literature_arts_lang", "SPO": "literature_arts_lang", "CKB": "literature_arts_lang",
    "HIS": "history_geography", "BIO": "history_geography", "TRV": "history_geography",
}

_DNB_SG_RE = re.compile(r"DNB\s+Sachgruppe\s+([A-Za-z0-9;.,/\-\s]{1,60})", re.I)
_BISAC_RE = re.compile(r"\(BISAC[^)]*\)\s*([A-Z]{3})\d", re.I)
_DDC3_RE = re.compile(r"\b(\d{3})(?:\.\d+)?\b")
_SG2_RE = re.compile(r"\b(\d{2})\b")

_LEXICAL_FIELD_PATTERNS: List[Tuple[str, re.Pattern]] = [
    (
        "religion_theology",
        re.compile(
            r"\b(theolog|kirche|bibel|christ|gott|jesus|evangelisch|katholisch|religion|"
            r"pfarr|seelsorg|liturg|ökumen|islam|judentum|glaube|predigt|diakon|bischof|"
            r"katechis|sakrament|testament|mystik|kloster|frömmig|konfession|spiritualit)",
            re.I,
        ),
    ),
    (
        "medicine_health",
        re.compile(
            r"\b(medizin|klinik|patient|therapie|krankheit|chirurg|gesundheit|pflege|"
            r"anatomie|pharma|diagnos|krebs|ärzt|krankenhaus|iqwig|surgery|clinical|"
            r"medical|health|neurolog|kardiolog|onkolog|psychiatr|ernährung|heilkund|impf)",
            re.I,
        ),
    ),
    (
        "law_econ_business",
        re.compile(
            r"\b(recht|gesetz|jurist|strafrecht|verfassung|wirtschaft|unternehmen|"
            r"management|marketing|finanz|steuer|betriebswirtschaft|volkswirtschaft|"
            r"bank|handel|bilanz|markt|arbeitsrecht|bwl|vwl|vertrag|führung|leadership|"
            r"controlling|aktie|insolvenz|urheberrecht|bgb|stgb|handelsrecht|business)",
            re.I,
        ),
    ),
    (
        "natural_sci_tech",
        re.compile(
            r"\b(informatik|software|algorithm|computer|programmier|physik|chemie|biolog|"
            r"mathematik|ingenieur|technik|maschinenbau|elektrotechnik|datenbank|netzwerk|"
            r"energie|werkstoff|physikal|molekül|künstliche intelligenz|python|java|linux|"
            r"bauwesen|elektronik|robotik|astronomie|ökologie|botanik|zoologie|geologie|"
            r"taxonomy|chemistry|physics|engineering|science)",
            re.I,
        ),
    ),
    (
        "social_politics_edu",
        re.compile(
            r"\b(soziolog|politik|gesellschaft|demokratie|bildung|pädagog|schule|"
            r"unterricht|erziehung|staat|sozial|migration|gender|kommunikation|medien|"
            r"europa|verwaltung|öffentlichkeit|didaktik|kindergarten|universität|studium|"
            r"familie|jugend|arbeitsmarkt|wohlfahrt|integration|menschenrecht|gewalt)",
            re.I,
        ),
    ),
    (
        "philosophy_psychology",
        re.compile(
            r"\b(philosoph|psycholog|ethik|achtsamkeit|resilienz|selbsthilfe|lebenshilfe|"
            r"coaching|meditation|bewusstsein|psychoanalys|persönlichkeit|erkenntnis|"
            r"vernunft|moral|seele|burnout|stress|glück|selbstliebe|selbstwert|angst|"
            r"depression|lebenskunst|gelassenheit|sinn|kant|hegel|nietzsche|habermas)",
            re.I,
        ),
    ),
    (
        "literature_arts_lang",
        re.compile(
            r"\b(roman|gedicht|erzählung|krimi|thriller|fantasy|romance|lyrik|literatur|"
            r"kunst|musik|theater|film|architektur|malerei|belletristik|märchen|novelle|"
            r"drama|dichtung|künstler|fotografie|sprache|sprachwissenschaft|linguistik|"
            r"wörterbuch|grammatik|deutsch als fremdsprache|kochen|backen|garten|sport|"
            r"comic|manga|bilderbuch|kinderbuch|jugendbuch|hörbuch|klavier|oper|ballett)",
            re.I,
        ),
    ),
    (
        "history_geography",
        re.compile(
            r"\b(geschichte|historisch|mittelalter|krieg|jahrhundert|reich|antike|"
            r"nationalsozial|weimar|ddr|chronik|archäolog|biografie|biographie|reise|"
            r"reiseführer|geographie|stadtgeschichte|kulturgeschichte|epoche|preußen|"
            r"weltkrieg|holocaust|ns-zeit|zeitgeschichte|heimat|wanderführer|atlas|karte)",
            re.I,
        ),
    ),
]


def map_ddc_code_to_field(code_str: str) -> Optional[str]:
    """Maps a single 3-digit DDC code, DNB letter code (B/K/S), or 2-digit legacy DNB Sachgruppe."""
    c = (code_str or "").strip().upper()
    if not c:
        return None
    if c in ("B", "K"):
        return "literature_arts_lang"
    if c == "S":
        return "social_politics_edu"

    m3 = _DDC3_RE.search(c)
    if m3:
        num = int(m3.group(1))
        if 200 <= num <= 299:
            return "religion_theology"
        if 100 <= num <= 199:
            return "philosophy_psychology"
        if (330 <= num <= 349) or (650 <= num <= 659):
            return "law_econ_business"
        if 300 <= num <= 399:
            return "social_politics_edu"
        if 610 <= num <= 619:
            return "medicine_health"
        if (0 <= num <= 99) or (500 <= num <= 699):
            return "natural_sci_tech"
        if (400 <= num <= 499) or (700 <= num <= 899):
            return "literature_arts_lang"
        if 900 <= num <= 999:
            return "history_geography"

    m2 = _SG2_RE.fullmatch(c)
    if m2 and m2.group(1) in _LEGACY_DNB_SG_TO_FIELD:
        return _LEGACY_DNB_SG_TO_FIELD[m2.group(1)]

    return None


# Single-pass fast combined regex (1 C-level scan instead of 8 separate scans!)
_COMBINED_FIELD_RE = re.compile(
    "|".join(f"(?P<{fid}>{pat.pattern})" for fid, pat in _LEXICAL_FIELD_PATTERNS),
    re.I,
)


def classify_ddc_macro_field(
    title: str,
    text_head: str = "",
    explicit_ddc: Optional[str] = None,
) -> str:
    """
    Classifies any German book/passage into one of the 8 canonical macro-fields (or
    'general_other' if zero DDC/BISAC/lexical signal exists).
    Priority:
      1. Explicit `explicit_ddc` MARC21 082/084 tag (if supplied)
      2. Embedded `DNB Sachgruppe ...` codes (3-digit DDC, B/K/S, or 2-digit legacy SG)
      3. Embedded `(BISAC Subject Heading)` 3-letter prefix
      4. Single-pass compiled German/English lexical match across title + opening text
    """
    if explicit_ddc:
        for tok in re.split(r"[;,\s/|]+", explicit_ddc):
            mapped = map_ddc_code_to_field(tok)
            if mapped:
                return mapped

    blob_meta = text_head or ""
    if "Sachgruppe" in blob_meta or "sachgruppe" in blob_meta:
        sg_match = _DNB_SG_RE.search(blob_meta)
        if sg_match:
            tokens = [t.strip() for t in re.split(r"[;,\s/]+", sg_match.group(1)) if t.strip()]
            for tok in tokens:
                if _DDC3_RE.search(tok) or tok.upper() in ("B", "K", "S"):
                    mapped = map_ddc_code_to_field(tok)
                    if mapped:
                        return mapped
            for tok in tokens:
                mapped = map_ddc_code_to_field(tok)
                if mapped:
                    return mapped

    if "BISAC" in blob_meta:
        bisac_match = _BISAC_RE.search(blob_meta)
        if bisac_match:
            mapped = _BISAC_PREFIX_TO_FIELD.get(bisac_match.group(1).upper())
            if mapped:
                return mapped

    combined = f"{title or ''} {blob_meta[:360]}"
    hits: Dict[str, int] = {}
    for m in _COMBINED_FIELD_RE.finditer(combined):
        g = m.lastgroup
        if g:
            hits[g] = hits.get(g, 0) + 1
    if not hits:
        return "general_other"
    return max(hits.items(), key=lambda kv: kv[1])[0]


def compute_ipw_field_weights(
    field_counts: Dict[str, int],
    clip_min: float = 0.20,
    clip_max: float = 5.00,
) -> Dict[str, float]:
    """
    Computes strictly bounded Inverse Probability Weights (IPW) giving every active canonical
    macro-field an equal 1/F target share (e.g. 12.5% each across 8 fields), iteratively
    projected so BOTH constraints hold simultaneously:
      1. Every active field weight lies strictly within `[clip_min, clip_max]`.
      2. The passage-weighted mean weight equals `1.0` (where feasible within `[clip_min, clip_max]`).
    """
    active_fields = [f for f in CANONICAL_FIELD_IDS if int(field_counts.get(f, 0)) > 0]
    if not active_fields:
        return {f: 1.0 for f in CANONICAL_FIELD_IDS}

    total_classified = float(sum(int(field_counts.get(f, 0)) for f in active_fields))
    target_share = 1.0 / float(len(active_fields))
    weights: Dict[str, float] = {}
    for f in CANONICAL_FIELD_IDS:
        cnt = int(field_counts.get(f, 0))
        if cnt <= 0:
            weights[f] = 0.0
        else:
            obs_share = cnt / total_classified
            weights[f] = max(clip_min, min(clip_max, target_share / obs_share))

    # Iterative water-filling projection: redistribute mass onto free (unclipped) fields
    # so weighted mean == 1.0 WITHOUT ever violating [clip_min, clip_max].
    for _ in range(25):
        w_sum = sum(weights[f] * int(field_counts.get(f, 0)) for f in active_fields)
        if abs(w_sum - total_classified) <= 1e-6 * total_classified:
            break
        if w_sum < total_classified:
            free = [f for f in active_fields if weights[f] < clip_max - 1e-9]
        else:
            free = [f for f in active_fields if weights[f] > clip_min + 1e-9]
        if not free:
            break
        fixed_mass = sum(
            weights[f] * int(field_counts.get(f, 0))
            for f in active_fields
            if f not in free
        )
        free_mass = sum(weights[f] * int(field_counts.get(f, 0)) for f in free) or 1.0
        target_free_mass = max(0.0, total_classified - fixed_mass)
        scale = target_free_mass / free_mass
        for f in free:
            weights[f] = max(clip_min, min(clip_max, weights[f] * scale))

    return {
        f: round(max(clip_min, min(clip_max, weights[f])), 4) if weights[f] > 0 else 0.0
        for f in CANONICAL_FIELD_IDS
    }

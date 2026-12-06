"""
Candidate 2: Ideological Regime & Imprint Taxonomy Module.

Deepens all domain rules governing Ideological Regimes (RQ1, RQ2, RQ3), seed lexicons,
morphological stem prefixes, and Imprint attribution behind a single authoritative interface.
"""
from __future__ import annotations

import re

import config

REGIME_TRADITIONAL = "Traditional / Ecclesiastical"
REGIME_NEOLIBERAL = "Neoliberal / Self-Optimization"
REGIME_CRITICAL = "Critical / Secular-Humanist"

CANONICAL_REGIMES: tuple[str, str, str] = (
    REGIME_TRADITIONAL,
    REGIME_NEOLIBERAL,
    REGIME_CRITICAL,
)

LEGACY_REGIME_ALIASES: dict[str, str] = {
    "Traditional / Theological": REGIME_TRADITIONAL,
    "Traditional / Ecclesiastical": REGIME_TRADITIONAL,
    "Traditional": REGIME_TRADITIONAL,
    "Neoliberal / Self-Help": REGIME_NEOLIBERAL,
    "Neoliberal / Self-Optimization": REGIME_NEOLIBERAL,
    "Neoliberal": REGIME_NEOLIBERAL,
    "Critical / Secular-Academic": REGIME_CRITICAL,
    "Critical / Secular-Humanist": REGIME_CRITICAL,
    "Critical": REGIME_CRITICAL,
}

ARCHETYPE_STEM_PREFIXES: dict[str, tuple[str, ...]] = {
    REGIME_TRADITIONAL: (
        "kirchen", "kirchlich", "gottes", "christus", "christlich", "evangeli", "kathol",
        "seelsorg", "gemeinde", "dogmat", "liturg", "sakrament", "theolog", "pfarr",
        "bischof", "ökumen", "frömmig", "predig", "heilig", "bibel", "biblisch",
        "glauben", "glaube", "schöpfung", "aufersteh", "gnade", "erlösung", "diakon",
        "konfession", "katechism", "synod", "geistlich", "kloster", "mönch",
    ),
    REGIME_NEOLIBERAL: (
        "achtsam", "selbst", "resilien", "bewusst", "glück", "erfolg", "heilung",
        "achtsamkeit", "wohlbefind", "lebenshilf", "potenzial", "stress", "meditat",
        "gelassen", "motivation", "coaching", "therapie", "psycholog", "inner",
        "achtsamkeits", "selbstfürsorg", "selbstoptimier", "persönlichkeit", "ganzheit",
        "transformation", "harmonie", "achtsame", "körper", "seele", "lebenskunst", "spiritual",
    ),
    REGIME_CRITICAL: (
        "säkular", "kritik", "kritisch", "gesellschaft", "diskurs", "macht", "ideolog",
        "aufklär", "modern", "wissenschaft", "soziolog", "philosoph", "demokrat",
        "emanzip", "herrschaft", "rational", "autonom", "ethik", "ethisch", "normativ",
        "öffentlich", "plural", "kultur", "geschicht", "sozial", "system", "theorie",
        "analyse", "struktu", "epistem", "hermeneut", "dekonstruk", "postmodern",
    ),
}

# Disjoint canonical Imprint -> primary Ideological Regime assignment
PUBLISHER_REGIME_MAP: dict[str, set[str]] = {
    REGIME_TRADITIONAL: {
        "Herder", "Patmos", "Vandenhoeck & Ruprecht", "Kohlhammer", "Gütersloher Verlagshaus",
        "St. Benno", "Mohr Siebeck", "Theologischer Verlag Zürich (TVZ)", "Evangelische Verlagsanstalt",
        "SCM / R. Brockhaus", "Schwabenverlag", "Neukirchener", "Friedrich Pustet", "Echter",
        "Matthias Grünewald", "Aschendorff", "Bonifatius", "Calwer", "Ferdinand Schöningh", "Benziger",
        "Katholisches Bibelwerk", "Deutsche Bibelgesellschaft", "Butzon & Bercker", "Christophorus",
    },
    REGIME_NEOLIBERAL: {
        "Kösel", "Gräfe und Unzer (GU)", "Kamphausen", "Kreuz",
        "Scorpio", "Arkana", "Goldmann", "Knaur", "Integral", "Beltz", "Klett-Cotta",
        "Ernst Reinhardt", "Hogrefe", "Junfermann",
        "O.W. Barth", "Irisiana", "Kailash", "Lotos", "Schirner", "Windpferd", "Aquamarin", "Theseus",
    },
    REGIME_CRITICAL: {
        "Suhrkamp", "C.H. Beck", "Rowohlt", "S. Fischer", "Campus", "transcript", "Alibri",
        "De Gruyter", "Felix Meiner", "Springer", "Nomos", "Wallstein", "Wagenbach",
        "Kiepenheuer & Witsch", "Insel", "Metzler", "Velbrück", "Konkret", "Karl Alber",
        "Vittorio Klostermann", "Frommann-Holzboog", "Schwabe", "Böhlau", "Fink",
    },
}


def normalize_regime_label(raw_label: str | None) -> str:
    """Normalizes any legacy or abbreviated regime string to one of the 3 canonical Ideological Regimes (or Hybrid)."""
    if not raw_label:
        return "Hybrid / Discursive Mediation"
    cleaned = str(raw_label).strip()
    if cleaned in LEGACY_REGIME_ALIASES:
        return LEGACY_REGIME_ALIASES[cleaned]
    low = cleaned.lower()
    if "traditional" in low or "ecclesiast" in low or "theolog" in low:
        return REGIME_TRADITIONAL
    if "neoliberal" in low or "self" in low or "optim" in low:
        return REGIME_NEOLIBERAL
    if "critical" in low or "secular" in low or "humanist" in low:
        return REGIME_CRITICAL
    return "Hybrid / Discursive Mediation"


def infer_imprint_regime(publisher: str, tokens: list[str] | None = None) -> str:
    """
    Infers the primary Ideological Regime (RQ1, RQ2, RQ3) for an Imprint and optional token list.
    """
    pub_low = str(publisher or "").lower()
    scores: dict[str, float] = {r: 0.1 for r in CANONICAL_REGIMES}

    for tok in (tokens or []):
        w = tok.lower()
        for reg_name, lex_set in config.ARCHETYPE_LEXICONS.items():
            if w in lex_set or any(p in lex_set for p in w.split("_")):
                scores[reg_name] += 2.2
        for reg_name, prefixes in ARCHETYPE_STEM_PREFIXES.items():
            if any(w.startswith(pr) for pr in prefixes):
                scores[reg_name] += 0.9

    if any(k in pub_low for k in ("benno", "evangelische", "bibel", "neukirchen", "pustet", "echter", "bonifatius", "calwer", "mohr", "kohlhammer", "herder", "patmos", "vandenhoeck", "gütersloher", "brockhaus")):
        scores[REGIME_TRADITIONAL] += 3.5
    elif any(k in pub_low for k in ("kösel", "gräfe", "unzer", "kamphausen", "kreuz", "scorpio", "arkana", "goldmann", "knaur", "integral", "irisiana", "windpferd", "schirner", "aquamarin")):
        scores[REGIME_NEOLIBERAL] += 3.5
    elif any(k in pub_low for k in ("suhrkamp", "beck", "rowohlt", "fischer", "campus", "transcript", "alibri", "gruyter", "meiner", "springer", "nomos", "wallstein", "wagenbach", "klostermann")):
        scores[REGIME_CRITICAL] += 3.5

    return max(scores.items(), key=lambda x: x[1])[0]


def classify_topic_archetype(keywords_with_weights: list) -> dict:
    """
    Scores a Posterior Topic's top weighted lemmas against the three Ideological Regimes
    using rank-salience weighting, exact lexicon lookup, and morphological stem matching.
    """
    raw_scores: dict[str, float] = {r: 0.0 for r in CANONICAL_REGIMES}
    for rank_idx, item in enumerate(keywords_with_weights):
        if isinstance(item, dict):
            word = str(item.get("word") or item.get("term") or "")
            weight = float(item.get("weight", 0.01))
        else:
            word, weight = str(item[0]), float(item[1])
        w_low = word.lower()
        parts = w_low.split("_")
        rank_multiplier = 1.8 if rank_idx < 3 else (1.35 if rank_idx < 7 else 1.0)
        eff_weight = float(weight) * rank_multiplier

        for archetype, lexicon in config.ARCHETYPE_LEXICONS.items():
            if w_low in lexicon or any(p in lexicon for p in parts):
                raw_scores[archetype] += eff_weight * 2.4
                continue
            prefixes = ARCHETYPE_STEM_PREFIXES.get(archetype, ())
            if any(p.startswith(pref) for p in parts for pref in prefixes):
                raw_scores[archetype] += eff_weight * 1.15

    total_matched = sum(raw_scores.values())
    if total_matched <= 0:
        return {
            "label": "General / Mixed Discourse",
            "confidence": 33.3,
            "scores": {k: 33.3 for k in raw_scores},
        }

    norm_scores = {k: round((v / total_matched) * 100, 1) for k, v in raw_scores.items()}
    dominant = max(norm_scores, key=norm_scores.get)
    return {
        "label": dominant,
        "confidence": norm_scores[dominant],
        "scores": norm_scores,
    }


def get_canonical_taxonomy_payload() -> dict:
    """Returns the canonical Ideological Regime & Imprint taxonomy payload for the API seam."""
    return {
        "canonical_regimes": list(CANONICAL_REGIMES),
        "seed_lexicons": {k: sorted(list(v)) for k, v in config.ARCHETYPE_LEXICONS.items()},
        "religious_boost_keywords": list(config.RELIGIOUS_VOICE_KEYWORDS),
        "publisher_regime_map": {k: sorted(list(v)) for k, v in PUBLISHER_REGIME_MAP.items()},
    }


SECULAR_PUBLISHERS_CORE: set[str] = {
    "suhrkamp", "rowohlt", "fischer", "alibri", "wagenbach", "kiepenheuer", "klett",
    "beck", "campus", "insel", "meiner", "wallstein", "transcript", "springer", "gruyter",
    "budrich", "oekom", "nomos", "alber", "fink", "frommann", "böhlau", "schwabe",
    "metzler", "peter lang", "lit verlag", "duncker", "brill", "gräfe und unzer",
    "kamphausen", "goldmann", "arkana", "piper", "hanser", "diogenes", "dtv",
    "aufbau", "ullstein", "heyne", "droemer", "knaur", "lübbe", "reclam",
    "matthes & seitz", "beltz", "junius", "klostermann", "penguin", "random house",
    "hoffmann und campe", "luchterhand", "dumont", "ch. links", "rotbuch", "dietz",
    "vsa", "dampfboot", "juventa", "verbrecher", "konkret",
}

CONFESSIONAL_PUBLISHERS_CORE: set[str] = {
    "herder", "evangelische verlagsanstalt", "gütersloher verlagshaus", "patmos", "kösel",
    "vandenhoeck", "mohr", "kohlhammer", "schöningh", "aschendorff", "pustet", "echter",
    "bonifatius", "neukirchener", "calwer", "grünewald", "kaiser", "kreuz", "schwabenverlag",
    "benziger", "tvz", "theologisch", "st. benno", "brockhaus", "luther-verlag", "bibelwelt",
    "butzon", "bercker", "knecht", "claudius", "quell", "bibelwerk", "brunnen",
    "francke", "christliche verlagsgesellschaft", "verlagsanstalt", "kirche", "bistum",
    "diözese", "erzbistum", "evangelisch", "katholisch",
}

EXCLUDED_POD_OR_NONBOOK_MARKERS: tuple[str, ...] = (
    "books on demand", "epubli", "tredition", "sony music", "europa/",
    "lulu", "createspace", "shaker", "diplomica", "akademikerverlag", "lap lambert",
    "südwestdeutscher verlag", "anchor academic", "dnb monograph (de)",
    "deutsche nationalbibliothek", "universitätsbibliothek", "universität", "hochschule",
    "medizinische", "klinik", "fakultät", "dissertation", "unknown", "nicht ermittelbar",
)

# Short markers matched strictly on word boundaries so legitimate imprints
# (e.g. 'Bodensee', 'Bode Verlag', 'Grindel') are never falsely excluded.
_EXCLUDED_SHORT_TOKEN_RE = re.compile(r"(?:^|[\s(/,\-])(?:bod|grin)(?:$|[\s)/,\-])", re.I)


def classify_publisher_camp_clean(pub_str: str) -> str:
    """
    Clean 3-way institutional publisher classifier separating verified German book publishers
    ('Confessional / Theological' vs. 'Secular / Critical / Trade') from print-on-demand
    platforms (BoD, epubli, tredition), paper mills (GRIN), audio labels (Sony Music),
    and unmapped DNB / university thesis deposits ('Other / Unmapped / Non-Book').
    """
    p = (pub_str or "").lower().strip()
    if not p:
        return "Other / Unmapped / Non-Book"
    if _EXCLUDED_SHORT_TOKEN_RE.search(p):
        return "Other / Unmapped / Non-Book"
    for excl in EXCLUDED_POD_OR_NONBOOK_MARKERS:
        if excl in p:
            return "Other / Unmapped / Non-Book"
    for conf in CONFESSIONAL_PUBLISHERS_CORE:
        if conf in p or ("gütersloh" in p) or ("kösel" in p):
            return "Confessional / Theological"
    for sec in SECULAR_PUBLISHERS_CORE:
        if sec in p:
            return "Secular / Critical / Trade"
    return "Other / Unmapped / Non-Book"

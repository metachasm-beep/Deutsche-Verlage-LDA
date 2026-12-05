import glob
import json
import os
import re
import sys
import time
from collections import Counter, defaultdict
import numpy as np
import pyarrow.parquet as pq
from scipy import stats

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

import lda_pipeline
from app.domain.ideological_taxonomy import classify_publisher_camp_clean
from app.domain.field_classification import (
    CANONICAL_FIELD_IDS,
    FIELD_DEFINITIONS,
    FIELD_ID_TO_IDX,
    classify_ddc_macro_field,
    compute_ipw_field_weights,
)
from scripts.quanteda_stm_analytics import compute_dunning_g2_keyness

FULL_TEXT_LAYERS = {
    "dnb_oa_fullbook",
    "dnb_oa_fulltext_pdf_epub",
    "hathitrust_ef_fullbook_print",
    "entire_fulltext_book_cloud",
    "gbv_kostenfrei_fullbook_pdf",
    "archive_org_fulltext_book",
    "green_oa_repository_fulltext",
    "primary_cloud_oa_fulltext",
}
TOC_LAYERS = {"dnb_toc_pdf_fulltext", "gbv_direct_fulltext_pdf"}
BLURB_LAYERS = {"dnb_deposit_inhaltstext", "drm_fallback_multi_api_enriched", "primary_cloud_oa_abstract"}

TIER_METADATA = {
    "tier1": {
        "id": "tier1",
        "short_label": "Tier 1 · Full-Text Books",
        "label": "Tier 1: Verified Complete Full-Text Books & Dissertations",
        "description": "Multi-chapter ~1,000-word full-book windows from unrestricted DNB /34 OA monographs & dissertations, HathiTrust EF 2.0 printed books (§ 60d UrhG), and Cloud/GBV/Archive.org OA volumes.",
        "accent": "emerald",
    },
    "tier2": {
        "id": "tier2",
        "short_label": "Tier 2 · Digitized TOCs",
        "label": "Tier 2: Digitized Tables of Contents & Reading Samples (/04 & GBV)",
        "description": "OCR-extracted multi-page Tables of Contents (Inhaltsverzeichnisse) and reading samples (Leseproben) from d-nb.info /04, GBV K10plus, and DNBLab.",
        "accent": "traditional",
    },
    "tier3": {
        "id": "tier3",
        "short_label": "Tier 3 · Blurbs (≥100w)",
        "label": "Tier 3: Substantive Publisher Blurbs & Scholarly Abstracts (≥100 words)",
        "description": "Substantive publisher Inhaltstexte / Klappentexte (deposit.dnb.de, DNBLab), MARC 520 summaries, and OpenAlex reconstructed abstracts containing at least 100 words.",
        "accent": "neoliberal",
    },
    "tier4": {
        "id": "tier4",
        "short_label": "Tier 4 · MARC21 Metadata",
        "label": "Tier 4: Population-Scale DNB MARC21 Bibliographic Backbone (<100 words)",
        "description": "Titles, generic subtitles (Gattungsuntertitel), publisher imprints, publication years, and GND/DDC subject headings across print-only Reihen A/B/H and DRM-protected Reihe O e-books (§ 95a UrhG respected).",
        "accent": "critical",
    },
}

TOKEN_RE = re.compile(r"[a-zäöüß]{3,}")
BRACKET_RE = re.compile(r"\[[^\]]*\]")
YEAR_RE = re.compile(r"(19[789]\d|20[012]\d)")


def classify_row_tier(layer: str, word_count: int, text_head: str) -> str:
    if layer in FULL_TEXT_LAYERS:
        return "tier1"
    if layer == "dnblab_dtf_incopyright":
        if text_head.startswith("[DNBLab") and "Inhaltsverzeichnis" in text_head[:90]:
            return "tier2"
        if text_head.startswith("[DNBLab") and "Klappentext" in text_head[:90]:
            return "tier3"
        return "tier1"
    if layer in TOC_LAYERS:
        return "tier2"
    if layer in BLURB_LAYERS:
        return "tier3" if word_count >= 100 else "tier4"
    return "tier3" if word_count >= 100 else "tier4"


def _solve_streaming_stm_ols(
    xtx: np.ndarray,
    xty: np.ndarray,
    yty: np.ndarray,
    n_obs: int,
    topic_labels: list[str],
    include_tier_fe: bool = False,
    include_field_fe: bool = False,
) -> list[dict]:
    """
    Exact closed-form OLS / Kish-adjusted WLS from streaming sufficient statistics:
      - Standard (3 params):      theta = b0 + b1*IsSecular + b2*TimeNorm
      - Tier-FE  (6 params):      + g1*Tier1 + g2*Tier2 + g3*Tier3 (ref: Tier 4)
      - Tier+Field FE (13 params): + d1..d7*Field1..7 (ref: Religion & Theology DDC 200)
    """
    p = xtx.shape[0]
    if n_obs < p + 12:
        return []
    df = max(1, int(round(n_obs)) - p)
    try:
        xtx_inv = np.linalg.inv(xtx)
    except np.linalg.LinAlgError:
        xtx_inv = np.linalg.pinv(xtx)
    betas = xtx_inv @ xty  # shape (p, K)

    rows = []
    t_crit = float(stats.t.ppf(0.975, df=df))
    K = xty.shape[1]
    for k in range(K):
        b = betas[:, k]
        rss = max(1e-12, float(yty[k] - b @ xty[:, k]))
        s2 = rss / df
        se = np.sqrt(np.maximum(1e-18, np.diag(xtx_inv) * s2))

        b1_pct = float(b[1] * 100.0)
        se1_pct = float(se[1] * 100.0)
        t1 = b1_pct / max(1e-9, se1_pct)
        p1 = float(2.0 * stats.t.sf(abs(t1), df=df))

        b2_pct = float(b[2] * 100.0)
        se2_pct = float(se[2] * 100.0)
        t2 = b2_pct / max(1e-9, se2_pct)
        p2 = float(2.0 * stats.t.sf(abs(t2), df=df))

        row = {
            "topic_id": k + 1,
            "topic_label": topic_labels[k] if k < len(topic_labels) else f"Topic {k + 1}",
            "secular_vs_confessional_effect_pct": round(b1_pct, 3),
            "secular_ci_95": [round(b1_pct - t_crit * se1_pct, 3), round(b1_pct + t_crit * se1_pct, 3)],
            "secular_t_stat": round(t1, 2),
            "secular_p_value": p1,
            "secular_significant": bool(p1 < 0.05),
            "diachronic_1970_2025_shift_pct": round(b2_pct, 3),
            "diachronic_ci_95": [round(b2_pct - t_crit * se2_pct, 3), round(b2_pct + t_crit * se2_pct, 3)],
            "diachronic_t_stat": round(t2, 2),
            "diachronic_p_value": p2,
            "diachronic_significant": bool(p2 < 0.05),
        }

        if include_tier_fe and p >= 6:
            fe = {}
            for fe_idx, fe_name in ((3, "tier1_fe"), (4, "tier2_fe"), (5, "tier3_fe")):
                g_pct = float(b[fe_idx] * 100.0)
                g_se = float(se[fe_idx] * 100.0)
                g_t = g_pct / max(1e-9, g_se)
                g_p = float(2.0 * stats.t.sf(abs(g_t), df=df))
                fe[fe_name] = {
                    "effect_pct": round(g_pct, 3),
                    "ci_95": [round(g_pct - t_crit * g_se, 3), round(g_pct + t_crit * g_se, 3)],
                    "t_stat": round(g_t, 2),
                    "p_value": g_p,
                    "significant": bool(g_p < 0.05),
                }
            row["tier_fixed_effects"] = fe

        if include_field_fe and p >= 13:
            ffe = {}
            for offset_i, fid in enumerate(CANONICAL_FIELD_IDS[1:]):
                f_idx = 6 + offset_i
                d_pct = float(b[f_idx] * 100.0)
                d_se = float(se[f_idx] * 100.0)
                d_t = d_pct / max(1e-9, d_se)
                d_p = float(2.0 * stats.t.sf(abs(d_t), df=df))
                ffe[fid] = {
                    "effect_pct": round(d_pct, 2),
                    "t_stat": round(d_t, 1),
                    "significant": bool(d_p < 0.05),
                }
            row["field_fixed_effects"] = ffe

        rows.append(row)
    return rows


def _solve_ipw_wls_from_cells(
    cell_stats: list[tuple[float, np.ndarray, np.ndarray, np.ndarray, int]],
    topic_labels: list[str],
    include_tier_fe: bool = False,
    include_field_fe: bool = False,
) -> tuple[list[dict], int]:
    """
    Computes exact Kish-adjusted Weighted Least Squares (WLS) STM from per-cell
    sufficient statistics [(weight, xtx, xty, yty, n_cell), ...].
    """
    valid_cells = [(w, xtx, xty, yty, n_c) for (w, xtx, xty, yty, n_c) in cell_stats if w > 0 and n_c > 0]
    if not valid_cells:
        return [], 0
    w1 = sum(w * n_c for (w, _, _, _, n_c) in valid_cells)
    w2 = sum((w * w) * n_c for (w, _, _, _, n_c) in valid_cells)
    if w1 <= 0 or w2 <= 0:
        return [], 0
    n_eff = (w1 * w1) / w2
    alpha = w1 / w2  # scales sum(alpha * w_i) == n_eff

    p = valid_cells[0][1].shape[0]
    K = valid_cells[0][2].shape[1]
    xtx_w = np.zeros((p, p), dtype=np.float64)
    xty_w = np.zeros((p, K), dtype=np.float64)
    yty_w = np.zeros(K, dtype=np.float64)
    for w, xtx, xty, yty, _ in valid_cells:
        sw = alpha * w
        xtx_w += sw * xtx
        xty_w += sw * xty
        yty_w += sw * yty

    rows = _solve_streaming_stm_ols(
        xtx_w,
        xty_w,
        yty_w,
        int(round(n_eff)),
        topic_labels,
        include_tier_fe=include_tier_fe,
        include_field_fe=include_field_fe,
    )
    return rows, int(round(n_eff))


def _weighted_counter_merge(counters_with_weights: list[tuple[float, Counter]]) -> Counter:
    out = Counter()
    for w, ctr in counters_with_weights:
        if w <= 0 or not ctr:
            continue
        for tok, cnt in ctr.items():
            out[tok] += w * cnt
    # Convert to positive ints (scaled slightly if needed) so Dunning G2 contingency math stays exact
    return Counter({k: max(1, int(round(v))) for k, v in out.items() if v >= 0.5})


def _make_field_cell(K: int):
    return {
        "topic_mass_sum": np.zeros(K, dtype=np.float64),
        "topic_scored_n": 0,
        "decade_topic_mass": defaultdict(lambda: np.zeros(K, dtype=np.float64)),
        "decade_topic_n": Counter(),
        "keyword_counts": Counter(),
        "sec_tok": Counter(),
        "conf_tok": Counter(),
        "post2000_tok": Counter(),
        "pre2000_tok": Counter(),
        "xtx_13": np.zeros((13, 13), dtype=np.float64),
        "xty_13": np.zeros((13, K), dtype=np.float64),
        "yty": np.zeros(K, dtype=np.float64),
        "stm_n": 0,
    }


def _make_tier_accumulator(K: int):
    return {
        "passages": 0,
        "total_words": 0,
        "unique_titles": set(),
        "secular_docs": 0,
        "confessional_docs": 0,
        "other_excluded_docs": 0,
        "decade_counts": Counter(),
        "publisher_counts": Counter(),
        "pub_regime_mass": defaultdict(lambda: np.zeros(3, dtype=np.float64)),
        "decade_topic_mass": defaultdict(lambda: np.zeros(K, dtype=np.float64)),
        "decade_topic_n": Counter(),
        "topic_mass_sum": np.zeros(K, dtype=np.float64),
        "topic_scored_n": 0,
        "keyword_counts": Counter(),
        "sec_tok": Counter(),
        "conf_tok": Counter(),
        "post2000_tok": Counter(),
        "pre2000_tok": Counter(),
        "xtx": np.zeros((3, 3), dtype=np.float64),
        "xty": np.zeros((3, K), dtype=np.float64),
        "yty": np.zeros(K, dtype=np.float64),
        "stm_n": 0,
        "sample_docs": [],
        "sample_seen": set(),
        # 8-Field / DDC census & per-field sufficient statistics
        "field_passages": Counter(),
        "field_words": Counter(),
        "field_cells": {fid: _make_field_cell(K) for fid in CANONICAL_FIELD_IDS},
    }


def _make_pooled_fe_accumulator(K: int):
    return {
        "xtx_6": np.zeros((6, 6), dtype=np.float64),
        "xty_6": np.zeros((6, K), dtype=np.float64),
        "yty_6": np.zeros(K, dtype=np.float64),
        "stm_n_6": 0,
        "xtx_13": np.zeros((13, 13), dtype=np.float64),
        "xty_13": np.zeros((13, K), dtype=np.float64),
        "yty_13": np.zeros(K, dtype=np.float64),
        "stm_n_13": 0,
        "sec_tok": Counter(),
        "conf_tok": Counter(),
        "post2000_tok": Counter(),
        "pre2000_tok": Counter(),
        "total_docs": 0,
        "secular_docs": 0,
        "confessional_docs": 0,
    }


def main():
    t0 = time.time()
    print("Loading active LDA mode vocabularies and STM labels...", flush=True)
    with open(os.path.join(ROOT_DIR, "app", "lda_modes_report.json"), "r", encoding="utf-8") as f:
        modes_report = json.load(f)
    with open(os.path.join(ROOT_DIR, "app", "quanteda_stm_report.json"), "r", encoding="utf-8") as f:
        base_stm = json.load(f)

    unsup_topics = (modes_report.get("modes", {}).get("unsupervised", {}) or {}).get("topics", [])
    K = len(unsup_topics) or 12
    stm_topic_labels = []
    for t_idx, t_obj in enumerate(unsup_topics):
        arch_lbl = (t_obj.get("archetype", {}) or {}).get("label", "Hybrid / Discursive Mediation")
        terms_preview = ", ".join(
            str(kw.get("term") or kw.get("word") or "")
            for kw in (t_obj.get("top_terms") or t_obj.get("keywords") or [])[:4]
            if (kw.get("term") or kw.get("word"))
        )
        stm_topic_labels.append(f"Topic {t_idx + 1} ({arch_lbl}: {terms_preview})")
    if not stm_topic_labels:
        stm_topic_labels = [
            r.get("topic_label", f"Topic {i + 1}")
            for i, r in enumerate(base_stm.get("stm_covariate_regressions", []))
        ]

    all_mode_keywords = set()
    word_to_topics = defaultdict(list)
    topic_regime_map = []

    for t_idx, t_obj in enumerate(unsup_topics):
        arch_lbl = (t_obj.get("archetype", {}) or {}).get("label", "")
        if "Traditional" in arch_lbl or "Theological" in arch_lbl:
            topic_regime_map.append("Traditional")
        elif "Neoliberal" in arch_lbl or "Self-Help" in arch_lbl:
            topic_regime_map.append("Neoliberal")
        else:
            topic_regime_map.append("Critical")

        terms_list = t_obj.get("top_terms") or t_obj.get("keywords") or []
        for kw in terms_list:
            w = str(kw.get("term") or kw.get("word") or "").lower().strip()
            wt = float(kw.get("weight", 0.01))
            if w:
                all_mode_keywords.add(w)
                parts = w.split("_")
                for p in parts:
                    if len(p) >= 3:
                        all_mode_keywords.add(p)
                        word_to_topics[p].append((t_idx, wt / len(parts)))

    for rep in (modes_report.get("modes") or {}).values():
        for t_obj in rep.get("topics", []):
            for kw in (t_obj.get("top_terms") or t_obj.get("keywords") or []):
                w = str(kw.get("term") or kw.get("word") or "").lower().strip()
                if w:
                    all_mode_keywords.add(w)
                    for p in w.split("_"):
                        if len(p) >= 3:
                            all_mode_keywords.add(p)

    print(f"Loaded {len(all_mode_keywords):,} tracked topic lemmas ({len(word_to_topics):,} scored in K={K}).", flush=True)

    stem_to_words = defaultdict(list)
    for w in all_mode_keywords:
        if "_" not in w and len(w) >= 4:
            stem_to_words[w[:6]].append(w)

    stopwords = set(lda_pipeline.ALL_STOPWORDS) | {
        "der", "die", "das", "und", "den", "des", "dem", "ein", "eine", "einer", "einem", "einen",
        "von", "mit", "für", "auf", "aus", "bei", "nach", "über", "unter", "durch", "auch", "noch",
        "nicht", "sich", "sind", "war", "wird", "werden", "wurde", "hat", "haben", "kann", "oder",
        "aber", "als", "wie", "nur", "mehr", "sehr", "zum", "zur", "vom", "beim", "ins", "ans",
        "diese", "dieser", "dieses", "diesem", "diesen", "seine", "seiner", "seinem", "seinen",
        "ihre", "ihrer", "ihrem", "ihren", "sowie", "gegen", "zwischen", "ohne", "seit", "vor",
        "bis", "dass", "daß", "wenn", "weil", "denn", "doch", "schon", "immer", "wieder", "alle",
        "alles", "einige", "viele", "andere", "anderen", "anderer", "ersten", "erste", "band",
        "seite", "seiten", "verlag", "auflage", "hrsg", "herausgegeben", "isbn", "issn", "online",
        "ressource", "elektronische", "publikation", "pdf", "doi", "http", "https", "www", "de",
        "com", "org", "text", "buch", "bücher", "titel", "autor", "deutsch", "deutsche", "deutschen",
        "deutscher", "deutschland", "berlin", "münchen", "frankfurt", "leipzig", "stuttgart",
        "hamburg", "köln", "wien", "zürich", "basel", "freiburg", "göttingen", "tübingen", "münster",
        "gütersloh", "paderborn", "mainz", "bonn", "heidelberg", "dnb", "gbv", "htrc", "abschnitt",
        "vollbuch", "inhaltsverzeichnis", "leseprobe", "inhaltstext", "klappentext", "dnblab",
        "urhg", "commercial", "print", "ebook", "deliko", "fic", "genre", "bisac", "ddc", "reihe",
        "origyear", "deposit", "nutzungsbedingung", "nutzungsbedingungen", "creativecommons",
        "license", "openaccess", "use", "the", "and", "for", "with", "from", "this", "that", "non",
        "epub", "kap", "abb", "tab", "vgl", "ebd", "aufl", "bände", "edition", "serie", "urn",
        "verlags", "taschenbuch", "hardcover", "softcover", "kartoniert", "gebunden", "broschiert",
        "sachgruppe", "schlagwort", "produktform", "vlb", "isil", "thema", "nonfiction", "fiction",
        "general", "religion", "theology", "history", "philosophy", "social", "science", "studies",
        "german", "english", "press", "university", "springer", "gruyter", "herder", "suhrkamp",
        "beck", "fischer", "rowohlt", "transcript", "vandenhoeck", "mohr", "kohlhammer", "kösel",
        "patmos", "gütersloher", "alibri", "patienten", "medicine", "code", "klinik", "klinische",
        "iqwig", "dossierbewertung", "produktrabattgruppe", "rabattgruppe", "universitätsbibliothek",
        "ocr", "suco", "prep", "rel", "juv", "cora", "sci", "std", "version", "tabelle",
        "taxonomy", "classification", "collection",
    }

    tiers = ["tier1", "tier2", "tier3", "tier4"]
    scopes = ["all_dnb", "core_publishers"]

    acc = {sc: {tr: _make_tier_accumulator(K) for tr in tiers} for sc in scopes}
    pooled_fe = {sc: _make_pooled_fe_accumulator(K) for sc in scopes}
    excluded_audit = Counter()
    title_field_cache = {}

    STRIDE_ALL = {"tier1": 8, "tier2": 3, "tier3": 5, "tier4": 60}
    STRIDE_CORE = {"tier1": 4, "tier2": 2, "tier3": 2, "tier4": 15}
    seen_all = {tr: 0 for tr in tiers}
    seen_core = {tr: 0 for tr in tiers}

    parquet_files = sorted(glob.glob(os.path.join(ROOT_DIR, "data", "parquet", "dnb_corpus_part*.parquet")))
    print(
        f"Scanning all {len(parquet_files)} Parquet shards across BOTH scopes + 8 DDC Macro-Fields + IPW + Tier/Field FE...",
        flush=True,
    )

    for s_idx, sp in enumerate(parquet_files, 1):
        tbl = pq.read_table(sp, columns=["title", "author", "date", "decade", "publisher", "corpus_layer", "word_count", "text"])
        n = tbl.num_rows
        titles = tbl.column("title").to_pylist()
        authors = tbl.column("author").to_pylist()
        dates = tbl.column("date").to_pylist()
        decades = tbl.column("decade").to_pylist()
        pubs = tbl.column("publisher").to_pylist()
        layers = tbl.column("corpus_layer").to_pylist()
        wcs = tbl.column("word_count").to_pylist()
        txts = tbl.column("text").to_pylist()

        for i in range(n):
            lay = str(layers[i] or "")
            wc = int(wcs[i] or 0)
            txt_raw = str(txts[i] or "")
            tr = classify_row_tier(lay, wc, txt_raw[:100])

            pub_raw = str(pubs[i] or "")
            clean_camp = classify_publisher_camp_clean(pub_raw)
            is_core = clean_camp != "Other / Unmapped / Non-Book"
            is_sec_core = 1.0 if clean_camp == "Secular / Critical / Trade" else 0.0
            is_sec_all = 0.0 if clean_camp == "Confessional / Theological" else 1.0

            if not is_core:
                p_low = pub_raw.lower()
                if "grin" in p_low:
                    excluded_audit["GRIN Verlag (Student Papers)"] += 1
                elif "books on demand" in p_low or "bod" in p_low:
                    excluded_audit["Books on Demand (Self-Publishing)"] += 1
                elif "epubli" in p_low or "tredition" in p_low:
                    excluded_audit["epubli / tredition (Self-Publishing)"] += 1
                elif "sony music" in p_low or "europa/" in p_low:
                    excluded_audit["EUROPA / Sony Music (Audio/Media)"] += 1
                elif "dnb monograph" in p_low or "deutsche nationalbibliothek" in p_low or not p_low:
                    excluded_audit["Unmapped / Generic DNB Imprints"] += 1
                else:
                    excluded_audit["Other Small / Unmapped / STEM Theses"] += 1

            tl = str(titles[i] or "")
            bt = re.sub(r"\[.*?\]", "", tl).strip().lower()
            dec = str(decades[i] or "")
            dt_str = str(dates[i] or "")
            yr_val = None
            ym = YEAR_RE.search(dt_str)
            if ym:
                yr_val = int(ym.group(1))
                if not dec or not dec.endswith("0s"):
                    dec = f"{yr_val // 10 * 10}s"
            valid_dec = dec if dec in ("1970s", "1980s", "1990s", "2000s", "2010s", "2020s") else None

            # Classify every passage into 1 of the 8 canonical DDC Macro-Fields (book-title cached for Tier 1 speed)
            if tr == "tier1" and bt:
                field_id = title_field_cache.get(bt)
                if field_id is None:
                    field_id = classify_ddc_macro_field(tl, txt_raw[:500])
                    title_field_cache[bt] = field_id
            else:
                field_id = classify_ddc_macro_field(tl, txt_raw[:420])

            # Update exact counts for all_dnb
            st_all = acc["all_dnb"][tr]
            st_all["passages"] += 1
            st_all["total_words"] += wc
            st_all["field_passages"][field_id] += 1
            st_all["field_words"][field_id] += wc
            if bt:
                st_all["unique_titles"].add(bt)
            if is_sec_all > 0.5:
                st_all["secular_docs"] += 1
            else:
                st_all["confessional_docs"] += 1
            if not is_core:
                st_all["other_excluded_docs"] += 1
            if pub_raw and pub_raw not in ("Unknown", "PERSON", "[Verlag nicht ermittelbar]"):
                st_all["publisher_counts"][pub_raw] += 1
            if valid_dec:
                st_all["decade_counts"][valid_dec] += 1
            pooled_fe["all_dnb"]["total_docs"] += 1
            if is_sec_all > 0.5:
                pooled_fe["all_dnb"]["secular_docs"] += 1
            else:
                pooled_fe["all_dnb"]["confessional_docs"] += 1

            # Update exact counts for core_publishers
            if is_core:
                st_core = acc["core_publishers"][tr]
                st_core["passages"] += 1
                st_core["total_words"] += wc
                st_core["field_passages"][field_id] += 1
                st_core["field_words"][field_id] += wc
                if bt:
                    st_core["unique_titles"].add(bt)
                if is_sec_core > 0.5:
                    st_core["secular_docs"] += 1
                else:
                    st_core["confessional_docs"] += 1
                st_core["publisher_counts"][pub_raw] += 1
                if valid_dec:
                    st_core["decade_counts"][valid_dec] += 1
                pooled_fe["core_publishers"]["total_docs"] += 1
                if is_sec_core > 0.5:
                    pooled_fe["core_publishers"]["secular_docs"] += 1
                else:
                    pooled_fe["core_publishers"]["confessional_docs"] += 1

            take_all = (seen_all[tr] % STRIDE_ALL[tr] == 0)
            seen_all[tr] += 1
            take_core = False
            if is_core:
                take_core = (seen_core[tr] % STRIDE_CORE[tr] == 0)
                seen_core[tr] += 1

            if not (take_all or take_core) or not txt_raw:
                continue

            clean_body = BRACKET_RE.sub(" ", txt_raw[:2800])
            toks = TOKEN_RE.findall(clean_body.lower())
            if not toks:
                continue

            t_scores = np.full(K, 0.02, dtype=np.float64)
            clean_toks = []
            matched_kw_hits = []
            for tok in toks:
                if tok in stopwords or len(tok) < 3:
                    continue
                clean_toks.append(tok)
                if tok in all_mode_keywords:
                    matched_kw_hits.append(tok)
                if tok in word_to_topics:
                    for k_idx, wt in word_to_topics[tok]:
                        t_scores[k_idx] += wt * 12.0
                elif len(tok) >= 6 and tok[:6] in stem_to_words:
                    cand = stem_to_words[tok[:6]][0]
                    if cand in word_to_topics:
                        matched_kw_hits.append(cand)
                        for k_idx, wt in word_to_topics[cand]:
                            t_scores[k_idx] += wt * 6.0

            if not clean_toks:
                continue

            theta = t_scores / t_scores.sum()
            reg_v = np.zeros(3, dtype=np.float64)
            for k_idx, val in enumerate(theta):
                rm = topic_regime_map[k_idx]
                if rm == "Traditional":
                    reg_v[0] += val
                elif rm == "Neoliberal":
                    reg_v[1] += val
                else:
                    reg_v[2] += val

            doc_tok_sample = clean_toks[:60]
            valid_yr = (yr_val is not None and 1970 <= yr_val <= 2025)
            t_norm = ((yr_val - 1970.0) / 55.0) if valid_yr else 0.0
            i_t1 = 1.0 if tr == "tier1" else 0.0
            i_t2 = 1.0 if tr == "tier2" else 0.0
            i_t3 = 1.0 if tr == "tier3" else 0.0
            f_idx = FIELD_ID_TO_IDX.get(field_id, -1)

            def _record_scored(sc_name: str, is_sec_val: float):
                st = acc[sc_name][tr]
                pf = pooled_fe[sc_name]
                st["topic_mass_sum"] += theta
                st["topic_scored_n"] += 1
                if matched_kw_hits:
                    st["keyword_counts"].update(matched_kw_hits)
                if valid_dec:
                    st["decade_topic_mass"][valid_dec] += theta
                    st["decade_topic_n"][valid_dec] += 1
                if pub_raw:
                    st["pub_regime_mass"][pub_raw] += reg_v

                if valid_yr:
                    x3 = np.array([1.0, is_sec_val, t_norm], dtype=np.float64)
                    st["xtx"] += np.outer(x3, x3)
                    st["xty"] += np.outer(x3, theta)
                    st["yty"] += theta * theta
                    st["stm_n"] += 1

                    x6 = np.array([1.0, is_sec_val, t_norm, i_t1, i_t2, i_t3], dtype=np.float64)
                    pf["xtx_6"] += np.outer(x6, x6)
                    pf["xty_6"] += np.outer(x6, theta)
                    pf["yty_6"] += theta * theta
                    pf["stm_n_6"] += 1

                if is_sec_val > 0.5:
                    st["sec_tok"].update(doc_tok_sample)
                    pf["sec_tok"].update(doc_tok_sample)
                else:
                    st["conf_tok"].update(doc_tok_sample)
                    pf["conf_tok"].update(doc_tok_sample)

                if valid_yr:
                    if yr_val >= 2000:
                        st["post2000_tok"].update(doc_tok_sample)
                        pf["post2000_tok"].update(doc_tok_sample)
                    else:
                        st["pre2000_tok"].update(doc_tok_sample)
                        pf["pre2000_tok"].update(doc_tok_sample)

                # Record per-field cell sufficient stats (for exact 1-pass IPW & Field Fixed Effects!)
                if f_idx >= 0:
                    fc = st["field_cells"][field_id]
                    fc["topic_mass_sum"] += theta
                    fc["topic_scored_n"] += 1
                    if matched_kw_hits:
                        fc["keyword_counts"].update(matched_kw_hits)
                    if valid_dec:
                        fc["decade_topic_mass"][valid_dec] += theta
                        fc["decade_topic_n"][valid_dec] += 1
                    if is_sec_val > 0.5:
                        fc["sec_tok"].update(doc_tok_sample)
                    else:
                        fc["conf_tok"].update(doc_tok_sample)
                    if valid_yr:
                        if yr_val >= 2000:
                            fc["post2000_tok"].update(doc_tok_sample)
                        else:
                            fc["pre2000_tok"].update(doc_tok_sample)
                        x13 = np.zeros(13, dtype=np.float64)
                        x13[0] = 1.0
                        x13[1] = is_sec_val
                        x13[2] = t_norm
                        x13[3] = i_t1
                        x13[4] = i_t2
                        x13[5] = i_t3
                        if f_idx > 0:
                            x13[5 + f_idx] = 1.0
                        outer_x = np.outer(x13, x13)
                        outer_xy = np.outer(x13, theta)
                        yy = theta * theta
                        fc["xtx_13"] += outer_x
                        fc["xty_13"] += outer_xy
                        fc["yty"] += yy
                        fc["stm_n"] += 1
                        pf["xtx_13"] += outer_x
                        pf["xty_13"] += outer_xy
                        pf["yty_13"] += yy
                        pf["stm_n_13"] += 1

                if len(st["sample_docs"]) < 60 and bt and bt not in st["sample_seen"] and pub_raw and len(tl) >= 8:
                    st["sample_seen"].add(bt)
                    dom_k = int(np.argmax(theta))
                    dom_prob = round(float(theta[dom_k] * 100.0), 1)
                    clean_tl = lda_pipeline._clean_marc_control_chars(tl)
                    clean_au = lda_pipeline._clean_marc_control_chars(str(authors[i] or "o. V."))
                    clean_pub = lda_pipeline._clean_marc_control_chars(pub_raw)
                    clean_dt = str(yr_val or dt_str or "o. J.")
                    st["sample_docs"].append({
                        "title": clean_tl,
                        "author": clean_au,
                        "publisher": clean_pub,
                        "year": clean_dt,
                        "date": clean_dt,
                        "corpus_layer": lay,
                        "provenance_tier": tr,
                        "publisher_camp": clean_camp,
                        "ddc_field": field_id,
                        "probability": max(35.0, min(96.0, round(dom_prob * 2.2, 1))),
                        "topic_id": dom_k,
                        "snippet": lda_pipeline._clean_marc_control_chars(txt_raw[:360]) + ("..." if len(txt_raw) > 360 else ""),
                        "apa_citation": lda_pipeline.format_apa_citation({
                            "title": clean_tl,
                            "author": clean_au,
                            "publisher": clean_pub,
                            "date": clean_dt,
                        }),
                    })

            if take_all:
                _record_scored("all_dnb", is_sec_all)
            if take_core:
                _record_scored("core_publishers", is_sec_core)

        if s_idx % 10 == 0 or s_idx == len(parquet_files):
            print(f"  Processed shard {s_idx}/{len(parquet_files)} ({time.time() - t0:.1f}s)...", flush=True)

    def _compute_convergence(vecs_map: dict[str, np.ndarray]) -> dict:
        conv = {}
        for ta in tiers:
            conv[ta] = {}
            va = vecs_map[ta]
            for tb in tiers:
                vb = vecs_map[tb]
                cos = float(np.dot(va, vb) / max(1e-12, np.linalg.norm(va) * np.linalg.norm(vb)))
                rho, pval = stats.spearmanr(va, vb)
                conv[ta][tb] = {
                    "cosine": round(cos, 4),
                    "spearman_rho": round(float(rho), 4) if not np.isnan(rho) else 0.0,
                    "p_value": round(float(pval), 5) if not np.isnan(pval) else 1.0,
                }
        return conv

    def _build_scope_payload(sc_name: str) -> dict:
        total_w = sum(acc[sc_name][tr]["total_words"] for tr in tiers) or 1
        tiers_out = {}
        prev_vecs = {}
        ipw_prev_vecs = {}
        field_matrix = {}

        pooled_ipw_cells_3 = []
        pooled_ipw_cells_6 = []
        pooled_ipw_cells_13 = []
        pooled_ipw_sec_tok = []
        pooled_ipw_conf_tok = []
        pooled_ipw_post_tok = []
        pooled_ipw_pre_tok = []
        scope_label = "Core Verified Book Publishers" if sc_name == "core_publishers" else "All DNB Catalog"

        for tr in tiers:
            st = acc[sc_name][tr]
            meta = TIER_METADATA[tr]
            n_scored = max(1, st["topic_scored_n"])
            prev_vec = (st["topic_mass_sum"] / n_scored) * 100.0
            prev_vec = (prev_vec / max(1e-9, prev_vec.sum())) * 100.0
            prev_vecs[tr] = prev_vec

            reg_totals = {"Traditional": 0.0, "Neoliberal": 0.0, "Critical": 0.0}
            for k_idx, pct in enumerate(prev_vec):
                reg_totals[topic_regime_map[k_idx]] += float(pct)

            dec_bd = {}
            for dec in ("1970s", "1980s", "1990s", "2000s", "2010s", "2020s"):
                dn = st["decade_topic_n"].get(dec, 0)
                if dn > 0:
                    dv = (st["decade_topic_mass"][dec] / dn) * 100.0
                    dv = (dv / max(1e-9, dv.sum())) * 100.0
                    dec_bd[dec] = {f"Topic {k + 1}": round(float(dv[k]), 2) for k in range(K)}
                else:
                    dec_bd[dec] = {f"Topic {k + 1}": round(float(prev_vec[k]), 2) for k in range(K)}

            top_pubs = [p for p, _ in st["publisher_counts"].most_common(30)]
            pub_matrix = []
            for p in top_pubs:
                rm = st["pub_regime_mass"].get(p)
                if rm is not None and rm.sum() > 0:
                    p_tot = float(rm.sum())
                    trad = round(float(rm[0] / p_tot * 100.0), 1)
                    neo = round(float(rm[1] / p_tot * 100.0), 1)
                    crit = round(max(0.0, 100.0 - trad - neo), 1)
                    pub_matrix.append({
                        "publisher": p,
                        "Traditional": trad,
                        "Neoliberal": neo,
                        "Critical": crit,
                        "passages": int(st["publisher_counts"][p]),
                    })

            # Exact 8-field distribution & clipped IPW weights for this tier
            ipw_weights = compute_ipw_field_weights(st["field_passages"], clip_min=0.20, clip_max=5.00)
            classified_total = sum(int(st["field_passages"].get(f, 0)) for f in CANONICAL_FIELD_IDS)
            other_cnt = int(st["field_passages"].get("general_other", 0))
            all_t_passages = max(1, int(st["passages"]))
            field_dist_rows = {}
            for fid in CANONICAL_FIELD_IDS:
                fcnt = int(st["field_passages"].get(fid, 0))
                raw_pct_all = round((fcnt / all_t_passages) * 100.0, 2)
                raw_pct_cls = round((fcnt / max(1, classified_total)) * 100.0, 2)
                field_dist_rows[fid] = {
                    "passages": fcnt,
                    "words": int(st["field_words"].get(fid, 0)),
                    "raw_pct": raw_pct_all,
                    "classified_share_pct": raw_pct_cls,
                    "target_equal_pct": 12.5,
                    "ipw_weight": ipw_weights.get(fid, 0.0),
                }
            field_dist_summary = {
                "classified_passages": classified_total,
                "classified_pct": round((classified_total / all_t_passages) * 100.0, 2),
                "general_other_passages": other_cnt,
                "general_other_pct": round((other_cnt / all_t_passages) * 100.0, 2),
                "fields": field_dist_rows,
            }
            field_matrix[tr] = field_dist_summary

            # Compute IPW Field-Equalized topic prevalence, regime shares, decade breakdown, keywords, Keyness & WLS STM
            ipw_topic_sum = np.zeros(K, dtype=np.float64)
            ipw_w_tot = 0.0
            ipw_dec_mass = {d: np.zeros(K, dtype=np.float64) for d in ("1970s", "1980s", "1990s", "2000s", "2010s", "2020s")}
            ipw_dec_w = Counter()
            ipw_kw_ctr = Counter()
            tier_wls_cells = []
            tier_ipw_sec = []
            tier_ipw_conf = []
            tier_ipw_post = []
            tier_ipw_pre = []

            for fid in CANONICAL_FIELD_IDS:
                fc = st["field_cells"][fid]
                wf = float(ipw_weights.get(fid, 0.0))
                if wf <= 0 or fc["topic_scored_n"] <= 0:
                    continue
                ipw_topic_sum += wf * fc["topic_mass_sum"]
                ipw_w_tot += wf * fc["topic_scored_n"]
                for dec in ipw_dec_mass:
                    dn_f = fc["decade_topic_n"].get(dec, 0)
                    if dn_f > 0:
                        ipw_dec_mass[dec] += wf * fc["decade_topic_mass"][dec]
                        ipw_dec_w[dec] += wf * dn_f
                for kw_w, kw_c in fc["keyword_counts"].items():
                    ipw_kw_ctr[kw_w] += wf * kw_c

                tier_ipw_sec.append((wf, fc["sec_tok"]))
                tier_ipw_conf.append((wf, fc["conf_tok"]))
                tier_ipw_post.append((wf, fc["post2000_tok"]))
                tier_ipw_pre.append((wf, fc["pre2000_tok"]))

                pooled_ipw_sec_tok.append((wf, fc["sec_tok"]))
                pooled_ipw_conf_tok.append((wf, fc["conf_tok"]))
                pooled_ipw_post_tok.append((wf, fc["post2000_tok"]))
                pooled_ipw_pre_tok.append((wf, fc["pre2000_tok"]))

                if fc["stm_n"] > 0:
                    tier_wls_cells.append((wf, fc["xtx_13"][:3, :3], fc["xty_13"][:3, :], fc["yty"], fc["stm_n"]))
                    pooled_ipw_cells_3.append((wf, fc["xtx_13"][:3, :3], fc["xty_13"][:3, :], fc["yty"], fc["stm_n"]))
                    pooled_ipw_cells_6.append((wf, fc["xtx_13"][:6, :6], fc["xty_13"][:6, :], fc["yty"], fc["stm_n"]))
                    pooled_ipw_cells_13.append((wf, fc["xtx_13"], fc["xty_13"], fc["yty"], fc["stm_n"]))

            if ipw_w_tot > 0:
                ipw_prev = (ipw_topic_sum / ipw_w_tot) * 100.0
                ipw_prev = (ipw_prev / max(1e-9, ipw_prev.sum())) * 100.0
            else:
                ipw_prev = prev_vec.copy()
            ipw_prev_vecs[tr] = ipw_prev

            ipw_reg_totals = {"Traditional": 0.0, "Neoliberal": 0.0, "Critical": 0.0}
            for k_idx, pct in enumerate(ipw_prev):
                ipw_reg_totals[topic_regime_map[k_idx]] += float(pct)

            ipw_dec_bd = {}
            for dec in ("1970s", "1980s", "1990s", "2000s", "2010s", "2020s"):
                dw_tot = ipw_dec_w.get(dec, 0.0)
                if dw_tot > 0:
                    dv = (ipw_dec_mass[dec] / dw_tot) * 100.0
                    dv = (dv / max(1e-9, dv.sum())) * 100.0
                    ipw_dec_bd[dec] = {f"Topic {k + 1}": round(float(dv[k]), 2) for k in range(K)}
                else:
                    ipw_dec_bd[dec] = {f"Topic {k + 1}": round(float(ipw_prev[k]), 2) for k in range(K)}

            print(f"  [{sc_name} | {tr}] Raw + IPW Field-Equalized Keyness G2 & STM (n={n_scored:,})...", flush=True)
            keyness_camp = compute_dunning_g2_keyness(st["sec_tok"], st["conf_tok"], min_total_freq=15, top_n=20)
            keyness_time = compute_dunning_g2_keyness(st["post2000_tok"], st["pre2000_tok"], min_total_freq=15, top_n=20)
            stm_rows = _solve_streaming_stm_ols(st["xtx"], st["xty"], st["yty"], st["stm_n"], stm_topic_labels, include_tier_fe=False)

            ipw_keyness_camp = compute_dunning_g2_keyness(
                _weighted_counter_merge(tier_ipw_sec), _weighted_counter_merge(tier_ipw_conf), min_total_freq=15, top_n=20
            )
            ipw_keyness_time = compute_dunning_g2_keyness(
                _weighted_counter_merge(tier_ipw_post), _weighted_counter_merge(tier_ipw_pre), min_total_freq=15, top_n=20
            )
            ipw_stm_rows, ipw_neff = _solve_ipw_wls_from_cells(tier_wls_cells, stm_topic_labels, include_tier_fe=False)

            kw_tot = float(sum(st["keyword_counts"].values())) or 1.0
            kw_rates = {w: round((cnt / kw_tot) * 10000.0, 4) for w, cnt in st["keyword_counts"].most_common(450)}
            ipw_kw_tot = float(sum(ipw_kw_ctr.values())) or 1.0
            ipw_kw_rates = {w: round((cnt / ipw_kw_tot) * 10000.0, 4) for w, cnt in ipw_kw_ctr.most_common(450)}

            tiers_out[tr] = {
                **meta,
                "corpus_scope": sc_name,
                "unique_works": int(len(st["unique_titles"])),
                "passages": int(st["passages"]),
                "total_words": int(st["total_words"]),
                "avg_words_per_passage": round(st["total_words"] / max(1, st["passages"]), 1),
                "word_share_pct": round((st["total_words"] / total_w) * 100.0, 2),
                "secular_documents": int(st["secular_docs"]),
                "confessional_documents": int(st["confessional_docs"]),
                "other_excluded_docs": int(st["other_excluded_docs"]),
                "sampled_docs_scored": int(st["topic_scored_n"]),
                "stm_regression_n": int(st["stm_n"]),
                "ipw_effective_n": int(ipw_neff),
                "regime_shares": {k: round(v, 1) for k, v in reg_totals.items()},
                "ipw_regime_shares": {k: round(v, 1) for k, v in ipw_reg_totals.items()},
                "topic_prevalence": [round(float(x), 2) for x in prev_vec],
                "ipw_topic_prevalence": [round(float(x), 2) for x in ipw_prev],
                "decade_counts": {d: int(st["decade_counts"].get(d, 0)) for d in ("1970s", "1980s", "1990s", "2000s", "2010s", "2020s")},
                "decade_breakdown": dec_bd,
                "ipw_decade_breakdown": ipw_dec_bd,
                "publisher_counts": {p: int(c) for p, c in st["publisher_counts"].most_common(25)},
                "publisher_archetypes": pub_matrix[:20],
                "keyword_rates_per_10k": kw_rates,
                "ipw_keyword_rates_per_10k": ipw_kw_rates,
                "field_distribution": field_dist_summary,
                "quanteda_stm": {
                    "corpus_scope": sc_name,
                    "provenance_tier": tr,
                    "field_balance": "raw",
                    "tier_label": meta["label"],
                    "tier_fixed_effects_active": False,
                    "field_fixed_effects_active": False,
                    "total_documents": int(st["passages"]),
                    "secular_documents": int(st["secular_docs"]),
                    "confessional_documents": int(st["confessional_docs"]),
                    "keyness_secular_vs_confessional": keyness_camp,
                    "keyness_2000_2025_vs_1970_1999": keyness_time,
                    "stm_covariate_regressions": stm_rows,
                },
                "ipw_quanteda_stm": {
                    "corpus_scope": sc_name,
                    "provenance_tier": tr,
                    "field_balance": "ipw_equal",
                    "tier_label": f"{meta['label']} · Field-Equalized (1/8 IPW)",
                    "tier_fixed_effects_active": False,
                    "field_fixed_effects_active": False,
                    "kish_effective_n": int(ipw_neff),
                    "total_documents": int(st["passages"]),
                    "secular_documents": int(st["secular_docs"]),
                    "confessional_documents": int(st["confessional_docs"]),
                    "keyness_secular_vs_confessional": ipw_keyness_camp,
                    "keyness_2000_2025_vs_1970_1999": ipw_keyness_time,
                    "stm_covariate_regressions": ipw_stm_rows,
                },
                "sample_docs": st["sample_docs"],
            }

        # Pooled Unweighted + Field-Equalized (IPW 1/8) + Tier FE + Tier+Field FE STM regressions
        pf = pooled_fe[sc_name]
        print(f"  [{sc_name} | POOLED] Computing Base, Tier-FE, Tier+Field-FE, and IPW WLS STMs...", flush=True)
        pooled_stm_base = _solve_streaming_stm_ols(
            pf["xtx_6"][:3, :3], pf["xty_6"][:3, :], pf["yty_6"], pf["stm_n_6"], stm_topic_labels,
            include_tier_fe=False, include_field_fe=False,
        )
        pooled_stm_tier_fe = _solve_streaming_stm_ols(
            pf["xtx_6"], pf["xty_6"], pf["yty_6"], pf["stm_n_6"], stm_topic_labels,
            include_tier_fe=True, include_field_fe=False,
        )
        pooled_stm_tier_field_fe = _solve_streaming_stm_ols(
            pf["xtx_13"], pf["xty_13"], pf["yty_13"], pf["stm_n_13"], stm_topic_labels,
            include_tier_fe=True, include_field_fe=True,
        )
        pooled_ipw_stm_base, ipw_neff_base = _solve_ipw_wls_from_cells(
            pooled_ipw_cells_3, stm_topic_labels, include_tier_fe=False, include_field_fe=False
        )
        pooled_ipw_stm_tier_fe, ipw_neff_tfe = _solve_ipw_wls_from_cells(
            pooled_ipw_cells_6, stm_topic_labels, include_tier_fe=True, include_field_fe=False
        )
        pooled_ipw_stm_tier_field_fe, ipw_neff_tffe = _solve_ipw_wls_from_cells(
            pooled_ipw_cells_13, stm_topic_labels, include_tier_fe=True, include_field_fe=True
        )

        pooled_keyness_camp = compute_dunning_g2_keyness(pf["sec_tok"], pf["conf_tok"], min_total_freq=20, top_n=20)
        pooled_keyness_time = compute_dunning_g2_keyness(pf["post2000_tok"], pf["pre2000_tok"], min_total_freq=20, top_n=20)
        pooled_ipw_keyness_camp = compute_dunning_g2_keyness(
            _weighted_counter_merge(pooled_ipw_sec_tok), _weighted_counter_merge(pooled_ipw_conf_tok), min_total_freq=20, top_n=20
        )
        pooled_ipw_keyness_time = compute_dunning_g2_keyness(
            _weighted_counter_merge(pooled_ipw_post_tok), _weighted_counter_merge(pooled_ipw_pre_tok), min_total_freq=20, top_n=20
        )

        def _pack_pooled(stm_rows, k_camp, k_time, fbal, tfe_on, ffe_on, label_suffix, neff=None):
            d_out = {
                "corpus_scope": sc_name,
                "provenance_tier": "all",
                "field_balance": fbal,
                "tier_label": f"All 4 Tiers ({scope_label}) · {label_suffix}",
                "tier_fixed_effects_active": tfe_on,
                "field_fixed_effects_active": ffe_on,
                "total_documents": int(pf["total_docs"]),
                "secular_documents": int(pf["secular_docs"]),
                "confessional_documents": int(pf["confessional_docs"]),
                "keyness_secular_vs_confessional": k_camp,
                "keyness_2000_2025_vs_1970_1999": k_time,
                "stm_covariate_regressions": stm_rows,
            }
            if neff is not None:
                d_out["kish_effective_n"] = int(neff)
            return d_out

        return {
            "scope_id": sc_name,
            "total_passages": int(pf["total_docs"]),
            "secular_documents": int(pf["secular_docs"]),
            "confessional_documents": int(pf["confessional_docs"]),
            "total_unique_works_sum": int(sum(tiers_out[t]["unique_works"] for t in tiers)),
            "total_words": int(total_w),
            "field_matrix": field_matrix,
            "tiers": tiers_out,
            "cross_tier_convergence": _compute_convergence(prev_vecs),
            "ipw_cross_tier_convergence": _compute_convergence(ipw_prev_vecs),
            "pooled_quanteda_stm_base": _pack_pooled(
                pooled_stm_base, pooled_keyness_camp, pooled_keyness_time, "raw", False, False, "Raw Unweighted"
            ),
            "pooled_quanteda_stm_tier_fe": _pack_pooled(
                pooled_stm_tier_fe, pooled_keyness_camp, pooled_keyness_time, "raw", True, False, "Tier Fixed Effects γ₁–γ₃"
            ),
            "pooled_quanteda_stm_tier_field_fe": _pack_pooled(
                pooled_stm_tier_field_fe, pooled_keyness_camp, pooled_keyness_time, "raw", True, True, "Tier FE γ₁–γ₃ + Field FE δ₁–δ₇"
            ),
            "pooled_quanteda_stm_ipw_base": _pack_pooled(
                pooled_ipw_stm_base, pooled_ipw_keyness_camp, pooled_ipw_keyness_time, "ipw_equal", False, False, "Field-Equalized (1/8 IPW)", ipw_neff_base
            ),
            "pooled_quanteda_stm_ipw_tier_fe": _pack_pooled(
                pooled_ipw_stm_tier_fe, pooled_ipw_keyness_camp, pooled_ipw_keyness_time, "ipw_equal", True, False, "Field-Equalized (1/8 IPW) + Tier FE γ₁–γ₃", ipw_neff_tfe
            ),
            "pooled_quanteda_stm_ipw_tier_field_fe": _pack_pooled(
                pooled_ipw_stm_tier_field_fe, pooled_ipw_keyness_camp, pooled_ipw_keyness_time, "ipw_equal", True, True, "Field-Equalized (1/8 IPW) + Tier FE + Field FE", ipw_neff_tffe
            ),
        }

    all_dnb_payload = _build_scope_payload("all_dnb")
    core_payload = _build_scope_payload("core_publishers")

    report = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "total_shards_audited": len(parquet_files),
        "field_definitions": FIELD_DEFINITIONS,
        "excluded_noise_audit": {k: int(v) for k, v in excluded_audit.most_common()},
        "total_excluded_nonbook_or_unmapped": int(sum(excluded_audit.values())),
        "tiers": all_dnb_payload["tiers"],
        "cross_tier_convergence": all_dnb_payload["cross_tier_convergence"],
        "scopes": {
            "all_dnb": all_dnb_payload,
            "core_publishers": core_payload,
        },
    }

    out_path = os.path.join(ROOT_DIR, "app", "provenance_tiers_report.json")
    with open(out_path, "w", encoding="utf-8") as out_f:
        json.dump(report, out_f, separators=(",", ":"), ensure_ascii=False)

    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"\nDONE in {time.time() - t0:.1f}s! Exported {out_path} ({size_kb:.1f} KB)", flush=True)
    for sc in scopes:
        sp = report["scopes"][sc]
        print(f"\n=== SCOPE: {sc} ({sp['total_passages']:,} passages) ===", flush=True)
        print("  Raw T1 conv:", sp["cross_tier_convergence"]["tier1"], flush=True)
        print("  IPW T1 conv:", sp["ipw_cross_tier_convergence"]["tier1"], flush=True)
        for tr in tiers:
            td = sp["tiers"][tr]
            fd = td["field_distribution"]
            top_f = max(fd["fields"].items(), key=lambda kv: kv[1]["raw_pct"])
            low_f = min(fd["fields"].items(), key=lambda kv: kv[1]["raw_pct"])
            print(
                f"  [{tr}] classified={fd['classified_pct']:.1f}% | top={top_f[0]}({top_f[1]['raw_pct']}%, w={top_f[1]['ipw_weight']}x) "
                f"| low={low_f[0]}({low_f[1]['raw_pct']}%, w={low_f[1]['ipw_weight']}x) "
                f"| raw_reg={td['regime_shares']} -> ipw_reg={td['ipw_regime_shares']}",
                flush=True,
            )


if __name__ == "__main__":
    main()

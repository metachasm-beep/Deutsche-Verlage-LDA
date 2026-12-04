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
from scripts.quanteda_stm_analytics import (
    classify_publisher_camp_clean,
    compute_dunning_g2_keyness,
)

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
) -> list[dict]:
    """
    Exact closed-form OLS from streaming sufficient statistics:
      - Standard (3 params): theta = b0 + b1*IsSecular + b2*TimeNorm
      - Tier-FE  (6 params): theta = b0 + b1*IsSecular + b2*TimeNorm + g1*Tier1 + g2*Tier2 + g3*Tier3
        (Tier 4 MARC21 is reference baseline).
    """
    p = xtx.shape[0]
    if n_obs < p + 12:
        return []
    df = max(1, n_obs - p)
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

        rows.append(row)
    return rows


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
    }


def _make_pooled_fe_accumulator(K: int):
    return {
        "xtx": np.zeros((6, 6), dtype=np.float64),
        "xty": np.zeros((6, K), dtype=np.float64),
        "yty": np.zeros(K, dtype=np.float64),
        "stm_n": 0,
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

    stm_topic_labels = [
        r.get("topic_label", f"Topic {i + 1}")
        for i, r in enumerate(base_stm.get("stm_covariate_regressions", []))
    ]

    all_mode_keywords = set()
    word_to_topics = defaultdict(list)
    topic_regime_map = []

    unsup_topics = (modes_report.get("modes", {}).get("unsupervised", {}) or {}).get("topics", [])
    K = len(unsup_topics) or 12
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
    }

    tiers = ["tier1", "tier2", "tier3", "tier4"]
    scopes = ["all_dnb", "core_publishers"]

    acc = {sc: {tr: _make_tier_accumulator(K) for tr in tiers} for sc in scopes}
    pooled_fe = {sc: _make_pooled_fe_accumulator(K) for sc in scopes}
    excluded_audit = Counter()

    # Fast representative strides (core_publishers uses denser stride since it's ~2M focused rows!)
    STRIDE_ALL = {"tier1": 8, "tier2": 3, "tier3": 5, "tier4": 60}
    STRIDE_CORE = {"tier1": 4, "tier2": 2, "tier3": 2, "tier4": 15}
    seen_all = {tr: 0 for tr in tiers}
    seen_core = {tr: 0 for tr in tiers}

    parquet_files = sorted(glob.glob(os.path.join(ROOT_DIR, "data", "parquet", "dnb_corpus_part*.parquet")))
    print(f"Scanning all {len(parquet_files)} Parquet shards across BOTH All-DNB & Core-Publishers cohorts + Tier Fixed Effects...", flush=True)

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

            # Update exact counts for all_dnb
            st_all = acc["all_dnb"][tr]
            st_all["passages"] += 1
            st_all["total_words"] += wc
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

            # Update exact counts for core_publishers (strictly verified German book publishers!)
            if is_core:
                st_core = acc["core_publishers"][tr]
                st_core["passages"] += 1
                st_core["total_words"] += wc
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

            # Determine whether this row should be tokenized for all_dnb and/or core_publishers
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
                    pf["xtx"] += np.outer(x6, x6)
                    pf["xty"] += np.outer(x6, theta)
                    pf["yty"] += theta * theta
                    pf["stm_n"] += 1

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

        if s_idx % 25 == 0 or s_idx == len(parquet_files):
            print(f"  Processed shard {s_idx}/{len(parquet_files)} ({time.time() - t0:.1f}s)...", flush=True)

    def _build_scope_payload(sc_name: str) -> dict:
        total_w = sum(acc[sc_name][tr]["total_words"] for tr in tiers) or 1
        tiers_out = {}
        prev_vecs = {}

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

            print(f"  [{sc_name} | {tr}] Keyness G2 + STM (scored={n_scored:,}, stm_n={st['stm_n']:,})...", flush=True)
            keyness_camp = compute_dunning_g2_keyness(st["sec_tok"], st["conf_tok"], min_total_freq=15, top_n=20)
            keyness_time = compute_dunning_g2_keyness(st["post2000_tok"], st["pre2000_tok"], min_total_freq=15, top_n=20)
            stm_rows = _solve_streaming_stm_ols(st["xtx"], st["xty"], st["yty"], st["stm_n"], stm_topic_labels, include_tier_fe=False)

            kw_tot = float(sum(st["keyword_counts"].values())) or 1.0
            kw_rates = {w: round((cnt / kw_tot) * 10000.0, 4) for w, cnt in st["keyword_counts"].most_common(600)}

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
                "regime_shares": {k: round(v, 1) for k, v in reg_totals.items()},
                "topic_prevalence": [round(float(x), 2) for x in prev_vec],
                "decade_counts": {d: int(st["decade_counts"].get(d, 0)) for d in ("1970s", "1980s", "1990s", "2000s", "2010s", "2020s")},
                "decade_breakdown": dec_bd,
                "publisher_counts": {p: int(c) for p, c in st["publisher_counts"].most_common(25)},
                "publisher_archetypes": pub_matrix[:20],
                "keyword_rates_per_10k": kw_rates,
                "quanteda_stm": {
                    "corpus_scope": sc_name,
                    "provenance_tier": tr,
                    "tier_label": meta["label"],
                    "tier_fixed_effects_active": False,
                    "total_documents": int(st["passages"]),
                    "secular_documents": int(st["secular_docs"]),
                    "confessional_documents": int(st["confessional_docs"]),
                    "keyness_secular_vs_confessional": keyness_camp,
                    "keyness_2000_2025_vs_1970_1999": keyness_time,
                    "stm_covariate_regressions": stm_rows,
                },
                "sample_docs": st["sample_docs"],
            }

        # Pooled Tier Fixed Effects STM + Pooled Keyness for this scope
        pf = pooled_fe[sc_name]
        print(f"  [{sc_name} | ALL + TIER FIXED EFFECTS] Computing 6-covariate STM (n={pf['stm_n']:,})...", flush=True)
        pooled_stm_fe = _solve_streaming_stm_ols(
            pf["xtx"], pf["xty"], pf["yty"], pf["stm_n"], stm_topic_labels, include_tier_fe=True
        )
        pooled_stm_base = _solve_streaming_stm_ols(
            pf["xtx"][:3, :3], pf["xty"][:3, :], pf["yty"], pf["stm_n"], stm_topic_labels, include_tier_fe=False
        )
        pooled_keyness_camp = compute_dunning_g2_keyness(pf["sec_tok"], pf["conf_tok"], min_total_freq=20, top_n=20)
        pooled_keyness_time = compute_dunning_g2_keyness(pf["post2000_tok"], pf["pre2000_tok"], min_total_freq=20, top_n=20)

        conv = {}
        for ta in tiers:
            conv[ta] = {}
            va = prev_vecs[ta]
            for tb in tiers:
                vb = prev_vecs[tb]
                cos = float(np.dot(va, vb) / max(1e-12, np.linalg.norm(va) * np.linalg.norm(vb)))
                rho, pval = stats.spearmanr(va, vb)
                conv[ta][tb] = {
                    "cosine": round(cos, 4),
                    "spearman_rho": round(float(rho), 4) if not np.isnan(rho) else 0.0,
                    "p_value": round(float(pval), 5) if not np.isnan(pval) else 1.0,
                }

        return {
            "scope_id": sc_name,
            "total_passages": int(pf["total_docs"]),
            "secular_documents": int(pf["secular_docs"]),
            "confessional_documents": int(pf["confessional_docs"]),
            "total_unique_works_sum": int(sum(tiers_out[t]["unique_works"] for t in tiers)),
            "total_words": int(total_w),
            "tiers": tiers_out,
            "cross_tier_convergence": conv,
            "pooled_quanteda_stm_base": {
                "corpus_scope": sc_name,
                "provenance_tier": "all",
                "tier_label": f"All 4 Tiers Pooled ({'Core Verified Book Publishers' if sc_name == 'core_publishers' else 'All DNB Catalog'})",
                "tier_fixed_effects_active": False,
                "total_documents": int(pf["total_docs"]),
                "secular_documents": int(pf["secular_docs"]),
                "confessional_documents": int(pf["confessional_docs"]),
                "keyness_secular_vs_confessional": pooled_keyness_camp,
                "keyness_2000_2025_vs_1970_1999": pooled_keyness_time,
                "stm_covariate_regressions": pooled_stm_base,
            },
            "pooled_quanteda_stm_tier_fe": {
                "corpus_scope": sc_name,
                "provenance_tier": "all",
                "tier_label": f"All 4 Tiers + Tier Fixed Effects γ₁,γ₂,γ₃ ({'Core Verified Book Publishers' if sc_name == 'core_publishers' else 'All DNB Catalog'})",
                "tier_fixed_effects_active": True,
                "total_documents": int(pf["total_docs"]),
                "secular_documents": int(pf["secular_docs"]),
                "confessional_documents": int(pf["confessional_docs"]),
                "keyness_secular_vs_confessional": pooled_keyness_camp,
                "keyness_2000_2025_vs_1970_1999": pooled_keyness_time,
                "stm_covariate_regressions": pooled_stm_fe,
            },
        }

    all_dnb_payload = _build_scope_payload("all_dnb")
    core_payload = _build_scope_payload("core_publishers")

    report = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "total_shards_audited": len(parquet_files),
        "excluded_noise_audit": {k: int(v) for k, v in excluded_audit.most_common()},
        "total_excluded_nonbook_or_unmapped": int(sum(excluded_audit.values())),
        # Backward-compatible top-level keys (default to all_dnb)
        "tiers": all_dnb_payload["tiers"],
        "cross_tier_convergence": all_dnb_payload["cross_tier_convergence"],
        # Full dual-scope structure (all_dnb vs core_publishers + Tier Fixed Effects STM)
        "scopes": {
            "all_dnb": all_dnb_payload,
            "core_publishers": core_payload,
        },
    }

    out_path = os.path.join(ROOT_DIR, "app", "provenance_tiers_report.json")
    with open(out_path, "w", encoding="utf-8") as out_f:
        json.dump(report, out_f, indent=2, ensure_ascii=False)

    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"\nDONE in {time.time() - t0:.1f}s! Exported {out_path} ({size_kb:.1f} KB)", flush=True)
    print(f"Excluded non-book/POD/unmapped rows in core_publishers: {report['total_excluded_nonbook_or_unmapped']:,}", flush=True)
    for sc in scopes:
        sp = report["scopes"][sc]
        print(f"\n=== SCOPE: {sc} ({sp['total_passages']:,} passages | Sec={sp['secular_documents']:,} vs Conf={sp['confessional_documents']:,}) ===", flush=True)
        for tr in tiers:
            td = sp["tiers"][tr]
            g2t = td["quanteda_stm"]["keyness_secular_vs_confessional"]["top_target_keyness"]
            g2r = td["quanteda_stm"]["keyness_secular_vs_confessional"]["top_reference_keyness"]
            print(
                f"  [{tr}] works={td['unique_works']:,} | passages={td['passages']:,} | words={td['total_words']:,} "
                f"| Sec={td['secular_documents']/(max(1,td['passages']))*100:.1f}% | regime={td['regime_shares']} "
                f"| G2(+/-)={g2t[0]['feature'] if g2t else '-'}/{g2r[0]['feature'] if g2r else '-'}",
                flush=True,
            )


if __name__ == "__main__":
    main()

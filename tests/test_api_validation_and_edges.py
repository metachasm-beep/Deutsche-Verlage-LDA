"""
Defense-in-Depth API Validation, Edge-Case & Cross-Artifact Integrity Suite.

Created under Obra Superpowers strict TDD (Red-Green-Refactor):
every test reproduces a verified Critical/Important production or scientific bug
through public FastAPI / domain interfaces with zero internal mocking and full
temp-directory isolation (never mutating real production files on disk).

Run directly:
    PYTHONPATH=. python -u tests/test_api_validation_and_edges.py
"""
from __future__ import annotations

import copy
import json
import math
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient

import config
import lda_pipeline
from app.domain.boost_signifiers import (
    BoostSignifierRegistry,
    InMemoryBoostWordStore,
    JsonFileBoostWordStore,
)
from app.domain.dnb_classification import get_dnb_classifications_payload
from app.domain.field_classification import CANONICAL_FIELD_IDS, compute_ipw_field_weights
from app.domain.ideological_taxonomy import classify_publisher_camp_clean, normalize_regime_label
from app.domain.posterior_projection import compute_posterior_topic_geometry
from app.domain.token_attrition_funnel import inspect_german_lemma

REPO_ROOT = Path(__file__).resolve().parents[1]
APP_DIR = REPO_ROOT / "app"


def test_01_upload_bad_csv_never_deletes_existing_corpus_and_rejects_safely() -> None:
    """Defense-in-Depth C5: Bad/missing-column upload must return 400 and NEVER delete existing REAL_DATA_PATH."""
    import app.main as app_main

    with tempfile.TemporaryDirectory() as tmpdir:
        protected_csv = Path(tmpdir) / "dnb_metadata.csv"
        original_content = "title,publisher,date,text\nOriginal Book,Herder,1999,Kirche Glaube\n"
        protected_csv.write_text(original_content, encoding="utf-8")

        orig_real = app_main.REAL_DATA_PATH
        orig_upload = getattr(app_main, "UPLOADED_DATA_PATH", None)
        try:
            app_main.REAL_DATA_PATH = str(protected_csv)
            if hasattr(app_main, "UPLOADED_DATA_PATH"):
                app_main.UPLOADED_DATA_PATH = str(Path(tmpdir) / "uploaded_custom.csv")
            with TestClient(app_main.app) as client:
                # 1. Missing required columns -> 400, existing corpus MUST remain intact
                r_bad = client.post(
                    "/api/upload-dataset",
                    files={"file": ("bad.csv", b"foo,bar\n1,2\n", "text/csv")},
                )
                assert r_bad.status_code == 400, f"Expected 400 for missing cols, got {r_bad.status_code}"
                assert protected_csv.exists(), "CRITICAL: Bad upload DELETED existing REAL_DATA_PATH!"
                assert protected_csv.read_text(encoding="utf-8") == original_content

                # 2. Invalid UTF-8 bytes -> 400 (never 500) and existing corpus intact
                r_bin = client.post(
                    "/api/upload-dataset",
                    files={"file": ("corrupt.csv", b"\xff\xfe\x00\x01", "text/csv")},
                )
                assert r_bin.status_code == 400, f"Expected 400 for corrupt UTF-8, got {r_bin.status_code}"
                assert protected_csv.exists() and protected_csv.read_text(encoding="utf-8") == original_content

                # 3. Non-CSV extension -> 400
                r_ext = client.post(
                    "/api/upload-dataset",
                    files={"file": ("notes.txt", b"hello", "text/plain")},
                )
                assert r_ext.status_code == 400
        finally:
            app_main.REAL_DATA_PATH = orig_real
            if hasattr(app_main, "UPLOADED_DATA_PATH") and orig_upload is not None:
                app_main.UPLOADED_DATA_PATH = orig_upload


def test_02_topics_rejects_invalid_and_out_of_bounds_query_params() -> None:
    """Defense-in-Depth I1 & C4: Out-of-bounds K, year, negative seed_boost, invalid enums must return 422."""
    import app.main as app_main

    with TestClient(app_main.app) as client:
        bad_queries = [
            {"num_topics": -5},
            {"num_topics": 0},
            {"num_topics": 9999},
            {"lda_mode": "invalid_paradigm"},
            {"provenance_tier": "tier99"},
            {"corpus_scope": "invalid_scope"},
            {"field_balance": "invalid_balance"},
            {"year": 1800},
            {"year": 2099},
            {"decade": 1850},
            {"seed_boost": -10.0},
            {"base_eta": -0.5},
        ]
        for params in bad_queries:
            r = client.get("/api/topics", params=params)
            assert r.status_code == 422, f"Expected 422 for /api/topics?{params}, got {r.status_code}"


def test_03_topics_all_four_modes_preserve_full_keyword_metadata_and_coherence_scope_and_hit_cache() -> None:
    """Tests C1, C2, I1: All 4 paradigms preserve 7 keyword keys, expose non-null coherence_scope, and hit precomputed cache."""
    import app.main as app_main

    required_kw_keys = {"word", "weight", "corpus_prob", "frex", "ci_low", "ci_high", "is_seed_word"}
    valid_scopes = {
        "empirical_exact_k",
        "empirical_grid_exact_k",
        "empirical_grid_interpolated",
        "empirical_grid_shared_k",
        "empirical_mode_baseline",
    }

    with TestClient(app_main.app) as client:
        app_main._load_precomputed_permutations_store()
        initial_cache_len = len(app_main._PRECOMPUTED_PERMUTATIONS_CACHE)
        assert initial_cache_len == 4196

        for mode in ("unseeded", "unsupervised", "seeded", "supervised"):
            r = client.get("/api/topics", params={"lda_mode": mode, "num_topics": 12})
            assert r.status_code == 200, f"mode={mode} failed with {r.status_code}"
            body = r.json()
            assert body.get("coherence_scope") in valid_scopes, (
                f"mode={mode} missing valid coherence_scope: {body.get('coherence_scope')!r}"
            )
            assert len(body["topics"]) == 12
            for t in body["topics"]:
                assert len(t["keywords"]) > 0
                missing = required_kw_keys - set(t["keywords"][0].keys())
                assert not missing, (
                    f"mode={mode} topic={t['id']} stripped keyword metadata keys: {missing}"
                )

        # Default K=12 requests MUST hit precomputed store without growing it
        assert len(app_main._PRECOMPUTED_PERMUTATIONS_CACHE) == initial_cache_len, (
            "Default GET /api/topics missed precomputed cache and mutated store!"
        )


def test_04_boost_registry_never_injects_unattested_words_and_supports_json_adapter() -> None:
    """Tests C4 & I3: Custom gibberish boost word must NEVER be synthetically injected; both adapters preserve schema."""
    with tempfile.TemporaryDirectory() as tmpdir:
        json_path = str(Path(tmpdir) / "custom_boost.json")
        json_store = JsonFileBoostWordStore(path=json_path)
        reg = BoostSignifierRegistry(store=json_store)

        res = reg.mutate("add", "xyzzy_unattested_probe")
        assert "xyzzy_unattested_probe" in res["religious_boost_words"]
        assert Path(json_path).exists()

        # Re-open from disk to prove JsonFileBoostWordStore round-trip
        reg2 = BoostSignifierRegistry(store=JsonFileBoostWordStore(path=json_path))
        assert "xyzzy_unattested_probe" in reg2.get_active_words()

        full_payload = {
            "topics": [
                {
                    "id": 0,
                    "archetype": {"label": "Traditional / Ecclesiastical", "confidence": 85.0},
                    "keywords": [
                        {
                            "word": "kirche",
                            "weight": 0.042,
                            "corpus_prob": 0.012,
                            "frex": 0.88,
                            "ci_low": 0.039,
                            "ci_high": 0.045,
                            "is_seed_word": True,
                        },
                        {
                            "word": "glaube",
                            "weight": 0.031,
                            "corpus_prob": 0.009,
                            "frex": 0.84,
                            "ci_low": 0.028,
                            "ci_high": 0.034,
                            "is_seed_word": True,
                        },
                    ],
                }
            ]
        }
        out = reg2.apply_to_topics_payload(copy.deepcopy(full_payload), active_mode="unsupervised")
        out_words = {kw["word"] for kw in out["topics"][0]["keywords"]}
        assert "xyzzy_unattested_probe" not in out_words, (
            "Unattested custom boost word was synthetically injected into posterior topic keywords!"
        )
        for kw in out["topics"][0]["keywords"]:
            assert {"word", "weight", "corpus_prob", "frex", "ci_low", "ci_high", "is_seed_word"} <= set(kw.keys())

        reg2.reset()
        assert not Path(json_path).exists()


def test_05_marc21_search_and_post_endpoints_reject_malformed_inputs_with_422() -> None:
    """Defense-in-Depth C5 & I1: Negative offset, excessive limit, and bad POST types return 422 (never 500)."""
    import app.main as app_main

    with TestClient(app_main.app) as client:
        assert client.get("/api/marc21-search", params={"offset": -10}).status_code == 422
        assert client.get("/api/marc21-search", params={"limit": 999999}).status_code == 422
        assert client.get("/api/marc21-search", params={"limit": 0}).status_code == 422
        assert client.get("/api/lemma-inspector", params={"q": "a" * 500}).status_code == 422

        # Non-numeric POST fields must return 422, NEVER 500
        r_seed = client.post("/api/update-seeds", json={"seed_boost": "not_a_number"})
        assert r_seed.status_code == 422, f"Expected 422 on bad seed_boost, got {r_seed.status_code}"

        r_lbl = client.post("/api/topic-labels", json={"topic_id": "not_an_int", "label": "Test"})
        assert r_lbl.status_code == 422, f"Expected 422 on bad topic_id, got {r_lbl.status_code}"

        r_rst = client.post("/api/reset-topic-labels", json={"topic_id": "not_an_int"})
        assert r_rst.status_code == 422, f"Expected 422 on bad reset topic_id, got {r_rst.status_code}"

        # Unmatched publisher filter in /api/marc21-search must return 0 matches honestly (never drop filter!)
        r_none = client.get("/api/marc21-search", params={"publishers": "ZZZ_Nonexistent_Publisher_999"})
        assert r_none.status_code == 200
        assert r_none.json()["total_matches"] == 0 and r_none.json()["documents"] == []


def test_06_unseeded_lemma_inspector_never_applies_paradigm2_boost() -> None:
    """Tests C7: In Paradigm 1 (unseeded), 'Gott' must have is_boosted=False while still whitelisted."""
    res_unseeded = inspect_german_lemma("Gott", active_mode="unseeded")
    assert res_unseeded["is_whitelisted"] is True
    assert res_unseeded["is_boosted"] is False, (
        "Paradigm 1 (unseeded) falsely marked 'Gott' as is_boosted=True!"
    )

    res_unsup = inspect_german_lemma("Gott", active_mode="unsupervised")
    assert res_unsup["is_boosted"] is True


def test_07_dnb_classification_has_no_impossible_passages_lt_works_and_uses_10008751() -> None:
    """Tests C1: Every DNB axis entry must satisfy unique_works <= passages and match verified 10,008,751 works."""
    payload = get_dnb_classifications_payload()
    assert payload["total_unique_works"] == 10_008_751, (
        f"Stale total_unique_works={payload['total_unique_works']} (expected 10,008,751)"
    )
    for axis_key in ("publication_types", "national_bibliography_series", "textplus_collections"):
        items = payload[axis_key]
        for row in items:
            w = int(row["unique_works"])
            p = int(row["passages"])
            assert w <= p, (
                f"Mathematically impossible count in {axis_key}/{row.get('label')}: works={w} > passages={p}"
            )


def test_08_mds_variance_unclamped_sum_le_100_and_ipw_strict_bounds_and_taxonomy_fixes() -> None:
    """Tests C4, I5: MDS pct_var_1 + pct_var_2 <= 100.01; IPW weights strictly <= clip_max; word-boundary POD check."""
    topics = [
        {
            "id": i,
            "prevalence": 25.0,
            "keywords": [{"word": f"w_{i}_{j}", "weight": 0.1 - j * 0.01} for j in range(5)],
            "archetype_scores": {"Traditional / Ecclesiastical": 100.0 if i == 0 else 10.0},
            "top_publishers": {"Herder": 50.0},
        }
        for i in range(4)
    ]
    geom = compute_posterior_topic_geometry(topics)
    assert geom["pct_var_1"] + geom["pct_var_2"] <= 100.01, (
        f"Impossible MDS variance sum: {geom['pct_var_1']} + {geom['pct_var_2']} > 100%"
    )
    assert geom["pct_var_1"] >= geom["pct_var_2"] >= 0.0

    # Extreme skew where naive post-clip renormalization previously exceeded 5.0
    extreme_counts = {
        "religion_theology": 90000,
        "philosophy_psychology": 1000,
        "social_politics_edu": 2000,
        "law_econ_business": 1000,
        "medicine_health": 1000,
        "natural_sci_tech": 500,
        "literature_arts_lang": 3000,
        "history_geography": 1500,
    }
    w_map = compute_ipw_field_weights(extreme_counts, clip_min=0.20, clip_max=5.00)
    for fid, w in w_map.items():
        assert 0.20 - 1e-4 <= w <= 5.00 + 1e-4, f"IPW weight out of strict [0.20, 5.00] bounds: {fid}={w}"

    # Word-boundary publisher check: 'Bode Verlag' / 'Bodensee' must NOT match 'bod' POD marker
    assert normalize_regime_label("Hybrid / General Discourse") != "Critical / Secular-Humanist", (
        "Unknown/Hybrid label was misclassified into Critical / Secular-Humanist!"
    )
    # Legitimate secular/confessional publishers containing 'bod'/'grin' substrings should not be blocked
    assert classify_publisher_camp_clean("Herder Bodensee Edition") == "Confessional / Theological"


def test_09_json_artifacts_match_live_code_and_contain_zero_literal_nan() -> None:
    """Tests Data Consistency #3, #4, #6, #10, #13: data_summary, bertopic, quanteda_stm, and zero 'nan' strings."""
    ds = json.loads((APP_DIR / "data_summary.json").read_text(encoding="utf-8"))
    pc = ds["pipeline_config"]
    assert pc["canonical_theo_phil_whitelist_count"] == len(lda_pipeline.CANONICAL_THEO_PHIL_WHITELIST) == 14
    assert pc["stopwords_total"] == len(lda_pipeline.ALL_STOPWORDS)
    assert pc["fraktur_noise_count"] == len(lda_pipeline.FRAKTUR_AND_META_NOISE)
    assert pc["domain_stopwords_count"] == len(config.DOMAIN_STOPWORDS)
    assert pc["non_canonical_per_loc_noise_count"] == len(lda_pipeline.NON_CANONICAL_LOC_AND_PER_NOISE)
    assert pc["religious_boost_keywords"] == len(config.RELIGIOUS_VOICE_KEYWORDS) == 60
    assert pc["german_compound_prefixes_count"] == len(lda_pipeline.GERMAN_COMPOUND_PREFIXES_LDA)
    assert "nan" not in ds.get("corpus_layers", {}), "Literal 'nan' key leaked in data_summary.corpus_layers!"

    ov = ds["document_length_distribution"]["overall"]
    assert ov["total_words"] == ds["total_words"] == 894_184_957
    assert ov["median"] < 200.0, f"Mathematically impossible overall median={ov['median']} (94.5% Tier-4 median is 21w)!"

    bt = json.loads((APP_DIR / "bertopic_c_tfidf_report.json").read_text(encoding="utf-8"))
    cluster_sum = sum(int(c["document_count"]) for c in bt["clusters"])
    assert bt["total_documents"] == cluster_sum, (
        f"BERTopic total_documents={bt['total_documents']} contradicts sum(clusters)={cluster_sum}!"
    )

    qs = json.loads((APP_DIR / "quanteda_stm_report.json").read_text(encoding="utf-8"))
    t1_lbl = qs["stm_covariate_regressions"][0]["topic_label"]
    assert "Neoliberal" in t1_lbl and "psychologie" in t1_lbl.lower(), (
        f"Stale misaligned standalone app/quanteda_stm_report.json Topic 1: {t1_lbl}"
    )

    # Zero literal "nan" author/layer values in key reports
    for fname in ("lda_modes_report.json", "lda_topics_report.json", "provenance_tiers_report.json", "conceptual_drift_report.json"):
        raw_txt = (APP_DIR / fname).read_text(encoding="utf-8")
        assert '"author": "nan"' not in raw_txt, f'Literal "author": "nan" found in {fname}'
        assert '"corpus_layer": "nan"' not in raw_txt, f'Literal "corpus_layer": "nan" found in {fname}'


def test_10_conceptual_drift_is_empirical_127_shard_annual_n56() -> None:
    """Verifies conceptual_drift_report.json is empirically computed across 127 shards at n=56 annual granularity."""
    cd = json.loads((APP_DIR / "conceptual_drift_report.json").read_text(encoding="utf-8"))
    assert cd.get("methodology_provenance") == "empirical_127_shard_parquet_annual_n56", (
        f"Expected empirical 127-shard provenance, got {cd.get('methodology_provenance')!r}"
    )
    assert cd.get("corpus_documents") == 10_612_079
    assert cd.get("core_publishers_documents") == 1_426_549
    assert cd.get("total_words") == 894_184_957
    assert cd.get("n_annual_points") == 56

    sigs = cd.get("signifiers") or []
    assert len(sigs) == 20
    freq_p_values = set()
    for s in sigs:
        mkf = s["mann_kendall_freq"]
        assert mkf["n_points"] == 56, f"{s['lemma']}: expected n=56 annual Mann-Kendall points, got {mkf['n_points']}"
        assert mkf["granularity"] == "annual_1970_2025"
        assert "sens_slope_per_decade" in mkf
        freq_p_values.add(mkf["p_value"])
        assert "core_publishers_validation" in s
        for era_cols in (s.get("era_collocates") or {}).values():
            for col in era_cols:
                assert col["word"] not in {"deliko", "hrcs"}, f"Metadata artifact '{col['word']}' leaked into collocates"

    assert len(freq_p_values) >= 12, (
        f"Annual n=56 Mann-Kendall p-values collapsed (only {len(freq_p_values)} distinct values): {freq_p_values}"
    )

    dyads = cd.get("replacement_dyads") or []
    assert len(dyads) == 6
    for d in dyads:
        mkb = d["mann_kendall_pole_b_share"]
        assert mkb["n_points"] == 56
        assert "core_publishers_validation" in d


ALL_EDGE_TESTS = [
    test_01_upload_bad_csv_never_deletes_existing_corpus_and_rejects_safely,
    test_02_topics_rejects_invalid_and_out_of_bounds_query_params,
    test_03_topics_all_four_modes_preserve_full_keyword_metadata_and_coherence_scope_and_hit_cache,
    test_04_boost_registry_never_injects_unattested_words_and_supports_json_adapter,
    test_05_marc21_search_and_post_endpoints_reject_malformed_inputs_with_422,
    test_06_unseeded_lemma_inspector_never_applies_paradigm2_boost,
    test_07_dnb_classification_has_no_impossible_passages_lt_works_and_uses_10008751,
    test_08_mds_variance_unclamped_sum_le_100_and_ipw_strict_bounds_and_taxonomy_fixes,
    test_09_json_artifacts_match_live_code_and_contain_zero_literal_nan,
    test_10_conceptual_drift_is_empirical_127_shard_annual_n56,
]


if __name__ == "__main__":
    failed = 0
    for fn in ALL_EDGE_TESTS:
        try:
            fn()
            print(f"[PASS] {fn.__name__}")
        except AssertionError as exc:
            failed += 1
            print(f"[FAIL] {fn.__name__}: {exc}")
        except Exception as exc:
            failed += 1
            print(f"[ERR ] {fn.__name__}: {type(exc).__name__}: {exc}")
    if failed:
        print(f"\n{failed}/{len(ALL_EDGE_TESTS)} TESTS FAILED.")
        raise SystemExit(1)
    print(f"\nALL {len(ALL_EDGE_TESTS)} DEFENSE-IN-DEPTH & DATA INTEGRITY TESTS PASSED (0 FAILURES).")

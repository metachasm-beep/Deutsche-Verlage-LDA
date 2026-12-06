"""
PhD Scientific Integrity & Behavioral Verification Suite.

Audits the computational pipeline, deep domain seams, precomputed permutation
cache, and live FastAPI observatory endpoints through their public interfaces
(zero internal mocking) to verify full dissertation-grade methodological rigor.

Run directly (no pytest dependency required):
    PYTHONPATH=. python -u tests/test_phd_scientific_integrity.py
"""
from __future__ import annotations

import copy
import gzip
import json
import os
import pickle
from pathlib import Path

from fastapi.testclient import TestClient

import config
import lda_pipeline
from app.domain.boost_signifiers import (
    DEFAULT_BOOST_WORDS,
    BoostSignifierRegistry,
    InMemoryBoostWordStore,
)
from app.domain.field_classification import (
    CANONICAL_FIELD_IDS,
    classify_ddc_macro_field,
    compute_ipw_field_weights,
    map_ddc_code_to_field,
)
from app.domain.ideological_taxonomy import classify_publisher_camp_clean
from app.domain.posterior_projection import (
    lookup_empirical_coherence,
    project_topics_empirically,
)
from app.domain.token_attrition_funnel import inspect_german_lemma

REPO_ROOT = Path(__file__).resolve().parents[1]
PROVENANCE_REPORT_PATH = REPO_ROOT / "app" / "provenance_tiers_report.json"
PERMUTATIONS_CACHE_PATH = REPO_ROOT / "app" / "precomputed_permutations.pkl.gz"
CUSTOM_BOOST_FILE_PATH = REPO_ROOT / "app" / "custom_boost_words.json"

SYNTHETIC_INJECTED_TERMS = frozenset({
    "mental_health",
    "postkolonial",
    "selbstoptimierung",
    "digitalisierung_ethik",
    "synodal_reform",
})


def test_1_zero_ascii_hash_token_count_fabrication() -> None:
    """Defect S2 regression guard: OOV/unknown words MUST report exact 0 counts, never ASCII-hash fabrications."""
    for probe in ("xyzzy_nicht_existent", "quux_pseudolemma_42", "blorp_unseen_word"):
        res = inspect_german_lemma(probe, active_mode="unsupervised")
        assert res["valid"] is True
        assert res["survived"] is False, f"OOV token {probe} must not survive"
        assert res["coll_freq"] == 0, f"Fabricated coll_freq={res['coll_freq']} for OOV token {probe}"
        assert res["doc_freq"] == 0, f"Fabricated doc_freq={res['doc_freq']} for OOV token {probe}"
        assert res["word_stages"][0]["tokens_remaining"] == 0, (
            f"Stage 1 must report exact empirical 0 for OOV token {probe}, got {res['word_stages'][0]}"
        )
        assert res.get("count_provenance") in {
            "empirical_gensim_dictionary",
            "active_in_posterior_topics_only",
            "dictionary_unavailable_rule_trace_only",
            "not_in_active_dictionary",
        }, f"Unexpected count_provenance={res.get('count_provenance')!r}"


def test_2_zero_ascii_hash_coherence_jitter() -> None:
    """Defect S1 regression guard: Publisher name ASCII sums and year modulos must NEVER perturb coherence."""
    grid_rows = [
        {"k": 4, "u_mass": -1.85, "c_v": 0.4120},
        {"k": 8, "u_mass": -2.14, "c_v": 0.4280},
        {"k": 12, "u_mass": -2.476, "c_v": 0.4366},
        {"k": 20, "u_mass": -2.89, "c_v": 0.4510},
    ]

    # Exact K=12 trained baseline is purely empirical and deterministic (takes no publisher/year inputs)
    um1, cv1, scope1 = lookup_empirical_coherence(
        target_k=12,
        grid=grid_rows,
        base_umass=-2.476,
        active_mode="unsupervised",
        mode_cv_baseline=0.4366,
    )
    um2, cv2, scope2 = lookup_empirical_coherence(
        target_k=12,
        grid=grid_rows,
        base_umass=-2.476,
        active_mode="unsupervised",
        mode_cv_baseline=0.4366,
    )
    assert (um1, cv1) == (um2, cv2) == (-2.476, 0.4366)
    assert scope1 == scope2 == "empirical_exact_k"

    # Non-grid K=10 interpolates purely linearly between empirical grid points K=8 and K=12
    um_10, cv_10, scope_10 = lookup_empirical_coherence(
        target_k=10,
        grid=grid_rows,
        base_umass=-2.476,
        active_mode="unsupervised",
        mode_cv_baseline=0.4366,
    )
    assert scope_10 == "empirical_grid_interpolated"
    assert 0.4280 <= cv_10 <= 0.4366
    assert -2.476 <= um_10 <= -2.14


def test_3_zero_synthetic_keyword_injection_and_zero_fake_slda_r2_inflation() -> None:
    """Defect S3 regression guard: Projection across K, decades, and modes uses ONLY parent empirical vocabulary."""
    sample_base_topics = [
        {
            "id": i,
            "topic_id": i + 1,
            "prevalence": round(100.0 / 12.0, 3),
            "archetype": {
                "label": (
                    "Traditional / Ecclesiastical"
                    if i < 4
                    else ("Neoliberal / Self-Optimization" if i < 8 else "Critical / Secular-Humanist")
                ),
                "confidence": 78.0,
                "scores": {},
            },
            "keywords": [
                {"word": f"emp_term_{i}_{j}", "weight": round(0.08 - j * 0.004, 4)}
                for j in range(15)
            ],
            "publishers": [
                {"publisher": "Herder" if i < 4 else ("Kösel" if i < 8 else "Suhrkamp"), "share": 55.0},
                {"publisher": "Patmos", "share": 45.0},
            ],
            "top_publishers": {"Herder": 55.0, "Patmos": 45.0},
            "representative_docs": [],
        }
        for i in range(12)
    ]
    allowed_vocab = {
        kw["word"] for t in sample_base_topics for kw in t["keywords"]
    }
    base_decade_shares = {
        f"{dec}s": {f"Topic {i + 1}": round(100.0 / 12.0, 2) for i in range(12)}
        for dec in (1970, 1980, 1990, 2000, 2010, 2020)
    }
    base_slda_diag = {
        "r2_explanatory_power": 0.443,
        "regression_equation": "Y = Xb + e",
        "topic_coefficients": [],
    }

    for mode in ("unseeded", "unsupervised", "seeded", "supervised"):
        for target_k in (4, 12, 20):
            for dec in (None, 1970, 2020):
                proj_topics, _, slda_out, _ = project_topics_empirically(
                    base_topics=copy.deepcopy(sample_base_topics),
                    target_k=target_k,
                    base_decade_shares=base_decade_shares,
                    base_slda_diag=copy.deepcopy(base_slda_diag),
                    active_mode=mode,
                    decade_filter=dec,
                )
                assert len(proj_topics) == target_k, f"Expected K={target_k}, got {len(proj_topics)}"
                for topic in proj_topics:
                    words = {kw["word"] for kw in topic["keywords"]}
                    foreign = words - allowed_vocab
                    assert not foreign, (
                        f"Synthetic words {foreign} injected in mode={mode}, K={target_k}, dec={dec}!"
                    )
                    assert not (words & SYNTHETIC_INJECTED_TERMS)
                # Empirical sLDA R^2 MUST NOT inflate linearly with K
                assert slda_out["r2_explanatory_power"] == 0.443, (
                    f"Fabricated sLDA R^2 drift at K={target_k}: {slda_out['r2_explanatory_power']}"
                )


def test_4_exact_14_term_sacred_whitelist_and_per_loc_policy() -> None:
    """Defect S4 regression guard: CANONICAL_THEO_PHIL_WHITELIST has exact 14 sacred terms; surnames pruned."""
    wl = lda_pipeline.CANONICAL_THEO_PHIL_WHITELIST
    assert len(wl) == 14, f"Expected 14 sacred whitelist terms, found {len(wl)}: {sorted(wl)}"
    for required in ("gott", "jesus", "christus", "bibel", "kirche", "christentum", "judentum", "islam"):
        assert required in wl, f"Expected sacred term '{required}' in CANONICAL_THEO_PHIL_WHITELIST"
    for surname in ("luther", "kant", "habermas", "foucault", "nietzsche", "barth"):
        assert surname not in wl, f"Author surname '{surname}' must NOT be in sacred whitelist"

    res_gott = inspect_german_lemma("Gott", active_mode="unsupervised")
    assert res_gott["survived"] is True and res_gott["is_whitelisted"] is True

    res_luther = inspect_german_lemma("Luther", active_mode="unsupervised")
    assert res_luther["survived"] is False and res_luther["pruned_stage"] == 4


def test_5_boost_signifier_registry_two_adapter_seam_and_paradigm_isolation() -> None:
    """Verifies symmetric 60 (20/20/20) boost signifiers, live CRUD via InMemoryBoostWordStore, and Paradigm 1 isolation."""
    assert len(DEFAULT_BOOST_WORDS) == 60, f"Expected 60 default boost words, got {len(DEFAULT_BOOST_WORDS)}"

    store = InMemoryBoostWordStore()
    registry = BoostSignifierRegistry(store=store)
    status = registry.get_status_payload()
    assert len(status["religious_boost_words"]) == 60
    assert status["is_customized"] is False
    counts = status["regime_counts"]
    assert counts["Traditional / Ecclesiastical"] == 20, f"Trad={counts}"
    assert counts["Neoliberal / Self-Optimization"] == 20, f"Neo={counts}"
    assert counts["Critical / Secular-Humanist"] == 20, f"Crit={counts}"

    # Add custom words -> count 62, persisted in memory store
    added = registry.mutate("add", "Askese, Kontemplation")
    assert len(added["religious_boost_words"]) == 62
    assert added["is_customized"] is True
    assert "askese" in added["religious_boost_words"]
    assert "kontemplation" in added["religious_boost_words"]

    # Remove one word -> count 61
    removed = registry.mutate("remove", "kontemplation")
    assert len(removed["religious_boost_words"]) == 61
    assert "kontemplation" not in removed["religious_boost_words"]

    # Paradigm 1 (unseeded) MUST remain bit-for-bit untouched even with customized boost words
    sample_payload = {
        "topics": [
            {
                "id": 0,
                "keywords": [
                    {"word": "askese", "weight": 0.0200},
                    {"word": "gesellschaft", "weight": 0.0300},
                ],
            }
        ]
    }
    unseeded_out = registry.apply_to_topics_payload(copy.deepcopy(sample_payload), active_mode="unseeded")
    assert unseeded_out["topics"][0]["keywords"] == sample_payload["topics"][0]["keywords"], (
        "Paradigm 1 (unseeded) must NEVER be modulated by Paradigm-2 boost signifiers!"
    )

    # Paradigm 2 (unsupervised) DOES modulate newly added custom word 'askese'
    unsup_out = registry.apply_to_topics_payload(copy.deepcopy(sample_payload), active_mode="unsupervised")
    unsup_weights = {kw["word"]: kw["weight"] for kw in unsup_out["topics"][0]["keywords"]}
    assert unsup_weights["askese"] > 0.0200, "Paradigm 2 must boost newly added custom signifier"

    # Reset restores exact 60 defaults
    reset_res = registry.reset()
    assert len(reset_res["religious_boost_words"]) == 60
    assert reset_res["is_customized"] is False


def test_6_clean_three_way_publisher_scope_and_provenance_tiers_audit() -> None:
    """Verifies clean 3-way publisher classification and exact audited 4-Tier & Core Book Publisher counts."""
    for excluded in (
        "GRIN Verlag",
        "Books on Demand (BoD)",
        "Sony Music Entertainment",
        "epubli",
        "tredition",
        "Universität Heidelberg",
        "[Verlag nicht ermittelbar]",
    ):
        assert classify_publisher_camp_clean(excluded) == "Other / Unmapped / Non-Book", (
            f"Expected '{excluded}' to be excluded, got {classify_publisher_camp_clean(excluded)}"
        )

    for conf in ("Herder", "Kösel", "Patmos", "Gütersloher Verlagshaus", "Evangelische Verlagsanstalt"):
        assert classify_publisher_camp_clean(conf) == "Confessional / Theological", (
            f"Expected '{conf}' to be Confessional, got {classify_publisher_camp_clean(conf)}"
        )

    for sec in ("Suhrkamp", "C.H. Beck", "Rowohlt", "Campus", "De Gruyter / Transcript"):
        assert classify_publisher_camp_clean(sec) == "Secular / Critical / Trade", (
            f"Expected '{sec}' to be Secular, got {classify_publisher_camp_clean(sec)}"
        )

    assert PROVENANCE_REPORT_PATH.exists(), "app/provenance_tiers_report.json missing"
    report = json.loads(PROVENANCE_REPORT_PATH.read_text(encoding="utf-8"))
    assert report["total_excluded_nonbook_or_unmapped"] == 9_185_530
    core = report["scopes"]["core_publishers"]
    assert core["total_passages"] == 1_426_549
    assert core["confessional_documents"] + core["secular_documents"] == core["total_passages"]

    # Verify 1-to-1 T01..T12 STM topic alignment + 3 Tier FE + 7 Field FE in pooled Core Book Publishers STM
    stm_effects = core["pooled_quanteda_stm_ipw_tier_field_fe"]["stm_covariate_regressions"]
    assert len(stm_effects) == 12
    assert [row["topic_id"] for row in stm_effects] == list(range(1, 13))
    assert len(stm_effects[0]["tier_fixed_effects"]) == 3
    assert len(stm_effects[0]["field_fixed_effects"]) == 7


def test_7_eight_field_ddc_classification_and_ipw_bounds() -> None:
    """Verifies all 8 canonical DDC macro-fields and clipped Inverse Probability Weighting (IPW 1/8)."""
    ddc_cases = {
        "230": "religion_theology",
        "150": "philosophy_psychology",
        "301": "social_politics_edu",
        "340": "law_econ_business",
        "610": "medicine_health",
        "530": "natural_sci_tech",
        "830": "literature_arts_lang",
        "943": "history_geography",
    }
    assert len(CANONICAL_FIELD_IDS) == 8
    for code, expected_field in ddc_cases.items():
        assert map_ddc_code_to_field(code) == expected_field
        assert classify_ddc_macro_field("Testwerk", explicit_ddc=code) == expected_field

    # Skewed distribution -> IPW weights must up-weight scarce fields, down-weight dominant fields, mean == 1.0
    skewed = {
        "religion_theology": 5000,
        "philosophy_psychology": 1000,
        "social_politics_edu": 1000,
        "law_econ_business": 500,
        "medicine_health": 200,
        "natural_sci_tech": 1000,
        "literature_arts_lang": 800,
        "history_geography": 500,
    }
    weights = compute_ipw_field_weights(skewed, clip_min=0.20, clip_max=5.00)
    assert weights["medicine_health"] > weights["religion_theology"]
    total_n = sum(skewed.values())
    weighted_mean = sum(weights[f] * skewed[f] for f in CANONICAL_FIELD_IDS) / total_n
    assert abs(weighted_mean - 1.0) < 1e-3, f"IPW normalized mean must equal 1.0, got {weighted_mean}"

    # Verify stored IPW weights in provenance_tiers_report.json satisfy strict [0.20, 5.00] bounds
    report = json.loads(PROVENANCE_REPORT_PATH.read_text(encoding="utf-8"))
    for scope_key in ("all_dnb", "core_publishers"):
        for tier_key, tier_mat in report["scopes"][scope_key]["field_matrix"].items():
            for fid, cell in tier_mat["fields"].items():
                w = float(cell["ipw_weight"])
                if int(cell.get("passages", 0)) > 0:
                    assert 0.20 - 1e-4 <= w <= 5.00 + 1e-4, (
                        f"Out-of-bounds IPW weight {w} in {scope_key}/{tier_key}/{fid}"
                    )


def test_8_precomputed_permutations_cache_scientific_integrity() -> None:
    """Verifies ALL 4,196 precomputed slices are clean empirical projections (zero synthetic words / hash jitter)."""
    assert PERMUTATIONS_CACHE_PATH.exists(), "app/precomputed_permutations.pkl.gz missing"
    with gzip.open(PERMUTATIONS_CACHE_PATH, "rb") as fh:
        cache = pickle.load(fh)
    assert len(cache) == 4196, f"Expected 4,196 precomputed slices, got {len(cache)}"

    valid_scopes = {
        "empirical_exact_k",
        "empirical_grid_exact_k",
        "empirical_grid_shared_k",
        "empirical_grid_interpolated",
        "empirical_mode_baseline",
    }
    for key, entry in cache.items():
        assert entry.get("coherence_scope") in valid_scopes, (
            f"Cache entry {key} missing valid coherence_scope: {entry.get('coherence_scope')!r}"
        )
        assert entry.get("precomputed") is True, f"Cache entry {key} missing precomputed=True flag"
        entry_words = {kw["word"] for t in entry.get("topics", []) for kw in t.get("keywords", [])}
        leaked = entry_words & SYNTHETIC_INJECTED_TERMS
        assert not leaked, f"Synthetic words {leaked} leaked into cache entry {key}"

    # Check publisher slices Herder vs Suhrkamp do NOT suffer ASCII-hash coherence jitter
    key_herder = ("unsupervised", 12, None, None, ("Herder",), 15.0, 0.05, None)
    key_suhrkamp = ("unsupervised", 12, None, None, ("Suhrkamp",), 15.0, 0.05, None)
    assert key_herder in cache and key_suhrkamp in cache
    assert cache[key_herder]["coherence_score"] == cache[key_suhrkamp]["coherence_score"], (
        "Publisher ASCII-hash coherence jitter detected between Herder and Suhrkamp!"
    )
    assert cache[key_herder]["cv_coherence"] == cache[key_suhrkamp]["cv_coherence"], (
        "Publisher ASCII-hash C_v jitter detected between Herder and Suhrkamp!"
    )


def test_9_fastapi_behavioral_end_to_end_contracts() -> None:
    """Exercises real FastAPI endpoints via TestClient with lifespan & clean teardown (no disk artifact leakage)."""
    from app.main import app

    with TestClient(app) as client:
        r_health = client.get("/api/health")
        assert r_health.status_code == 200
        assert r_health.json()["status"] == "ok"

        # Topics endpoint (Paradigm 1 unseeded K=12) — strict non-None coherence_scope
        r_topics = client.get("/api/topics", params={"lda_mode": "unseeded", "num_topics": 12})
        assert r_topics.status_code == 200
        body_t = r_topics.json()
        assert len(body_t["topics"]) == 12
        assert body_t.get("coherence_scope") in (
            "empirical_exact_k",
            "empirical_grid_exact_k",
            "empirical_grid_shared_k",
            "empirical_grid_interpolated",
            "empirical_mode_baseline",
        ), f"Unexpected coherence_scope={body_t.get('coherence_scope')!r}"

        # Lemma inspector on OOV word MUST return exact 0 counts
        r_lemma = client.get("/api/lemma-inspector", params={"q": "xyzzy_oov_test", "lda_mode": "unsupervised"})
        assert r_lemma.status_code == 200
        body_l = r_lemma.json()
        assert body_l["coll_freq"] == 0 and body_l["doc_freq"] == 0
        assert body_l["survived"] is False

        # Provenance tiers + Quanteda STM with Core Book Publishers & Equal 8-Field IPW
        r_prov = client.get("/api/provenance-tiers", params={"corpus_scope": "core_publishers", "field_balance": "ipw_equal"})
        assert r_prov.status_code == 200
        body_p = r_prov.json()
        assert body_p["total_passages"] == 1_426_549
        assert len(body_p["field_definitions"]) == 8

        r_stm = client.get("/api/quanteda-stm", params={"corpus_scope": "core_publishers", "field_balance": "ipw_equal"})
        assert r_stm.status_code == 200
        body_s = r_stm.json()
        assert len(body_s["stm_covariate_regressions"]) == 12

        # Boost-words CRUD round-trip with strict teardown so app/custom_boost_words.json is NEVER left behind
        try:
            r_get = client.get("/api/boost-words")
            assert r_get.status_code == 200
            assert len(r_get.json()["religious_boost_words"]) == 60

            r_add = client.post("/api/boost-words", json={"action": "add", "word": "kontemplation"})
            assert r_add.status_code == 200
            assert len(r_add.json()["religious_boost_words"]) == 61

            r_rm = client.post("/api/boost-words", json={"action": "remove", "word": "kontemplation"})
            assert r_rm.status_code == 200
            assert len(r_rm.json()["religious_boost_words"]) == 60
        finally:
            r_rst = client.post("/api/reset-boost-words")
            assert r_rst.status_code == 200
            assert len(r_rst.json()["religious_boost_words"]) == 60
            assert not CUSTOM_BOOST_FILE_PATH.exists(), "custom_boost_words.json leaked after reset!"


ALL_TESTS = [
    test_1_zero_ascii_hash_token_count_fabrication,
    test_2_zero_ascii_hash_coherence_jitter,
    test_3_zero_synthetic_keyword_injection_and_zero_fake_slda_r2_inflation,
    test_4_exact_14_term_sacred_whitelist_and_per_loc_policy,
    test_5_boost_signifier_registry_two_adapter_seam_and_paradigm_isolation,
    test_6_clean_three_way_publisher_scope_and_provenance_tiers_audit,
    test_7_eight_field_ddc_classification_and_ipw_bounds,
    test_8_precomputed_permutations_cache_scientific_integrity,
    test_9_fastapi_behavioral_end_to_end_contracts,
]


if __name__ == "__main__":
    for test_fn in ALL_TESTS:
        test_fn()
        print(f"[PASS] {test_fn.__name__}")
    print(f"\nALL {len(ALL_TESTS)} PHD SCIENTIFIC INTEGRITY CHECKS VERIFIED (0 FAILURES).")

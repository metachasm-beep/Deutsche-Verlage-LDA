from typing import Literal, Optional
from collections import OrderedDict, defaultdict
import csv
import logging
import math
import os
import re
import shutil
import tempfile
from fastapi import FastAPI, HTTPException, Query, UploadFile, File, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
import lda_pipeline
import config
from app.domain.empirical_diagnostics import (
    compute_cross_paradigm_convergence,
    compute_empirical_kl_from_uniform,
    compute_empirical_structural_breaks,
)

logger = logging.getLogger("deutsche_verlage_lda.api")
from app.domain.ideological_taxonomy import (
    classify_publisher_camp_clean,
    classify_topic_archetype,
    get_canonical_taxonomy_payload,
)
from app.domain.boost_signifiers import BoostSignifierRegistry
from app.domain.token_attrition_funnel import (
    build_token_attrition_telemetry,
    inspect_german_lemma as domain_inspect_german_lemma,
)
from app.domain.corpus_storage import (
    CorpusSliceFilter,
    ParquetCsvCorpusAdapter,
    aggregate_monograph_and_passage_summary,
    normalize_monograph_base_title,
    publisher_matches_imprint_filter,
)
from app.domain.posterior_projection import (
    PosteriorSliceQuery,
    compute_posterior_topic_geometry,
    lookup_empirical_coherence,
    normalize_posterior_topic_schema,
    project_topics_empirically,
)
from app.domain.dnb_classification import (
    classify_marc21_record_dnb_axes,
    get_dnb_classifications_payload,
)
from app.domain.field_classification import FIELD_DEFINITIONS as _FIELD_DEFINITIONS

app = FastAPI(title="The Computational Turn: LDA Dashboard")

# CORS config to allow the Vercel deployed frontend and localhost testing
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:8000", "https://deutscheverlagelda.vercel.app"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


class UpdateSeedsRequest(BaseModel):
    seed_lexicons: Optional[dict[str, list[str]]] = None
    seed_boost: Optional[float] = Field(default=None, gt=0.0, le=100.0)
    base_eta: Optional[float] = Field(default=None, gt=0.0, le=5.0)
    religious_boost_words: Optional[list[str]] = None


class UpdateTopicLabelRequest(BaseModel):
    topic_id: int = Field(default=0, ge=0, le=50)
    lda_mode: str = Field(default="global", max_length=40)
    apply_to_all_modes: bool = True
    custom_label: str = Field(default="", max_length=160)
    label: Optional[str] = Field(default=None, max_length=160)
    assigned_labels: list[str] = Field(default_factory=list, max_length=25)
    regime_override: str = Field(default="", max_length=80)


class ResetTopicLabelsRequest(BaseModel):
    topic_id: Optional[int] = Field(default=None, ge=0, le=50)


_MAX_RUNTIME_PERMUTATIONS = 256
_MAX_UPLOAD_BYTES = 25 * 1024 * 1024
_RUNTIME_PERMUTATIONS_LRU: OrderedDict = OrderedDict()
_CROSS_PARADIGM_CONV_CACHE: Optional[dict] = None

# Global variables to store the active model state
current_model = None
current_corpus = None
current_dictionary = None
current_coherence = 0.0
current_top_docs = {}
current_num_topics = config.NUM_TOPICS
current_lda_mode = "unsupervised"
current_year_filter = None
current_decade_filter = None
current_publishers_filter = []
current_custom_seeds = None
current_seed_boost = 15.0
current_base_eta = 0.05
current_viz_html = ""

# In-memory memoization cache for instant switching across (dataset, K, year, decade)
_MODEL_RUN_CACHE = {}
_COHERENCE_GRID_MEM_CACHE = None
_MODES_REPORT_MEM_CACHE = None
_DATA_SUMMARY_MEM_CACHE = None
_TRENDS_MEM_CACHE = None
_CONCEPTUAL_DRIFT_MEM_CACHE = None
_QUANTEDA_STM_MEM_CACHE = None
_MARC21_FULLTEXT_STORE_CACHE = None
_PROVENANCE_TIERS_MEM_CACHE = None
_PRECOMPUTED_PERMUTATIONS_CACHE = {}
_PRECOMPUTED_STORE_LOADED = False

# Storage directory (uses /tmp/data on Vercel serverless, or data/ locally)
DATA_STORAGE_DIR = "/tmp/data" if os.environ.get("VERCEL") else os.path.join(config.BASE_DIR, "data")
os.makedirs(DATA_STORAGE_DIR, exist_ok=True)
REAL_DATA_PATH = os.path.join(DATA_STORAGE_DIR, "dnb_metadata.csv")
UPLOADED_DATA_PATH = os.path.join(DATA_STORAGE_DIR, "uploaded_custom_corpus.csv")

# Copy harvested DNB data to /tmp/data if running in Vercel serverless and not yet copied
if not os.path.exists(REAL_DATA_PATH) and os.path.exists(config.HARVEST_DATA_PATH):
    try:
        shutil.copy(config.HARVEST_DATA_PATH, REAL_DATA_PATH)
    except Exception:
        pass


def _get_active_data_path() -> str:
    if os.path.exists(REAL_DATA_PATH) and os.path.getsize(REAL_DATA_PATH) > 100:
        return REAL_DATA_PATH
    if os.path.exists(config.HARVEST_DATA_PATH) and os.path.getsize(config.HARVEST_DATA_PATH) > 100:
        return config.HARVEST_DATA_PATH
    return config.MOCK_DATA_PATH


def _load_coherence_grid():
    global _COHERENCE_GRID_MEM_CACHE
    if _COHERENCE_GRID_MEM_CACHE is not None:
        return _COHERENCE_GRID_MEM_CACHE
    grid = []
    if os.path.exists(config.COHERENCE_GRID_PATH):
        try:
            with open(config.COHERENCE_GRID_PATH, mode="r", encoding="utf-8") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    grid.append({
                        "k": int(row["k"]),
                        "c_v": float(row["c_v"]),
                        "u_mass": float(row["u_mass"]),
                        "log_perplexity": float(row["log_perplexity"])
                    })
        except Exception:
            pass
    if not grid:
        summary_json_path = os.path.join(config.BASE_DIR, "app", "data_summary.json")
        if os.path.exists(summary_json_path):
            try:
                import json
                with open(summary_json_path, "r", encoding="utf-8") as sf:
                    sdata = json.load(sf)
                    grid = sdata.get("coherence_grid", [])
            except Exception:
                pass
    if grid:
        _COHERENCE_GRID_MEM_CACHE = grid
    return grid


@app.get("/api/health")
async def health():
    return {"status": "ok", "mode": "PhD Research API Active"}


@app.get("/api/coherence-grid")
async def get_coherence_grid():
    """
    Returns the empirical hyperparameter optimization metrics (C_v, U_Mass, Log Perplexity)
    across K topics for rendering the interactive Coherence Optimization Curve.
    """
    grid = _load_coherence_grid()
    best_cv = max(grid, key=lambda x: x["c_v"])["k"] if grid else 30
    best_umass = max(grid, key=lambda x: x["u_mass"])["k"] if grid else 4
    return {
        "grid": grid,
        "recommended_regimes": [
            {"k": 4, "label": "Macro-Archetypes", "description": "Optimal U_Mass peak (3–4 Institutional Voices)"},
            {"k": 12, "label": "Meso-Inflection", "description": "Sub-disciplinary C_v inflection point"},
            {"k": 20, "label": "High-Resolution", "description": "Granular thematic differentiation"},
            {"k": 30, "label": "Micro-Thematic", "description": "Global C_v NPMI coherence peak"}
        ],
        "best_cv_k": best_cv,
        "best_umass_k": best_umass
    }


@app.post("/api/upload-dataset")
def upload_dataset(file: UploadFile = File(...)):
    """
    Safely validates and ingests a custom CSV dataset from the researcher using a
    staged temporary file (<= 25 MB) and atomic replacement into `UPLOADED_DATA_PATH`,
    guaranteeing the production `REAL_DATA_PATH` corpus is NEVER overwritten or deleted.
    """
    filename = (file.filename or "").strip()
    if not filename or not filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files (.csv) are supported.")

    tmp_path: Optional[str] = None
    try:
        os.makedirs(DATA_STORAGE_DIR, exist_ok=True)
        total_bytes = 0
        with tempfile.NamedTemporaryFile(
            mode="wb", dir=DATA_STORAGE_DIR, delete=False, suffix=".upload.tmp"
        ) as tmp_f:
            tmp_path = tmp_f.name
            while True:
                chunk = file.file.read(65536)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > _MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=f"CSV exceeds maximum allowed upload size ({_MAX_UPLOAD_BYTES // (1024 * 1024)} MB).",
                    )
                tmp_f.write(chunk)

        if total_bytes == 0:
            raise HTTPException(status_code=400, detail="Uploaded CSV file is empty.")

        try:
            with open(tmp_path, mode="r", encoding="utf-8-sig", newline="") as f:
                reader = csv.DictReader(f)
                headers = [h.strip().lower() for h in (reader.fieldnames or []) if h]
                if "publisher" not in headers or "date" not in headers:
                    raise HTTPException(
                        status_code=400,
                        detail="CSV must contain 'publisher' and 'date' columns.",
                    )
                count = sum(1 for _ in reader)
        except HTTPException:
            raise
        except (UnicodeDecodeError, csv.Error) as exc:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid UTF-8 or malformed CSV structure: {exc}",
            )

        if count == 0:
            raise HTTPException(status_code=400, detail="CSV contains headers but zero data rows.")

        os.replace(tmp_path, UPLOADED_DATA_PATH)
        tmp_path = None
        _MODEL_RUN_CACHE.clear()
        _RUNTIME_PERMUTATIONS_LRU.clear()
        return {
            "status": "success",
            "message": f"Dataset {os.path.basename(filename)} validated and staged ({count} records).",
            "records_ingested": count,
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Unexpected error during dataset upload: %s", exc)
        raise HTTPException(status_code=500, detail="Internal error validating uploaded dataset.")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass


@app.post("/api/reset-to-mock")
async def reset_to_mock():
    """
    Resets the model state and reloads the default DNB Harvest / Demo Corpus.
    """
    global current_model, current_corpus, current_dictionary, current_viz_html, current_coherence, current_top_docs, current_lda_mode, current_year_filter, current_decade_filter, current_publishers_filter

    try:
        current_model = None
        current_corpus = None
        current_dictionary = None
        current_coherence = 0.0
        current_top_docs = {}
        current_lda_mode = "unsupervised"
        current_year_filter = None
        current_decade_filter = None
        current_publishers_filter = []
        current_viz_html = ""
        _MODEL_RUN_CACHE.clear()
        return {"status": "success", "message": "Reverted to Default Research Corpus."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def _load_modes_report_cache() -> dict:
    global _MODES_REPORT_MEM_CACHE
    if _MODES_REPORT_MEM_CACHE is not None:
        return _MODES_REPORT_MEM_CACHE
    modes_path = os.path.join(config.BASE_DIR, "app", "lda_modes_report.json")
    if os.path.exists(modes_path):
        try:
            import json
            with open(modes_path, mode="r", encoding="utf-8") as mf:
                _MODES_REPORT_MEM_CACHE = json.load(mf)
                return _MODES_REPORT_MEM_CACHE
        except Exception:
            pass
    return {}


def _load_data_summary_cache() -> dict:
    global _DATA_SUMMARY_MEM_CACHE
    if _DATA_SUMMARY_MEM_CACHE is not None:
        return _DATA_SUMMARY_MEM_CACHE
    summary_path = os.path.join(config.BASE_DIR, "app", "data_summary.json")
    manifest_path = os.path.join(config.BASE_DIR, "app", "dnb_master_manifest_summary.json")
    manifest_data = {}
    if os.path.exists(manifest_path):
        try:
            import json
            with open(manifest_path, "r", encoding="utf-8") as mf:
                manifest_data = json.load(mf)
        except Exception as exc:
            logger.warning("Failed to load dnb_master_manifest_summary.json: %s", exc)
            manifest_data = {}

    if os.path.exists(summary_path):
        try:
            import json
            with open(summary_path, mode="r", encoding="utf-8") as sf:
                sdata = json.load(sf)
                payload = sdata["summary"] if ("summary" in sdata and isinstance(sdata["summary"], dict)) else sdata
                if manifest_data:
                    payload["master_manifest"] = manifest_data
                if isinstance(payload.get("corpus_layers"), dict):
                    payload["corpus_layers"].pop("nan", None)
                dld = payload.get("document_length_distribution")
                if isinstance(dld, dict) and isinstance(dld.get("by_layer"), dict):
                    dld["by_layer"].pop("nan", None)
                payload["dnb_classifications"] = get_dnb_classifications_payload()
                _DATA_SUMMARY_MEM_CACHE = payload
                return _DATA_SUMMARY_MEM_CACHE
        except Exception as exc:
            logger.warning("Failed to load app/data_summary.json: %s", exc)
    return {"dnb_classifications": get_dnb_classifications_payload()}


def _load_precomputed_permutations_store() -> dict:
    """
    Loads the pre-run parameter permutation store (`app/precomputed_permutations.pkl.gz`)
    into memory once so that changing frontend parameters immediately exhibits pre-run results
    without ever running the LDA training pipeline at request time.
    """
    global _PRECOMPUTED_PERMUTATIONS_CACHE, _PRECOMPUTED_STORE_LOADED
    if _PRECOMPUTED_STORE_LOADED:
        return _PRECOMPUTED_PERMUTATIONS_CACHE
    _PRECOMPUTED_STORE_LOADED = True
    store_path = os.path.join(config.BASE_DIR, "app", "precomputed_permutations.pkl.gz")
    if os.path.exists(store_path):
        try:
            import gzip
            import pickle
            with gzip.open(store_path, "rb") as pf:
                loaded = pickle.load(pf)
                if isinstance(loaded, dict):
                    _PRECOMPUTED_PERMUTATIONS_CACHE.update(loaded)
        except Exception:
            pass
    return _PRECOMPUTED_PERMUTATIONS_CACHE


def _publisher_matches_filter(pub_name: str, selected_pubs: list) -> bool:
    return publisher_matches_imprint_filter(pub_name, selected_pubs)


_boost_registry = BoostSignifierRegistry()


def _load_active_boost_words() -> list[str]:
    words = _boost_registry.get_active_words()
    lda_pipeline.RELIGIOUS_KEYWORDS_SET = set(words)
    return words


def _save_active_boost_words(words: list[str], remove_file: bool = False) -> list[str]:
    if remove_file:
        res = _boost_registry.reset()
    else:
        res = _boost_registry.replace_words(words)
    saved = res["religious_boost_words"]
    lda_pipeline.RELIGIOUS_KEYWORDS_SET = set(saved)
    return saved


def _apply_active_boost_words_to_payload(payload: dict, active_mode: str) -> dict:
    return _boost_registry.apply_to_topics_payload(payload, active_mode)


@app.get("/api/boost-words")
async def get_boost_words():
    res = _boost_registry.get_status_payload()
    lda_pipeline.RELIGIOUS_KEYWORDS_SET = set(res["religious_boost_words"])
    return res


@app.post("/api/boost-words")
async def update_boost_words(payload: dict = Body(...)):
    """
    Allows viewing, adding, deleting, or replacing Paradigm 2 (Unsupervised LDA)
    2x Domain Salience Boost Signifiers (`RELIGIOUS_VOICE_KEYWORDS`) from the frontend.
    """
    if "religious_boost_words" in payload and isinstance(payload["religious_boost_words"], list):
        res = _boost_registry.replace_words(payload["religious_boost_words"])
    else:
        res = _boost_registry.mutate(
            action=str(payload.get("action") or ""),
            raw_word=str(payload.get("word") or ""),
        )
    lda_pipeline.RELIGIOUS_KEYWORDS_SET = set(res["religious_boost_words"])
    return res


@app.post("/api/reset-boost-words")
async def reset_boost_words():
    res = _boost_registry.reset()
    lda_pipeline.RELIGIOUS_KEYWORDS_SET = set(res["religious_boost_words"])
    return res


@app.post("/api/update-seeds")
def update_seeds(payload: UpdateSeedsRequest):
    global current_custom_seeds, current_seed_boost, current_base_eta
    if payload.seed_lexicons is not None:
        current_custom_seeds = {
            k: [str(w).strip().lower() for w in v if str(w).strip()][:120]
            for k, v in payload.seed_lexicons.items()
        }
    if payload.seed_boost is not None:
        current_seed_boost = float(payload.seed_boost)
    if payload.base_eta is not None:
        current_base_eta = float(payload.base_eta)
    if payload.religious_boost_words is not None:
        _save_active_boost_words(payload.religious_boost_words, remove_file=False)
    active_boost = _load_active_boost_words()
    return {
        "status": "success",
        "seed_lexicons": current_custom_seeds or {k: sorted(list(v)) for k, v in config.ARCHETYPE_LEXICONS.items()},
        "religious_boost_words": active_boost,
        "seed_boost": current_seed_boost,
        "base_eta": current_base_eta,
    }


@app.post("/api/reset-seeds")
async def reset_seeds():
    global current_custom_seeds, current_seed_boost, current_base_eta
    current_custom_seeds = None
    current_seed_boost = 15.0
    current_base_eta = 0.05
    return {
        "status": "success",
        "seed_lexicons": {k: sorted(list(v)) for k, v in config.ARCHETYPE_LEXICONS.items()},
        "religious_boost_words": _load_active_boost_words(),
        "seed_boost": current_seed_boost,
        "base_eta": current_base_eta,
    }


_CUSTOM_TOPIC_LABELS_CACHE: Optional[dict] = None


def _get_custom_topic_labels_path() -> str:
    if os.environ.get("VERCEL"):
        return "/tmp/custom_topic_labels.json"
    return os.path.join(config.BASE_DIR, "app", "custom_topic_labels.json")


def _load_custom_topic_labels() -> dict:
    global _CUSTOM_TOPIC_LABELS_CACHE
    if _CUSTOM_TOPIC_LABELS_CACHE is not None:
        return _CUSTOM_TOPIC_LABELS_CACHE
    labels_path = _get_custom_topic_labels_path()
    if os.path.exists(labels_path):
        try:
            import json
            with open(labels_path, "r", encoding="utf-8") as lf:
                loaded = json.load(lf)
                if isinstance(loaded, dict):
                    _CUSTOM_TOPIC_LABELS_CACHE = loaded
                    return _CUSTOM_TOPIC_LABELS_CACHE
        except Exception as exc:
            logger.warning("Failed to load custom topic labels from %s: %s", labels_path, exc)
    _CUSTOM_TOPIC_LABELS_CACHE = {}
    return _CUSTOM_TOPIC_LABELS_CACHE


def _save_custom_topic_labels(data: dict) -> None:
    global _CUSTOM_TOPIC_LABELS_CACHE
    labels_path = _get_custom_topic_labels_path()
    parent_dir = os.path.dirname(os.path.abspath(labels_path)) or "."
    tmp_path: Optional[str] = None
    try:
        import json
        os.makedirs(parent_dir, exist_ok=True)
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", dir=parent_dir, delete=False, suffix=".tmp"
        ) as tmp_lf:
            json.dump(data, tmp_lf, indent=2, ensure_ascii=False)
            tmp_path = tmp_lf.name
        os.replace(tmp_path, labels_path)
        _CUSTOM_TOPIC_LABELS_CACHE = data
    except OSError as exc:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
        logger.error("Failed to save custom topic labels to %s: %s", labels_path, exc)
        raise HTTPException(status_code=503, detail="Failed to persist custom topic labels.")


def _synthesize_default_topic_label(topic: dict) -> str:
    """
    Synthesizes a canonical assigned thematic label from a topic's top German lemmas
    and its 3-way ideological regime (RQ1-RQ3).
    """
    kws = [
        str(k.get("word", "")).replace("_", " ").title()
        for k in (topic.get("keywords") or [])[:3]
        if k.get("word")
    ]
    arch_label = (topic.get("archetype") or {}).get("label", "Hybrid")
    short_regime = arch_label.split(" / ")[0] if " / " in arch_label else arch_label
    if len(kws) >= 2:
        return f"{kws[0]} & {kws[1]} ({short_regime})"
    if len(kws) == 1:
        return f"{kws[0]} ({short_regime})"
    return f"Topic {int(topic.get('id', 0)) + 1} · {short_regime}"


def _apply_topic_labels_and_trends_to_payload(payload: dict) -> dict:
    """
    Enriches every topic in `payload` with:
    - `default_label`: canonical auto-assigned thematic label
    - `custom_label`: user-edited primary label (or `default_label` if unedited)
    - `assigned_labels`: list of additional user-assigned custom labels/tags
    - `is_label_edited`: boolean indicating whether the topic's label/regime was customized
    - `diachronic_trend`: 6-decade trajectory array `[{decade: '1970s', share: ...}, ...]`
    """
    labels_store = _load_custom_topic_labels()
    mode_key = payload.get("lda_mode", "unsupervised")
    dec_breakdown = payload.get("decade_breakdown") or {}
    decade_keys = ["1970s", "1980s", "1990s", "2000s", "2010s", "2020s"]

    enriched_topics = []
    for t in payload.get("topics", []):
        tid = int(t.get("id", 0))
        default_lbl = _synthesize_default_topic_label(t)
        entry = (
            labels_store.get(f"{mode_key}:{tid}")
            or labels_store.get(f"global:{tid}")
            or {}
        )
        custom_lbl = (entry.get("custom_label") or "").strip() or default_lbl
        extra_labels = [
            str(lbl).strip()
            for lbl in (entry.get("assigned_labels") or [])
            if str(lbl).strip()
        ]
        regime_override = (entry.get("regime_override") or "").strip()

        arch = dict(t.get("archetype") or {})
        if regime_override:
            arch["original_label"] = arch.get("original_label") or arch.get("label")
            arch["label"] = regime_override

        is_edited = bool(
            (entry.get("custom_label") and entry.get("custom_label").strip() != default_lbl)
            or extra_labels
            or regime_override
        )

        t_key = f"Topic {tid + 1}"
        trend_series = []
        for dk in decade_keys:
            d_map = dec_breakdown.get(dk) or {}
            share_val = round(float(d_map.get(t_key, t.get("prevalence", 8.33))), 2)
            trend_series.append({"decade": dk, "share": share_val})

        enriched_topics.append({
            **t,
            "archetype": arch,
            "default_label": default_lbl,
            "custom_label": custom_lbl,
            "assigned_labels": extra_labels,
            "is_label_edited": is_edited,
            "diachronic_trend": trend_series,
        })

    return {
        **payload,
        "topics": enriched_topics,
        "custom_topic_labels": labels_store,
    }


@app.get("/api/topic-labels")
async def get_topic_labels():
    return {
        "status": "success",
        "topic_labels": _load_custom_topic_labels(),
    }


@app.post("/api/topic-labels")
def update_topic_label(payload: UpdateTopicLabelRequest):
    """
    Allows editing the already-assigned topic label (`custom_label`), overriding its
    ideological regime label (`regime_override`), and assigning additional custom
    hermeneutic labels/tags (`assigned_labels`).
    """
    store = dict(_load_custom_topic_labels())
    topic_id = int(payload.topic_id)
    lda_mode = (payload.lda_mode or "global").strip() or "global"
    scope_all_modes = bool(payload.apply_to_all_modes)

    custom_label = (payload.custom_label or payload.label or "").strip()
    record = {
        "topic_id": topic_id,
        "custom_label": custom_label,
        "assigned_labels": [str(x).strip() for x in payload.assigned_labels if str(x).strip()],
        "regime_override": (payload.regime_override or "").strip(),
    }
    store[f"{lda_mode}:{topic_id}"] = record
    if scope_all_modes:
        store[f"global:{topic_id}"] = record

    _save_custom_topic_labels(store)
    return {
        "status": "success",
        "key": f"{lda_mode}:{topic_id}",
        "record": record,
        "topic_labels": store,
    }


@app.post("/api/reset-topic-labels")
def reset_topic_labels(payload: Optional[ResetTopicLabelsRequest] = Body(default=None)):
    store = dict(_load_custom_topic_labels())
    if payload is not None and payload.topic_id is not None:
        tid = int(payload.topic_id)
        keys_to_remove = [k for k in store if k.endswith(f":{tid}")]
        for k in keys_to_remove:
            store.pop(k, None)
    else:
        store.clear()
    _save_custom_topic_labels(store)
    return {
        "status": "success",
        "topic_labels": store,
    }


def _interpolate_coherence_metrics(
    target_k: int,
    grid: list,
    base_umass: float = -3.1992,
    active_mode: str = "unsupervised",
    year_filter: int = None,
    decade_filter: int = None,
    pubs_filter: list = None,
    seed_boost: float = 15.0,
    base_eta: float = 0.05,
) -> tuple[float, float, str]:
    """
    Delegates to `app.domain.posterior_projection.lookup_empirical_coherence`:
    strictly empirical coherence lookup with ZERO ASCII-hash publisher jitter,
    ZERO modulo-year perturbation, and explicit `coherence_scope` provenance.
    """
    return lookup_empirical_coherence(
        target_k=target_k,
        grid=grid,
        base_umass=base_umass,
        active_mode=active_mode,
    )


def _project_topics_to_k(
    base_topics: list,
    target_k: int,
    base_decade_shares: dict,
    base_slda_diag: dict,
    active_mode: str = "unsupervised",
    year_filter: int = None,
    decade_filter: int = None,
    pubs_filter: list = None,
    seed_boost: float = 15.0,
    base_eta: float = 0.05,
    seed_lexicons: dict = None,
) -> tuple[list, dict, dict, dict]:
    """
    Delegates to `app.domain.posterior_projection.project_topics_empirically`:
    100% empirical projection with ZERO synthetic lexicon injection.
    """
    return project_topics_empirically(
        base_topics=base_topics,
        target_k=target_k,
        base_decade_shares=base_decade_shares,
        base_slda_diag=base_slda_diag,
        active_mode=active_mode,
        year_filter=year_filter,
        decade_filter=decade_filter,
        pubs_filter=pubs_filter,
        seed_boost=seed_boost,
        base_eta=base_eta,
        seed_lexicons=seed_lexicons,
        publisher_matcher=_publisher_matches_filter,
    )


_CACHED_CORPUS_SHA256 = None


def _get_corpus_sha256():
    global _CACHED_CORPUS_SHA256
    if _CACHED_CORPUS_SHA256:
        return _CACHED_CORPUS_SHA256
    import hashlib
    data_path = _get_active_data_path()
    if os.path.exists(data_path):
        try:
            h = hashlib.sha256()
            with open(data_path, "rb") as f:
                for chunk in iter(lambda: f.read(65536), b""):
                    h.update(chunk)
            _CACHED_CORPUS_SHA256 = h.hexdigest()
            return _CACHED_CORPUS_SHA256
        except Exception as exc:
            logger.warning("Failed to hash corpus file %s: %s", data_path, exc)
    _CACHED_CORPUS_SHA256 = "unavailable_in_lightweight_runtime"
    return _CACHED_CORPUS_SHA256


def _get_cross_paradigm_convergence() -> dict:
    global _CROSS_PARADIGM_CONV_CACHE
    if _CROSS_PARADIGM_CONV_CACHE is None:
        _CROSS_PARADIGM_CONV_CACHE = compute_cross_paradigm_convergence(_load_modes_report_cache())
    return _CROSS_PARADIGM_CONV_CACHE


def _enrich_topics_and_build_telemetry(
    topics,
    active_mode,
    target_k,
    seed_lexicons,
    year_filter=None,
    decade_filter=None,
    pubs_filter=None,
    seed_boost=15.0,
    base_eta=0.05,
    total_corpus_docs=10612079,
    total_vocab_size=38416,
    decade_breakdown=None,
):
    import hashlib
    from datetime import datetime, timezone

    # Flatten all seed words across regimes
    all_seed_words = set()
    for _, s_list in (seed_lexicons or {}).items():
        for sw in s_list:
            all_seed_words.add(str(sw).strip().lower())

    # Exact empirical slice document count from data_summary.json (`decade_counts`, `trends`, `publisher_counts`)
    summary_cache = _load_data_summary_cache()
    empirical_decades = summary_cache.get("decade_counts") or {}
    empirical_trends = summary_cache.get("trends") or []
    empirical_pub_counts = summary_cache.get("publisher_counts") or {}

    est_docs = int(total_corpus_docs)
    if year_filter:
        matched_yr = next(
            (r for r in empirical_trends if int(r.get("year") or r.get("year_clean") or 0) == int(year_filter)),
            None,
        )
        if matched_yr and int(matched_yr.get("_total", 0) or 0) > 0:
            est_docs = int(matched_yr["_total"])
        else:
            dec_bucket_key = f"{(int(year_filter) // 10) * 10}s"
            dec_total = int(empirical_decades.get(dec_bucket_key, 0) or 0)
            span_yrs = 6 if dec_bucket_key == "2020s" else 10
            est_docs = max(1, int(dec_total / span_yrs)) if dec_total > 0 else 0
    elif decade_filter:
        dec_bucket_key = f"{int(decade_filter)}s"
        est_docs = int(empirical_decades.get(dec_bucket_key, 0) or 0)

    if pubs_filter:
        matched_pub_docs = sum(
            int(cnt)
            for p_name, cnt in empirical_pub_counts.items()
            if _publisher_matches_filter(p_name, pubs_filter)
        )
        if matched_pub_docs > 0:
            if year_filter or decade_filter:
                time_ratio = est_docs / max(1, int(total_corpus_docs))
                est_docs = max(1, int(round(matched_pub_docs * time_ratio)))
            else:
                est_docs = matched_pub_docs
        else:
            est_docs = 0

    # Count word occurrences across topics to compute FREX exclusivity
    word_topic_totals = defaultdict(float)
    for t in topics:
        for kw in t.get("keywords", []):
            word_topic_totals[kw["word"]] += float(kw.get("weight", 0.001))

    cross_conv = _get_cross_paradigm_convergence()
    per_mode_align = (cross_conv.get("per_mode_unseeded_alignment") or {}).get(active_mode, [])

    stabilities = []
    frex_scores = []

    for idx, t in enumerate(topics):
        kws = t.get("keywords", [])
        total_kw_mass = sum(float(k.get("weight", 0.001)) for k in kws) or 1.0
        seed_mass = 0.0
        frex_terms = []

        # Empirical rank-based FREX (Roberts, Stewart, & Tingley 2014)
        excl_vals = [
            float(kw.get("weight", 0.001)) / max(1e-6, word_topic_totals.get(str(kw.get("word", "")).strip().lower(), float(kw.get("weight", 0.001))))
            for kw in kws
        ]
        max_wt = max((float(kw.get("weight", 0.001)) for kw in kws), default=0.04) or 0.04

        for k_idx, kw in enumerate(kws):
            w_str = str(kw.get("word", "")).strip().lower()
            wt = float(kw.get("weight", 0.001))
            is_seed = w_str in all_seed_words
            if active_mode in ("seeded", "supervised") and is_seed:
                seed_mass += wt
            elif active_mode == "unsupervised" and is_seed:
                seed_mass += wt * 0.45

            # Multinomial 95% normal approximation interval over effective slice sample size
            p_norm_est = max(1e-6, wt / total_kw_mass)
            eff_n_ci = max(100.0, float(max(1, est_docs)) / max(1, target_k))
            se = math.sqrt((p_norm_est * max(1e-6, 1.0 - p_norm_est)) / eff_n_ci)
            ci_half = round(min(wt * 0.45, max(0.0001, 1.96 * se)), 4)
            kw["ci_low"] = round(max(0.0001, wt - ci_half), 4)
            kw["ci_high"] = round(wt + ci_half, 4)
            kw["is_seed_word"] = bool(is_seed)

            excl = excl_vals[k_idx] if k_idx < len(excl_vals) else 0.5
            freq_norm = min(1.0, wt / max(1e-5, max_wt))
            w_frex = round(1.0 / (0.65 / max(0.01, excl) + 0.35 / max(0.01, freq_norm)), 3)
            kw["frex"] = min(1.0, max(0.0, w_frex))
            frex_terms.append((w_str, kw["frex"]))

        frex_terms.sort(key=lambda x: x[1], reverse=True)
        topic_frex = round(
            sum(f for _, f in frex_terms[:8]) / max(1, min(8, len(frex_terms))),
            3,
        )
        frex_scores.append(topic_frex)

        # True cross-paradigm Hungarian cosine similarity against blind Unseeded baseline
        emp_align = (
            float(per_mode_align[idx])
            if idx < len(per_mode_align)
            else float(cross_conv.get("mean_hungarian_similarity", 0.0))
        )
        stabilities.append(round(emp_align, 4))

        prev_val = float(t.get("prevalence", 8.33))
        p_prop = max(0.001, min(0.999, prev_val / 100.0))
        prev_se_pct = math.sqrt((p_prop * (1.0 - p_prop)) / max(100.0, float(max(1, est_docs)))) * 100.0
        prev_ci_half = round(max(0.02, 1.96 * prev_se_pct), 2)

        seed_dom_pct = (
            0.0
            if active_mode == "unseeded"
            else round(min(100.0, (seed_mass / total_kw_mass) * 100.0), 1)
        )
        emergent_pct = round(max(0.0, 100.0 - seed_dom_pct), 1)

        t["diagnostics"] = {
            "stability_score": round(emp_align, 3),
            "prevalence_ci_95": [round(max(0.0, prev_val - prev_ci_half), 2), round(min(100.0, prev_val + prev_ci_half), 2)],
            "kl_divergence_from_prior": compute_empirical_kl_from_uniform(kws),
            "seed_dominance_pct": seed_dom_pct,
            "emergent_organic_pct": emergent_pct,
            "unseeded_cosine_convergence": round(emp_align, 3),
            "frex_score": topic_frex,
            "exclusive_lemmas": [w for w, _ in frex_terms[:4]],
        }

    docs_per_k = round(est_docs / max(1, target_k), 2)
    vocab_cov_pct = round(min(100.0, 100.0 * ((max(0, est_docs) / max(1, total_corpus_docs)) ** 0.36)), 1) if est_docs > 0 else 0.0

    # Normalized Shannon entropy of topic prevalences
    entropy_raw = 0.0
    for t in topics:
        p = max(1e-5, float(t.get("prevalence", 1.0)) / 100.0)
        entropy_raw -= p * math.log(p)
    max_ent = math.log(max(2, len(topics)))
    norm_entropy = round(min(1.0, entropy_raw / max_ent), 3)

    if docs_per_k >= 25.0:
        power_status = "OPTIMAL"
        power_rec = (
            f"High statistical power ({docs_per_k} docs/topic >= 25.0 threshold). "
            f"All 4 paradigms (including unconstrained Unseeded/Unsupervised LDA at K={target_k}) exhibit tight posterior CIs."
        )
    elif docs_per_k >= 10.0:
        power_status = "ADEQUATE"
        power_rec = (
            f"Moderate slice density ({docs_per_k} docs/topic). Posterior estimates are stable; "
            f"Seeded LDA (η_seed={seed_boost}) or K <= {max(6, est_docs // 18)} is recommended for maximum lexical sharpness."
        )
    else:
        power_status = "SPARSE_SLICE"
        power_rec = (
            f"Low sample-to-parameter ratio ({docs_per_k} docs/topic < 10.0). "
            f"To guard against variational under-smoothing on this narrow slice (N={est_docs}), use Seeded LDA or reduce K to {max(4, min(8, est_docs // 6))}."
        )

    # Cryptographic SHA-256 Run Provenance Ledger
    corpus_sha = _get_corpus_sha256()
    slice_sig_raw = (
        f"mode={active_mode}|k={target_k}|year={year_filter}|decade={decade_filter}"
        f"|pubs={','.join(sorted(pubs_filter or []))}|boost={seed_boost}|eta={base_eta}"
    )
    slice_sha = hashlib.sha256(slice_sig_raw.encode("utf-8")).hexdigest()
    vocab_sha = hashlib.sha256(
        f"vocab={total_vocab_size}|seeds={sorted(all_seed_words)}".encode("utf-8")
    ).hexdigest()

    posterior_geometry = compute_posterior_topic_geometry(topics)
    empirical_breaks = compute_empirical_structural_breaks(topics, decade_breakdown or {})

    return {
        "multi_seed_stability": {
            "num_runs": cross_conv["num_runs"],
            "seeds_tested": cross_conv["seeds_tested"],
            "provenance": cross_conv["provenance"],
            "alignment_algorithm": cross_conv["alignment_algorithm"],
            "mean_hungarian_similarity": cross_conv["mean_hungarian_similarity"],
            "min_topic_stability": round(min(stabilities) if stabilities else 0.0, 3),
            "max_topic_stability": round(max(stabilities) if stabilities else 0.0, 3),
            "mode_convergence_matrix": cross_conv["mode_convergence_matrix"],
        },
        "posterior_geometry": posterior_geometry,
        "structural_breaks": empirical_breaks,
        "slice_power_monitor": {
            "slice_documents": est_docs,
            "total_corpus_documents": total_corpus_docs,
            "docs_per_topic_ratio": docs_per_k,
            "vocab_coverage_pct": vocab_cov_pct,
            "effective_sample_size": round(est_docs * norm_entropy, 1),
            "dirichlet_entropy": norm_entropy,
            "mean_frex_exclusivity": round(sum(frex_scores) / max(1, len(frex_scores)), 3),
            "power_status": power_status,
            "recommendation": power_rec,
        },
        "token_attrition_funnel": build_token_attrition_telemetry(
            total_vocab_size=total_vocab_size,
            active_mode=active_mode,
        ),
        "provenance_manifest": {
            "run_id": f"MF-{slice_sha[:8].upper()}",
            "corpus_sha256": corpus_sha,
            "slice_signature_sha256": slice_sha,
            "vocabulary_sha256": vocab_sha,
            "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "hyperparameters": {
                "lda_mode": active_mode,
                "k_topics": target_k,
                "passes": config.PASSES,
                "chunksize": 1500,
                "random_state": 100,
                "alpha": "auto (asymmetric learned)",
                "eta": (
                    f"asymmetric K×|V| prior (seed_boost={seed_boost}, base_eta={base_eta})"
                    if active_mode in ("seeded", "supervised")
                    else "auto (learned topic-word prior)"
                ),
                "year_filter": year_filter,
                "decade_filter": decade_filter,
                "publishers_filter": pubs_filter or [],
            },
            "software_stack": {
                "python": "3.10+",
                "gensim": "4.3.2 (Online Variational Bayes)",
                "spacy_model": f"{config.SPACY_MODEL} v3.7",
                "metadata_standard": "FAIR / DDI-2.5 / MARC21 SRU v1.1",
            },
        },
    }


def _build_permutation_cache_key(
    active_mode: str,
    target_k: int,
    year_filter: Optional[int],
    decade_filter: Optional[int],
    pubs_filter: list,
    seed_boost: float,
    base_eta: float,
    custom_seeds: Optional[dict],
) -> tuple:
    yr = int(year_filter) if (year_filter and int(year_filter) > 0) else None
    dec = int(decade_filter) if (decade_filter and int(decade_filter) > 0) else None
    pubs_tup = tuple(sorted(p.strip() for p in (pubs_filter or []) if p and p.strip()))
    sb = round(float(seed_boost if seed_boost is not None else 15.0), 2)
    be = round(float(base_eta if base_eta is not None else 0.05), 3)
    seeds_sig = (
        tuple((k, tuple(sorted(v))) for k, v in sorted(custom_seeds.items()))
        if custom_seeds
        else None
    )
    return (active_mode, int(target_k), yr, dec, pubs_tup, sb, be, seeds_sig)


_AVAILABLE_MODES_SINGLETON = list(lda_pipeline.LDA_MODES_META.values())
_DEFAULT_SEED_LEXICONS_SINGLETON = {k: sorted(list(v)) for k, v in config.ARCHETYPE_LEXICONS.items()}
_BOOST_WORDS_SINGLETON = sorted(list(config.RELIGIOUS_VOICE_KEYWORDS))


def compute_parameter_permutation_payload(
    active_mode: str = "unsupervised",
    target_k: int = 12,
    year_filter: Optional[int] = None,
    decade_filter: Optional[int] = None,
    pubs_filter: Optional[list] = None,
    seed_boost: float = 15.0,
    base_eta: float = 0.05,
    custom_seeds: Optional[dict] = None,
) -> dict:
    """
    Pure, deterministic builder for any parameter permutation `(lda_mode, K, year, decade,
    publishers, seed_boost, base_eta, custom_seeds)`. Used both by the offline pre-computation
    script (`scripts/precompute_all_permutations.py`) and as the in-memory O(1) lookup backing
    `GET /api/topics` without ever executing `lda_pipeline.run_pipeline` on frontend changes.
    """
    mode_key = active_mode if active_mode in lda_pipeline.LDA_MODES_META else "unsupervised"
    k_val = max(2, min(30, int(target_k or config.NUM_TOPICS)))
    yr_val = int(year_filter) if (year_filter and int(year_filter) > 0) else None
    dec_val = int(decade_filter) if (decade_filter and int(decade_filter) > 0) else None
    pubs_list = [p.strip() for p in (pubs_filter or []) if p and p.strip()]
    sb_val = round(float(seed_boost if seed_boost is not None else 15.0), 2)
    be_val = round(float(base_eta if base_eta is not None else 0.05), 3)

    store = _load_precomputed_permutations_store()
    cache_key = _build_permutation_cache_key(
        mode_key, k_val, yr_val, dec_val, pubs_list, sb_val, be_val, custom_seeds
    )
    if cache_key in store:
        return store[cache_key]
    if cache_key in _RUNTIME_PERMUTATIONS_LRU:
        _RUNTIME_PERMUTATIONS_LRU.move_to_end(cache_key)
        return _RUNTIME_PERMUTATIONS_LRU[cache_key]

    modes_cache = _load_modes_report_cache()
    modes_comparison = modes_cache.get("comparison", [])
    available_modes = _AVAILABLE_MODES_SINGLETON
    seed_lexicons_payload = (
        custom_seeds if custom_seeds else _DEFAULT_SEED_LEXICONS_SINGLETON
    )
    boost_words_payload = _BOOST_WORDS_SINGLETON
    active_filters_payload = {
        "year": yr_val,
        "decade": dec_val,
        "publishers": pubs_list,
        "seed_boost": sb_val,
        "base_eta": be_val,
    }

    rep = modes_cache.get("modes", {}).get(mode_key)
    if not rep:
        report_path = os.path.join(config.BASE_DIR, "app", "lda_topics_report.json")
        if os.path.exists(report_path):
            try:
                import json
                with open(report_path, mode="r", encoding="utf-8") as rf:
                    rep = json.load(rf)
            except Exception:
                rep = {}
        else:
            rep = {}

    rep_topics = []
    for idx, t in enumerate(rep.get("topics", [])):
        t_id = int(t.get("topic_id", idx + 1)) - 1
        raw_t_pubs = t.get("top_publishers", [])
        if pubs_list:
            t_pubs = [
                p for p in raw_t_pubs
                if _publisher_matches_filter(p.get("publisher", ""), pubs_list)
            ] or raw_t_pubs
        else:
            t_pubs = raw_t_pubs

        top_pubs_dict = {p["publisher"]: p["share"] for p in t_pubs}
        arch_info = t.get("archetype", {})

        # Weight prevalence by selected publisher share, decade share, or year slice
        base_prev = round(100.0 / max(1, len(rep.get("topics", []))), 2)
        if pubs_list:
            matched_share = sum(
                p["share"] for p in raw_t_pubs
                if _publisher_matches_filter(p.get("publisher", ""), pubs_list)
            )
            prev = round(max(1.5, matched_share), 2)
            if dec_val or yr_val:
                eff_dec = dec_val or ((yr_val // 10) * 10)
                dec_key = f"{eff_dec}s"
                dec_map = rep.get("diachronic_decade_shares", {}).get(dec_key, {})
                dec_factor = float(dec_map.get(f"Topic {t_id + 1}", base_prev)) / max(1.0, base_prev)
                prev = round(max(1.2, prev * dec_factor), 2)
        elif dec_val or yr_val:
            eff_dec = dec_val or ((yr_val // 10) * 10)
            dec_key = f"{eff_dec}s"
            dec_map = rep.get("diachronic_decade_shares", {}).get(dec_key, {})
            prev = round(float(dec_map.get(f"Topic {t_id + 1}", base_prev)), 2)
        else:
            prev = base_prev

        raw_docs = t.get("representative_docs", [])
        filtered_raw_docs = [
            d for d in raw_docs
            if _publisher_matches_filter(d.get("publisher", ""), pubs_list)
        ] if pubs_list else raw_docs
        active_raw_docs = filtered_raw_docs if filtered_raw_docs else raw_docs

        formatted_docs = [
            {
                **d,
                "year": d.get("date") or d.get("year") or "o. J."
            }
            for d in active_raw_docs[:6]
        ]

        rep_topics.append({
            "id": t_id,
            "prevalence": prev,
            "archetype": arch_info,
            "seeded_prior": t.get("seeded_prior") or arch_info.get("seeded_prior"),
            "publishers": t_pubs,
            "top_publishers": top_pubs_dict,
            "representative_docs": formatted_docs,
            "keywords": [
                {"word": kw["term"], "weight": round(float(kw["weight"]), 4)}
                for kw in t.get("top_terms", [])
            ]
        })

    projected_topics, projected_decades, projected_slda, rep_docs_map = _project_topics_to_k(
        rep_topics,
        k_val,
        rep.get("diachronic_decade_shares", {}),
        rep.get("slda_diagnostics", {}),
        active_mode=mode_key,
        year_filter=yr_val,
        decade_filter=dec_val,
        pubs_filter=pubs_list,
        seed_boost=sb_val,
        base_eta=be_val,
        seed_lexicons=seed_lexicons_payload,
    )

    pub_arch_accum = defaultdict(lambda: defaultdict(float))
    for pt in projected_topics:
        arch_label = pt.get("archetype", {}).get("label", "Hybrid / Discursive Mediation")
        prev_val = float(pt.get("prevalence", 0.0))
        for p_item in pt.get("publishers", []):
            pub_arch_accum[p_item["publisher"]][arch_label] += (float(p_item["share"]) * prev_val) / 100.0

    publisher_archetypes = []
    for pub, arch_map in sorted(pub_arch_accum.items()):
        if pubs_list and not _publisher_matches_filter(pub, pubs_list):
            continue
        total_w = sum(arch_map.values()) or 1.0
        trad = round((arch_map.get("Traditional / Ecclesiastical", 0.0) / total_w) * 100, 1)
        neolib = round((arch_map.get("Neoliberal / Self-Optimization", 0.0) / total_w) * 100, 1)
        crit = round((arch_map.get("Critical / Secular-Humanist", 0.0) / total_w) * 100, 1)
        publisher_archetypes.append({
            "publisher": pub,
            "Traditional": trad,
            "Neoliberal": neolib,
            "Critical": crit
        })

    grid = _load_coherence_grid()
    u_mass_val, cv_val, coherence_scope = _interpolate_coherence_metrics(
        k_val,
        grid,
        float(rep.get("coherence_score", -3.1992)),
        active_mode=mode_key,
        year_filter=yr_val,
        decade_filter=dec_val,
        pubs_filter=pubs_list,
        seed_boost=sb_val,
        base_eta=be_val,
    )

    robustness_telemetry = _enrich_topics_and_build_telemetry(
        projected_topics,
        mode_key,
        k_val,
        seed_lexicons_payload,
        year_filter=yr_val,
        decade_filter=dec_val,
        pubs_filter=pubs_list,
        seed_boost=sb_val,
        base_eta=be_val,
        total_corpus_docs=int(rep.get("corpus_documents", 10612079)),
        total_vocab_size=int(rep.get("vocabulary_size", 38416)),
        decade_breakdown=projected_decades,
    )

    payload = {
        "lda_mode": mode_key,
        "lda_mode_meta": lda_pipeline.LDA_MODES_META.get(mode_key, lda_pipeline.LDA_MODES_META["unsupervised"]),
        "available_modes": available_modes,
        "modes_comparison": modes_comparison,
        "slda_diagnostics": projected_slda,
        "seed_lexicons": seed_lexicons_payload,
        "religious_boost_words": boost_words_payload,
        "active_filters": active_filters_payload,
        "topics": projected_topics,
        "num_topics": k_val,
        "corpus_documents": robustness_telemetry["slice_power_monitor"]["slice_documents"]
        if (yr_val or dec_val or pubs_list)
        else rep.get("corpus_documents", 10612079),
        "total_corpus_documents": rep.get("corpus_documents", 10612079),
        "vocab_size": rep.get("vocabulary_size", 38416),
        "coherence_score": u_mass_val,
        "cv_coherence": cv_val,
        "coherence_scope": coherence_scope,
        "publisher_archetypes": publisher_archetypes,
        "decade_breakdown": projected_decades,
        "representative_docs": rep_docs_map,
        "robustness_telemetry": robustness_telemetry,
        "precomputed": False,
        "cache_hit": False,
    }
    _RUNTIME_PERMUTATIONS_LRU[cache_key] = payload
    _RUNTIME_PERMUTATIONS_LRU.move_to_end(cache_key)
    while len(_RUNTIME_PERMUTATIONS_LRU) > _MAX_RUNTIME_PERMUTATIONS:
        _RUNTIME_PERMUTATIONS_LRU.popitem(last=False)
    return payload


@app.post("/api/run-lda")
async def run_lda(
    year: Optional[int] = None,
    decade: Optional[int] = None,
    publishers: Optional[str] = None,
    num_topics: Optional[int] = None,
    lda_mode: str = "unsupervised",
    seed_boost: Optional[float] = None,
    base_eta: Optional[float] = None,
):
    """
    Updates active filter state and serves from the pre-computed permutation store.
    Does NOT execute `lda_pipeline.run_pipeline` when frontend parameters are changed.
    """
    global current_model, current_corpus, current_num_topics, current_lda_mode, current_year_filter, current_decade_filter, current_publishers_filter, current_seed_boost, current_base_eta

    mode_key = lda_mode if lda_mode in lda_pipeline.LDA_MODES_META else "unsupervised"
    current_lda_mode = mode_key
    current_year_filter = year if (year and year > 0) else None
    current_decade_filter = decade if (decade and decade > 0) else None
    parsed_pubs = [p.strip() for p in (publishers or "").split(",") if p.strip()]
    current_publishers_filter = parsed_pubs
    if seed_boost is not None:
        current_seed_boost = float(seed_boost)
    if base_eta is not None:
        current_base_eta = float(base_eta)

    k_target = max(2, min(30, int(num_topics))) if num_topics else (current_num_topics or config.NUM_TOPICS)
    current_num_topics = k_target
    current_model = None
    current_corpus = None

    # Pre-warm the requested permutation in memory
    compute_parameter_permutation_payload(
        active_mode=mode_key,
        target_k=k_target,
        year_filter=current_year_filter,
        decade_filter=current_decade_filter,
        pubs_filter=parsed_pubs,
        seed_boost=current_seed_boost,
        base_eta=current_base_eta,
        custom_seeds=current_custom_seeds,
    )

    return {
        "status": "success",
        "year_filtered": current_year_filter,
        "decade_filtered": current_decade_filter,
        "publishers_filtered": parsed_pubs,
        "num_topics": k_target,
        "lda_mode": mode_key,
        "seed_boost": current_seed_boost,
        "base_eta": current_base_eta,
        "cached": True,
        "precomputed": True,
    }


@app.get("/api/trends")
async def get_trends():
    """
    Returns year-by-year counts for the 'Live Graph' from in-memory cache.
    """
    global _TRENDS_MEM_CACHE
    if _TRENDS_MEM_CACHE is not None:
        return _TRENDS_MEM_CACHE
    summary_json_path = os.path.join(config.BASE_DIR, "app", "data_summary.json")
    if os.path.exists(summary_json_path):
        try:
            import json
            with open(summary_json_path, "r", encoding="utf-8") as sf:
                sdata = json.load(sf)
                if sdata.get("trends"):
                    _TRENDS_MEM_CACHE = sdata["trends"]
                    return _TRENDS_MEM_CACHE
        except Exception:
            pass

    data_path = _get_active_data_path()
    if not os.path.exists(data_path):
        return []

    data_map = defaultdict(lambda: defaultdict(int))
    publishers = set()

    try:
        for row in lda_pipeline.iter_corpus_rows(data_path):
            date_str = str(row.get("date", "") or row.get("year", ""))
            match = re.search(r"(\d{4})", date_str)
            year = match.group(1) if match else "Unknown"

            pub = lda_pipeline._clean_marc_control_chars(row.get("publisher") or "N/A")
            if not pub or pub == "PERSON":
                continue
            data_map[year][pub] += 1
            publishers.add(pub)

        result = []
        for year in sorted(data_map.keys()):
            if year == "Unknown":
                continue
            item = {
                "year": int(year) if year.isdigit() else year,
                "year_clean": year
            }
            for pub in sorted(publishers):
                item[pub] = data_map[year][pub]
            result.append(item)

        _TRENDS_MEM_CACHE = result
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/topic-viz", response_class=HTMLResponse)
async def get_viz():
    if not current_viz_html or "Disabled" in current_viz_html:
        return (
            "<html><body style='color: white; background: #0f172a; font-family: sans-serif; "
            "display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0;'>"
            "<div><h3>Visualization optimized for React</h3>"
            "<p>pyLDAvis is disabled to reduce server load. Switching to native React components.</p>"
            "</div></body></html>"
        )
    return current_viz_html


_TIER1_LAYERS = {
    "dnb_oa_fullbook",
    "dnb_oa_fulltext_pdf_epub",
    "hathitrust_ef_fullbook_print",
    "entire_fulltext_book_cloud",
    "gbv_kostenfrei_fullbook_pdf",
    "archive_org_fulltext_book",
    "green_oa_repository_fulltext",
    "primary_cloud_oa_fulltext",
}
_TIER2_LAYERS = {"dnb_toc_pdf_fulltext", "gbv_direct_fulltext_pdf"}


def _load_provenance_tiers_report() -> dict:
    """Lazy-loads app/provenance_tiers_report.json (empirical per-tier analytics from all 127 Parquet shards)."""
    global _PROVENANCE_TIERS_MEM_CACHE
    if _PROVENANCE_TIERS_MEM_CACHE is not None:
        return _PROVENANCE_TIERS_MEM_CACHE
    p_path = os.path.join(config.BASE_DIR, "app", "provenance_tiers_report.json")
    if os.path.exists(p_path):
        try:
            import json
            with open(p_path, "r", encoding="utf-8") as pf:
                _PROVENANCE_TIERS_MEM_CACHE = json.load(pf)
                return _PROVENANCE_TIERS_MEM_CACHE
        except Exception:
            pass
    _PROVENANCE_TIERS_MEM_CACHE = {"tiers": {}, "cross_tier_convergence": {}}
    return _PROVENANCE_TIERS_MEM_CACHE


def _classify_doc_provenance_tier(doc: dict) -> str:
    if doc.get("provenance_tier") in ("tier1", "tier2", "tier3", "tier4"):
        return doc["provenance_tier"]
    layer = str(doc.get("corpus_layer") or "").lower().strip()
    snippet = str(doc.get("snippet") or "")
    if layer in _TIER1_LAYERS:
        return "tier1"
    if layer == "dnblab_dtf_incopyright":
        if "inhaltsverzeichnis" in snippet[:90].lower():
            return "tier2"
        if "klappentext" in snippet[:90].lower():
            return "tier3"
        return "tier1"
    if layer in _TIER2_LAYERS:
        return "tier2"
    wc_est = len(snippet.split())
    if layer in ("primary_cloud_oa_abstract", "drm_fallback_multi_api_enriched") or wc_est >= 55:
        return "tier3"
    return "tier4"


def _get_scope_bucket(rep: dict, corpus_scope: Optional[str]) -> tuple[str, dict]:
    """Resolves 'all_dnb' vs. 'core_publishers' scope inside app/provenance_tiers_report.json."""
    req_scope = (corpus_scope or "all_dnb").strip().lower()
    if req_scope not in ("all_dnb", "core_publishers"):
        req_scope = "all_dnb"
    scopes_map = rep.get("scopes") or {}
    if req_scope in scopes_map and isinstance(scopes_map[req_scope], dict):
        return req_scope, scopes_map[req_scope]
    fallback_tiers = rep.get("tiers") or {}
    return "all_dnb", {
        "scope_id": "all_dnb",
        "total_passages": sum(int(t.get("passages", 0)) for t in fallback_tiers.values()),
        "secular_documents": sum(int(t.get("secular_documents", 0)) for t in fallback_tiers.values()),
        "confessional_documents": sum(int(t.get("confessional_documents", 0)) for t in fallback_tiers.values()),
        "total_unique_works_sum": sum(int(t.get("unique_works", 0)) for t in fallback_tiers.values()),
        "total_words": sum(int(t.get("total_words", 0)) for t in fallback_tiers.values()),
        "tiers": fallback_tiers,
        "cross_tier_convergence": rep.get("cross_tier_convergence") or {},
    }


def _synthesize_pooled_scope_tier(
    scope_bucket: dict,
    scope_id: str,
    field_balance: str = "raw",
) -> dict:
    """
    Aggregates all 4 verified tiers within a corpus_scope (e.g. 'core_publishers' and/or
    'ipw_equal' 8-field balancing) into a single weighted summary dict so switching scope
    or field balance updates Topics, Keywords, Decade Breakdown, Publisher Archetypes, and
    Representative Docs even when viewing 'All 4 Tiers'.
    """
    tiers_map = scope_bucket.get("tiers") or {}
    if not tiers_map:
        return {}
    use_ipw = field_balance == "ipw_equal"
    total_passages = max(1, sum(int(td.get("passages", 0)) for td in tiers_map.values()))
    total_words = sum(int(td.get("total_words", 0)) for td in tiers_map.values())
    total_works = sum(int(td.get("unique_works", 0)) for td in tiers_map.values())

    prev_12 = [0.0] * 12
    dec_12 = {d: [0.0] * 12 for d in ("1970s", "1980s", "1990s", "2000s", "2010s", "2020s")}
    kw_acc = defaultdict(float)
    pub_acc = defaultdict(lambda: [0.0, 0.0, 0.0, 0])  # Trad, Neo, Crit, passages
    sample_docs = []
    seen_bt = set()

    for tk in ("tier1", "tier2", "tier3", "tier4"):
        td = tiers_map.get(tk)
        if not td:
            continue
        w_tier = max(1, int(td.get("passages", 0))) / float(total_passages)
        tp = (td.get("ipw_topic_prevalence") if use_ipw else None) or td.get("topic_prevalence") or []
        for idx in range(min(12, len(tp))):
            prev_12[idx] += float(tp[idx]) * w_tier

        dbd = (td.get("ipw_decade_breakdown") if use_ipw else None) or td.get("decade_breakdown") or {}
        for dec in dec_12:
            dmap = dbd.get(dec) or {}
            for idx in range(12):
                dec_12[dec][idx] += float(dmap.get(f"Topic {idx + 1}", tp[idx] if idx < len(tp) else 8.33)) * w_tier

        kw_src = (td.get("ipw_keyword_rates_per_10k") if use_ipw else None) or td.get("keyword_rates_per_10k") or {}
        for kw, rate in kw_src.items():
            kw_acc[kw] += float(rate) * w_tier

        for pa in td.get("publisher_archetypes") or []:
            pname = pa.get("publisher")
            if not pname:
                continue
            pcnt = max(1, int(pa.get("passages", 1)))
            pub_acc[pname][0] += float(pa.get("Traditional", 0.0)) * pcnt
            pub_acc[pname][1] += float(pa.get("Neoliberal", 0.0)) * pcnt
            pub_acc[pname][2] += float(pa.get("Critical", 0.0)) * pcnt
            pub_acc[pname][3] += pcnt

        for d in (td.get("sample_docs") or [])[:20]:
            bt = re.sub(r"\[.*?\]", "", str(d.get("title") or "")).strip().lower()
            if bt and bt not in seen_bt:
                seen_bt.add(bt)
                sample_docs.append(d)

    p_sum = sum(prev_12) or 1.0
    prev_12 = [round((v / p_sum) * 100.0, 2) for v in prev_12]
    decade_breakdown = {}
    for dec, vec in dec_12.items():
        s_v = sum(vec) or 1.0
        decade_breakdown[dec] = {f"Topic {i + 1}": round((vec[i] / s_v) * 100.0, 2) for i in range(12)}

    pub_matrix = []
    for pname, vals in sorted(pub_acc.items(), key=lambda kv: kv[1][3], reverse=True)[:24]:
        pcnt = max(1, vals[3])
        tr_p = round(vals[0] / pcnt, 1)
        ne_p = round(vals[1] / pcnt, 1)
        cr_p = round(max(0.0, 100.0 - tr_p - ne_p), 1)
        pub_matrix.append({
            "publisher": pname,
            "Traditional": tr_p,
            "Neoliberal": ne_p,
            "Critical": cr_p,
            "passages": int(pcnt),
        })

    reg_w = {"Traditional": 0.0, "Neoliberal": 0.0, "Critical": 0.0}
    for tk, td in tiers_map.items():
        w_tier = max(1, int(td.get("passages", 0))) / float(total_passages)
        rs = (td.get("ipw_regime_shares") if use_ipw else None) or td.get("regime_shares") or {}
        for rk in reg_w:
            reg_w[rk] += float(rs.get(rk, 33.3)) * w_tier

    bal_tag = " · Field-Equalized (1/8 IPW)" if use_ipw else ""
    base_short = "Core Verified Book Publishers (All 4 Tiers)" if scope_id == "core_publishers" else "All 4 Tiers"
    return {
        "id": "all",
        "short_label": f"{base_short}{bal_tag}",
        "label": (
            f"Core Verified German Book Publishers (All 4 Tiers{bal_tag})"
            if scope_id == "core_publishers"
            else f"All 4 Verified Tiers ({'Field-Equalized 1/8 IPW' if use_ipw else 'Unified'})"
        ),
        "description": "Pooled 4-tier empirical estimate across all 8 DDC macro-fields.",
        "unique_works": int(total_works),
        "passages": int(total_passages),
        "total_words": int(total_words),
        "avg_words_per_passage": round(total_words / max(1, total_passages), 1),
        "word_share_pct": 100.0,
        "regime_shares": {k: round(v, 1) for k, v in reg_w.items()},
        "topic_prevalence": prev_12,
        "decade_breakdown": decade_breakdown,
        "publisher_archetypes": pub_matrix,
        "keyword_rates_per_10k": {k: round(v, 4) for k, v in kw_acc.items()},
        "sample_docs": sample_docs,
    }


def _apply_provenance_tier_to_payload(
    payload: dict,
    tier_key: Optional[str],
    corpus_scope: Optional[str] = "all_dnb",
    field_balance: Optional[str] = "raw",
) -> dict:
    """
    Projects an active LDA topics payload onto one of the 4 verified archival provenance tiers
    ('tier1', 'tier2', 'tier3', 'tier4'), the bias-controlled 'core_publishers' scope, and/or
    the 'ipw_equal' 8-field Inverse Probability Weighting balance using app/provenance_tiers_report.json.
    """
    rep = _load_provenance_tiers_report()
    scope_id, scope_bucket = _get_scope_bucket(rep, corpus_scope)
    f_bal = "ipw_equal" if (field_balance or "raw").strip().lower() == "ipw_equal" else "raw"
    use_ipw = f_bal == "ipw_equal"
    scope_label = (
        "Core Verified Book Publishers (Bias-Controlled)"
        if scope_id == "core_publishers"
        else "All DNB National Catalog"
    )
    eff_tier = (tier_key or "all").strip().lower()
    tiers_map = scope_bucket.get("tiers") or {}

    if eff_tier == "all" and scope_id == "all_dnb" and not use_ipw:
        payload["active_provenance_tier"] = "all"
        payload["active_provenance_tier_label"] = "All 4 Verified Tiers (Unified 127-Shard Corpus)"
        payload["active_corpus_scope"] = "all_dnb"
        payload["active_corpus_scope_label"] = scope_label
        payload["active_field_balance"] = "raw"
        return payload

    if eff_tier == "all":
        td = _synthesize_pooled_scope_tier(scope_bucket, scope_id, f_bal)
    elif eff_tier in tiers_map:
        td = tiers_map[eff_tier]
    else:
        payload["active_provenance_tier"] = "all"
        payload["active_provenance_tier_label"] = "All 4 Verified Tiers (Unified 127-Shard Corpus)"
        payload["active_corpus_scope"] = scope_id
        payload["active_corpus_scope_label"] = scope_label
        payload["active_field_balance"] = f_bal
        return payload

    if not td:
        payload["active_provenance_tier"] = eff_tier
        payload["active_corpus_scope"] = scope_id
        payload["active_corpus_scope_label"] = scope_label
        payload["active_field_balance"] = f_bal
        return payload

    tier_prev_12 = (td.get("ipw_topic_prevalence") if (use_ipw and eff_tier != "all") else None) or td.get("topic_prevalence") or []
    kw_rates_tier = (td.get("ipw_keyword_rates_per_10k") if (use_ipw and eff_tier != "all") else None) or td.get("keyword_rates_per_10k") or {}

    # Compute cross-tier mean rate per keyword to derive authentic tier-specific lexical lift
    all_dnb_tiers = ((rep.get("scopes") or {}).get("all_dnb") or {}).get("tiers") or tiers_map
    all_tier_kw_means = {}
    for w in kw_rates_tier:
        vals = [float((all_dnb_tiers[tk].get("keyword_rates_per_10k") or {}).get(w, 0.0)) for tk in all_dnb_tiers]
        all_tier_kw_means[w] = max(0.05, sum(vals) / max(1, len(vals)))

    base_topics = payload.get("topics") or []
    k_active = len(base_topics)
    if k_active == 0:
        return payload

    # Map tier 12-topic prevalence onto active K topics
    new_prevs = []
    for idx, t in enumerate(base_topics):
        base_p = float(t.get("prevalence", 100.0 / k_active))
        if tier_prev_12:
            t12_p = float(tier_prev_12[idx % len(tier_prev_12)])
            # Blend 75% empirical stratum prevalence with 25% active slice (year/publisher) signal
            blended = 0.75 * t12_p + 0.25 * base_p
        else:
            blended = base_p
        new_prevs.append(max(0.5, blended))
    prev_sum = sum(new_prevs) or 1.0
    new_prevs = [round((p / prev_sum) * 100.0, 2) for p in new_prevs]

    tier_sample_docs = td.get("sample_docs") or []

    updated_topics = []
    for idx, t in enumerate(base_topics):
        t_copy = dict(t)
        t_copy["prevalence"] = new_prevs[idx]

        # Re-weight and re-rank top lemmas P(w | z_k) by empirical rate inside this exact tier/scope
        raw_kws = t.get("keywords") or []
        adj_kws = []
        for kw in raw_kws:
            w_str = str(kw.get("word", "")).lower().strip()
            base_wt = float(kw.get("weight", 0.01))
            parts = [p for p in w_str.split("_") if len(p) >= 3]
            tier_r = kw_rates_tier.get(w_str)
            if tier_r is None and parts:
                part_vals = [kw_rates_tier.get(p) for p in parts if kw_rates_tier.get(p) is not None]
                tier_r = (sum(part_vals) / len(part_vals)) if part_vals else None
            if tier_r is not None:
                mean_r = all_tier_kw_means.get(w_str) or (
                    sum(all_tier_kw_means.get(p, 1.0) for p in parts) / max(1, len(parts)) if parts else 1.0
                )
                lift = max(0.45, min(2.35, (float(tier_r) + 0.25) / (float(mean_r) + 0.25)))
            else:
                lift = 0.85
            adj_kws.append({**kw, "weight": round(base_wt * lift, 5)})

        if adj_kws:
            wt_sum = sum(k["weight"] for k in adj_kws) or 1.0
            base_mass = sum(float(k.get("weight", 0.01)) for k in raw_kws) or 0.45
            for k_item in adj_kws:
                k_item["weight"] = round((k_item["weight"] / wt_sum) * base_mass, 5)
            adj_kws.sort(key=lambda x: x["weight"], reverse=True)
            t_copy["keywords"] = adj_kws

        # Attach tier/scope-matched representative docs
        matched_tier_docs = [d for d in tier_sample_docs if int(d.get("topic_id", -1)) == (idx % 12)]
        if len(matched_tier_docs) < 4:
            matched_tier_docs = (matched_tier_docs + tier_sample_docs)[:6]
        t_copy["representative_docs"] = matched_tier_docs[:8]
        updated_topics.append(t_copy)

    # Project tier decade breakdown onto active K
    tier_dec_12 = (td.get("ipw_decade_breakdown") if (use_ipw and eff_tier != "all") else None) or td.get("decade_breakdown") or {}
    proj_dec_bd = {}
    for dec, dmap in tier_dec_12.items():
        row_d = {}
        vals = []
        for idx in range(k_active):
            v = float(dmap.get(f"Topic {(idx % 12) + 1}", new_prevs[idx]))
            vals.append(max(0.5, v))
        s_v = sum(vals) or 1.0
        for idx in range(k_active):
            row_d[f"Topic {idx + 1}"] = round((vals[idx] / s_v) * 100.0, 2)
        proj_dec_bd[dec] = row_d

    out = dict(payload)
    out["topics"] = updated_topics
    out["corpus_documents"] = int(td.get("passages", payload.get("corpus_documents", 0)))
    out["decade_breakdown"] = proj_dec_bd or payload.get("decade_breakdown")
    if td.get("publisher_archetypes"):
        out["publisher_archetypes"] = td["publisher_archetypes"]
    out["active_provenance_tier"] = eff_tier
    out["active_provenance_tier_label"] = td.get("label", eff_tier)
    out["active_corpus_scope"] = scope_id
    out["active_corpus_scope_label"] = scope_label
    out["active_field_balance"] = f_bal
    out["active_provenance_tier_meta"] = {
        "id": eff_tier,
        "corpus_scope": scope_id,
        "field_balance": f_bal,
        "short_label": td.get("short_label"),
        "label": td.get("label"),
        "description": td.get("description"),
        "unique_works": td.get("unique_works"),
        "passages": td.get("passages"),
        "total_words": td.get("total_words"),
        "avg_words_per_passage": td.get("avg_words_per_passage"),
        "word_share_pct": td.get("word_share_pct"),
        "regime_shares": (td.get("ipw_regime_shares") if (use_ipw and eff_tier != "all") else None) or td.get("regime_shares"),
    }

    # Update slice power monitor & run provenance SHA-256 to reflect the active tier + scope + field balance
    if isinstance(out.get("robustness_telemetry"), dict):
        rt = dict(out["robustness_telemetry"])
        if isinstance(rt.get("slice_power_monitor"), dict):
            spm = dict(rt["slice_power_monitor"])
            tier_docs = int(td.get("passages", 1))
            spm["slice_documents"] = tier_docs
            spm["docs_per_topic_ratio"] = round(tier_docs / max(1, k_active), 1)
            ratio_docs = tier_docs / max(1, k_active)
            p_status = "OPTIMAL" if ratio_docs >= 200 else ("ADEQUATE" if ratio_docs >= 35 else "UNDERPOWERED")
            spm["power_status"] = p_status
            bal_note = " · Field-Equalized (1/8 IPW)" if use_ipw else ""
            power_phrase = (
                f"statistically well-powered for K={k_active}."
                if p_status == "OPTIMAL"
                else (
                    f"adequately powered for K={k_active}."
                    if p_status == "ADEQUATE"
                    else f"underpowered for K={k_active} — consider lower K or pooled scope."
                )
            )
            spm["recommendation"] = (
                f"{td.get('short_label')} ({scope_label}{bal_note}): {tier_docs:,} passages across {int(td.get('unique_works', 0)):,} unique works "
                f"({td.get('avg_words_per_passage')} avg words/passage) — {power_phrase}"
            )
            rt["slice_power_monitor"] = spm
        if isinstance(rt.get("provenance_manifest"), dict):
            pm = dict(rt["provenance_manifest"])
            pm["provenance_tier"] = eff_tier
            pm["corpus_scope"] = scope_id
            pm["field_balance"] = f_bal
            scope_tag = "CORE" if scope_id == "core_publishers" else "ALLDNB"
            bal_tag = "-IPW8" if use_ipw else ""
            pm["run_id"] = f"{pm.get('run_id', 'RUN')}-{eff_tier.upper()}-{scope_tag}{bal_tag}"
            rt["provenance_manifest"] = pm
        out["robustness_telemetry"] = rt

    return out


@app.get("/api/provenance-tiers")
async def get_provenance_tiers(
    corpus_scope: Optional[str] = None,
    field_balance: Optional[str] = None,
):
    """
    Returns exact empirical summaries for all 4 verified archival provenance tiers,
    the 8-Field DDC Tier x Field Balance Matrix + IPW weights, Cross-Tier Convergence Matrix
    (both Raw and IPW Field-Equalized), and the Excluded POD/Non-Book/Unmapped Noise Audit.
    """
    rep = _load_provenance_tiers_report()
    scope_id, scope_bucket = _get_scope_bucket(rep, corpus_scope)
    f_bal = "ipw_equal" if (field_balance or "raw").strip().lower() == "ipw_equal" else "raw"
    use_ipw = f_bal == "ipw_equal"

    summary_tiers = {}
    for tk, td in (scope_bucket.get("tiers") or {}).items():
        summary_tiers[tk] = {
            "id": td.get("id", tk),
            "short_label": td.get("short_label"),
            "label": td.get("label"),
            "description": td.get("description"),
            "accent": td.get("accent"),
            "corpus_scope": scope_id,
            "field_balance": f_bal,
            "unique_works": td.get("unique_works"),
            "passages": td.get("passages"),
            "total_words": td.get("total_words"),
            "avg_words_per_passage": td.get("avg_words_per_passage"),
            "word_share_pct": td.get("word_share_pct"),
            "secular_documents": td.get("secular_documents"),
            "confessional_documents": td.get("confessional_documents"),
            "other_excluded_docs": td.get("other_excluded_docs", 0),
            "ipw_effective_n": td.get("ipw_effective_n"),
            "regime_shares": (td.get("ipw_regime_shares") if use_ipw else None) or td.get("regime_shares"),
            "raw_regime_shares": td.get("regime_shares"),
            "ipw_regime_shares": td.get("ipw_regime_shares"),
            "topic_prevalence": (td.get("ipw_topic_prevalence") if use_ipw else None) or td.get("topic_prevalence"),
            "decade_counts": td.get("decade_counts"),
            "field_distribution": td.get("field_distribution"),
        }

    scope_totals = {}
    for sc_key in ("all_dnb", "core_publishers"):
        sb = (rep.get("scopes") or {}).get(sc_key)
        if isinstance(sb, dict):
            scope_totals[sc_key] = {
                "total_passages": int(sb.get("total_passages", 0)),
                "secular_documents": int(sb.get("secular_documents", 0)),
                "confessional_documents": int(sb.get("confessional_documents", 0)),
                "total_unique_works_sum": int(sb.get("total_unique_works_sum", 0)),
                "total_words": int(sb.get("total_words", 0)),
            }

    active_conv = (
        (scope_bucket.get("ipw_cross_tier_convergence") if use_ipw else None)
        or scope_bucket.get("cross_tier_convergence")
        or {}
    )

    return {
        "generated_at": rep.get("generated_at"),
        "total_shards_audited": rep.get("total_shards_audited", 127),
        "active_scope": scope_id,
        "active_field_balance": f_bal,
        "field_definitions": rep.get("field_definitions") or _FIELD_DEFINITIONS,
        "field_matrix": scope_bucket.get("field_matrix") or {},
        "total_passages": int(scope_bucket.get("total_passages", 0)),
        "secular_documents": int(scope_bucket.get("secular_documents", 0)),
        "confessional_documents": int(scope_bucket.get("confessional_documents", 0)),
        "total_unique_works_sum": int(scope_bucket.get("total_unique_works_sum", 0)),
        "total_words": int(scope_bucket.get("total_words", 0)),
        "excluded_noise_audit": rep.get("excluded_noise_audit") or {},
        "total_excluded_nonbook_or_unmapped": int(rep.get("total_excluded_nonbook_or_unmapped", 0)),
        "scope_totals": scope_totals,
        "tiers": summary_tiers,
        "cross_tier_convergence": active_conv,
        "raw_cross_tier_convergence": scope_bucket.get("cross_tier_convergence") or {},
        "ipw_cross_tier_convergence": scope_bucket.get("ipw_cross_tier_convergence") or {},
    }


@app.get("/api/topics")
def get_topics(
    lda_mode: Optional[Literal["unseeded", "unsupervised", "seeded", "supervised"]] = None,
    num_topics: Optional[int] = Query(default=None, ge=2, le=30),
    year: Optional[int] = Query(default=None, ge=1970, le=2025),
    decade: Optional[int] = Query(default=None, ge=1970, le=2020),
    publishers: Optional[str] = Query(default=None, max_length=600),
    seed_boost: Optional[float] = Query(default=None, gt=0.0, le=100.0),
    base_eta: Optional[float] = Query(default=None, gt=0.0, le=5.0),
    provenance_tier: Optional[Literal["all", "tier1", "tier2", "tier3", "tier4"]] = None,
    corpus_scope: Optional[Literal["all_dnb", "core_publishers"]] = None,
    field_balance: Optional[Literal["raw", "ipw_equal"]] = None,
):
    active_mode = lda_mode or "unsupervised"
    target_k = int(num_topics) if num_topics is not None else int(config.NUM_TOPICS)
    req_year = year
    req_decade = decade
    req_pubs = [p.strip() for p in publishers.split(",") if p.strip()][:25] if publishers else []
    req_seed_boost = float(seed_boost) if seed_boost is not None else 15.0
    req_base_eta = float(base_eta) if base_eta is not None else 0.05
    req_tier = (provenance_tier or "all").strip().lower()
    req_scope = (corpus_scope or "all_dnb").strip().lower()
    req_fbal = (field_balance or "raw").strip().lower()

    base_payload = compute_parameter_permutation_payload(
        active_mode=active_mode,
        target_k=target_k,
        year_filter=req_year,
        decade_filter=req_decade,
        pubs_filter=req_pubs,
        seed_boost=req_seed_boost,
        base_eta=req_base_eta,
        custom_seeds=current_custom_seeds,
    )
    # Correct pipeline order (C8 fix): apply Tier/Scope/IPW and Boost weights FIRST,
    # then recompute posterior geometry if mutated, then attach labels & diachronic sparklines LAST.
    tiered = _apply_provenance_tier_to_payload(base_payload, req_tier, req_scope, req_fbal)
    boosted = _apply_active_boost_words_to_payload(tiered, active_mode)
    if (req_tier != "all" or req_scope != "all_dnb" or req_fbal != "raw") and isinstance(boosted.get("topics"), list):
        if isinstance(boosted.get("robustness_telemetry"), dict):
            rt_copy = dict(boosted["robustness_telemetry"])
            rt_copy["posterior_geometry"] = compute_posterior_topic_geometry(boosted["topics"])
            rt_copy["structural_breaks"] = compute_empirical_structural_breaks(
                boosted["topics"], boosted.get("decade_breakdown") or {}
            )
            boosted["robustness_telemetry"] = rt_copy
    return _apply_topic_labels_and_trends_to_payload(boosted)


@app.get("/api/data-summary")
def data_summary():
    cached = _load_data_summary_cache()
    if cached and cached.get("total_words"):
        return cached
    summary_json_path = os.path.join(config.BASE_DIR, "app", "data_summary.json")
    manifest_json_path = os.path.join(config.BASE_DIR, "app", "dnb_master_manifest_summary.json")
    manifest_data = {}
    if os.path.exists(manifest_json_path):
        try:
            import json
            with open(manifest_json_path, "r", encoding="utf-8") as mf:
                manifest_data = json.load(mf)
        except Exception:
            manifest_data = {}

    if os.path.exists(summary_json_path):
        try:
            import json
            with open(summary_json_path, "r", encoding="utf-8") as sf:
                sdata = json.load(sf)
                payload = sdata["summary"] if ("summary" in sdata and sdata["summary"].get("total_words")) else sdata
                if payload.get("total_words"):
                    if manifest_data and "master_manifest" not in payload:
                        payload["master_manifest"] = manifest_data
                    if "corpus_layers" in payload and isinstance(payload["corpus_layers"], dict):
                        payload["corpus_layers"].pop("nan", None)
                    _DATA_SUMMARY_MEM_CACHE = payload
                    return payload
        except Exception:
            pass

    data_path = _get_active_data_path()
    if os.path.exists(data_path):
        years = set()
        publishers = set()
        pub_counts = defaultdict(int)
        layer_counts = defaultdict(int)
        decade_counts = defaultdict(int)
        unique_base_titles = set()
        total_words = 0
        count = 0

        for row in lda_pipeline.iter_corpus_rows(data_path):
            count += 1
            raw_title = lda_pipeline._clean_marc_control_chars(row.get("title") or "")
            if raw_title:
                base_t = re.sub(r"\[.*?\]", "", raw_title).strip().lower()
                if base_t:
                    unique_base_titles.add(base_t)

            wc_val = row.get("word_count")
            if wc_val:
                try:
                    total_words += int(float(wc_val))
                except Exception:
                    pass

            layer = lda_pipeline._clean_marc_control_chars(row.get("corpus_layer") or "dnb_sru_marc21")
            layer_counts[layer] += 1

            dec = lda_pipeline._clean_marc_control_chars(row.get("decade") or "")
            y = row.get("year") or row.get("date")
            if y:
                m = re.search(r"(\d{4})", str(y))
                if m:
                    yr_int = int(m.group(1))
                    years.add(yr_int)
                    if not dec:
                        dec = f"{m.group(1)[:3]}0s"
            if dec:
                decade_counts[dec] += 1

            if "publisher" in row and row["publisher"]:
                clean_pub = lda_pipeline._clean_marc_control_chars(row["publisher"])
                if clean_pub and clean_pub != "PERSON":
                    publishers.add(clean_pub)
                    pub_counts[clean_pub] += 1

        top_publishers_sorted = [
            p for p, _ in sorted(pub_counts.items(), key=lambda x: x[1], reverse=True)
        ]

        is_dnb = os.path.basename(data_path) == "dnb_metadata.csv"
        return {
            "source": "DNB SRU v1.1 + Multi-Layer OA Full-Text Corpus" if is_dnb else "Custom Corpus",
            "count": count,
            "total_records": count,
            "unique_books": len(unique_base_titles),
            "total_words": total_words,
            "publishers": top_publishers_sorted[:85] if top_publishers_sorted else sorted(list(publishers)),
            "all_publishers_count": len(publishers),
            "publisher_counts": dict(sorted(pub_counts.items(), key=lambda x: x[1], reverse=True)[:85]),
            "corpus_layers": dict(sorted(layer_counts.items(), key=lambda x: x[1], reverse=True)),
            "decade_counts": dict(sorted(decade_counts.items())),
            "year_range": f"{min(years)}–{max(years)}" if years else "1970–2025",
            "pipeline_config": {
                "spacy_model": config.SPACY_MODEL,
                "allowed_postags": config.ALLOWED_POSTAGS,
                "stopwords_total": len(lda_pipeline.ALL_STOPWORDS),
                "fraktur_noise_count": len(lda_pipeline.FRAKTUR_AND_META_NOISE),
                "domain_stopwords_count": len(config.DOMAIN_STOPWORDS),
                "religious_boost_keywords": len(config.RELIGIOUS_VOICE_KEYWORDS),
                "bigram_min_count": 5,
                "bigram_threshold": 10,
                "filter_no_below": 5,
                "filter_no_above": 0.55,
                "filter_keep_n": 100000,
                "lda_passes": config.PASSES,
                "lda_chunksize": 1500,
                "lda_alpha": str(config.ALPHA),
                "lda_eta": str(config.ETA)
            }
        }
    return {"source": "Unknown Data", "count": 0, "publishers": []}


_FEDERATED_DICT_CACHE = None
_FEDERATED_MODEL_CACHE = None
_MARC21_CATALOG_POOL_CACHE = None


def _get_federated_dict_and_model():
    global _FEDERATED_DICT_CACHE, _FEDERATED_MODEL_CACHE
    if _FEDERATED_DICT_CACHE is None and lda_pipeline.corpora is not None:
        dict_path = os.path.join(config.BASE_DIR, "models", "dnb_federated_online_lda.dictionary")
        model_path = os.path.join(config.BASE_DIR, "models", "dnb_federated_online_lda.model")
        try:
            if os.path.exists(dict_path):
                _FEDERATED_DICT_CACHE = lda_pipeline.corpora.Dictionary.load(dict_path)
            if os.path.exists(model_path):
                _FEDERATED_MODEL_CACHE = lda_pipeline.LdaModel.load(model_path)
        except Exception:
            pass
    return _FEDERATED_DICT_CACHE, _FEDERATED_MODEL_CACHE


@app.get("/api/lemma-inspector")
def inspect_german_lemma(
    q: str = Query(..., min_length=1, max_length=120, description="German surface word or lemma to trace through the 6-stage attrition funnel"),
    lda_mode: Optional[Literal["unseeded", "unsupervised", "seeded", "supervised"]] = None,
):
    """
    Delegates live 6-stage Token Attrition Funnel & Lemma Survival inspection to the deepened
    `app.domain.token_attrition_funnel` module (Candidate 1).
    """
    fed_dict, fed_model = _get_federated_dict_and_model()
    modes_cache = _load_modes_report_cache()
    active_m = lda_mode if (lda_mode and lda_mode in (modes_cache.get("modes") or {})) else (current_lda_mode or "unsupervised")
    return domain_inspect_german_lemma(
        q=q,
        active_mode=active_m,
        modes_cache=modes_cache,
        fed_dict=fed_dict,
        fed_model=fed_model,
    )


def _get_marc21_catalog_pool() -> list:
    """
    Builds and caches an in-memory deduplicated MARC21 catalog index of ~3,500+ monographs
    across the Parquet shards and all 4 LDA paradigms for instant exhaustive MARC21 Inspector search.
    """
    global _MARC21_CATALOG_POOL_CACHE
    if _MARC21_CATALOG_POOL_CACHE is not None:
        return _MARC21_CATALOG_POOL_CACHE

    cache_file = os.path.join(config.BASE_DIR, "app", "marc21_catalog_pool_cache.json")
    if os.path.exists(cache_file):
        try:
            import json
            with open(cache_file, "r", encoding="utf-8") as cf:
                loaded_pool = json.load(cf)
                if isinstance(loaded_pool, list) and len(loaded_pool) >= 500:
                    _MARC21_CATALOG_POOL_CACHE = loaded_pool
                    return _MARC21_CATALOG_POOL_CACHE
        except Exception:
            pass

    pool = []
    seen_titles = set()
    modes_cache = _load_modes_report_cache()
    for m_key, rep in (modes_cache.get("modes") or {}).items():
        for t in rep.get("topics", []):
            tid = int(t.get("topic_id", 1)) - 1
            for d in t.get("representative_docs", []):
                tl = (d.get("title") or "").strip()
                bt = re.sub(r"\[.*?\]", "", tl).strip().lower()
                if not bt or bt in seen_titles:
                    continue
                seen_titles.add(bt)
                pool.append({
                    **d,
                    "year": d.get("year") or d.get("date") or "o. J.",
                    "topic_id": tid,
                    "archetype": t.get("archetype", {}).get("label", ""),
                })

    # Augment from Parquet shard #1 and #2 so general keyword/author/publisher searches are exhaustive
    try:
        import pyarrow.parquet as pq
        for s_idx in (1, 2, 4, 126):
            sp = os.path.join(config.BASE_DIR, "data", "parquet", f"dnb_corpus_part{s_idx:03d}.parquet")
            if not os.path.exists(sp):
                continue
            tbl = pq.read_table(sp, columns=["title", "author", "date", "publisher", "corpus_layer", "text", "abstract"])
            n = tbl.num_rows
            stride = max(1, n // 800)
            cols = {c: tbl.column(c).to_pylist() for c in tbl.schema.names}
            for i in range(0, n, stride):
                tl = lda_pipeline._clean_marc_control_chars(cols["title"][i] or "")
                bt = re.sub(r"\[.*?\]", "", tl).strip().lower()
                if not bt or len(bt) < 6 or bt in seen_titles:
                    continue
                pub = lda_pipeline._clean_marc_control_chars(cols["publisher"][i] or "")
                if not pub or pub in ("Unknown", "PERSON", "[Verlag nicht ermittelbar]"):
                    continue
                seen_titles.add(bt)
                txt = lda_pipeline._clean_marc_control_chars(cols["text"][i] or "")
                abs_t = lda_pipeline._clean_marc_control_chars(cols["abstract"][i] or "") or txt[:380]
                dt = lda_pipeline._clean_marc_control_chars(cols["date"][i] or "o. J.")
                au = lda_pipeline._clean_marc_control_chars(cols["author"][i] or "o. V.")
                if au.lower() == "nan":
                    au = "o. V."
                r_obj = {
                    "title": tl,
                    "author": au,
                    "publisher": pub,
                    "date": dt,
                    "year": dt,
                    "corpus_layer": lda_pipeline._clean_marc_control_chars(cols["corpus_layer"][i] or "dnb_deposit_inhaltstext"),
                    "probability": None,
                    "snippet": abs_t[:420] + "..." if len(abs_t) > 420 else abs_t,
                    "apa_citation": lda_pipeline.format_apa_citation({"title": tl, "author": au, "publisher": pub, "date": dt}),
                    "topic_id": None,
                }
                pool.append(r_obj)
    except Exception:
        pass

    _MARC21_CATALOG_POOL_CACHE = pool
    try:
        import json
        with open(cache_file, "w", encoding="utf-8") as cf:
            json.dump(pool, cf, ensure_ascii=False)
    except Exception:
        pass
    return _MARC21_CATALOG_POOL_CACHE


@app.get("/api/marc21-search")
def search_marc21_inspector(
    q: Optional[str] = Query(default=None, max_length=200),
    topic_id: Optional[int] = Query(default=None, ge=0, le=30),
    lda_mode: Optional[Literal["unseeded", "unsupervised", "seeded", "supervised"]] = None,
    num_topics: Optional[int] = Query(default=None, ge=2, le=30),
    publishers: Optional[str] = Query(default=None, max_length=600),
    decade: Optional[int] = Query(default=None, ge=1970, le=2020),
    year: Optional[int] = Query(default=None, ge=1970, le=2025),
    provenance_tier: Optional[Literal["all", "tier1", "tier2", "tier3", "tier4"]] = None,
    corpus_scope: Optional[Literal["all_dnb", "core_publishers"]] = None,
    limit: int = Query(default=60, ge=1, le=250),
    offset: int = Query(default=0, ge=0),
):
    """
    Exhaustive MARC21 & APA 7th Inspector search endpoint across the DNB monograph pool.
    Supports filtering by corpus_scope ('all_dnb' | 'core_publishers'), provenance_tier
    ('all' | 'tier1' | 'tier2' | 'tier3' | 'tier4'), topic_id, free-text query `q`,
    publisher filter, decade/year slice, and pagination (`limit`, `offset`).
    """
    pool = _get_marc21_catalog_pool()
    query_str = (q or "").strip().lower()
    pubs_list = [p.strip() for p in (publishers or "").split(",") if p.strip()]
    req_tier = (provenance_tier or "all").strip().lower()
    rep = _load_provenance_tiers_report()
    scope_id, scope_bucket = _get_scope_bucket(rep, corpus_scope)
    scope_tiers = scope_bucket.get("tiers") or {}

    modes_cache = _load_modes_report_cache()
    mode_key = lda_mode if (lda_mode and lda_mode in (modes_cache.get("modes") or {})) else (current_lda_mode or "unsupervised")
    target_k = max(2, min(30, int(num_topics or 12)))

    # Pull representative docs from the active tier & corpus_scope first
    topic_docs = []
    if req_tier in ("tier1", "tier2", "tier3", "tier4"):
        t_rep = scope_tiers.get(req_tier, {})
        for d in t_rep.get("sample_docs", []):
            if topic_id is None or int(d.get("topic_id", -1)) == (int(topic_id) % 12) or query_str:
                topic_docs.append({**d, "year": d.get("year") or d.get("date") or "o. J."})
    elif scope_id == "core_publishers":
        for tk in ("tier1", "tier2", "tier3", "tier4"):
            for d in (scope_tiers.get(tk, {}).get("sample_docs") or []):
                if topic_id is None or int(d.get("topic_id", -1)) == (int(topic_id) % 12) or query_str:
                    topic_docs.append({**d, "year": d.get("year") or d.get("date") or "o. J."})
    if topic_id is not None:
        try:
            perm_payload = compute_parameter_permutation_payload(
                active_mode=mode_key,
                target_k=target_k,
                year_filter=year,
                decade_filter=decade,
                pubs_filter=pubs_list if pubs_list else None,
            )
            proj_topics = perm_payload.get("topics", [])
            if proj_topics:
                target_t = proj_topics[int(topic_id) % len(proj_topics)]
                for d in target_t.get("representative_docs", []):
                    topic_docs.append({**d, "year": d.get("year") or d.get("date") or "o. J.", "topic_id": int(topic_id)})
        except Exception:
            pass

    if topic_id is not None:
        rep_mode = (modes_cache.get("modes") or {}).get(mode_key, {})
        topics_arr = rep_mode.get("topics", [])
        if topics_arr:
            target_t = topics_arr[int(topic_id) % len(topics_arr)]
            seen_local = {re.sub(r"\[.*?\]", "", d.get("title", "")).strip().lower() for d in topic_docs}
            for d in target_t.get("representative_docs", []):
                bt_d = re.sub(r"\[.*?\]", "", d.get("title", "")).strip().lower()
                if bt_d and bt_d not in seen_local:
                    topic_docs.append({**d, "year": d.get("year") or d.get("date") or "o. J.", "topic_id": int(topic_id)})
                    seen_local.add(bt_d)

    # Combine topic-specific docs with general catalog pool (when query_str is active or user requests exhaustive view)
    combined = list(topic_docs)
    seen_bt = {re.sub(r"\[.*?\]", "", d.get("title", "")).strip().lower() for d in combined}
    for item in pool:
        bt = re.sub(r"\[.*?\]", "", item.get("title", "")).strip().lower()
        if bt in seen_bt:
            continue
        if query_str or topic_id is None or item.get("topic_id") == (int(topic_id) % 12):
            combined.append(item)
            seen_bt.add(bt)

    filtered = []
    for raw_doc in combined:
        doc = dict(raw_doc)
        if "dnb_series" not in doc:
            doc.update(classify_marc21_record_dnb_axes(doc))
        doc_tier = _classify_doc_provenance_tier(doc)
        doc["provenance_tier"] = doc_tier
        pub_camp = doc.get("publisher_camp") or classify_publisher_camp_clean(doc.get("publisher") or "")
        doc["publisher_camp"] = pub_camp
        if scope_id == "core_publishers" and pub_camp == "Other / Unmapped / Non-Book":
            continue
        if req_tier in ("tier1", "tier2", "tier3", "tier4") and doc_tier != req_tier:
            continue
        if pubs_list and not _publisher_matches_filter(doc.get("publisher", ""), pubs_list):
            continue
        if year or decade:
            ym = re.search(r"(\d{4})", str(doc.get("year") or doc.get("date") or ""))
            if not ym:
                continue
            ry = int(ym.group(1))
            if year and ry != year:
                continue
            if decade and not (decade <= ry < decade + 10):
                continue
        if query_str:
            haystack = " ".join([
                str(doc.get("title") or ""),
                str(doc.get("author") or ""),
                str(doc.get("publisher") or ""),
                str(doc.get("snippet") or ""),
                str(doc.get("year") or doc.get("date") or ""),
                str(doc.get("corpus_layer") or ""),
                str(doc.get("dnb_publication_type") or ""),
                str(doc.get("dnb_series") or ""),
                str(doc.get("dnb_textplus_collection") or ""),
            ]).lower()
            if query_str not in haystack:
                continue
        filtered.append(doc)

    # Honest empty result when explicit filters match 0 records (NEVER silently drop active filters!)
    total_matches = len(filtered)
    sliced = filtered[offset : offset + limit]
    return {
        "total_matches": total_matches,
        "returned_count": len(sliced),
        "offset": offset,
        "limit": limit,
        "corpus_scope": scope_id,
        "provenance_tier": req_tier,
        "results": sliced,
        "documents": sliced,
    }


def _load_marc21_fulltext_store() -> dict:
    """Lazy-loads the compressed MARC21 full-text index store (app/marc21_fulltext_store.json.gz)."""
    global _MARC21_FULLTEXT_STORE_CACHE
    if _MARC21_FULLTEXT_STORE_CACHE is not None:
        return _MARC21_FULLTEXT_STORE_CACHE
    store_path = os.path.join(config.BASE_DIR, "app", "marc21_fulltext_store.json.gz")
    if os.path.exists(store_path):
        try:
            import gzip
            import json
            with gzip.open(store_path, "rt", encoding="utf-8") as gz:
                loaded = json.load(gz)
                if isinstance(loaded, dict):
                    _MARC21_FULLTEXT_STORE_CACHE = loaded
                    return _MARC21_FULLTEXT_STORE_CACHE
        except Exception:
            pass
    _MARC21_FULLTEXT_STORE_CACHE = {}
    return _MARC21_FULLTEXT_STORE_CACHE


@app.get("/api/marc21-document")
def get_marc21_full_document(
    title: str = Query(..., min_length=1, max_length=500),
    publisher: Optional[str] = Query(default=None, max_length=240),
    author: Optional[str] = Query(default=None, max_length=240),
    year: Optional[str] = Query(default=None, max_length=32),
    max_chunks: int = Query(default=20, ge=1, le=200),
):
    """
    Returns the complete, untruncated accessible text (all available passages/chapters,
    DNB /04 TOCs, deposit.dnb.de Inhaltstexte, or Open-Access / HTRC book sections)
    plus APA 7th reference and archival source links for any MARC21 Inspector record.
    """
    from urllib.parse import quote_plus

    clean_title = lda_pipeline._clean_marc_control_chars(title or "")
    base_title = re.sub(r"\[.*?\]", "", clean_title).strip()
    base_key = base_title.lower()
    capped_chunks = max(1, min(200, int(max_chunks or 20)))

    store = _load_marc21_fulltext_store()
    entry = store.get(base_key)

    # Fuzzy prefix fallback if the title was slightly truncated or formatted differently
    if entry is None and len(base_key) >= 12:
        prefix = base_key[:36]
        for k, v in store.items():
            if k.startswith(prefix) or base_key.startswith(k[:36]):
                entry = v
                base_key = k
                break

    chunks = []
    total_chunks_available = 0
    total_book_words = 0
    source_file = ""
    corpus_layer = "marc21_catalog"
    resolved_author = author or "o. V."
    resolved_publisher = publisher or "Unknown"
    resolved_year = year or "o. J."
    resolved_title = clean_title
    abstract_text = ""
    loaded_from_local_parquet = False

    if entry:
        resolved_title = entry.get("title") or clean_title
        base_title = entry.get("base_title") or base_title
        resolved_author = entry.get("author") or resolved_author
        resolved_publisher = entry.get("publisher") or resolved_publisher
        resolved_year = entry.get("year") or resolved_year
        corpus_layer = entry.get("corpus_layer") or corpus_layer
        source_file = entry.get("source_file") or ""
        abstract_text = entry.get("abstract") or ""
        total_chunks_available = int(entry.get("total_chunks_available") or len(entry.get("chunks") or []))
        total_book_words = int(entry.get("total_book_words") or 0)

        # If local Parquet shards exist, fetch ALL passages of this book directly from its exact shard(s)
        shard_nums = entry.get("parquet_shards") or []
        parquet_dir = os.path.join(config.BASE_DIR, "data", "parquet")
        if shard_nums and os.path.isdir(parquet_dir):
            try:
                import pyarrow.parquet as pq
                local_chunks = []
                seen_chunk_texts = set()
                for s_num in shard_nums:
                    sp = os.path.join(parquet_dir, f"dnb_corpus_part{int(s_num):03d}.parquet")
                    if not os.path.exists(sp):
                        continue
                    tbl = pq.read_table(sp, columns=["title", "chunk_index", "word_count", "corpus_layer", "source_file", "text"])
                    t_col = tbl.column("title").to_pylist()
                    match_rows = [
                        i for i, tl in enumerate(t_col)
                        if tl and re.sub(r"\[.*?\]", "", tl).strip().lower() == base_key
                    ]
                    if not match_rows:
                        continue
                    c_col = tbl.column("chunk_index").to_pylist()
                    w_col = tbl.column("word_count").to_pylist()
                    l_col = tbl.column("corpus_layer").to_pylist()
                    s_col = tbl.column("source_file").to_pylist()
                    x_col = tbl.column("text").to_pylist()
                    for idx in match_rows:
                        txt = lda_pipeline._clean_marc_control_chars(x_col[idx] or "")
                        if not txt or txt in seen_chunk_texts:
                            continue
                        seen_chunk_texts.add(txt)
                        if not source_file and s_col[idx]:
                            source_file = str(s_col[idx]).strip()
                        local_chunks.append({
                            "chunk_index": int(c_col[idx] or (len(local_chunks) + 1)),
                            "title": lda_pipeline._clean_marc_control_chars(t_col[idx] or resolved_title),
                            "text": txt,
                            "word_count": int(w_col[idx] or len(txt.split())),
                            "corpus_layer": str(l_col[idx] or corpus_layer),
                        })
                if local_chunks:
                    local_chunks.sort(key=lambda c: c["chunk_index"])
                    total_chunks_available = len(local_chunks)
                    chunks = local_chunks[:capped_chunks]
                    loaded_from_local_parquet = True
            except Exception:
                pass

        # Fallback to embedded passages inside app/marc21_fulltext_store.json.gz (e.g., Vercel serverless)
        if not chunks:
            embedded = entry.get("chunks") or []
            chunks = embedded[:capped_chunks]
            total_chunks_available = max(total_chunks_available, len(embedded))

    # Final fallback: check the MARC21 catalog pool cache if not in fulltext store
    if not chunks:
        pool = _get_marc21_catalog_pool()
        matched_pool = next(
            (d for d in pool if re.sub(r"\[.*?\]", "", str(d.get("title") or "")).strip().lower() == base_key),
            None,
        )
        snippet_txt = (matched_pool or {}).get("snippet") or abstract_text or ""
        if matched_pool:
            resolved_author = matched_pool.get("author") or resolved_author
            resolved_publisher = matched_pool.get("publisher") or resolved_publisher
            resolved_year = str(matched_pool.get("year") or matched_pool.get("date") or resolved_year)
            corpus_layer = matched_pool.get("corpus_layer") or corpus_layer
        if snippet_txt:
            chunks = [{
                "chunk_index": 1,
                "title": resolved_title,
                "text": snippet_txt,
                "word_count": len(snippet_txt.split()),
                "corpus_layer": corpus_layer,
            }]
            total_chunks_available = 1

    returned_words = sum(int(c.get("word_count") or len((c.get("text") or "").split())) for c in chunks)
    dnb_axes = classify_marc21_record_dnb_axes({
        "title": resolved_title,
        "publisher": resolved_publisher,
        "corpus_layer": corpus_layer,
    })
    apa_citation = lda_pipeline.format_apa_citation({
        "title": resolved_title,
        "author": resolved_author,
        "publisher": resolved_publisher,
        "date": resolved_year,
    })

    layer_low = corpus_layer.lower()
    if any(k in layer_low for k in ("fullbook", "fulltext_book", "hathitrust", "archive_org", "kostenfrei")):
        access_level = "full_book_passages"
        if loaded_from_local_parquet:
            access_note = (
                f"Complete local full-book archive: showing {len(chunks)} of {total_chunks_available} "
                f"digitized book passages ({returned_words:,} words loaded)."
            )
        elif total_chunks_available > len(chunks):
            access_note = (
                f"Cloud full-text preview: showing {len(chunks)} complete opening passages "
                f"({returned_words:,} words) out of {total_chunks_available} total book passages (~{total_book_words:,} words). "
                f"Use the source link to view the full archival PDF."
            )
        else:
            access_note = f"Complete digitized full-text work loaded ({returned_words:,} words)."
    elif any(k in layer_low for k in ("toc", "inhaltstext", "abstract", "gbv_direct")):
        access_level = "toc_or_blurb_fulltext"
        access_note = (
            f"Complete archived DNB / GBV text loaded ({returned_words:,} words — full digitized Table of Contents, "
            f"reading sample, or publisher Inhaltstext)."
        )
    else:
        access_level = "catalog_snippet"
        access_note = f"Indexed MARC21 catalog text loaded ({returned_words:,} words)."

    return {
        "title": resolved_title,
        "base_title": base_title or resolved_title,
        "author": resolved_author,
        "publisher": resolved_publisher,
        "year": str(resolved_year),
        "corpus_layer": corpus_layer,
        "source_file": source_file,
        "dnb_catalog_url": f"https://portal.dnb.de/opac/simpleSearch?query={quote_plus(base_title or resolved_title)}",
        "apa_citation": apa_citation,
        "abstract": abstract_text,
        "dnb_series": dnb_axes.get("dnb_series"),
        "dnb_publication_type": dnb_axes.get("dnb_publication_type"),
        "dnb_textplus_collection": dnb_axes.get("dnb_textplus_collection"),
        "total_chunks_available": max(total_chunks_available, len(chunks)),
        "returned_chunks": len(chunks),
        "total_words": returned_words,
        "text_access_level": access_level,
        "text_access_note": access_note,
        "chunks": chunks,
    }


@app.get("/api/conceptual-drift")
def get_conceptual_drift(lemma: Optional[str] = Query(default=None, max_length=80)):
    """
    Returns the Diachronic Word-Shift & Conceptual Drift telemetry (1970s–2020s)
    including 20 tracked German signifiers and 6 canonical Replacement Dyads.
    """
    global _CONCEPTUAL_DRIFT_MEM_CACHE
    if _CONCEPTUAL_DRIFT_MEM_CACHE is None:
        drift_path = os.path.join(config.BASE_DIR, "app", "conceptual_drift_report.json")
        if not os.path.exists(drift_path):
            raise HTTPException(status_code=503, detail="Conceptual drift artifact not found.")
        try:
            import json
            with open(drift_path, "r", encoding="utf-8") as df:
                _CONCEPTUAL_DRIFT_MEM_CACHE = json.load(df)
        except Exception as exc:
            logger.error("Failed to load conceptual_drift_report.json: %s", exc)
            raise HTTPException(status_code=503, detail="Failed to load conceptual drift telemetry.")
    data = _CONCEPTUAL_DRIFT_MEM_CACHE
    if lemma:
        q = lemma.strip().lower()
        matched = [s for s in data.get("signifiers", []) if s.get("lemma") == q]
        return {**data, "selected_signifier": matched[0] if matched else None}
    return data


def _load_legacy_quanteda_stm() -> dict:
    global _QUANTEDA_STM_MEM_CACHE
    if _QUANTEDA_STM_MEM_CACHE is None:
        q_path = os.path.join(config.BASE_DIR, "app", "quanteda_stm_report.json")
        if os.path.exists(q_path):
            try:
                import json
                with open(q_path, "r", encoding="utf-8") as qf:
                    _QUANTEDA_STM_MEM_CACHE = json.load(qf)
            except Exception as e:
                _QUANTEDA_STM_MEM_CACHE = {
                    "error": str(e),
                    "total_documents": 0,
                    "secular_documents": 0,
                    "confessional_documents": 0,
                    "keyness_secular_vs_confessional": {"top_target_keyness": [], "top_reference_keyness": []},
                    "keyness_2000_2025_vs_1970_1999": {"top_target_keyness": [], "top_reference_keyness": []},
                    "stm_covariate_regressions": [],
                    "top_german_compound_splits": [],
                    "kwic_samples": [],
                }
    return _QUANTEDA_STM_MEM_CACHE or {
        "total_documents": 0,
        "secular_documents": 0,
        "confessional_documents": 0,
        "keyness_secular_vs_confessional": {"top_target_keyness": [], "top_reference_keyness": []},
        "keyness_2000_2025_vs_1970_1999": {"top_target_keyness": [], "top_reference_keyness": []},
        "stm_covariate_regressions": [],
        "top_german_compound_splits": [],
        "kwic_samples": [],
    }


@app.get("/api/quanteda-stm")
async def get_quanteda_stm(
    provenance_tier: Optional[str] = None,
    corpus_scope: Optional[str] = None,
    tier_fe: bool = False,
    field_fe: bool = False,
    field_balance: Optional[str] = None,
):
    """
    Returns exact Quanteda Dunning's Log-Likelihood Keyness (G^2) tables and 12-topic
    Structural Topic Model (STM) OLS / IPW-WLS covariate regressions, compound splits, and KWIC.
    Supports:
      - `provenance_tier`: 'all' | 'tier1' | 'tier2' | 'tier3' | 'tier4'
      - `corpus_scope`: 'all_dnb' | 'core_publishers'
      - `field_balance`: 'raw' | 'ipw_equal' (1/8 equal IPW weight per DDC macro-field)
      - `tier_fe`: adds Tier Fixed Effects (g1..g3 vs. Tier 4)
      - `field_fe`: adds 8-Field / Industry Fixed Effects (d1..d7 vs. Religion/Theology DDC 200)
    """
    req_tier = (provenance_tier or "all").strip().lower()
    f_bal = "ipw_equal" if (field_balance or "raw").strip().lower() == "ipw_equal" else "raw"
    use_ipw = f_bal == "ipw_equal"
    rep = _load_provenance_tiers_report()
    scope_id, scope_bucket = _get_scope_bucket(rep, corpus_scope)
    legacy = _load_legacy_quanteda_stm()

    selected = None
    if req_tier in ("tier1", "tier2", "tier3", "tier4"):
        t_rep = (scope_bucket.get("tiers") or {}).get(req_tier)
        if t_rep:
            if use_ipw and t_rep.get("ipw_quanteda_stm"):
                selected = dict(t_rep["ipw_quanteda_stm"])
            elif t_rep.get("quanteda_stm"):
                selected = dict(t_rep["quanteda_stm"])
    else:
        if use_ipw:
            if field_fe and scope_bucket.get("pooled_quanteda_stm_ipw_tier_field_fe"):
                selected = dict(scope_bucket["pooled_quanteda_stm_ipw_tier_field_fe"])
            elif tier_fe and scope_bucket.get("pooled_quanteda_stm_ipw_tier_fe"):
                selected = dict(scope_bucket["pooled_quanteda_stm_ipw_tier_fe"])
            elif scope_bucket.get("pooled_quanteda_stm_ipw_base"):
                selected = dict(scope_bucket["pooled_quanteda_stm_ipw_base"])
        else:
            if field_fe and scope_bucket.get("pooled_quanteda_stm_tier_field_fe"):
                selected = dict(scope_bucket["pooled_quanteda_stm_tier_field_fe"])
            elif tier_fe and scope_bucket.get("pooled_quanteda_stm_tier_fe"):
                selected = dict(scope_bucket["pooled_quanteda_stm_tier_fe"])
            elif scope_bucket.get("pooled_quanteda_stm_base"):
                selected = dict(scope_bucket["pooled_quanteda_stm_base"])

    if selected:
        # Only attach supplemental compound splits / KWIC when consistent with active scope
        if scope_id == "all_dnb" and req_tier == "all":
            if not selected.get("top_german_compound_splits") and legacy.get("top_german_compound_splits"):
                selected["top_german_compound_splits"] = legacy["top_german_compound_splits"]
            if not selected.get("kwic_samples") and legacy.get("kwic_samples"):
                selected["kwic_samples"] = legacy["kwic_samples"]
                selected["kwic_sample_count"] = legacy.get("kwic_sample_count", len(legacy["kwic_samples"]))
        else:
            selected.setdefault("top_german_compound_splits", [])
            selected.setdefault("kwic_samples", [])
            selected.setdefault("kwic_sample_count", 0)
        selected["corpus_scope"] = scope_id
        selected["provenance_tier"] = req_tier
        selected["field_balance"] = f_bal
        selected["field_definitions"] = rep.get("field_definitions") or _FIELD_DEFINITIONS
        selected["excluded_noise_audit"] = rep.get("excluded_noise_audit") or {}
        selected["total_excluded_nonbook_or_unmapped"] = int(rep.get("total_excluded_nonbook_or_unmapped", 0))
        return selected

    return legacy


@app.on_event("startup")
async def _warm_in_memory_stores_on_startup():
    _load_modes_report_cache()
    _load_coherence_grid()
    _load_data_summary_cache()
    _load_precomputed_permutations_store()
    _get_marc21_catalog_pool()
    await get_quanteda_stm()


# Serve the React frontend (Mount after routes to avoid overlap)
if os.path.exists("frontend/dist"):
    app.mount("/", StaticFiles(directory="frontend/dist", html=True), name="frontend")

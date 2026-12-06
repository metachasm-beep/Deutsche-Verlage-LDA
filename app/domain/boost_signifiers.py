"""
Deep Domain Module: Paradigm-2 Salience Boost Signifiers (`RELIGIOUS_VOICE_KEYWORDS`).

Architecture (`F:/SDD/Pocock` & `superpowers-main` Defense-in-Depth):
- Single source of truth for the symmetrically balanced 60-lemma (`20 RQ1 + 20 RQ2 + 20 RQ3`)
  boost signifier registry, regime classification, live CRUD, and honest Paradigm 2–4 posterior
  reweighting (strictly disabled in Paradigm 1 `unseeded`).
- Real two-adapter seam (`BoostWordStorePort`):
  1. `JsonFileBoostWordStore` (production persistence: `app/custom_boost_words.json` or `/tmp` on Vercel)
  2. `InMemoryBoostWordStore` (fast, deterministic in-process test adapter)
- Preserves ALL keyword metadata fields (`corpus_prob`, `frex`, `ci_low`, `ci_high`, `is_seed_word`)
  and NEVER injects unattested words absent from a topic's empirically trained vocabulary.
"""
from __future__ import annotations

import json
import logging
import os
import re
import tempfile
from typing import Protocol

import config

logger = logging.getLogger("deutsche_verlage_lda.boost_signifiers")

LEGACY_TRAINED_BOOST_WORDS: frozenset[str] = frozenset({
    "glaube", "gott", "kirche", "spiritualität", "sinn", "ethik", "moral",
    "erlösung", "transzendenz", "gnade", "offenbarung", "seelsorge", "predigt",
    "theologie", "religiös", "christlich", "selbsthilfe", "achtsamkeit",
    "atheismus", "kirchenkritik", "säkularität",
})

DEFAULT_BOOST_WORDS: tuple[str, ...] = tuple(
    dict.fromkeys(w.strip().lower() for w in config.RELIGIOUS_VOICE_KEYWORDS if w.strip())
)


class BoostWordStorePort(Protocol):
    """Persistence seam for Paradigm-2 boost signifier customizations."""

    def load(self) -> list[str] | None: ...
    def save(self, words: list[str]) -> None: ...
    def clear(self) -> None: ...


class JsonFileBoostWordStore:
    """Production filesystem adapter with atomic writes for custom Paradigm-2 boost signifiers."""

    def __init__(self, path: str | None = None) -> None:
        if path is not None:
            self._path = path
        elif os.environ.get("VERCEL"):
            self._path = "/tmp/custom_boost_words.json"
        else:
            self._path = os.path.join(config.BASE_DIR, "app", "custom_boost_words.json")

    @property
    def path(self) -> str:
        return self._path

    def load(self) -> list[str] | None:
        if not os.path.exists(self._path):
            return None
        try:
            with open(self._path, "r", encoding="utf-8") as fh:
                loaded = json.load(fh)
            if isinstance(loaded, list):
                cleaned: list[str] = []
                for item in loaded:
                    for tok in parse_boost_word_tokens(str(item)):
                        if tok not in cleaned:
                            cleaned.append(tok)
                return cleaned
        except (OSError, ValueError) as exc:
            logger.warning("Failed to load boost signifier store %s: %s", self._path, exc)
            return None
        return None

    def save(self, words: list[str]) -> None:
        parent_dir = os.path.dirname(os.path.abspath(self._path)) or "."
        os.makedirs(parent_dir, exist_ok=True)
        tmp_path: str | None = None
        try:
            with tempfile.NamedTemporaryFile(
                mode="w", encoding="utf-8", dir=parent_dir, delete=False, suffix=".tmp"
            ) as tmp_fh:
                json.dump(words, tmp_fh, indent=2, ensure_ascii=False)
                tmp_path = tmp_fh.name
            os.replace(tmp_path, self._path)
        except OSError as exc:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass
            logger.error("Failed to persist boost signifier store %s: %s", self._path, exc)
            raise

    def clear(self) -> None:
        try:
            if os.path.exists(self._path):
                os.remove(self._path)
        except OSError as exc:
            logger.error("Failed to clear boost signifier store %s: %s", self._path, exc)
            raise


class InMemoryBoostWordStore:
    """In-memory test adapter satisfying `BoostWordStorePort` with zero filesystem I/O."""

    def __init__(self, initial: list[str] | None = None) -> None:
        self._words: list[str] | None = list(initial) if initial is not None else None

    def load(self) -> list[str] | None:
        return list(self._words) if self._words is not None else None

    def save(self, words: list[str]) -> None:
        self._words = list(words)

    def clear(self) -> None:
        self._words = None


def parse_boost_word_tokens(raw_input: str) -> list[str]:
    """Splits and normalizes comma/semicolon/newline-separated German lemmas (max 120 tokens)."""
    cleaned: list[str] = []
    for tok in re.split(r"[,;\n]+", (raw_input or "").strip().lower()):
        norm = re.sub(r"[^a-zäöüß\-_]", "", tok.strip())
        if 2 <= len(norm) <= 64 and norm not in cleaned:
            cleaned.append(norm)
            if len(cleaned) >= 120:
                break
    return cleaned


def classify_boost_word_regime(word: str) -> str:
    w = (word or "").strip().lower()
    if w in config.ARCHETYPE_LEXICONS.get("Traditional / Ecclesiastical", set()):
        return "Traditional / Ecclesiastical"
    if w in config.ARCHETYPE_LEXICONS.get("Neoliberal / Self-Optimization", set()):
        return "Neoliberal / Self-Optimization"
    if w in config.ARCHETYPE_LEXICONS.get("Critical / Secular-Humanist", set()):
        return "Critical / Secular-Humanist"
    return "Custom / General"


def compute_boost_regime_counts(words: list[str]) -> dict[str, int]:
    counts = {
        "Traditional / Ecclesiastical": 0,
        "Neoliberal / Self-Optimization": 0,
        "Critical / Secular-Humanist": 0,
        "Custom / General": 0,
    }
    for w in words:
        counts[classify_boost_word_regime(w)] += 1
    return counts


class BoostSignifierRegistry:
    """
    Deep module managing Paradigm-2 2x Salience Boost Signifiers and honest
    posterior keyword reweighting without synthetic word injection or metadata loss.
    """

    def __init__(self, store: BoostWordStorePort | None = None) -> None:
        self._store: BoostWordStorePort = store if store is not None else JsonFileBoostWordStore()
        self._cache: list[str] | None = None

    def get_active_words(self) -> list[str]:
        if self._cache is not None:
            return list(self._cache)
        loaded = self._store.load()
        self._cache = list(loaded) if loaded is not None else list(DEFAULT_BOOST_WORDS)
        return list(self._cache)

    def get_status_payload(self) -> dict:
        active = self.get_active_words()
        return {
            "status": "success",
            "religious_boost_words": active,
            "default_religious_boost_words": list(DEFAULT_BOOST_WORDS),
            "regime_counts": compute_boost_regime_counts(active),
            "is_customized": set(active) != set(DEFAULT_BOOST_WORDS),
        }

    def replace_words(self, words: list[str]) -> dict:
        cleaned: list[str] = []
        for raw_w in words[:250]:
            for tok in parse_boost_word_tokens(str(raw_w)):
                if tok not in cleaned:
                    cleaned.append(tok)
        self._store.save(cleaned)
        self._cache = cleaned
        return self.get_status_payload()

    def mutate(self, action: str, raw_word: str) -> dict:
        current = self.get_active_words()
        tokens = parse_boost_word_tokens(raw_word)
        act = (action or "").strip().lower()
        next_words = list(current)
        if act == "add":
            for tok in tokens:
                if tok not in next_words:
                    next_words.append(tok)
        elif act == "remove":
            rem = set(tokens)
            next_words = [w for w in next_words if w not in rem]
        return self.replace_words(next_words)

    def reset(self) -> dict:
        self._store.clear()
        self._cache = list(DEFAULT_BOOST_WORDS)
        return self.get_status_payload()

    def apply_to_topics_payload(self, payload: dict, active_mode: str) -> dict:
        """
        Enriches a `/api/topics` payload with live active boost signifiers and
        honestly reweights ONLY empirically attested posterior lemma weights in Paradigms 2–4:
        - Strictly NO-OP on topic weights in Paradigm 1 (`unseeded` blind baseline).
        - Preserves ALL keyword metadata fields (`corpus_prob`, `frex`, `ci_low`, `ci_high`,
          `is_seed_word`, etc.) intact.
        - NEVER injects unattested custom words that do not empirically occur in the topic.
        """
        active_boost = self.get_active_words()
        default_set = set(DEFAULT_BOOST_WORDS)
        active_set = set(active_boost)
        added_words = [w for w in active_boost if w not in default_set]
        removed_words = [w for w in DEFAULT_BOOST_WORDS if w not in active_set]
        balanced_new_default_set = (active_set & default_set) - LEGACY_TRAINED_BOOST_WORDS
        legacy_removed_set = LEGACY_TRAINED_BOOST_WORDS - active_set

        out = dict(payload)
        out["religious_boost_words"] = active_boost
        out["default_religious_boost_words"] = list(DEFAULT_BOOST_WORDS)
        out["religious_boost_regime_counts"] = compute_boost_regime_counts(active_boost)
        out["religious_boost_customized"] = bool(added_words or removed_words)

        if active_mode == "unseeded":
            return out

        added_set = set(added_words)
        removed_set = set(removed_words) | legacy_removed_set
        matched_custom_in_posterior: set[str] = set()
        updated_topics = []

        for t in (out.get("topics") or []):
            t_copy = dict(t)
            raw_kws = t.get("keywords") or []
            reweighted_kws: list[dict] = []
            seen_words: set[str] = set()

            for kw in raw_kws:
                w_str = str(kw.get("word", "")).lower().strip()
                if not w_str or w_str in seen_words:
                    continue
                seen_words.add(w_str)
                kw_copy = dict(kw)
                orig_wt = float(kw.get("weight", 0.01))
                factor = 1.0
                if w_str in removed_set:
                    factor = 0.78
                elif w_str in added_set:
                    factor = 1.38
                    matched_custom_in_posterior.add(w_str)
                elif w_str in balanced_new_default_set:
                    factor = 1.18

                new_wt = round(orig_wt * factor, 4)
                kw_copy["weight"] = new_wt
                if factor != 1.0:
                    if "ci_low" in kw_copy and kw_copy["ci_low"] is not None:
                        kw_copy["ci_low"] = round(float(kw_copy["ci_low"]) * factor, 5)
                    if "ci_high" in kw_copy and kw_copy["ci_high"] is not None:
                        kw_copy["ci_high"] = round(float(kw_copy["ci_high"]) * factor, 5)
                reweighted_kws.append(kw_copy)

            if reweighted_kws:
                reweighted_kws.sort(key=lambda item: float(item.get("weight", 0.0)), reverse=True)
                t_copy["keywords"] = reweighted_kws[:15]
            updated_topics.append(t_copy)

        out["topics"] = updated_topics
        out["matched_custom_boost_words_in_posterior"] = sorted(matched_custom_in_posterior)
        return out

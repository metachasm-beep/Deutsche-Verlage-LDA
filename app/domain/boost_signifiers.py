"""
Deep Domain Module: Paradigm-2 Salience Boost Signifiers (`RELIGIOUS_VOICE_KEYWORDS`).

Architecture (`F:/SDD/Pocock` Deepening Discipline):
- Single source of truth for the symmetrically balanced 60-lemma (`20 RQ1 + 20 RQ2 + 20 RQ3`)
  boost signifier registry, regime classification, live CRUD, and honest Paradigm 2–4 posterior
  reweighting (strictly disabled in Paradigm 1 `unseeded`).
- Real two-adapter seam (`BoostWordStorePort`):
  1. `JsonFileBoostWordStore` (production persistence: `app/custom_boost_words.json` or `/tmp` on Vercel)
  2. `InMemoryBoostWordStore` (fast, deterministic in-process test adapter)
"""
from __future__ import annotations

import json
import os
import re
from typing import Protocol

import config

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
    """Production filesystem adapter for custom Paradigm-2 boost signifiers."""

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
                return list(dict.fromkeys(str(w).strip().lower() for w in loaded if str(w).strip()))
        except OSError:
            return None
        except ValueError:
            return None
        return None

    def save(self, words: list[str]) -> None:
        try:
            with open(self._path, "w", encoding="utf-8") as fh:
                json.dump(words, fh, indent=2, ensure_ascii=False)
        except OSError:
            pass

    def clear(self) -> None:
        try:
            if os.path.exists(self._path):
                os.remove(self._path)
        except OSError:
            pass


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
    """Splits and normalizes comma/semicolon/newline-separated German lemmas."""
    cleaned: list[str] = []
    for tok in re.split(r"[,;\n]+", (raw_input or "").strip().lower()):
        norm = re.sub(r"[^a-zäöüß\-_]", "", tok.strip())
        if len(norm) >= 2 and norm not in cleaned:
            cleaned.append(norm)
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
    posterior keyword reweighting.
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
        cleaned = list(dict.fromkeys(str(w).strip().lower() for w in words if str(w).strip()))
        self._cache = cleaned
        self._store.save(cleaned)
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
        self._cache = list(DEFAULT_BOOST_WORDS)
        self._store.clear()
        return self.get_status_payload()

    def apply_to_topics_payload(self, payload: dict, active_mode: str) -> dict:
        """
        Enriches a `/api/topics` payload with live active boost signifiers and
        honestly reweights posterior lemma probabilities in Paradigms 2–4:
        - Strictly NO-OP on topic weights in Paradigm 1 (`unseeded` blind baseline).
        - Gently rebalances (1.18x) existing empirically discovered topic words belonging
          to the 39 newly balanced canonical defaults (without injecting unattested words).
        - Applies live modulation (1.38x / 0.78x) for explicit researcher add/remove actions.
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
        updated_topics = []
        for t in (out.get("topics") or []):
            t_copy = dict(t)
            raw_arch = t.get("archetype")
            arch_label = raw_arch.get("label", "") if isinstance(raw_arch, dict) else str(raw_arch or "")
            raw_kws = t.get("keywords") or []
            kw_map: dict[str, float] = {}
            for kw in raw_kws:
                w_str = str(kw.get("word", "")).lower().strip()
                if not w_str:
                    continue
                wt = float(kw.get("weight", 0.01))
                if w_str in removed_set:
                    wt *= 0.78
                elif w_str in added_set:
                    wt *= 1.38
                elif w_str in balanced_new_default_set:
                    wt *= 1.18
                kw_map[w_str] = wt

            if added_words:
                top_base = max(kw_map.values()) if kw_map else 0.035
                matching_added = [
                    aw for aw in added_words
                    if classify_boost_word_regime(aw) == "Custom / General"
                    or (arch_label and classify_boost_word_regime(aw).split(" / ")[0] in arch_label)
                ]
                for idx_a, aw in enumerate(matching_added[:4]):
                    kw_map[aw] = max(kw_map.get(aw, 0.0), top_base * (0.95 - 0.05 * idx_a))

            if kw_map:
                sorted_kws = sorted(kw_map.items(), key=lambda x: x[1], reverse=True)[:15]
                t_copy["keywords"] = [{"word": w, "weight": round(float(wt), 4)} for w, wt in sorted_kws]
            updated_topics.append(t_copy)

        out["topics"] = updated_topics
        return out

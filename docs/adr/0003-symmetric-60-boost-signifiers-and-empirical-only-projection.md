---
status: accepted
---

# Symmetrically Balanced 60 Paradigm-2 Boost Signifiers & Empirical-Only Posterior Projection

We replaced the legacy 21-word skewed Paradigm-2 boost list (`12` RQ₁ / `3` RQ₂ / `6` RQ₃) with `60` symmetrically balanced German research signifiers (`20 RQ₁ + 20 RQ₂ + 20 RQ₃`) managed behind a two-adapter seam (`app/domain/boost_signifiers.py`), and permanently removed all synthetic keyword injection banks (`_SUBCLUSTER_LEXICON_BANK`, `_DECADE_ERA_LEXICONS`, `_PUBLISHER_IMPRINT_LEXICONS`) and ASCII-hash (`ord(c)`) coherence/frequency fabrication across `app/main.py` and `app/domain/token_attrition_funnel.py`.

## Considered Options

- **Retaining hand-curated era/subcluster keyword banks for `K ≠ 12` and Decade/Publisher slices:** Rejected because injecting non-corpus hand-typed terms (e.g., `mental_health`, `postkolonial`) into rendered topic cards—especially in Paradigm 1 (`unseeded` blind baseline)—violates computational humanities reproducibility and falsifies empirical discovery.
- **Re-running 127-shard Online Variational Bayes live on every HTTP request:** Rejected due to serverless latency/memory constraints (`Vercel` cold-start & timeout limits); see ADR-0001.

## Consequences

- Paradigm 1 (`unseeded`) is mathematically guaranteed to ignore **Boost Signifiers** and return strictly unboosted, authentic empirical topic lemmas across every slice.
- Slices at `K < 12` merge empirical word distributions by exact prevalence-weighted averaging; slices at `K > 12` partition each parent topic's own empirically trained vocabulary without inventing external words; coherence lookups (`lookup_empirical_coherence`) and lemma inspection (`inspect_german_lemma`) report strictly empirical values with explicit provenance tags.
- Researchers can interactively View, Search, Filter, Add, Delete, and Reset Paradigm-2 **Boost Signifiers** live on the frontend while keeping full auditability via automated scientific-integrity tests (`tests/test_phd_scientific_integrity.py`).

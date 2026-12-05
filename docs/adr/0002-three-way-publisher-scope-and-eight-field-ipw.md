---
status: accepted
---

# Three-Way Institutional Publisher Scope & Equal 8-Field DDC IPW Balancing

We replaced naive two-way (`Confessional` vs. `Everything Else = Secular`) pooled national-library regressions with a three-way institutional publisher classifier (`Core Verified Book Publishers` `1,426,549` passages vs. `9,185,530` audited excluded POD/GRIN/Audio/unmapped rows) paired with a canonical eight-field DDC macro-discipline classifier, clipped Inverse Probability Weighting ($w_f = \text{clip}(0.125 / p_f, 0.20, 5.0)$), and 13-covariate Tier ($\gamma_1\text{–}\gamma_3$) + 8-Field ($\delta_1\text{–}\delta_7$) Fixed Effects STM regressions pre-audited across all 127 Parquet shards (`app/provenance_tiers_report.json`).

## Considered Options

- **Downsampling all tiers to the smallest field count:** Rejected because discarding millions of legitimate DNB records destroys statistical power in smaller decades and throws away rare scholarly monographs.
- **Unweighted 2-way All-DNB pooling:** Rejected because `9.19M` self-published (BoD, epubli, tredition), student-essay (GRIN), audio-label (EUROPA/Sony Music), and unmapped thesis rows silently flooded the Secular bucket (`98.5%` Secular in Tier 4), while `9×` over-representation of DDC 200 Religion in Tier 1 created an artificial `5.2 pp` raw gap between Tier 1 and Tier 4.

## Consequences

- Every dissertation finding can now be verified along a transparent 4-stage robustness ladder (`Base OLS` → `+ Tier FE` → `+ Tier & 8-Field FE` → `IPW 1/8 WLS + Tier & 8-Field FE`) strictly inside `Core Verified Book Publishers`.
- Tier 1 and Tier 4 converge at `cos = 0.958, Spearman ρ = 0.888 (p = 0.00011)` once all 8 industries are leveled via IPW (`Traditional` regime share aligns within `0.2 pp`: `29.1%` vs. `29.3%`).
- Future corpus harvests (`scripts/dnb_harvester.py --balanced-ddc-quotas` and `scripts/gbv_harvester.py`) enforce balanced `8 Fields × 6 Decades` quotas and stamp explicit `ddc_field` tags at ingestion time.

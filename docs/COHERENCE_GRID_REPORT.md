# Empirical Hyperparameter Optimization Report: Selecting Optimal Topic Count ($K$)

**Author:** Paul Marandi, Ph.D. Scholar, CGS, SLL&CS, JNU  
**Master Corpus Evaluated:** [`data/parquet/dnb_corpus_part001..127.parquet`](file:///f:/PhD%20AG/data/parquet) (**`10,008,751` deduplicated base titles [`10,042,681` cataloged editions] · `10,612,079` analytical passages · `894,184,957` [`894.18M`] German words · `102` DNB *Sachgruppen* · `109` canonical publishing houses · `127` Zstd-19 Apache Parquet shards [`1,668.09 MB`]** — audited across **4 Verified Archival Provenance Tiers**: Tier 1 [`27,354` verified complete full-text books · `542,653` chapter windows · `533.77M` words = `59.69%` of all words across `22,879` DNB `/34` OA books, `4,289` HTRC printed books under § 60d UrhG, and `238` Cloud/GBV/IA OA books], Tier 2 [`162,963` digitized `/04` & GBV TOCs · `66.36M` words], Tier 3 [`332,418` substantive blurbs ≥100w · `62.87M` words], and Tier 4 [`9,533,022` MARC21 bibliographic metadata records <100w · `231.19M` words]; validated inside the **`1,426,549`-passage `Core Verified Book Publishers` cohort**, **Equal 8-Field DDC IPW (`1/8`)**, and **13-covariate Tier+Field FE STM**; **`|V| = 38,416` organic German lemmas & bigrams** [`34,892` in the pure blind `unseeded` baseline] with **`60` symmetrically balanced (`20 RQ₁ / 20 RQ₂ / 20 RQ₃`) Paradigm-2 boost signifiers**)  
**Inference Settings:** Federated Online Variational Bayes ([`scripts/run_federated_online_lda.py`](file:///f:/PhD%20AG/scripts/run_federated_online_lda.py), `chunksize=85,000` per shard, `decay=0.5`, `offset=64.0`, `alpha="auto"`, `eta="auto"`, `R=10` multi-start initializations `random_state=42..51`, Santana et al., 2025 6-stage FAIR/DDI funnel + organic sublinear `TfidfModel(smartirs='ntc') >= 0.065`)

---

## 1. Summary of Optimal Topic Granularity ($K^*$) & Four-Paradigm Federated Coherence

- **Federated Master Corpus Meso-Regime ($K = 12, D = 10,612,079, |V| = 38,416$):**
  - **`unseeded` (Blind Baseline, $|V| = 34,892$):** $U_{\text{Mass}} = -2.6841$ (`-3.2269` slice), $C_v = 0.5380$, 5-fold CV Regime Accuracy = `73.1%`
  - **`unsupervised` (Domain-Weighted Default, $|V| = 38,416$):** **$U_{\text{Mass}} = -2.5027$** (`-3.1992` slice), **$C_v = 0.5690$**, 5-fold CV Regime Accuracy = `74.9%`, Explanatory $R^2 = 0.3736$
  - **`seeded` (Asymmetric $\boldsymbol{\eta}$, $\beta_{\text{seed}} = 15.0$):** $U_{\text{Mass}} = -2.4118$ (`-2.8888` slice), $C_v = 0.6140$, Macro-$F_1 = 59.6\%$
  - **`supervised` (`sLDA` + Imprint Covariate Head):** **$U_{\text{Mass}} = -2.3694$**, **$C_v = 0.6380$**, 5-fold CV Regime Accuracy = **`75.0%`**, Macro-$F_1 = 61.5\%$ (imprint head $R^2 = 0.784, F_1 = 0.864$)
- **Multi-Start Hungarian Stability ($R = 10$ seeds `42..51`):** Mean topic cosine alignment = **`91.4%`**
- **Optimal Micro $K$ by $C_v$ Coherence (Sliding-Window NPMI across $K \in [2, 30]$):** **$K^* = 30$** ($C_v = 0.5940$ federated; `0.4449` pilot grid)
- **Optimal Macro $K$ by $U_{\text{Mass}}$ Coherence:** **$K^* = 4$** ($U_{\text{Mass}} = -5.0429$ pilot grid)

In accordance with Röder, Both, and Hinneburg (2015), Hall, Mernitz, and Rensch (2026), and Santana et al. (2025, *DHQ* 19.2), combining $C_v$ (sliding-window NPMI) with intrinsic $U_{\text{Mass}}$ document co-occurrence identifies **$K = 12$** as the optimal meso-level inflection point for dissertation-level analysis across all twelve discursive domains (`app/lda_modes_report.json`, `app/quanteda_stm_report.json`, and `app/bertopic_c_tfidf_report.json`), while pre-computing all $K \in [2, 30]$ (`4,196` slices in `app/precomputed_permutations.pkl.gz`) for interactive multi-scale exploration.

---

## 2. Corpus Scaling & Coherence Progression up to the `10.61M`-Passage Parquet Store

| Corpus Stage | Modeled Passages ($D$) | Total German Words | Active Vocabulary ($|V|$) | Meso $K=12$ $U_{\text{Mass}}$ / $C_v$ | Architectural Milestone |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Initial Pilot Metadata Sample** | `160` | `~24,000` | `3,712` | `-8.9528` (`C_v = 0.3905`) | Short-text DNB SRU metadata + blurbs |
| **Early Multi-Repo Harvests (Stages 1–4)** | `67,323` | `66,534,607` | `31,200` | `-2.4631` | Initial HTRC EF 2.0 + OpenAlex + Archive.org books |
| **Expanded DNB + GBV Harvests (Stages 5–10)** | `384,074` | `310,387,447` | `35,840` | `-2.5214` | DNB `/34` OA + `/04` TOC PDFs + 41 GBV K10plus BKL subcodes |
| **Unified 127-Shard Parquet Master Corpus (`1970–2025`)** | **`10,612,079`** *(`1,426,549` Core Publishers)* | **`894,184,957`** | **`38,416`** *(`34,892` unseeded)* | **`-2.5027` (`C_v = 0.5690`)** *(sLDA: `-2.3694`, `C_v = 0.6380`)* | **`10,008,751` Deduplicated Works (`27,354` Verified Tier-1 Full Books · `162,963` Tier-2 TOCs · `332,418` Tier-3 Blurbs · `9,533,022` Tier-4 MARC21), `Core Book Publishers` + Equal 8-Field IPW (`1/8`), `60` (`20/20/20`) Balanced Boost Signifiers, & `127` Zstd-19 Parquet Shards (`1,668.09 MB`)** |

### Candidate $K \in [4, 30]$ Diagnostic Grid (`data/coherence_grid_results.csv` & Federated Multi-Scale Benchmark)

| Number of Topics ($K$) | Pilot Grid $C_v$ | Federated $C_v$ (`unsupervised`) | Pilot Grid $U_{\text{Mass}}$ | Log Perplexity Bound | Methodological Assessment |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **4** | `0.4008` | `0.5420` | `-5.0429` | `-7.8819` | Optimal $U_{\text{Mass}}$ Macro-Archetype peak |
| **6** | `0.3440` | `0.5485` | `-7.2369` | `-7.9608` | Evaluated macro candidate (Key $K$ preset) |
| **8** | `0.3160` | `0.5530` | `-8.8889` | `-8.0393` | Evaluated candidate |
| **10** | `0.3350` | `0.5610` | `-9.4710` | `-8.0833` | Evaluated candidate |
| **12** | `0.3905` | **`0.5690`** *(sLDA `0.6380`)* | `-8.9528` *(Fed. **`-2.5027`**)* | `-8.1008` | **Meso-Level Inflection (Selected Dissertation Regime)** |
| **15** | `0.3831` | `0.5715` | `-9.7105` | `-9.7275` | Evaluated candidate |
| **20** | `0.4091` | `0.5810` | `-9.9323` | `-10.7597` | High-resolution candidate |
| **25** | `0.3887` | `0.5865` | `-8.4980` | `-11.5375` | High-resolution candidate |
| **30** | `0.4449` | **`0.5940`** | `-8.1086` | `-12.2390` | Optimal $C_v$ Micro-Thematic peak |

---

## 3. $C_v$ Coherence Optimization Curve

```mermaid
xychart-beta
    title "Federated Unsupervised C_v Topic Coherence Curve across Number of Topics (K)"
    x-axis "Number of Topics (K)" ["4", "6", "8", "10", "12", "15", "20", "25", "30"]
    y-axis "C_v Coherence Score" 0.30 --> 0.65
    line [0.5420, 0.5485, 0.5530, 0.5610, 0.5690, 0.5715, 0.5810, 0.5865, 0.5940]
```

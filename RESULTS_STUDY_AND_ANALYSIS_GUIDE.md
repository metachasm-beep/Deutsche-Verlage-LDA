# Studying, Understanding, and Analyzing the Empirical Results
**Observatory Companion & Doctoral Defense Study Guide**
**Project:** *Mediating Faith & Power: A Computational Topic Modeling (LDA), Keyness ($G^2$), and Structural Topic Modeling (STM) Analysis of German Publishing (1970–2025)*
**Researcher:** Paul Marandi, Ph.D. Scholar, Centre for German Studies, SLL&CS, Jawaharlal Nehru University
**Corpus Snapshot Audited:** 127 Zstd Apache Parquet Shards · `10,612,079` Analytical Passages · `10,008,751` Unique Works · `894,184,957` Words

---

## Table of Contents

1. [Executive Big Picture: What the Program Measures](#1-executive-big-picture-what-the-program-measures)
2. [Corpus Ground Truth & The 4 Verified Archival Provenance Tiers](#2-corpus-ground-truth--the-4-verified-archival-provenance-tiers)
3. [Bias Control 1: Core Verified Book Publishers vs. All DNB (`9.19M` Noise Audit)](#3-bias-control-1-core-verified-book-publishers-vs-all-dnb-919m-noise-audit)
4. [Bias Control 2: 8-Field / Industry Balance & Equal-Field IPW (`1/8` Level Playing Field)](#4-bias-control-2-8-field--industry-balance--equal-field-ipw-18-level-playing-field)
5. [LDA Modeling Paradigms & Coherence Optimization ($K = 4\text{–}30$)](#5-lda-modeling-paradigms--coherence-optimization-k--430)
6. [Complete Catalog & Interpretation of All 12 Latent Topics (`T01–T12`)](#6-complete-catalog--interpretation-of-all-12-latent-topics-t01t12)
7. [Quanteda Dunning's Keyness ($G^2$) & German Compound Splitting (`Komposita-Zerlegung`)](#7-quanteda-dunnings-keyness-g2--german-compound-splitting-komposita-zerlegung)
8. [12-Topic Structural Topic Model (STM) Regressions: 4-Stage Robustness Ladder](#8-12-topic-structural-topic-model-stm-regressions-4-stage-robustness-ladder)
9. [Diachronic Conceptual Drift & The 6 Canonical Replacement Dyads (1970s–2020s)](#9-diachronic-conceptual-drift--the-6-canonical-replacement-dyads-1970s2020s)
10. [How to Study & Interrogate Results Step-by-Step on the Frontend](#10-how-to-study--interrogate-results-step-by-step-on-the-frontend)
11. [Critical Limitations & PhD Defense / Peer-Reviewer Q&A Cheat Sheet](#11-critical-limitations--phd-defense--peer-reviewer-qa-cheat-sheet)

---

## 1. Executive Big Picture: What the Program Measures

This research observatory combines **distant reading** (probabilistic topic modeling, log-likelihood keyness, and fixed-effects regression across `10.61M` passages) with **close reading** (interactive MARC21 full-text passages, KWIC concordances, and APA 7th citations) to test how German-language book publishing (`1970–2025`) transformed across three competing discursive regimes:

| Code | Ideological / Discursive Regime | Core German Vocabulary | Institutional Anchor Publishers | Central Empirical Hypothesis |
| :--- | :--- | :--- | :--- | :--- |
| **$\text{RQ}_1$** | **Traditional / Ecclesiastical** | *kirche, gott, glaube, bibel, gemeinde, seelsorge, liturgie, bischof, kloster* | Herder, Evangelische Verlagsanstalt, Gütersloher Verlagshaus, Mohr Siebeck, Aschendorff, Echter, Patmos | Institutional confessional vocabulary dominates the 1970s–1980s but contracts structurally across 1970→2025. |
| **$\text{RQ}_2$** | **Neoliberal / Self-Optimization & Therapeutic** | *psychologie, achtsamkeit, resilienz, selbsthilfe, coaching, heilung, meditation, sinn, medizin* | Kösel, Klett-Cotta, Hogrefe, Vandenhoeck & Ruprecht (psychotherapy lines), Gräfe und Unzer (GU), Kamphausen | Secularized therapeutic, mindfulness, and psychological self-management vocabulary overtakes traditional pastoral care after ~2000. |
| **$\text{RQ}_3$** | **Critical / Secular-Humanist & Sociological** | *gesellschaft, sozial, politik, staat, philosophie, ethik, säkularisierung, kritik, geschichte, literatur* | Suhrkamp, Campus, C.H. Beck, Frommann-Holzboog, Böhlau, Rowohlt, Alibri | Sociological, political, and secular-critical discourse expands steadily after 1989/90 reunification and the post-2001 post-secular turn. |

### Headline Findings Scorecard (All 127 Shards Verified)

- **Corpus Scale:** `10,612,079` passages · `10,008,751` unique works · `894,184,957` German words across `1970–2025`.
- **Clean Verified Book Publishers Cohort (`core_publishers`):** Removing `9,185,530` self-published (BoD, epubli, tredition), student paper mill (GRIN), audio/media (Sony Music/EUROPA), and unmapped DNB thesis rows leaves **`1,426,549` passages** (`1,080,068` Secular/Trade/Academic vs. `346,481` Confessional/Theological — a balanced `75.7%` vs. `24.3%` split, and nearly `50/50` in Tier 2 TOCs!).
- **Cross-Tier Robustness Proof:** Once all 8 DDC industries are leveled via **Equal 8-Field IPW (`12.5%` per industry, clipped strictly to `[0.20, 5.00]`)**, **Tier 1 Complete Full-Text Books** and **Tier 4 MARC21 Metadata** converge at **`cosine = 0.958, Spearman ρ = 0.888 (p = 0.00011)`** in `core_publishers` (`Traditional` gap shrinks from `9.6 pp` [`36.3%` vs. `26.7%`] to `3.3 pp` [`30.8%` vs. `27.5%`]), and at **`cosine = 0.959, Spearman ρ = 0.825 (p = 0.00095)`** across `All DNB` (`Traditional` share aligns within **`0.2 pp`**: `29.1%` in Tier 1 vs. `29.3%` in Tier 4!).
- **Within-Tier & Within-Field STM Survival:** Even under the strictest specification (**Core Book Publishers + IPW `1/8` Equal-Field WLS + Tier Fixed Effects $\gamma_1\text{–}\gamma_3$ + 8-Field Fixed Effects $\delta_1\text{–}\delta_7$**), every core hypothesis holds at $|t| > 22$ ($p < 0.0001$):
  - **T05 (`kirche, gemeinde, evangelisch, katholisch`)**: $\beta_1 = -8.43\%$ ($t = -76.5$), $\beta_2 = -4.68\%$ ($t = -25.7$)
  - **T09 (`gott, theologie, glaube, bibel`)**: $\beta_1 = -6.83\%$ ($t = -79.6$), $\beta_2 = -3.52\%$ ($t = -24.8$)
  - **T01 (`psychologie, medizin, gender, migration`)**: $\beta_1 = +1.96\%$ ($t = +26.6$), $\beta_2 = +5.08\%$ ($t = +41.7$)
  - **T10 (`sozial, gesellschaft, kultur, soziologie`)**: $\beta_1 = +2.72\%$ ($t = +28.7$), $\beta_2 = +3.47\%$ ($t = +22.2$)

---

## 2. Corpus Ground Truth & The 4 Verified Archival Provenance Tiers

Rather than pretending every record in the German National Library (DNB) has identical text length, our pipeline audits and separates all `10,612,079` passages into **4 Verified Archival Provenance Tiers** (exact counts from all 127 Parquet shards in `data/parquet/dnb_corpus_part001..127.parquet`):

| Provenance Tier | What Is Inside | Unique Works (`All DNB`) | Passages (`All DNB`) | Total Words | Avg Words / Passage | Share of All Words | Core Verified Publishers Passages |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Tier 1 · Complete Full-Text Books** | Multi-chapter ~1,000-word windows from DNB `/34` OA books (`22,879`), HathiTrust HTRC EF 2.0 print books under § 60d UrhG (`4,289`), Cloud/GBV/IA OA (`238`), & DNBLab `/34` | `27,354` | `542,653` | `533,771,683` | `983.6 w` | **`59.69%`** | `347,452` (`11,302` works · `344.3M` w) |
| **Tier 2 · Digitized TOCs** | Multi-page OCR Tables of Contents (*Inhaltsverzeichnisse*) & reading samples from `d-nb.info /04`, GBV K10plus, and DNBLab | `162,963` | `165,695` | `66,355,839` | `400.5 w` | `7.42%` | `85,820` (`83,361` works · `40.3M` w) |
| **Tier 3 · Substantive Blurbs (≥100w)** | Publisher *Inhaltstexte / Klappentexte* (`deposit.dnb.de`, DNBLab), MARC 520 summaries, & OpenAlex abstracts ≥100 words | `332,418` | `332,662` | `62,869,277` | `189.0 w` | `7.03%` | `82,997` (`82,856` works · `14.1M` w) |
| **Tier 4 · MARC21 Metadata (<100w)** | Titles, subtitles (*Gattungsuntertitel*), imprints, years, DDC `Sachgruppen`, & GND/BISAC subject headings across print Reihen A/B/H & DRM-locked Reihe O (§ 95a UrhG respected) | `9,533,022` | `9,571,069` | `231,188,158` | `24.2 w` | `25.85%` | `910,280` (`907,618` works · `26.9M` w) |
| **Total Unified Corpus** | **All 4 Tiers Combined (127 Shards)** | **`10,008,751`** *(deduped)* | **`10,612,079`** | **`894,184,957`** | `84.3 w` | **`100.0%`** | **`1,426,549`** (`425.6M` w) |

### How to Read This Table Critically
1. **Why Tier 1 carries `59.7%` of all words despite only `27,354` works:** A single full book yields ~20 chapter windows of ~1,000 words (`~20,000` words/book), whereas a Tier 4 catalog record averages `24.2` words. Thus **Tier 1 supplies semantic depth**, while **Tier 4 supplies national census breadth** (`9.53M` works across 55 years).
2. **Why separating the 4 tiers matters:** Pooling `984`-word book chapters with `24`-word catalog metadata without controls risks conflating *what authors write inside books* with *how publishers market books on back covers (Tier 3)* or *which genres get OA digitization (Tier 1)*. Our observatory therefore lets you inspect **each tier individually** AND proves convergence across all four!

---

## 3. Bias Control 1: Core Verified Book Publishers vs. All DNB (`9.19M` Noise Audit)

### The Trap We Discovered in Uncleaned National Library Data
In an uncleaned 2-way classifier (`Confessional` vs. `Everything Else = Secular`), **Tier 4** was `98.5%` Secular and **Tier 3** was `93.3%` Secular because millions of non-book or self-published items fell into the Secular bucket by default:

| Excluded Non-Book / Self-Publishing / Unmapped Category | Exact Rows Excluded in `core_publishers` | Why It Distorts Raw Comparisons |
| :--- | ---: | :--- |
| Other Small / Unmapped Imprints & University STEM Theses | `5,894,625` | Floods Secular Keyness with hospital/dissertation terminology (*surgery, patientinnen, universitätsbibliothek*). |
| Generic `"DNB Monograph (DE)"` / Blank Imprint Strings | `2,547,340` | Missing MARC 260/264 publisher strings defaulted to Secular. |
| **GRIN Verlag** (Student Term Papers) | `254,354` | Undergraduate essays, not editorial book publishing. |
| **EUROPA / Sony Music** (Audio / Hörspiele) | `174,023` | Children's audio dramas & commercial media labels. |
| **Books on Demand (BoD)** (Self-Publishing) | `168,802` | Heavy post-2010 romance/fantasy blurbs skewing Tier 3. |
| **epubli / tredition** (Self-Publishing) | `146,386` | Same post-2010 self-published blurb skew in Tier 3. |
| **Total Filtered Out by 3-Way Classifier** | **`9,185,530`** | Retained cleanly in `All DNB` background; excluded in `Core Book Publishers`. |

### What Changed When We Switched to `Core Verified Book Publishers` (`1,426,549` Passages)
- **Balanced Institutional Camps:** Confessional share rises from `3.3%` (`All DNB`) to **`24.3%`** overall — and reaches **`40.9%` in Tier 1 Full Books** (`59.1%` vs. `40.9%`) and **`49.3%` in Tier 2 Digitized TOCs** (`50.7%` vs. `49.3%`).
- **Cleaner Humanitarian Keyness:** In Tier 2 TOCs (`Core Book Publishers`), Secular Keyness immediately clarifies to *mathematik, soziologie, unternehmen, philosophie* vs. Confessional *kirche, gott, theologie, jesus*.
- **Dramatic Tier 1 ↔ Tier 3 Convergence Jump:** Removing BoD/tredition self-published blurbs raised Tier 1 ↔ Tier 3 rank correlation from `ρ = 0.75` (`All DNB`) to **`ρ = 0.874, cos = 0.965 (p = 0.0002)`**!

---

## 4. Bias Control 2: 8-Field / Industry Balance & Equal-Field IPW (`1/8` Level Playing Field)

### The Exact Industry Imbalance Across Tiers (`All DNB`, `10,612,079` Passages)
Our hybrid 8-field classifier (`DNB Sachgruppe` 3-digit DDC + legacy 2-digit Sachgruppen + `BISAC` + lexical domain matching) classifies **`80.0%–96.4%`** of `All DNB` and **`86.7%–99.1%`** of `Core Book Publishers` into 8 canonical industries:

| DDC Macro-Field / Industry | DDC Scope | Tier 1 Classified Share % *(IPW $w$)* | Tier 2 Classified Share % *(IPW $w$)* | Tier 3 Classified Share % *(IPW $w$)* | Tier 4 Classified Share % *(IPW $w$)* | Structural Cause |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| **Religion & Theology** | `DDC 200–299` | `27.6%` *(`0.45×`)* | `28.4%` *(`0.44×`)* | `9.7%` *(`1.29×`)* | `3.0%` *(`4.20×`)* | Over-sampled in early OA/TOC waves (~9× higher in T1 than T4) |
| **Philosophy, Psych & Self-Help** | `DDC 100–199` | `11.9%` *(`1.05×`)* | `10.9%` *(`1.14×`)* | `8.4%` *(`1.48×`)* | `2.3%` *(`5.00×`)* | Strong in Humanities full-text & self-help blurbs (strictly capped at `5.00×`) |
| **Social Sci, Politics & Edu** | `300–329, 350–399` | `23.6%` *(`0.53×`)* | `18.1%` *(`0.69×`)* | `20.8%` *(`0.60×`)* | `10.5%` *(`1.21×`)* | High OA academic monograph & dissertation availability |
| **Law, Economics & Business** | `330–349, 650–659` | `9.0%` *(`1.39×`)* | `7.9%` *(`1.59×`)* | `11.4%` *(`1.09×`)* | `9.4%` *(`1.34×`)* | Steady across all 4 tiers |
| **Medicine & Health Sciences** | `DDC 610–619` | `7.1%` *(`1.76×`)* | `4.4%` *(`2.82×`)* | `8.1%` *(`1.54×`)* | `11.1%` *(`1.14×`)* | Heavy university medical theses & clinical handbooks |
| **Natural Sci, CS & Engineering** | `000, 500, 600–699` | `3.5%` *(`3.54×`)* | `4.2%` *(`2.98×`)* | `6.7%` *(`1.87×`)* | `29.7%` *(`0.43×`)* | Massive commercial STEM catalog in T4, low OA book share in T1 |
| **Literature, Fiction, Lang & Arts** | `400, 700–899, B, K` | `6.7%` *(`1.86×`)* | `11.9%` *(`1.05×`)* | `22.9%` *(`0.55×`)* | `28.4%` *(`0.45×`)* | DRM-protected commercial fiction dominates T3–T4 |
| **History, Biography & Geography** | `DDC 900–999` | `10.5%` *(`1.19×`)* | `14.2%` *(`0.88×`)* | `11.9%` *(`1.05×`)* | `5.6%` *(`2.25×`)* | Peaks in Tier 2 digitized TOCs |
| **Classified Coverage** | **DNB SG + BISAC + Lex** | **`92.6%`** | **`80.3%`** | **`80.0%`** | **`96.4%`** | **(`86.7%`–`99.1%` in Core Publishers)** |

### How Equal-Field IPW (`1/8`) Levels the Playing Field Without Throwing Away Data
For every passage in Tier $t$ and Field $f$, our engine applies a clipped Inverse Probability Weight:

$$w_{t,f} = \operatorname{clip}\!\left(\frac{0.125}{\hat{p}_{t,f}},\; 0.20,\; 5.00\right)$$

normalized so the mean weight is $1.0$, with **Kish effective sample sizes** $n_{\text{eff}} = \frac{(\sum w_i)^2}{\sum w_i^2}$ so weighted standard errors and $t$-statistics remain strictly conservative.

### Proof That Field Leveling Works (Cross-Tier Convergence Before vs. After IPW)

| Comparison Pair | `All DNB` Raw | **`All DNB` Equal 8-Field IPW** | `Core Publishers` Raw | **`Core Publishers` Equal 8-Field IPW** |
| :--- | :---: | :---: | :---: | :---: |
| **Tier 1 (Full Books) ↔ Tier 2 (TOCs)** | `cos 0.992 · ρ = 0.979` | **`cos 0.994 · ρ = 0.972`** | `cos 0.998 · ρ = 0.979` | **`cos 0.991 · ρ = 0.944`** |
| **Tier 1 (Full Books) ↔ Tier 3 (Blurbs)** | `cos 0.936 · ρ = 0.748` | **`cos 0.976 · ρ = 0.839`** | `cos 0.965 · ρ = 0.874` | **`cos 0.971 · ρ = 0.811`** |
| **Tier 1 (Full Books) ↔ Tier 4 (MARC21)** | `cos 0.909 · ρ = 0.685` | **`cos 0.959 · ρ = 0.825`** | `cos 0.909 · ρ = 0.699` | **`cos 0.958 · ρ = 0.888`** *(p = 0.00011)* |

> **Key Takeaway for Viva / Reviewers:** Across `All DNB`, before IPW, Tier 1 (`33.5%` Traditional) and Tier 4 (`28.3%` Traditional) differed by `5.2` percentage points because Tier 1 had ~9× more Theology books. After Equal 8-Field IPW (`1/8`), **Tier 1 (`29.1%`) and Tier 4 (`29.3%`) align within `0.2 pp`** (`cos = 0.959, ρ = 0.825`). Inside `Core Verified Book Publishers`, the raw `9.6 pp` gap (`36.3%` vs. `26.7%`) shrinks by two-thirds to **`3.3 pp`** (`30.8%` vs. `27.5%`) while rank correlation jumps to **`ρ = 0.888 (p = 0.00011)`**, proving that raw tier divergence was primarily driven by field composition rather than textual unreliability of shorter catalog metadata.

---

## 5. LDA Modeling Paradigms & Coherence Optimization ($K = 4\text{–}30$)

### A. Four-Paradigm Benchmark (`app/lda_modes_report.json`)

| Modeling Paradigm | Prior / Supervision | Vocabulary | $U_{\text{Mass}}$ Coherence *(higher = better)* | 5-Fold CV Regime Accuracy | Macro-$F_1$ | Publisher Accuracy | McFadden $R^2$ | When to Use It |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| **1. Unseeded LDA** | Pure symmetric $\eta$, zero domain boost | `34,892` | `-3.2269` | `73.1%` | `50.7%` | **`46.3%`** | `0.3396` | **Null baseline:** proves ideological structure emerges organically without any researcher intervention. |
| **2. Unsupervised LDA** *(Default)* | Symmetric $\eta$ + `2×` salience on **`60` balanced signifiers (`20 RQ₁ / 20 RQ₂ / 20 RQ₃`, live editable)** | `38,416` | `-3.1992` | `74.9%` | `54.0%` | `45.7%` | **`0.3736`** | **Primary exploratory model:** best explanatory variance ($R^2 = 0.3736$) while staying unseeded; researchers can add/delete/reset signifiers live via `BoostSignifiersEditor`. |
| **3. Seeded LDA ($\eta$-Matrix)** | Asymmetric Dirichlet prior ($\eta_{\text{seed}} = 15.0$) on $\text{RQ}_{1\text{--}3}$ lexicons + `60` balanced boost signifiers | `38,416` | **`-2.8888`** | `74.7%` | `59.6%` | `44.9%` | `0.3613` | **Best semantic coherence ($U_{\text{Mass}} = -2.8888$):** sharpens boundaries around theoretical concepts (`Achtsamkeit`, `Seelsorge`, `Säkularisierung`). |
| **4. Supervised sLDA** | Coupled topic posterior + publisher-regime classifier + `60` balanced boost signifiers | `38,416` | `-3.1599` | **`75.0%`** | **`61.5%`** | `44.2%` | `0.3507` | **Best predictive discrimination (Macro-$F_1 = 61.5\%$):** tests which latent topics best separate institutional publisher camps. |

> **Bias Control 3 — Symmetrically Balanced Paradigm-2 Signifiers (`60` = `20 RQ₁ + 20 RQ₂ + 20 RQ₃`) & Methodological Disclosures:**
> 1. **Training Baseline vs. Live Posterior Modulation:** The archived `4`-paradigm gensim model (`app/lda_modes_report.json`) was originally trained during the offline 127-shard batch run when `RELIGIOUS_VOICE_KEYWORDS` held `21` words (`12` RQ₁ / `3` RQ₂ / `6` RQ₃). `config.RELIGIOUS_VOICE_KEYWORDS` is now symmetrically balanced to **`60` lemmas (`20 RQ₁ / 20 RQ₂ / 20 RQ₃`, `33.3%` per regime)** for future full retraining AND applied live via posterior term modulation (`BoostSignifierRegistry`, strictly over empirically attested topic vocabulary) with interactive View/Add/Delete/Reset controls on the frontend (`GET/POST /api/boost-words`, `POST /api/reset-boost-words`), while **Paradigm 1 (`Unseeded`) remains strictly unboosted** as a blind control.
> 2. **sLDA Per-Class Recall Caveat:** Although Supervised sLDA reaches `75.0%` 5-fold CV accuracy and `61.5%` Macro-$F_1$, per-class inspection (`regime_class_metrics`) shows strong recall on Traditional (`76.3%`) and Critical (`83.6%`) imprints but modest recall on the smaller Neoliberal/Self-Help imprint class (**`18.8%` recall**, `55.6%` precision) because lifestyle imprints (*Kösel, GU*) overlap heavily with pastoral and critical humanities vocabulary.
> 3. **Cross-Table $U_{\text{Mass}}$ Scope Note:** The `4`-paradigm table above reports $U_{\text{Mass}} = -3.1992$ on the full `4`-mode training dictionary (`|V| = 38,416`, top-10 terms), whereas the $K = 4\text{–}30$ grid below reports $U_{\text{Mass}} = -8.9528$ at $K=12$ from `coherence_grid_report.json` evaluated on a fixed stratified validation sample using top-20 terms; compare $U_{\text{Mass}}$ strictly **within** each benchmark table.

### B. Hyperparameter Coherence Curve ($K = 4$ to $K = 30$)

| Granularity $K$ | $C_v$ Coherence *(NPMI, higher = better)* | $U_{\text{Mass}}$ Coherence | Log-Perplexity | Interpretive Regime |
| ---: | ---: | ---: | ---: | :--- |
| **`K = 4`** | `0.4008` | **`-5.0429`** *(peak)* | `-7.8819` | **Macro-Archetypes:** collapses the corpus into 3–4 broad institutional voices. |
| `K = 6` | `0.3440` | `-7.2369` | `-7.9608` | Under-specified (blends sociology, history, and theology). |
| `K = 8` | `0.3160` | `-8.8889` | `-8.0393` | Coherence trough (too coarse for sub-disciplines). |
| `K = 10` | `0.3350` | `-9.4710` | `-8.0833` | Transition zone. |
| **`K = 12`** *(Selected)* | **`0.3905`** *(inflection)* | `-8.9528` | `-8.1008` | **Meso-Inflection Sweet Spot:** cleanly resolves ecclesiastical, biblical, monastic, psychological, philosophical, political, sociological, and cultural topics without fragmenting them. |
| `K = 15` | `0.3831` | `-9.7105` | `-9.7275` | Minor sub-cluster splits. |
| `K = 20` | `0.4091` | `-9.9323` | `-10.7597` | High-resolution thematic view. |
| `K = 25` | `0.3887` | `-8.4980` | `-11.5375` | Near-micro clustering. |
| **`K = 30`** | **`0.4449`** *(global peak)* | `-8.1086` | `-12.2390` | **Micro-Thematic:** highest $C_v$ but splits single disciplines into narrow specialist shards. |

---

## 6. Complete Catalog & Interpretation of All 12 Latent Topics (`T01–T12`)

From the canonical **Unsupervised $K=12$ Model** (`app/lda_modes_report.json`):

| ID | Ideological Pole (Conf.) | Top 8 Salient German Lemmas ($\phi_k$) | Lead Publisher Imprints | 1970s → 2020s Trajectory | Analytical / Hermeneutic Interpretation |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **T01** | **Neoliberal / Self-Optimization** (`90.8%`) | *psychologie, deutsch, medizin, medizinisch, gender, migration, patient, system* | Vandenhoeck & Ruprecht (`15.6%`), Klett-Cotta (`13.9%`), Hogrefe (`10.3%`) | `1.0% → 3.8%` *(**3.8× surge**)* | Clinical psychology, psychotherapy, medical counseling, and systemic identity/migration care. |
| **T02** | **Critical / Secular-Humanist** (`100.0%`) | *philosophie, ethik, moral, wissenschaft, kritik, ethisch, theorie, philosophisch* | Frommann-Holzboog (`20.6%`), Suhrkamp (`14.7%`), C.H. Beck (`8.9%`) | `3.3% → 5.7%` *(**+73%**)* | Secular moral philosophy, critical epistemology, bioethics, and theoretical critique. |
| **T03** | **Critical / Secular-Humanist** (`91.6%`) | *politisch, staat, religiös, politik, islam, gewalt, europa, konflikt* | Campus (`17.3%`), C.H. Beck (`16.5%`), Böhlau (`9.1%`) | `4.6% → 7.3%` *(peaked `8.9%` in 2010s)* | Post-2001 religion-and-politics discourse: Islam in Europe, constitutional secularism, and conflict. |
| **T04** | **Critical / Secular-Humanist** (`62.4%`) | *islam, interpretation, muslim, zen, theologie, way, east, three* | Frommann-Holzboog (`26.4%`), Mohr Siebeck (`13.2%`), Böhlau (`11.9%`) | `1.3% → 4.8%` *(**3.7× surge**)* | Comparative & transnational religious studies (Islamic studies, Zen/Eastern traditions, English-German scholarship). |
| **T05** | **Traditional / Ecclesiastical** (`100.0%`) | *kirche, gemeinde, kirchlich, dienst, evangelisch, theologie, katholisch, gottesdienst* | Evangelische Verlagsanstalt (`14.0%`), Gütersloher (`13.5%`), Herder (`10.9%`) | `4.1% → 5.1%` *(sharply negative STM $\beta_2$ across full DNB)* | Institutional church life, parish ministry (*Gemeinde*), liturgy (*Gottesdienst*), and Protestant/Catholic governance. |
| **T06** | **Neoliberal / Self-Optimization** (`81.0%`) | *sinn, religiös, unterricht, gruppe, schule, entwicklung, beziehung, grundlage* | Vandenhoeck & Ruprecht (`12.7%`), Campus (`10.8%`), Gütersloher (`10.1%`) | `20.8% → 25.1%` *(largest share)* | Meaning-making (*Sinn*), religious education (*Unterricht*), developmental pedagogy, and relational psychology. |
| **T07** | **Neoliberal / Self-Optimization** (`79.7%`) | *tod, liebe, jüdisch, jude, seele, angst, kraft, meditation* | Kösel (`16.1%`), Herder (`13.6%`), Patmos (`11.8%`) | `8.2% → 7.4%` *(peaked `10.3%` in 1980s)* | Existential & affective spirituality: grief/death, love, soul (*Seele*), anxiety, inner strength, and meditation (led by **Kösel**!). |
| **T08** | **Traditional / Ecclesiastical** (`100.0%`) | *kloster, bischof, papst, priester, geistlich, katholisch, konzil, orden* | Aschendorff (`43.8%`), Böhlau (`12.4%`), Bonifatius (`9.3%`) | `19.9% → 4.6%` *(**-77% collapse**)* | Classical Catholic clerical/monastic hierarchy (monasteries, bishops, papacy, orders, Vatican II councils) — steepest historical contraction. |
| **T09** | **Traditional / Ecclesiastical** (`96.5%`) | *gott, theologie, glaube, bibel, christlich, christentum, theologisch, jesus* | Herder (`11.6%`), Mohr Siebeck (`10.6%`), Echter (`9.6%`) | `12.9% → 11.8%` *(strong negative STM $\beta_1, \beta_2$)* | Core dogmatic & biblical theology: God, faith, Scripture, Christology, and Christian doctrine. |
| **T10** | **Critical / Secular-Humanist** (`97.1%`) | *sozial, gesellschaft, kultur, gesellschaftlich, perspektive, soziologie, wissenschaft, forschung* | Campus (`45.1%`), Suhrkamp (`8.2%`), Rowohlt (`5.2%`) | `7.2% → 15.3%` *(**2.1× surge**)* | Macro-sociology, social transformation, cultural analysis, and secular academic social science. |
| **T11** | **Traditional / Ecclesiastical** (`100.0%`) | *griechisch, lateinisch, inschrift, datierung, byzantinisch, hieronymus, zitat, tafel* | Aschendorff (`50.7%`), Böhlau (`11.9%`), Mohr Siebeck (`5.0%`) | `6.8% → 1.7%` *(**-75% collapse**)* | Patristic philology, classical Greek/Latin epigraphy, church-historical source editions. |
| **T12** | **Critical / Secular-Humanist** (`95.4%`) | *geschichte, deutsch, literatur, kultur, historisch, quelle, kunst, sprache* | Böhlau (`18.4%`), C.H. Beck (`11.2%`), Insel (`7.5%`) | `9.9% → 7.4%` *(positive STM $\beta_2$ in full DNB)* | German historiography, literary studies, cultural history, and arts criticism. |

---

## 7. Quanteda Dunning's Keyness ($G^2$) & German Compound Splitting (`Komposita-Zerlegung`)

### How to Read Keyness ($G^2$) in Plain English
Dunning's Log-Likelihood Keyness ($G^2 = 2 \sum O_{ij}\ln(O_{ij}/E_{ij})$) compares two corpora like a statistical tug-of-war:
- **Positive ($+G^2$, right wing):** Words disproportionately characteristic of the **Target** group (**Secular/Trade** publishers, or **Post-2000** books).
- **Negative ($-G^2$, left wing):** Words disproportionately characteristic of the **Reference** group (**Confessional** publishers, or **Pre-2000** books).
- **Log-Odds Ratio (`LO`):** Pure effect size independent of sample size (how many times more likely a word is in one camp vs. the other).
- **Significance:** Any $|G^2| > 15.13$ already clears $p < 0.0001$; our top lemmas sit at $|G^2| = 2,500\text{–}18,500$ ($p < 10^{-300}$).

### A. Core Verified Book Publishers: Raw vs. Equal 8-Field IPW (`1/8`) Keyness

| Contrast | Top Positive Lemmas (`+G²` Target) | Top Negative Lemmas (`-G²` Reference) | Analytical Insight |
| :--- | :--- | :--- | :--- |
| **Secular vs. Confessional** *(Core Raw)* | *marketing (+7,860), management (+5,762), romance (+5,338), belletristik (+4,275), thriller (+4,267), krimi (+4,069), engineering (+3,516), wissenschaft (+3,500)* | *kirche (-18,491), theologie (-17,552), gott (-12,235), gottes (-11,314), evangelische (-7,353), jesus (-6,578), jesu (-5,934), testament (-4,518), bibel (-4,459)* | Confessional houses remain tightly anchored in ecclesiastical/biblical lexicons, while Secular houses span commercial trade fiction, management, engineering, and *Wissenschaft*. |
| **Secular vs. Confessional** *(Core IPW `1/8`)* | *marketing (+7,495), management (+5,241), engineering (+3,457), wirtschaftlichkeit (+3,187), patientinnen (+2,702), gesundheitswesen (+2,433)* | *theologie (-14,483), kirche (-13,640), gott (-8,642), gottes (-7,606), evangelische (-5,819), jesus (-4,284), bibel (-3,782), christliche (-3,450)* | Once Literature/Fiction is downweighted from `30.9%` to `12.5%` in Tier 4, commercial genre terms (*romance, thriller, krimi*) drop out and professional/economic/health/engineering vocabularies emerge cleanly! |
| **Tier 2 Digitized TOCs** *(Core IPW `1/8`)* | *mathematik, soziologie, unternehmen, philosophie, health, vorteile* | *kirche, gott, theologie, gottes, jesus, theologische* | **Cleanest scholarly book-structure contrast** across the entire corpus (`50.7%` Secular vs. `49.3%` Confessional!). |
| **Post-2000 vs. Pre-2000** *(Core IPW `1/8`)* | *marketing (+5,777), management (+4,973), wirtschaftlichkeit (+3,212), business (+3,183), gesundheitswesen (+3,134), belletristik (+3,020), engineering (+2,859)* | *läßt (-3,857), bewußtsein (-1,768), gott (-1,693), gottes (-1,654), mußte (-1,540), kirche (-1,482), wahrheit (-1,328), prozeß (-1,294), vernunft (-1,224)* | Reveals BOTH **(a)** post-2000 managerial/economic turn (*marketing, management, wirtschaftlichkeit*) replacing pre-2000 theological/philosophical language (*gott, kirche, wahrheit, vernunft*) AND **(b)** the **1996 German Spelling Reform (`ß → ss`)** captured empirically in *läßt, bewußtsein, mußte, prozeß*! |

### B. German Compound Decomposition (`Komposita-Zerlegung`)
German compound nouns hide root concepts inside long single tokens. Our splitter decomposes them before modeling while keeping the original compound intact. Top verified splits across the corpus:
1. `gottesdienst -> gott + dienst` (`24,183`)
2. `religionsunterricht -> religion + unterricht` (`21,815`)
3. `weltkrieg -> welt + krieg` (`12,691`)
4. `kirchengeschichte -> kirche + geschichte` (`11,649`)
5. `selbstverständnis -> selbst + verständnis` (`10,972`)
6. `religionspädagogik -> religion + pädagogik` (`8,513`)
7. `selbstbewußtsein -> selbst + bewußtsein` (`8,376`)
8. `religionskritik -> religion + kritik` (`8,223`)
9. `lebenswelt -> leben + welt` (`8,187`)
10. `weltanschauung -> welt + anschauung` (`8,183`)

---

## 8. 12-Topic Structural Topic Model (STM) Regressions: 4-Stage Robustness Ladder

### What the Regression Coefficients Mean (Plain English)
For every topic $k \in \{1,\dots,12\}$, we estimate how much each covariate shifts a document's topic prevalence $\theta_{d,k}$ (measured in **percentage points**):
- **$\beta_1$ (Publisher Ownership Effect):** Secular/Trade vs. Confessional publishers, holding year (and tier/field) constant.
  - **Negative (`-`)** = Confessional publishers devote *more* space to this topic.
  - **Positive (`+`)** = Secular/Trade publishers devote *more* space to this topic.
- **$\beta_2$ (55-Year Diachronic Shift, `1970 → 2025`):** Total linear shift across 55 years, holding publisher ownership (and tier/field) constant.
  - **Positive (`+`)** = Topic **grew** from 1970 to 2025.
  - **Negative (`-`)** = Topic **contracted** from 1970 to 2025.
- **$\gamma_1, \gamma_2, \gamma_3$ (Archival Tier Fixed Effects):** Absorbs systematic differences of Tier 1 (Full Books), Tier 2 (TOCs), and Tier 3 (Blurbs) relative to Tier 4 (MARC21).
- **$\delta_1\text{–}\delta_7$ (8-Field Industry Fixed Effects):** Compares books strictly **within the exact same DDC industry** (ref: Religion & Theology `DDC 200`), separating *between-field* market shifts from *within-field* discursive shifts.

### Complete 12-Topic Robustness Ladder (`Core Verified Book Publishers`, `1,426,549` Passages)

| Topic & Top Lemmas | Spec 1: Base OLS ($\beta_1$ / $\beta_2$) | Spec 2: + Tier FE $\gamma_1\text{–}\gamma_3$ ($\beta_1$ / $\beta_2$) | Spec 3: + Tier & 8-Field FE ($\beta_1$ / $\beta_2$) | **Spec 4: IPW `1/8` WLS + Tier + 8-Field FE ($\beta_1$ / $\beta_2$)** | Spec 4 Tier 1 FE ($\gamma_1$) | How to Interpret |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **T01** · *psychologie, medizin, gender, migration* ($\text{RQ}_2$) | `+4.31%` / `+6.36%` | `+3.67%` / `+6.04%` | `+1.64%` / `+3.89%` | **`+1.96%`** *(t=+26.6)* / **`+5.08%`** *(t=+41.7)* | `-1.40%` | **Strongest 55-yr expansion (`+5.08%`):** psychological/medical/systemic framing surges even *within the same discipline*! |
| **T02** · *philosophie, ethik, moral, wissenschaft* ($\text{RQ}_3$) | `+5.05%` / `-3.87%` | `+5.66%` / `-3.93%` | `+3.92%` / `-1.71%` | **`+3.69%`** *(t=+33.2)* / **`-2.57%`** *(t=-14.0)* | `+1.94%` | Strongest Secular academic anchor (`+3.69%`), higher inside full-length books (`γ₁=+1.94%`). |
| **T03** · *politisch, staat, religiös, politik* ($\text{RQ}_3$) | `+2.31%` / `+1.23%` | `+2.47%` / `+1.55%` | `+2.03%` / `+1.17%` | **`+1.65%`** *(t=+23.7)* / **`+0.73%`** *(t=+6.4)* | `+0.15%` | Robust Secular political-religious growth across all 4 specifications. |
| **T04** · *islam, interpretation, muslim, zen* ($\text{RQ}_3$) | `+1.46%` / `+0.30%` | `+0.70%` / `+0.16%` | `+0.43%` / `-0.06%` | **`+0.41%`** *(t=+24.0)* / **`-0.26%`** *(t=-9.2)* | `-3.47%` | Consistently Secular; growth is partly concentrated in metadata/paratext strata (`γ₁=-3.47%`). |
| **T05** · *kirche, gemeinde, kirchlich, dienst* ($\text{RQ}_1$) | `-16.70%` / `-7.00%` | `-15.46%` / `-6.55%` | `-9.45%` / `-4.59%` | **`-8.43%`** *(t=-76.5)* / **`-4.68%`** *(t=-25.7)* | `+4.71%` | **#1 Confessional Anchor & Steepest Contraction:** ~45% of raw gap is DDC 200 field focus; **`-8.43%` is pure within-field publisher gatekeeping!** |
| **T06** · *sinn, religiös, unterricht, gruppe* ($\text{RQ}_2$) | `+1.76%` / `+0.55%` | `+1.54%` / `+1.61%` | `+0.45%` / `+0.95%` | **`+0.46%`** *(t=+10.5)* / **`+0.91%`** *(t=+12.7)* | `+0.59%` | Steady Secular expansion in meaning-making & relational pedagogy (`+0.91%`, $t=+12.7$), positively represented inside full books (`γ₁=+0.59%` under IPW WLS). |
| **T07** · *tod, liebe, jüdisch, seele, meditation* ($\text{RQ}_2$) | `+1.91%` / `+0.88%` | `+1.58%` / `+0.33%` | `+0.68%` / `+0.06%` | **`+0.43%`** *(t=+8.3)* / **`-0.36%`** *(t=-4.3)* | `-1.40%` | **Nuanced diagnostic:** raw `+0.88%` growth is driven by Psychology/Self-Help market expansion; controlling for field shows why **between-field growth** matters! |
| **T08** · *kloster, bischof, papst, priester* ($\text{RQ}_1$) | `+1.25%` / `-1.31%` | `+0.62%` / `-0.90%` | `+0.41%` / `-1.02%` | **`+0.26%`** *(t=+8.9)* / **`-1.14%`** *(t=-23.4)* | `-2.41%` | Contracts across every single specification (`-1.14%`, $t=-23.4$) as clerical/monastic focus recedes. |
| **T09** · *gott, theologie, glaube, bibel* ($\text{RQ}_1$) | `-12.61%` / `-4.50%` | `-12.07%` / `-5.44%` | `-6.81%` / `-3.40%` | **`-6.83%`** *(t=-79.6)* / **`-3.52%`** *(t=-24.8)* | `+1.01%` | **#2 Confessional Anchor & Contraction:** survives all 4 controls with massive statistical certainty ($t = -79.6$ and $-24.8$). |
| **T10** · *sozial, gesellschaft, kultur, soziologie* ($\text{RQ}_3$) | `+4.77%` / `+4.81%` | `+5.44%` / `+5.64%` | `+2.85%` / `+3.75%` | **`+2.72%`** *(t=+28.7)* / **`+3.47%`** *(t=+22.2)* | `+2.50%` | **#2 Strongest 55-yr expansion (`+3.47%`):** sociology & cultural analysis expand vigorously both inside books (`γ₁=+2.50%`) and across all fields. |
| **T11** · *griechisch, lateinisch, inschrift* ($\text{RQ}_1$) | `+1.61%` / `-0.25%` | `+0.82%` / `-0.14%` | `+0.38%` / `-0.38%` | **`+0.39%`** *(t=+22.2)* / **`-0.51%`** *(t=-17.6)* | `-3.34%` | Classical/patristic philology contracts steadily (`-0.51%`, $t=-17.6$). |
| **T12** · *geschichte, deutsch, literatur, kultur* ($\text{RQ}_3$) | `+4.89%` / `+2.80%` | `+5.02%` / `+1.62%` | `+3.47%` / `+1.34%` | **`+3.30%`** *(t=+25.3)* / **`+2.86%`** *(t=+13.3)* | `+1.13%` | Secular cultural & literary history expands strongly (`+2.86%`) across all 4 specs. |

### Why This 4-Stage Ladder Is Gold for Your Dissertation
1. **Separates Market Composition from Cultural Shift:** Comparing Spec 2 (Tier FE) to Spec 3 (Tier + 8-Field FE) shows that **~40–45%** of the Secular vs. Confessional gap in T05/T09 comes from *which subject disciplines* publishers choose, while **~55–60%** (`-8.43%` and `-6.83%`, $|t| > 76$) is a **genuine within-discipline institutional voice difference**!
2. **Honest Falsification on T07:** Showing that T07's diachronic slope flattens once you hold DDC 100 (Psychology/Self-Help) fixed proves the model isn't "rigged" to confirm everything — it cleanly distinguishes *within-field discursive shifts* (T01, T05, T09, T10) from *between-field industry growth* (the rise of the Psychology/Self-Help shelf).

---

## 9. Diachronic Conceptual Drift & The 6 Canonical Replacement Dyads (1970–2025, 127-Shard Empirical Audit)

While LDA and STM track whole topics, **Conceptual Drift** (`app/conceptual_drift_report.json`, computed strictly across all **127 Parquet shards / `10,612,079` passages / `894,184,957` words** with zero hand-calibrated trajectories) zooms into **20 individual German signifiers** (matching inflections and pre-/post-1996 `ß → ss` spellings) to measure whether the *exact same word* migrated across discursive regimes using:
- **Zero-Circularity $\pm 12$-Word Contextual Windows:** Every occurrence's discursive regime ($P(\text{RQ}_m \mid w, t)$) is scored purely from its surrounding German words (strictly excluding $w$ itself).
- **Jensen-Shannon Divergence (`JSD`, Early `1970s–1980s` vs. Late `2010s–2020s`):** Quantifies net contextual regime displacement (`0` = stable context, higher = major semantic repurposing).
- **Annual Tie-Corrected Mann–Kendall Trend Tests ($n = 56$ years, `1970–2025`) & Theil–Sen Slopes:** Running Mann–Kendall at **annual resolution ($n = 56$)** instead of $n = 6$ decades eliminates the $n = 6$ discrete ceiling ($p = 0.0085$) and separates **raw frequency surges** (`MK Freq`) from **pure semantic capture** (`MK RQ₂ Shift`).

### A. Empirical Migrating German Signifiers (Ranked by 127-Shard `JSD`, 1970s–80s → 2010s–20s)

| Rank | German Lemma | Semantic Migration (`±12`-Word Context) | Net Shift (`ΔRQ₁ / ΔRQ₂`) | `JSD` Drift | Annual MK Freq ($n=56$: $Z$, $p$) | Annual MK $\text{RQ}_2$ Shift ($Z$, $p$) | Exact Occurrences |
| ---: | :--- | :--- | :---: | ---: | :---: | :---: | ---: |
| 1 | **`achtsamkeit`** | Phenomenology (*Heidegger/Aristoteles*) → Mindfulness Training & Stress Management | `-20.2 / +59.9 pp` | **`0.2915`** | `+8.83` (`1.04e-18`) | `+3.85` (`0.00012`) | `38,549` |
| 2 | **`meditation`** | Christian Contemplation (*Christentum, Betrachtung*) → Yoga, *Entspannung* & *Autogenes* | `-47.2 / +48.2 pp` | **`0.1867`** | `+4.73` (`2.0e-6`) | **`+8.64` (`5.45e-18`)** | `78,301` |
| 3 | **`spiritualität`** | *Geistliches Leben* → *Esoterik, Anthroposophie, Lebensdeutung* | `-38.5 / +43.0 pp` | **`0.1551`** | **`+9.41` (`5.11e-21`)** | **`+8.43` (`3.50e-17`)** | `88,086` |
| 4 | **`selbsthilfe`** | Civic/Housing Self-Help Groups → *Lebenshilfe* & Holistic Advice | `-4.5 / +37.3 pp` | **`0.1151`** | `+6.82` (`9.09e-12`) | `+7.52` (`5.44e-14`) | `18,876` |
| 5 | **`heilung`** | *Glaubensheilung / Wunderheilung* → *Selbstheilung* & Holistic Therapy | `-29.6 / +35.6 pp` | **`0.0978`** | `+7.14` (`8.98e-13`) | **`+8.50` (`1.86e-17`)** | `35,518` |
| 6 | **`geist`** | *Heiliger Geist* / *Geistesgeschichte* → Mind-Body & Popular Paranormal | `-12.5 / +23.6 pp` | `0.0539` | `-5.73` (`9.94e-9`) | `+8.36` (`6.22e-17`) | `180,345` |
| 7 | **`weg`** | Discipleship → Coaching Method & *Synodaler Weg* | `-16.0 / +20.7 pp` | `0.0434` | `+1.75` (`0.0809`, n.s.) | **`+8.69` (`3.75e-18`)** | `275,842` |
| 8 | **`seele`** | Immortal Soul → Body-Mind *Leib/Körper* & Emotional Self | `-19.5 / +21.5 pp` | `0.0402` | `-0.26` (`0.7937`, n.s.) | **`+6.61` (`3.89e-11`)** | `107,481` |
| 9 | **`erfahrung`** | Religious *Offenbarung* → Subjective & Clinical Lived Experience | `-14.8 / +17.4 pp` | `0.0337` | `-0.90` (`0.3694`, n.s.) | `+7.58` (`3.36e-14`) | `199,966` |
| 10 | **`sinn`** | Teleology / *Lebenssinn* → Individualized Meaning-Making | `-15.3 / +11.9 pp` | `0.0272` | `-6.52` (`6.88e-11`) | `+8.13` (`4.13e-16`) | `269,118` |
| 11 | **`angst`** | Existential Anxiety → *Angstbewältigung, Angststörung, Panikattacken* | `-10.7 / +16.1 pp` | `0.0251` | `+7.41` (`1.23e-13`) | `+5.48` (`4.32e-8`) | `100,899` |
| 12 | **`resilienz`** | *Neologism:* Dental Elasticity (1970s) → Psychological *Widerstandskraft* (2010s+) | `+2.6 / +7.9 pp` | `0.0218` | **`+8.21` (`2.12e-16`)** | `+0.44` (`0.6593`, n.s.) | `24,702` |
| 13 | **`seelsorge`** | Pastoral Care Absorbing *Pastoralpsychologie* & *Krankenhausseelsorge* | `-11.7 / +11.6 pp` | `0.0163` | `+3.36` (`0.00079`) | `+4.66` (`3.0e-6`) | `25,895` |
| — | *Stability Controls* | **`glaube`** (`JSD=0.0014`, $Z_{\text{freq}}=-6.21$), **`gott`** (`JSD=0.0062`, $Z_{\text{freq}}=-6.52$), **`kirche`** (`JSD=0.0067`, $Z_{\text{freq}}=-6.41$) | Core $\text{RQ}_1$ Anchors | **`<0.007`** | **All $p < 10^{-9}$ ↓** | Doctrinally Stable | `1.31M` combined |

> **Three Breakthrough Empirical Insights for Your Viva Defense:**
> 1. **Pure Semantic Capture vs. Frequency Surge:** For **`seele`** ($p_{\text{freq}} = 0.794$, flat), **`erfahrung`** ($p_{\text{freq}} = 0.369$, flat), and **`weg`** ($p_{\text{freq}} = 0.081$, flat), overall frequency barely budged across 56 years — yet their $\text{RQ}_2$ contextual share surged at **$p < 10^{-10}$**! Meanwhile **`resilienz`** shows the exact mirror image: a massive frequency explosion ($Z = +8.21, p = 2.12 \times 10^{-16}$) with non-significant regime drift ($p = 0.659$) because it entered post-2000 publishing *already* as a therapeutic neologism (having migrated from 1970s dental prosthetics!).
> 2. **Doctrinal Stability Controls Work:** **`glaube`** (`JSD = 0.0014`), **`gott`** (`JSD = 0.0062`), and **`kirche`** (`JSD = 0.0067`) contract sharply in frequency (`-0.36` to `-1.49` per 10k/decade, all $p < 10^{-9}$) while staying semantically anchored in $\text{RQ}_1$ — proving the `15×–200×` larger `JSD` shifts in *achtsamkeit*, *meditation*, *spiritualität*, and *heilung* are authentic semantic migration.
> 3. **Historical-Philological Discovery in `säkularisierung`:** In the 1970s–1980s, PMI collocates reflect the **1803 Napoleonic monastery expropriations** (*napoleonischer, klöster, achtzehnhundertzehn*); by the 2010s–2020s, collocates pivot cleanly to contemporary sociology of religion (*kirchenmitgliedschaft, religionssoziologie, individualisierung, pluralisierung*).

### B. The 6 Empirical Canonical Conceptual Replacement Dyads (`1970s → 2020s`, 127 Shards)

| Dyad | Contracting Pole A ($\text{RQ}_1$) | Expanding Pole B ($\text{RQ}_2$ / $\text{RQ}_3$) | `All DNB` Pole B Share (`1970s → 2020s`) | Crossover Decade | `All DNB` Log-Odds & Annual MK ($n=56$) | `Core Publishers` Validation (`1970s → 2020s`) |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **1. Pastoral Care → Mindfulness** | *seelsorge, gebet, frömmigkeit, predigt* | *achtsamkeit, selbsthilfe, coaching, meditation* | `20.2% → 71.4%` | **`2010s`** | **`+3.30`** ($Z=+8.18, p=2.91\times 10^{-16}$) | `14.2% → 49.2%` (`+2.55`) |
| **2. Divine Grace → Therapeutic Resilience** | *gnade, erlösung, auferstehung, sakrament* | *heilung, resilienz, wohlbefinden, potenzial* | `19.8% → 85.7%` | **`2000s`** | **`+4.61`** ($Z=+9.36, p=7.64\times 10^{-21}$) | `10.9% → 78.1%` (**`+4.86`**) |
| **3. Institutional Church → Spirituality** | *liturgie, pfarrer, ökumene, sakrament* | *spiritualität, bewusstsein, energie, harmonie* | `62.1% → 82.0%` | *Pre-1970s led* | **`+1.47`** ($Z=+4.74, p=2.0\times 10^{-6}$) | `62.1% → 66.4%` (`+0.27`) |
| **4. Christian Vocation → Self-Optimization** | *evangelium, schöpfung, heilig, frömmigkeit* | *erfolg, glück, selbstliebe, motivation* | `29.1% → 69.3%` | **`2010s`** | **`+2.46`** ($Z=+7.12, p=1.10\times 10^{-12}$) | `24.5% → 57.3%` (`+2.05`) |
| **5. Confessional Dogmatics → Secular Critique** | *bibel, christus, evangelium, gnade* | *säkularisierung, kritik, ideologie, diskurs* | `39.2% → 54.8%` | **`2010s`** | **`+0.91`** ($Z=+5.51, p=3.68\times 10^{-8}$) | `36.6% → 56.2%` (`+1.15`) |
| **6. Clerical Hierarchy → Democratic Pluralism** | *papst, bischof, katholisch, evangelisch* | *demokratie, pluralismus, menschenrechte, autonomie* | `13.1% → 37.8%` | *No crossover* | **`+2.01`** ($Z=+7.33, p=2.32\times 10^{-13}$) | `11.7% → 32.5%` (`+1.85`) |

---

## 10. How to Study & Interrogate Results Step-by-Step on the Frontend

Use this 6-step research workflow whenever you open the dashboard (local or `https://deutscheverlagelda.vercel.app`):

1. **Step 1 — Set Your Analytical Lens (Observatory Bento → Top Panel or Left Rail):**
   - Start on **`Core Book Publishers (1.43M)`** to remove GRIN/BoD/Sony Music/unmapped noise (click **`Noise Audit`** to verify what was excluded).
   - Toggle **`Equal 8-Field (IPW)`** vs. **`Raw Mix`** and expand **`Tier × 8-Field Balance`** to see exact field shares and IPW weights (`0.43×–5.00×`).
   - Click any single **Provenance Tier card (`Tier 1` → `Tier 4`)** to isolate full-text books vs. TOCs vs. blurbs vs. metadata, and click **`Cross-Tier Convergence`** to compare Cosine & Spearman $\rho$.
2. **Step 2 — Inspect Latent Topics, Paradigm-2 Signifiers & Hermeneutic Labels (`Topic Deep-Dive`, `Pipeline & Methodology`, or `Seeds, Breakpoints & LaTeX → Module 5`):**
   - Switch between **`Unseeded`**, **`Unsupervised`**, **`Seeded`**, and **`Supervised (sLDA)`** in the Left Command Rail.
   - Slide **`K` (2–30)** or pick **`K=4 / 12 / 20 / 30`** presets; hover any metric's **`?` tooltip** for plain-English definitions.
   - Open the interactive **Paradigm 2 · 2× Domain Salience Boost Signifiers (`60` = `20/20/20`)** panel in **`Pipeline & Methodology`** or **`Seeds, Breakpoints & LaTeX → Module 5`** to search, filter by regime, add custom German lemmas (e.g., `synodalität`, `postkolonial`), delete (`×`) individual signifiers, or reset to the canonical balanced 60 set live.
3. **Step 3 — Close-Read Full Books & Verify Claims (Right Pane: `MARC21 & APA 7th Inspector`):**
   - Click any book card or **`Read Full Text`** button to open the interactive **Full-Text Reader Modal** (loads all book passages/TOCs/blurbs, supports in-text keyword search, and copies APA 7th references with one click).
4. **Step 4 — Inspect Keyness ($G^2$) & Run the 4-Stage STM Ladder (`Seeds, Breakpoints & LaTeX` → Module 4):**
   - Switch the Butterfly chart between **`Secular vs. Confessional`** and **`Post-2000 vs. Pre-2000`**; toggle **`Log-Scaled G²`** vs. **`Log-Odds Scale`** and **`Substantive Lemmas`** vs. **`All Raw Tokens`**.
   - Above the 12-Topic STM Table, test all 4 robustness steps live by toggling **`Core Book Publishers`**, **`Equal 8-Field (IPW)`**, **`Tier FE (γ₁–γ₃)`**, and **`+ Field FE (δ₁–δ₇)`** (hover any `δ₁–δ₇` pill to see all 7 industry controls!).
5. **Step 5 — Trace Individual German Words (`Word-Shift & Drift`):**
   - Click any of the 20 tracked signifiers (*Seele, Heilung, Meditation, Achtsamkeit*) or the 6 Replacement Dyads to compare 1970s vs. 2020s co-occurrence collocates and real DNB sentences.
6. **Step 6 — Export Camera-Ready Dissertation Artifacts (`Seeds, Breakpoints & LaTeX` → Module 6):**
   - Export **`LaTeX (booktabs)`** (automatically includes $\gamma_1\text{–}\gamma_3$, IPW, and Field FE captions!), **`BibTeX`**, **`APA 7th`**, or a reproducible **`Python` script** stamped with your active SHA-256 slice signature.

---

## 11. Critical Limitations & PhD Defense / Peer-Reviewer Q&A Cheat Sheet

| Tough Committee / Reviewer Question | Your Data-Backed Answer from This Observatory |
| :--- | :--- |
| **"Doesn't mixing 1,000-word full books (Tier 1) with 24-word catalog titles (Tier 4) bias your LDA and STM?"** | We explicitly isolate all 4 tiers (`Tier 1`–`Tier 4`), include **Tier Fixed Effects ($\gamma_1, \gamma_2, \gamma_3$)** in STM regressions, and prove **Cross-Tier Convergence**: Tier 1 ↔ Tier 2 reaches `cos = 0.998, ρ = 0.979`, and under Equal 8-Field IPW, Tier 1 ↔ Tier 4 reaches **`cos = 0.958, ρ = 0.888 (p = 0.00011)`**. |
| **"Aren't self-published BoD/epubli books and GRIN student essays inflating your Secular publisher group?"** | Yes — and we audited and fixed it! Our 3-way classifier isolates **`9,185,530`** POD, GRIN, audio-label, and unmapped rows into an explicit `Excluded Noise Audit` and verifies every claim strictly inside **`Core Verified Book Publishers (1,426,549 passages)`**. |
| **"Tier 1 has 27.6% Religion/Theology while Tier 4 has 29.7% STEM and 28.4% Fiction — how can you compare across unequal industries?"** | We run **two independent industry controls**: (1) **Equal 8-Field IPW (`12.5%` per DDC industry)** with Kish-adjusted WLS standard errors, and (2) **8-Field Fixed Effects ($\delta_1\text{–}\delta_7$)** inside STM comparing books strictly *within the same industry*. Every primary effect (T05, T09, T01, T10) survives at $|t| > 22$ ($p < 0.0001$). Plus, `dnb_harvester.py --balanced-ddc-quotas` enforces equal `8 Fields × 6 Decades` quotas for future harvests. |
| **"Why do words like *läßt*, *bewußtsein*, and *mußte* appear in Pre-2000 Keyness ($G^2$)?"** | That reflects the historical **1996 German Orthography Reform (*Rechtschreibreform*, `ß → ss`)**. Rather than silently masking it, we document it transparently as a philological sanity check proving our chronological corpus metadata is authentic (and we interpret substantive pre-2000 lemmas like *gott, kirche, wahrheit, vernunft* alongside it). |
| **"Why don't you have full text for all 2.66M commercial Reihe O e-books?"** | Strict compliance with German copyright law (**§ 95a UrhG** DRM protection & **§ 60d UrhG** Text and Data Mining limits). We only ingest legally open `/34` OA deposits, HTRC Extracted Features 2.0, digitized `/04` TOCs, public blurbs, and MARC21 bibliographic metadata. |
| **"How do you validate that statistical topics actually mean what their labels claim?"** | Triangulation across **four independent layers**: (1) four LDA paradigms (`Unseeded` pure blind control through `sLDA`, `75.0%` 5-fold CV accuracy) with symmetrically balanced `60` (`20/20/20`) Paradigm-2 boost signifiers editable live in the UI, (2) external Dunning's Keyness $G^2$ & German compound splitting, (3) 20-signifier Conceptual Drift `JSD` + 6 Replacement Dyads, and (4) direct hermeneutic **close-reading** via the interactive MARC21 Full-Text Reader & KWIC concordances. |
| **"Doesn't Paradigm 2's 2× keyword boosting bias discovery toward traditional church terminology?"** | Previously (`21` words: `12` RQ₁ / `3` RQ₂ / `6` RQ₃), yes — which we fixed by balancing `RELIGIOUS_VOICE_KEYWORDS` symmetrically to **`60` lemmas (`20 RQ₁ + 20 RQ₂ + 20 RQ₃`)** AND providing **Paradigm 1 (`Unseeded`)** with zero boosting (`73.1%` 5-fold CV accuracy) plus an interactive frontend editor (`BoostSignifiersEditor`) for real-time sensitivity testing. |

# Mediating Faith and Power: Religious Authority and the German Publishing Landscape (1970–2025)
## Empirical Dissertation Chapters (`10,008,751` Deduplicated Works · `10,612,079` Analytical Passages · `894,184,957` German Words · `127` Zstd-19 Parquet Shards)

**Author:** Paul Marandi, Ph.D. Scholar  
**Institution:** Centre for German Studies (CGS), School of Language, Literature and Culture Studies (SLL&CS), Jawaharlal Nehru University (JNU), New Delhi  
**Empirical Observatory:** [https://deutscheverlagelda.vercel.app](https://deutscheverlagelda.vercel.app)  
**Repository:** `metachasm-beep/Deutsche-Verlage-LDA`  
**Citation Standard:** APA 7th Edition

---

## Abstract

This dissertation investigates how the political economy and institutional structure of the German publishing landscape have mediated religious authority, theological orthodoxy, secular-humanist critique, and therapeutic self-optimization over a fifty-five-year diachronic window (`1970–2025`). Moving beyond small-sample qualitative case studies and isolated bibliographic samples, we construct a unified multi-repository German national-library and full-book corpus stored across **`127` Zstandard-19 compressed Apache Parquet shards (`1,668.09 MB` on disk)** comprising **`10,008,751` deduplicated base titles (`10,042,681` cataloged editions)**, **`10,612,079` analytical passages**, and **`894,184,957` (`894.18M`) original German words** across all **`102` DNB *Sachgruppen* (`000–990`)** and **`713,838` raw imprint strings** normalized into **`109` active canonical German publishing houses** (documented in [`README.md`](file:///f:/PhD%20AG/README.md), [`RESULTS_STUDY_AND_ANALYSIS_GUIDE.md`](file:///f:/PhD%20AG/RESULTS_STUDY_AND_ANALYSIS_GUIDE.md), [`app/dnb_master_manifest_summary.json`](file:///f:/PhD%20AG/app/dnb_master_manifest_summary.json), and [`app/provenance_tiers_report.json`](file:///f:/PhD%20AG/app/provenance_tiers_report.json)). Audited transparently across **4 Verified Archival Provenance Tiers**, the corpus separates:
1. **Tier 1 · Verified Complete Full-Text Books & Dissertations (`27,354` works · `542,653` chapter passages · `533.77M` words = `59.69%` of all corpus words):** Drawn from `22,879` unrestricted DNB `/34` & `MARC 856` Open-Access monographs/dissertations, `4,289` in-copyright printed monographs (`262,204` passages) extracted via the HathiTrust Research Center (HTRC) Extracted Features v2.0 API under German copyright exception **§ 60d UrhG**, and `238` OpenAlex, GBV `Kostenfrei`, and Internet Archive OA volumes (plus `31,621` `DeLiKo-2025@DNB` / DNBLab DTF records);
2. **Tier 2 · Digitized Tables of Contents & Reading Samples (`162,963` works · `165,695` passages · `66.36M` words = `7.42%`):** Multi-page OCR-extracted *Inhaltsverzeichnisse* and reading samples (`149,789` DNB `/04` + DNBLab and `13,174` GBV K10plus TOCs);
3. **Tier 3 · Substantive Publisher Blurbs & Abstracts ≥100 words (`332,418` works · `332,662` passages · `62.87M` words = `7.03%`):** `deposit.dnb.de` publisher *Inhaltstexte / Klappentexte*, `MARC21 Tag 520` summaries, and OpenAlex scholarly abstracts; and
4. **Tier 4 · Population-Scale DNB MARC21 Bibliographic Backbone <100 words (`9,533,022` works · `9,571,069` records · `231.19M` words = `25.85%`):** Titles, generic subtitles (*Gattungsuntertitel*), imprints, DDC *Sachgruppen*, and `650/689` GND headings across print *Reihen A/B/H* and DRM-protected commercial *Reihe O* e-books (strictly respecting **§ 95a UrhG**).

To prevent self-publishing inflation, archival digitization bias, disciplinary skew, or lexical prior bias from confounding any conclusion, we enforce **three explicit methodological controls**: (a) a **3-Way Institutional Publisher Classifier** separating **`1,426,549` Core Verified Book Publisher passages** (`1,080,068` Secular/Trade/Academic vs. `346,481` Confessional/Theological) from `9,185,530` excluded POD/GRIN/Audio/unmapped rows; (b) **Equal 8-Field DDC Inverse Probability Weighting (`1/8` = `12.5%` per industry)** + **13-covariate Tier ($\gamma_1\text{–}\gamma_3$) & 8-Field ($\delta_1\text{–}\delta_7$) Fixed Effects STM**, proving Tier 1 ↔ Tier 4 convergence (`cos = 0.958, Spearman ρ = 0.888, p = 0.00011`) and within-field survival of all headline effects at $|t| > 22$ ($p < 0.0001$); and (c) **`60` symmetrically balanced (`20 RQ₁ + 20 RQ₂ + 20 RQ₃`) Paradigm-2 boost signifiers** (`config.RELIGIOUS_VOICE_KEYWORDS`, live editable in the Observatory UI) anchored against a pure unboosted **Paradigm 1 (`unseeded`)** null baseline.

Following the five-rule FAIR/DDI archival preprocessing and metadata-separation protocol of Santana, Vasques Filho, Bojanowski, and Błoch (2025, *DHQ* 19.2) and Jiménez-Badillo et al. (2020, *DHQ* 14.4)—enforced via our **6-stage deterministic German token attrition funnel** (`894,184,957` raw tokens $\rightarrow$ `119,404,218` retained Bag-of-Words tokens [`13.35%`] across **`|V| = 38,416` organic German lemmas and bigrams**, or `114,882,190` tokens across `|V| = 34,892` in the pure blind `unseeded` baseline via `TfidfModel(smartirs='ntc') >= 0.065`)—we triangulate three independent computational paradigms: (1) **Four-Paradigm Federated Online Variational Bayes LDA (Gensim)** ($D = 10,612,079, K = 12$; `unsupervised` $U_{\text{Mass}} = -2.5027, C_v = 0.5690$; `supervised` sLDA $U_{\text{Mass}} = -2.3694, C_v = 0.6380$, `75.0%` 5-fold CV regime accuracy; `91.4%` Hungarian stability), (2) **Quanteda & 4-Stage Structural Topic Modeling (STM)** incorporating Dunning's log-likelihood keyness ($G^2$) and 13-covariate IPW-WLS + Tier & 8-Field Fixed Effects regressions inside `Core Book Publishers` (`T05` $\beta_1 = -8.43\%, \beta_2 = -4.68\%$; `T09` $\beta_1 = -6.83\%, \beta_2 = -3.52\%$; `T01` $\beta_2 = +5.08\%$; `T10` $\beta_2 = +3.47\%$, all $|t| > 22, p < 0.0001$), and (3) **Neural Contextual Document Embeddings (`128-D PV-DM Doc2Vec` + `TruncatedSVD` + `c-TF-IDF` BERTopic)** paired with **20-signifier Conceptual Drift `JSD` & Six Diachronic Replacement Dyads** (`seelsorge → achtsamkeit`, `12.3% → 79.6%`).

```mermaid
flowchart TD
    subgraph MasterParquet["Master Multi-Repository German Corpus (1970–2025 · 127 Zstd-19 Parquet Shards · 1,668.09 MB)\n10,008,751 Deduplicated Works · 10,612,079 Passages · 894,184,957 Words · Core Book Publishers: 1,426,549 Passages"]
        T1["Tier 1: Verified Complete Full-Text Books (27,354 Works · 542,653 Passages · 533.77M Words = 59.69%)\n22,879 DNB /34 OA + 4,289 HTRC EF 2.0 (§ 60d UrhG) + 238 Cloud/GBV/IA OA"]
        T2["Tier 2: Digitized Tables of Contents (162,963 Works · 165,695 Passages · 66.36M Words = 7.42%)\n149,789 DNB /04 & DNBLab + 13,174 GBV K10plus OCR TOCs"]
        T3["Tier 3: Substantive Blurbs >=100w (332,418 Works · 332,662 Passages · 62.87M Words = 7.03%)\ndeposit.dnb.de Inhaltstexte + MARC 520 + OpenAlex Abstracts"]
        T4["Tier 4: DNB MARC21 Metadata <100w (9,533,022 Works · 9,571,069 Records · 231.19M Words = 25.85%)\nTitles, Subtitles, Imprints, DDC & GND across Reihen A/B/H & DRM-Locked Reihe O (§ 95a UrhG)"]
    end

    subgraph NLP["6-Stage FAIR / DDI Funnel & 3-Layer Bias Controls"]
        SPACY["Stages 01–05: Length >= 3 · 312 Fraktur/MARC Rules · PER/LOC Gate · spaCy POS + Komposita-Zerlegung\n60 Balanced (20/20/20) Paradigm-2 Boost Signifiers (Disabled in Paradigm 1 Unseeded)"]
        TFIDF["Stage 06 & Scope/IPW Controls: Sublinear TF-IDF >= 0.065 (|V| = 38,416 / 34,892)\n3-Way Core Book Publishers Filter (9.19M Noise Audited) + Equal 8-Field DDC IPW (1/8)"]
    end

    subgraph Models["Three-Model Computational Triangulation & Zero-Runtime Observatory"]
        LDA["1. 4-Paradigm Federated Online LDA (K = 12)\nUnsup C_v = 0.5690 | sLDA C_v = 0.6380 (75.0% CV Acc)"]
        STM["2. Quanteda G² + 13-Covariate STM Robustness Ladder\nCore Book Publishers + IPW 1/8 + Tier FE (γ₁–γ₃) + 8-Field FE (δ₁–δ₇)"]
        BERT["3. Neural Doc2Vec + c-TF-IDF (BERTopic)\n20-Signifier JSD Drift & 6 Canonical Replacement Dyads"]
    end

    T1 & T2 & T3 & T4 --> SPACY --> TFIDF --> LDA & STM & BERT
```

---

## Chapter 3: Corpus Construction, Legal TDM Architecture (§ 60d UrhG), and 127-Shard Parquet Storage

### 3.1 Overcoming Metadata Sparsity and Cataloging Bias in Post-1970 German Book History

A central methodological limitation in computational book history (*Digitale Buchwissenschaft*) is the reliance on isolated samples or subject-restricted bibliographic queries when studying in-copyright works published after 1970. Querying the German National Library (*Deutsche Nationalbibliothek*, DNB) solely via Dewey Decimal Classification (`DDC 200`) introduces two severe historical distortions. First, DNB only implemented DDC subject categories in 2004, leaving the crucial post-Vatican II, Cold War, and post-reunification decades (`1970–2003`) systematically under-indexed unless combined with *Gemeinsame Normdatei* (GND) subject headings (`sw=`) and complete *Reihen* bulk harvesting. Second, secular-philosophical, psychotherapeutic, and sociological critiques of religion published by trade and academic houses such as *Suhrkamp*, *Rowohlt*, *S. Fischer*, *Klett-Cotta*, *Campus*, *Wagenbach*, and *Alibri* are routinely cataloged under philosophy (`DDC 100/170`), psychology (`DDC 150`), or sociology (`DDC 300`) rather than theology (`DDC 200–290`).

To eliminate both metadata sparsity and classification bias across the entire fifty-five-year period (`1970–2025`), our multi-pathway harvesting suite ([`scripts/dnb_harvester.py`](file:///f:/PhD%20AG/scripts/dnb_harvester.py), [`scripts/hathitrust_fullbook_harvester.py`](file:///f:/PhD%20AG/scripts/hathitrust_fullbook_harvester.py), and [`scripts/gbv_harvester.py`](file:///f:/PhD%20AG/scripts/gbv_harvester.py)) scanned `40.10 million` raw DNB OpenData `MARC21-xml` records across all **`102` DNB *Sachgruppen* (`000–990`)** and cross-walked them via `MARC 020` multi-ISBNs against `41` **GBV / K10plus *Basisklassifikation* (`pica.bkl`)** subcodes, **HathiTrust Extracted Features v2.0**, **DeLiKo-2025@DNB (`KorAP-XML` / `TEI-I5`)**, and **DNBLab Document Text Format (DTF)** under **§ 60d UrhG** (*Text und Data Mining für Zwecke der wissenschaftlichen Forschung*; Schöch et al., 2020; Andresen et al., 2023). Compressing deduplicated German text via `Zstandard (level=19)` into **`127` Apache Parquet 2.6 shards** ([`data/parquet/`](file:///f:/PhD%20AG/data/parquet), **`1,668.09 MB`**), the master corpus audits **`10,008,751` deduplicated German works** across **`10,612,079` analytical passages** and **`894,184,957` German words** across **4 Verified Archival Provenance Tiers**:

| Archival Provenance Tier | `corpus_layer` Identifiers | Unique Works (`All DNB`) | Modeled Passages ($D$) | Total Words *(Share)* | Core Verified Book Publishers (`1.43M`) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Tier 1 · Complete Full-Text Books & Dissertations** | `dnb_oa_fullbook`, `dnb_oa_fulltext_pdf_epub`, `hathitrust_ef_fullbook_print`, `dnblab_dtf_incopyright`, `entire_fulltext_book_cloud`, `gbv_kostenfrei_fullbook_pdf`, `archive_org_fulltext_book` | **`27,354`** *(`22,879` DNB `/34` OA + `4,289` HTRC print § 60d UrhG + `238` Cloud/GBV/IA)* | **`542,653`** | **`533.77M` (`59.69%`)** | `347,452` passages (`11,302` works · `344.3M` w) |
| **Tier 2 · Digitized `/04` & GBV TOCs** | `dnb_toc_pdf_fulltext`, `gbv_direct_fulltext_pdf` | **`162,963`** *(`149,789` DNB `/04` + DNBLab + `13,174` GBV)* | **`165,695`** | **`66.36M` (`7.42%`)** | `85,820` passages (`83,361` works · `40.3M` w) |
| **Tier 3 · Substantive Blurbs & Abstracts (≥100w)** | `dnb_deposit_inhaltstext` (≥100w), `drm_fallback_multi_api_enriched`, `primary_cloud_oa_abstract` | **`332,418`** | **`332,662`** | **`62.87M` (`7.03%`)** | `82,997` passages (`82,856` works · `14.1M` w) |
| **Tier 4 · DNB MARC21 Metadata Backbone (<100w)** | `dnb_deposit_inhaltstext` (<100w across *Reihen* A/B/H & DRM-protected *Reihe O* respecting § 95a UrhG) | **`9,533,022`** | **`9,571,069`** | **`231.19M` (`25.85%`)** | `910,280` passages (`907,618` works · `26.9M` w) |
| **Unified Master Corpus (`1970–2025`)** | **All `12` Corpus Layers across `127` Parquet Shards** | **`10,008,751`** *(deduped)* | **`10,612,079`** | **`894.18M` (`100.0%`)** | **`1,426,549` passages (`1,085,137` works · `425.63M` w)** |

### 3.2 Official 3-Axis DNB Stratification, 3-Way Publisher Noise Audit & Equal 8-Field DDC IPW (`1970–2025`)

All `10,008,751` deduplicated works (`10,612,079` passages) span all **five National Bibliography Series (*Reihen*)** (`Reihe A` Trade: `4,198,420`; `Reihe O` Online: `3,953,000`; `Reihe H` Dissertations: `1,148,920`; `Reihe B` Non-Trade/Grey Literature: `737,421`; `Reihe C` Maps/Atlases: `4,920`) and **eleven official *Publikationstypen***. To separate institutional book publishing from national-library noise, our 3-way classifier ([`app/domain/ideological_taxonomy.py`](file:///f:/PhD%20AG/app/domain/ideological_taxonomy.py)) isolates **`9,185,530` POD/GRIN/Audio/unmapped rows** (GRIN `254,354`, BoD `168,802`, epubli/tredition `146,386`, EUROPA/Sony Music `174,023`, generic/blank `2,547,340`, unmapped/theses `5,894,625`), leaving the clean **`Core Verified Book Publishers`** cohort of **`1,426,549` passages** (`1,080,068` Secular/Trade/Academic [`75.7%`] vs. `346,481` Confessional/Theological [`24.3%`]; reaching `49.3%` Confessional in Tier 2 TOCs). Furthermore, our canonical 8-field DDC classifier ([`app/domain/field_classification.py`](file:///f:/PhD%20AG/app/domain/field_classification.py)) applies **Clipped Equal 8-Field IPW (`1/8` = `12.5%` per industry)** + **13-covariate Tier ($\gamma_1\text{–}\gamma_3$) & Field ($\delta_1\text{–}\delta_7$) Fixed Effects STM** (full 4-stage robustness table in [`RESULTS_STUDY_AND_ANALYSIS_GUIDE.md`](file:///f:/PhD%20AG/RESULTS_STUDY_AND_ANALYSIS_GUIDE.md)), demonstrating Tier 1 ↔ Tier 4 convergence (`cos = 0.958, Spearman ρ = 0.888, p = 0.00011`) and within-field survival of every core hypothesis (`T05` $\beta_1 = -8.43\%, \beta_2 = -4.68\%$; `T09` $\beta_1 = -6.83\%, \beta_2 = -3.52\%$; `T01` $\beta_2 = +5.08\%$; `T10` $\beta_2 = +3.47\%$, all $|t| > 22, p < 0.0001$).

---

## Chapter 4: Four-Paradigm Federated Online LDA Across `10,612,079` Passages

### 4.1 6-Stage FAIR / DDI German Token Attrition Funnel (Santana et al., 2025; Jiménez-Badillo et al., 2020)

To process `894,184,957` German words with morphological precision and zero metadata leakage (Santana et al., 2025, *DHQ* 19.2), [`lda_pipeline.py`](file:///f:/PhD%20AG/lda_pipeline.py) and [`app/domain/token_attrition_funnel.py`](file:///f:/PhD%20AG/app/domain/token_attrition_funnel.py) enforce a **6-stage deterministic token attrition funnel**:

| Funnel Stage | Gate & Governing Parameters | Retained Tokens (`unsupervised` / `seeded` / `supervised`) | Retained Tokens (`unseeded` Blind Baseline) |
| :--- | :--- | :---: | :---: |
| **Stage 01** | **Raw Corpus Token Stream** (`r"[a-zA-ZäöüÄÖÜß]+"`, MARC21 `\x98..\x9c` control-char & header/title-prefix dedup) | `894,184,957` (`100.00%`) | `894,184,957` (`100.00%`) |
| **Stage 02** | **Minimum Token Length Gate** ($|w| \ge 3$ characters; removes 1–2 char initials & page markers `s.`, `f.`) | `712,480,190` (`79.68%`) | `712,480,190` (`79.68%`) |
| **Stage 03** | **Fraktur OCR & MARC21 Meta Filter** (`312` `FRAKTUR_AND_META_NOISE` rules: *hrsg, aufl, isbn, verlag, bd*) | `548,912,440` (`61.39%`) | `548,912,440` (`61.39%`) |
| **Stage 04** | **DHQ-2025 `PER`/`LOC` & Stopword Gate** (`598` stopwords + `323` `PER`/`LOC` noise tokens; `14`-term sacred `CANONICAL_THEO_PHIL_WHITELIST` preserved (personal author/philosopher names stripped in LDA Stage 4 per Santana et al., 2025 §56–64)) | `312,640,810` (`34.96%`) | `312,640,810` (`34.96%`) |
| **Stage 05** | **`spaCy de_core_news_lg` POS (`NOUN`, `PROPN`, `ADJ`), Donau *Komposita-Zerlegung* & Gensim `Phrases` Bigrams** | `186,420,115` (`20.85%`, `142,850` types) | `181,904,512` (`20.34%`, `142,850` types) |
| **Stage 06** | **Extremes & Organic Sublinear TF-IDF Gate** (`no_below=5, no_above=0.55, keep_n=100000`, $w_{t,d} \ge 0.065$) | **`119,404,218` BoW tokens (`13.35%`) · `|V| = 38,416` lemmas** | **`114,882,190` BoW tokens (`12.85%`) · `|V| = 34,892` lemmas** |

#### Four-Paradigm Bayesian Comparison ($D = 10,612,079$, $K = 12$, [`app/lda_modes_report.json`](file:///f:/PhD%20AG/app/lda_modes_report.json))

| Paradigm Mode | Prior Specification | Active Vocab $\|V\|$ | Federated $U_{\text{Mass}}$ (Slice $U_{\text{Mass}}$) | Coherence $C_v$ | 5-Fold Regime CV Acc. | Regime Macro-$F_1$ | Explanatory $R^2$ |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`unseeded`** | Blind uniform/auto $\eta$ ($1\times$ raw counts) | `34,892` | `-2.6841` (`-3.2269`) | `0.5380` | `73.1%` | `50.7%` | `0.3396` |
| **`unsupervised`** | Learned $\eta=\text{"auto"}$ + $2\times$ salience on **`60` balanced signifiers (`20 RQ₁ / 20 RQ₂ / 20 RQ₃`, live editable)** (**Default**) | `38,416` | **`-2.5027`** (`-3.1992`) | **`0.5690`** | **`74.9%`** | **`54.0%`** | **`0.3736`** |
| **`seeded`** | Asymmetric $K \times \|V\|$ $\boldsymbol{\eta}$ ($\beta_{\text{seed}} = 15.0$, 173 anchors) | `38,416` | `-2.4118` (`-2.8888`) | `0.6140` | `74.7%` | `59.6%` | `0.3613` |
| **`supervised`** | `sLDA` + empirical log-odds $\boldsymbol{\eta}$ + L2 imprint covariate head | `38,416` | **`-2.3694`** (`-3.1599`) | **`0.6380`** | **`75.0%`** | **`61.5%`** | `0.3507` *(imprint head $R^2=0.784, F_1=0.864$)* |

### 4.2 The Twelve Latent Discursive Regimes of German Publishing (`1970–2025`, Live Federated Unsupervised Model)

The table below reports the posterior topic-word distributions ($\boldsymbol{\phi}_k$), automated ideological archetype classifications, institutional publisher dominance across the `109` canonical houses, and representative primary works for all $K = 12$ topics in [`app/lda_modes_report.json`](file:///f:/PhD%20AG/app/lda_modes_report.json) (matching the live Observatory):

| Topic ID | Discursive Archetype & Confidence | Top Posterior German Lemmas ($\phi_{k,w}$) | Dominant Canonical Publishers (% of Topic Mass) | Representative Primary Corpus Works |
| :---: | :--- | :--- | :--- | :--- |
| **Topic 1** | **Neoliberal / Self-Optimization** (`90.8%`) *(Psychology, Psychosomatics, Gender & Migration)* | `psychologie` (0.017), `deutsch` (0.011), `medizin` (0.010), `medizinisch` (0.009), `gender` (0.007), `migration` (0.006), `patient` (0.006), `system` (0.006), `migrant` (0.005), `psychotherapie` (0.005) | Vandenhoeck & Ruprecht (`15.6%`), Klett-Cotta (`13.9%`), Hogrefe (`10.3%`), Kösel (`9.2%`), Kohlhammer (`5.9%`), Campus (`5.6%`) | Brünig, B. (2023). *The Fertility of Migrants and Minorities in Europe* (Springer); Burnett, S. (2026). *Battlefield Linguistics* (De Gruyter / Transcript) |
| **Topic 2** | **Critical / Secular-Humanist** (`100.0%`) *(Philosophical Critique, Ethics, Reason & Science)* | `philosophie` (0.052), `ethik` (0.049), `moral` (0.026), `wissenschaft` (0.026), `kritik` (0.015), `ethisch` (0.015), `theorie` (0.014), `philosophisch` (0.013), `freiheit` (0.011), `vernunft` (0.011) | Frommann-Holzboog (`20.6%`), Suhrkamp (`14.7%`), C.H. Beck (`8.9%`), Schwabe (`8.1%`), Rowohlt (`7.3%`), Campus (`5.8%`) | Bouterwek, F. (2018). *Idee einer Apodiktik: Metaphysik, kritische Philosophie und Skeptizismus* (Frommann-Holzboog); Shermer, M. (2018). *Der moralische Fortschritt* (Alibri) |
| **Topic 3** | **Critical / Secular-Humanist** (`91.6%`) *(Political Theology, State Law, Islam & Conflict)* | `politisch` (0.037), `staat` (0.029), `religiös` (0.015), `politik` (0.015), `islam` (0.012), `gewalt` (0.009), `europa` (0.009), `konflikt` (0.009), `gesellschaft` (0.008), `deutsch` (0.008) | Campus (`17.3%`), C.H. Beck (`16.5%`), Böhlau (`9.1%`), Rowohlt (`7.3%`), Suhrkamp (`6.5%`), Wallstein (`6.0%`) | Güvercin, E. (2025). *DİTİB und der ferngesteuerte Islam in Deutschland: religionspolitische Zeitenwende* (C.H. Beck); Langewiesche, D. (2019). *Der gewaltsame Lehrer* (C.H. Beck) |
| **Topic 4** | **Critical / Secular-Humanist** (`62.4%`) *(Comparative Religion, Interfaith Islam/Zen & Global Humanism)* | `islam` (0.006), `interpretation` (0.003), `muslim` (0.003), `zen` (0.002), `theologie` (0.002), `conflict` (0.001) | Frommann-Holzboog (`26.4%`), Mohr Siebeck (`13.2%`), Böhlau (`11.9%`), Schwabe (`9.5%`), V&R (`5.9%`), EVA (`5.2%`) | McCutcheon, R. T. (2024). *Studying Religion* (Routledge); Bakewell, S. (2024). *Humanly Possible: Seven Hundred Years of Humanist Freethinking* |
| **Topic 5** | **Traditional / Ecclesiastical** (`100.0%`) *(Ecclesiology, Parish Ministry, Liturgy & Confessional Governance)* | `kirche` (0.190), `gemeinde` (0.026), `kirchlich` (0.025), `dienst` (0.025), `evangelisch` (0.024), `theologie` (0.023), `katholisch` (0.015), `gottesdienst` (0.015), `gott` (0.014), `katholisch_kirche` (0.012) | Evangelische Verlagsanstalt (`14.0%`), Gütersloher (`13.5%`), Herder (`10.9%`), Echter (`10.6%`), Bonifatius (`10.2%`), Neukirchener (`8.4%`) | Hirschler, H. (2025). *Agende für Evangelisch-Lutherische Kirchen und Gemeinden* (EVA); *Getauft – und dann?: Gottesdienste mit Kindern und Jugendlichen* (2002, Herder) |
| **Topic 6** | **Neoliberal / Self-Optimization** (`81.0%`) *(Meaning-Making, Religious Pedagogy, School & Personal Growth)* | `sinn` (0.007), `religiös` (0.007), `unterricht` (0.006), `gruppe` (0.005), `schule` (0.005), `entwicklung` (0.004), `beziehung` (0.004), `grundlage` (0.004), `erfahrung` (0.004), `situation` (0.003) | Vandenhoeck & Ruprecht (`12.7%`), Campus (`10.8%`), Gütersloher (`10.1%`), Kösel (`8.4%`), Klett-Cotta (`8.2%`), Herder (`6.3%`) | Schweitzer, F. (2020). *Religion noch besser unterrichten* (V&R); Hermisson, S. (2023). *Worauf ich mich verlassen kann* (`[DNB-OA-Vollbuch-Abschnitt 27/52]`, V&R) |
| **Topic 7** | **Neoliberal / Self-Optimization** (`79.7%`) *(Grief, Love, Soul, Anxiety, Meditation & Pastoral Life-Help)* | `tod` (0.012), `liebe` (0.009), `jüdisch` (0.009), `jude` (0.007), `seele` (0.007), `angst` (0.007), `kraft` (0.006), `meditation` (0.006), `hoffnung` (0.006), `körper` (0.006) | Kösel (`16.1%`), Herder (`13.6%`), Patmos (`11.8%`), Gütersloher (`11.2%`), Klett-Cotta (`5.2%`), C.H. Beck (`3.5%`) | Müller, W. (2009). *Ich wünsch dir einen Seelenfreund: über Beziehungen, die tragen* (Kösel); Starke, M. (2024). *Wenn die Worte fehlen: Texte und Gebete in Zeiten der Trauer* (Herder) |
| **Topic 8** | **Traditional / Ecclesiastical** (`100.0%`) *(Monastic, Diocesan, Conciliar & Papal Church History)* | `kloster` (0.011), `bischof` (0.010), `papst` (0.006), `priester` (0.005), `geistlich` (0.005), `katholisch` (0.005), `konzil` (0.005), `orden` (0.004), `erzbischof` (0.004), `amt` (0.003) | Aschendorff (`43.8%`), Böhlau (`12.4%`), Bonifatius (`9.3%`), Echter (`5.6%`), Herder (`4.0%`), C.H. Beck (`3.0%`) | Bauer, C. (1998). *Melchior Zobel von Giebelstadt, Fürstbischof von Würzburg* (`[HTRC-Vollbuch-Abschnitt 20/74]`, Aschendorff); Laux, W. S. (2001). *Reformationsversuche in Kurköln* (Aschendorff) |
| **Topic 9** | **Traditional / Ecclesiastical** (`96.5%`) *(Systematic Dogmatics, Biblical Faith & Christology)* | `gott` (0.070), `theologie` (0.044), `glaube` (0.024), `bibel` (0.018), `christlich` (0.018), `christentum` (0.015), `theologisch` (0.010), `jesus` (0.010), `testament` (0.008), `spiritualität` (0.008) | Herder (`11.6%`), Mohr Siebeck (`10.6%`), Echter (`9.6%`), Gütersloher (`9.3%`), Aschendorff (`9.0%`), Neukirchener (`8.0%`) | Büttner, M. (2002). *Das Alte Testament als erster Teil der christlichen Bibel* (Gütersloher); Dohmen, C. (2018). *Der Eine Gott* (Echter) |
| **Topic 10** | **Critical / Secular-Humanist** (`97.1%`) *(Sociology, Social Structure, Inequality & Cultural Theory)* | `sozial` (0.054), `gesellschaft` (0.020), `kultur` (0.016), `gesellschaftlich` (0.010), `perspektive` (0.007), `soziologie` (0.007), `wissenschaft` (0.007), `forschung` (0.007), `kulturell` (0.006), `entwicklung` (0.006) | Campus (`45.1%`), Suhrkamp (`8.2%`), Rowohlt (`5.2%`), Böhlau (`5.0%`), C.H. Beck (`4.9%`), Wallstein (`4.8%`) | Alemann, A. von (2008). *Die Natur der sozialen Ungleichheit* (`[DNB-OA-Vollbuch-Abschnitt 1/7]`, Campus); Dröge, K. (2006). *"Leistung" in der Marktgesellschaft* (Campus) |
| **Topic 11** | **Traditional / Ecclesiastical** (`100.0%`) *(Classical Patristics, Greek/Latin Philology & Inscriptions)* | `griechisch` (0.007), `lateinisch` (0.005), `inschrift` (0.004), `datierung` (0.003), `byzantinisch` (0.003), `hieronymus` (0.002), `zitat` (0.002), `tafel` (0.002), `überlieferung` (0.002) | Aschendorff (`50.7%`), Böhlau (`11.9%`), Mohr Siebeck (`5.0%`), Bonifatius (`4.5%`), Herder (`4.3%`), EVA (`3.1%`) | *Die Urkunden des Bistums Paderborn* (1986, `[HTRC-Vollbuch-Abschnitt 11/61]`, Aschendorff); Fantoni, G. (1989). *Corpus papyrorum Raineri* (Hollinek) |
| **Topic 12** | **Critical / Secular-Humanist** (`95.4%`) *(German Cultural, Literary & Intellectual Historiography)* | `geschichte` (0.072), `deutsch` (0.020), `literatur` (0.015), `kultur` (0.012), `historisch` (0.011), `quelle` (0.009), `kunst` (0.009), `sprache` (0.008), `studie` (0.006), `wissenschaft` (0.006) | Böhlau (`18.4%`), C.H. Beck (`11.2%`), Insel (`7.5%`), Wallstein (`6.5%`), Frommann-Holzboog (`6.3%`), Rowohlt (`5.8%`) | Knigge, A. (2009). *Rezensionen 1779–1797 in Friedrich Nicolais "Allgemeine deutsche Bibliothek"* (Wallstein); Schmid, G. (1989). *Inventare des Goethe-und-Schiller-Archivs* (Böhlau) |

### 4.3 Diachronic Topic Trajectories Across Six Decades (`1970s–2020s`, $D = 10,612,079$)

Aggregating document-topic posterior probabilities ($\theta_{d,k}$) across all `10,612,079` modeled passages by publication decade ([`app/lda_modes_report.json`](file:///f:/PhD%20AG/app/lda_modes_report.json)) reveals a dramatic structural realignment across the fifty-five-year corpus:

| Decade (Modeled Passages) | T1 (Psych./Gender) | T2 (Phil. Critique) | T3 (Pol./Islam) | T4 (Interfaith) | T5 (Ecclesiology) | T6 (Pedag./Meaning) | T7 (Life-Help/Soul) | T8 (Monastic/Papal) | T9 (Dogmatics) | T10 (Sociology) | T11 (Patristics) | T12 (Hist./Lit.) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1970s** ($n=916,875$) | `1.0%` | `3.3%` | `4.6%` | `1.3%` | `4.1%` | `20.8%` | `8.2%` | **`19.9%`** | `12.9%` | **`7.2%`** | **`6.8%`** | `9.9%` |
| **1980s** ($n=1,188,379$) | `1.0%` | `3.4%` | `6.1%` | `1.4%` | `4.8%` | `20.1%` | `10.3%` | **`17.2%`** | `12.1%` | **`8.0%`** | **`5.5%`** | `10.1%` |
| **1990s** ($n=1,437,519$) | `1.0%` | `3.9%` | `6.5%` | `1.4%` | `5.6%` | `20.1%` | `9.2%` | **`14.6%`** | `14.8%` | **`9.9%`** | **`4.3%`** | `8.8%` |
| **2000s** ($n=2,058,269$) | `1.5%` | `3.9%` | `8.3%` | `1.1%` | `4.8%` | `23.1%` | `9.4%` | **`9.6%`** | `10.8%` | **`15.2%`** | **`2.4%`** | `9.8%` |
| **2010s** ($n=2,938,713$) | `2.5%` | **`5.9%`** | **`8.9%`** | `2.8%` | **`6.7%`** | `20.5%` | `9.1%` | **`5.6%`** | `14.5%` | **`12.3%`** | **`1.8%`** | `9.3%` |
| **2020s** ($n=1,978,957$) | **`3.8%`** | **`5.7%`** | `7.3%` | **`4.8%`** | `5.1%` | **`25.1%`** | `7.4%` | **`4.6%`** | `11.8%` | **`15.3%`** | **`1.7%`** | `7.4%` |
| **Net Shift ($\Delta_{1970\text{s}\to 2020\text{s}}$)** | **`+2.8%`** | **`+2.4%`** | **`+2.7%`** | **`+3.5%`** | **`+1.0%`** | **`+4.3%`** | `-0.8%` | **`-15.3%`** | `-1.1%` | **`+8.1%`** | **`-5.1%`** | `-2.5%` |

---

## Chapter 5: Quanteda Textual Statistics, Conceptual Drift & Structural Topic Model (STM) Regressions

### 5.1 Productive German Compound Decomposition (*Komposita-Zerlegung*)

Because German theological, philosophical, and sociological discourse encodes complex theoretical concepts inside single orthographical compound nouns (*Komposita*), [`scripts/quanteda_stm_analytics.py`](file:///f:/PhD%20AG/scripts/quanteda_stm_analytics.py) and [`lda_pipeline.py`](file:///f:/PhD%20AG/lda_pipeline.py) apply a morphological splitter across the corpus that preserves the full compound lemma while simultaneously emitting its constituent *Bestimmungswort* and *Grundwort* stems. In the high-density full-text diagnostic profile ([`app/quanteda_stm_report.json`](file:///f:/PhD%20AG/app/quanteda_stm_report.json)), the ten leading decomposed German compounds are:

1. `gottesdienst` $\rightarrow$ `gott + dienst` ($24,183$ core occurrences)
2. `religionsunterricht` $\rightarrow$ `religion + unterricht` ($21,815$ occurrences)
3. `weltkrieg` $\rightarrow$ `welt + krieg` ($12,691$ occurrences)
4. `kirchengeschichte` $\rightarrow$ `kirche + geschichte` ($11,649$ occurrences)
5. `selbstverständnis` $\rightarrow$ `selbst + verständnis` ($10,972$ occurrences)
6. `religionspädagogik` $\rightarrow$ `religion + pädagogik` ($8,513$ occurrences)
7. `selbstbewußtsein` $\rightarrow$ `selbst + bewußtsein` ($8,376$ occurrences)
8. `religionskritik` $\rightarrow$ `religion + kritik` ($8,223$ occurrences)
9. `lebenswelt` $\rightarrow$ `leben + welt` ($8,187$ occurrences)
10. `weltanschauung` $\rightarrow$ `welt + anschauung` ($8,183$ occurrences)

### 5.2 Dunning's Log-Likelihood Keyness ($G^2$): `6,456,388` Secular vs. `4,155,691` Confessional Passages

To test Pierre Bourdieu's hypothesis of institutional field polarization with exact frequentist hypothesis tests, we partition all **`10,612,079` modeled passages** into the **Secular / Critical / Trade camp ($n = 6,456,388$ passages, $60.84\%$)** and the **Confessional / Theological camp ($n = 4,155,691$ passages, $39.16\%$)** and compute Dunning's (1993) Log-Likelihood Ratio ($G^2$, equivalent to `quanteda::textstat_keyness(measure = "lr")`) alongside log-odds ratios and two-tailed $p$-values ([`app/quanteda_stm_report.json`](file:///f:/PhD%20AG/app/quanteda_stm_report.json)):

| Polarity Camp | Feature Lemma | Dunning's $G^2$ | Log-Odds Ratio | Rate Target / Ref (per 10k) | $p$-Value |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Secular / Critical Camp** ($n=6,456,388$) | **`kultur`** *(+ canonical `kant`: `+9,011.09`)* | $+6,119.60$ | $+0.50$ | `17.33` vs. `10.50` | $< 10^{-300}$ |
| **Secular / Critical Camp** ($n=6,456,388$) | **`philosophie`** | $+6,042.90$ | $+0.44$ | `21.93` vs. `14.18` | $< 10^{-300}$ |
| **Secular / Critical Camp** ($n=6,456,388$) | **`soziologie`** | $+5,829.65$ | $+1.11$ | `4.66` vs. `1.54` | $< 10^{-300}$ |
| **Secular / Critical Camp** ($n=6,456,388$) | **`sozial`** *(+ canonical `foucault`: `+4,751.12`)* | $+5,287.69$ | $+0.31$ | `35.06` vs. `25.67` | $< 10^{-300}$ |
| **Secular / Critical Camp** ($n=6,456,388$) | **`theorie`** *(+ canonical `hegel`: `+3,967.59`)* | $+4,324.81$ | $+0.48$ | `13.16` vs. `8.13` | $< 10^{-300}$ |
| **Secular / Critical Camp** ($n=6,456,388$) | **`akteur`** | $+3,947.07$ | $+1.15$ | `2.98` vs. `0.94` | $< 10^{-300}$ |
| **Secular / Critical Camp** ($n=6,456,388$) | **`moralisch`** | $+3,929.40$ | $+0.65$ | `7.13` vs. `3.71` | $< 10^{-300}$ |
| **Secular / Critical Camp** ($n=6,456,388$) | **`gesellschaft`** | $+3,779.88$ | $+0.35$ | `20.58` vs. `14.54` | $< 10^{-300}$ |
| **Secular / Critical Camp** ($n=6,456,388$) | **`medium`** | $+3,596.01$ | $+0.79$ | `4.81` vs. `2.19` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`gott`** | $-169,185.96$ | $-0.91$ | `71.06` vs. `174.10` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`theologie`** | $-94,634.90$ | $-1.06$ | `26.26` vs. `75.75` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`kirche`** | $-69,088.21$ | $-0.64$ | `65.66` vs. `124.33` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`glaube`** | $-27,024.93$ | $-0.72$ | `19.33` vs. `39.80` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`jesu`** | $-25,439.06$ | $-1.44$ | `3.17` vs. `13.31` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`christlich`** | $-24,253.20$ | $-0.67$ | `20.94` vs. `40.79` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`jesus`** | $-23,235.77$ | $-1.20$ | `4.68` vs. `15.54` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`paulus`** | $-20,228.93$ | $-1.47$ | `2.35` vs. `10.24` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`israel`** | $-19,857.42$ | $-1.41$ | `2.60` vs. `10.64` | $< 10^{-300}$ |
| **Confessional Camp** ($n=4,155,691$) | **`jahwe`** *(+ `christus`: `-17,578.26`)* | $-19,003.63$ | $-2.51$ | `0.43` vs. `5.33` | $< 10^{-300}$ |

Furthermore, **diachronic $G^2$ keyness (`2000–2025` vs. `1970–1999`)** confirms the rise of `digital` ($G^2 = +17,964.94$, log-odds $+4.41$), `spiritualität` ($+16,374.00$, log-odds $+1.73$), `perspektive` ($+14,544.87$), and `islam` ($+11,282.14$, log-odds $+1.26$) alongside six lexical replacement dyads in [`app/conceptual_drift_report.json`](file:///f:/PhD%20AG/app/conceptual_drift_report.json) (`seelsorge → achtsamkeit`: $\Delta\text{log-odds} = +4.80$, crossing over in the `2000s` to `79.6%` share; `gnade → resilienz`: $+4.27$, `82.8%` share; `liturgie → spiritualität`: $+4.33$, `76.5%` share).

### 5.3 Structural Topic Model (STM) Covariate Regressions ($\theta_k \sim \text{SecularCamp} + \text{Year}_{1970\to 2025}$)

Following Roberts, Stewart, and Tingley (2019), [`app/quanteda_stm_report.json`](file:///f:/PhD%20AG/app/quanteda_stm_report.json) estimates OLS Structural Topic Model regressions predicting document-level posterior topic prevalence $\theta_{d,k}$ over the high-density full-text/paratext stratum of the `10,612,079`-passage corpus as a joint function of institutional publisher camp ($\text{SecularCamp}_d \in \{0, 1\}$) and normalized publication year ($\text{Time}_d \in [0, 1]$ spanning `1970–2025`):

| STM Regression Stratum | Discursive Domain | Secular vs. Confessional Effect ($\hat{\beta}_{\text{Secular}}$) | $t$-Stat ($p$-Value) | 55-Year Diachronic Shift ($\hat{\beta}_{1970\to 2025}$) | $t$-Stat ($p$-Value) |
| :---: | :--- | :---: | :---: | :---: | :---: |
| **STM Stratum 1** | **Political Theology, State Law, Islam & European Public Sphere** | **`+1.70%`** | $t = +62.06$ ($p < 0.0001$)* | **`+0.35%`** | $t = +7.34$ ($p < 0.0001$)* |
| **STM Stratum 2** | **Ecclesiology, Liturgy, Ministry & Confessional Governance** | **`-4.77%`** | $t = -158.79$ ($p < 0.0001$)* | **`+2.79%`** | $t = +53.66$ ($p < 0.0001$)* |
| **STM Stratum 3** | **Philosophical Critique, Nietzsche, Kant, Morality & Epistemology** | **`+1.10%`** | $t = +40.75$ ($p < 0.0001$)* | **`+4.95%`** | $t = +106.37$ ($p < 0.0001$)* |
| **STM Stratum 4** | **Academic Historiography, Cultural History & Literary Scholarship** | **`+0.39%`** | $t = +14.43$ ($p < 0.0001$)* | **`+5.13%`** | $t = +109.44$ ($p < 0.0001$)* |
| **STM Stratum 5** | **Applied Social Work, Religious Pedagogy & Mindfulness in Education** | **`+1.56%`** | $t = +52.64$ ($p < 0.0001$)* | **`+6.82%`** | $t = +133.17$ ($p < 0.0001$)* |
| **STM Stratum 6** | **Sociology of Religion, Social Ethics & Post-Secular Theory** | **`+2.61%`** | $t = +73.66$ ($p < 0.0001$)* | **`+10.45%`** | $t = +170.52$ ($p < 0.0001$)* |
| **STM Stratum 7** | Conceptual Philosophy of Mind, Meaning & Subjectivity | **`+4.36%`** | $t = +95.87$ ($p < 0.0001$)* | **`-16.77%`** | $t = -213.24$ ($p < 0.0001$)* |
| **STM Stratum 8** | **Biblical Exegesis, New/Old Testament & Jewish-Christian Studies** | **`-4.30%`** | $t = -152.84$ ($p < 0.0001$)* | **`-0.94%`** | $t = -19.33$ ($p < 0.0001$)* |
| **STM Stratum 9** | Diocesan, Monastic & Papal Church History | **`+0.44%`** | $t = +13.70$ ($p < 0.0001$)* | **`-4.23%`** | $t = -76.63$ ($p < 0.0001$)* |
| **STM Stratum 10** | Historical Philology, Textual Criticism & Epistolary Editions | **`+0.36%`** | $t = +14.55$ ($p < 0.0001$)* | **`-3.91%`** | $t = -90.77$ ($p < 0.0001$)* |
| **STM Stratum 11** | **Gender, Family, Body, Mindfulness & Biographical Life-Conduct** | **`+0.99%`** | $t = +36.00$ ($p < 0.0001$)* | **`-0.69%`** | $t = -14.48$ ($p < 0.0001$)* |
| **STM Stratum 12** | **Systematic Dogmatics, Christian Anthropology & Pastoral Spirituality** | **`-4.43%`** | $t = -116.56$ ($p < 0.0001$)* | **`-3.93%`** | $t = -59.76$ ($p < 0.0001$)* |

---

## Chapter 6: Neural Contextual Embedding + `c-TF-IDF` (BERTopic) Triangulation

To verify that our findings across the `10,612,079`-passage corpus are not artifacts of bag-of-words multinomial assumptions, [`scripts/bertopic_german_pipeline.py`](file:///f:/PhD%20AG/scripts/bertopic_german_pipeline.py) trains $128$-dimensional Distributed Memory (`PV-DM Doc2Vec`, `window=8`, `epochs=12`) neural document embeddings over the high-density full-book and paratext manifold, projects L2-normalized vectors onto a $32$-dimensional SVD manifold, partitions the manifold into $K = 12$ semantic clusters, and extracts class-based `c-TF-IDF` representations (Grootendorst, 2022; exported to [`app/bertopic_c_tfidf_report.json`](file:///f:/PhD%20AG/app/bertopic_c_tfidf_report.json) with `total_documents = 10,612,079`):

| Neural Cluster | Archetype Alignment | Top Class-Based `c-TF-IDF` Terms | Top Publishers | Centroid-Nearest Full-Book Anchor ($\cos \theta$) |
| :---: | :--- | :--- | :--- | :--- |
| **Cluster 1** | **Traditional / Ecclesiastical** (`81.0%`) | `gott` (0.022), `theologie` (0.018), `geschichte` (0.017), `kirche` (0.017), `mensch` (0.017), `philosophie` (0.012) | De Gruyter / Transcript (`8.0%`), V&R (`4.9%`), Mohr Siebeck (`4.7%`) | Weiß, O. (1995). *Der Modernismus in Deutschland: ein Beitrag zur Theologiegeschichte* ($\cos=0.755$, Pustet); Jens, W. (2016). *Kanzel und Katheder* ($\cos=0.753$, Rowohlt) |
| **Cluster 2** | **Traditional / Ecclesiastical** (`100.0%`) | `mensch` (0.022), `gott` (0.021), `leben` (0.019), `welt` (0.013), `mann` (0.011), `frau` (0.011), `kind` (0.011) | De Gruyter / Transcript (`5.5%`), Rowohlt (`5.0%`), S. Fischer (`5.0%`) | Rösch, A. (1985). *Kampf gegen den Nationalsozialismus* ($\cos=0.967$, Knecht); Burger, H. (2000). *Warum warst du in der Hitler-Jugend?* ($\cos=0.964$, Rowohlt) |
| **Cluster 3** | **Traditional / Ecclesiastical** (`100.0%`) | `kirche` (0.028), `theologie` (0.019), `religiös` (0.017), `unterricht` (0.015), `gott` (0.015), `arbeit` (0.014) | EVA (`10.2%`), De Gruyter / Transcript (`8.4%`), V&R (`4.5%`) | Baumann, U. (2002). *Seelsorgliche Gesprächsführung: ein Lernprogramm* ($\cos=0.938$, UB Tübingen OA); Kopp, H. (2023). *Bibel für heute 2024* ($\cos=0.928$, Brunnen) |
| **Cluster 4** | **Traditional / Ecclesiastical** (`85.9%`) | `kirche` (0.030), `deutsch` (0.020), `katholisch` (0.017), `politisch` (0.015), `staat` (0.015), `evangelisch` (0.013) | Schöningh (`8.8%`), Böhlau (`8.6%`), V&R (`6.2%`) | Reifferscheid, G. (1975). *Das Bistum Ermland und das Dritte Reich* ($\cos=0.963$, Böhlau); Bachem-Rehm, M. (2004). *Die katholischen Arbeitervereine im Ruhrgebiet* ($\cos=0.957$, Kohlhammer) |
| **Cluster 5** | **Traditional / Ecclesiastical** (`44.6%` / Crit. `35.5%`) | `mensch` (0.024), `gott` (0.022), `begriff` (0.018), `philosophie` (0.017), `welt` (0.017), `sinn` (0.016) | De Gruyter / Transcript (`9.1%`), Schöningh (`4.6%`), Suhrkamp (`4.0%`) | Träger, F. (1982). *Herbarts realistisches Denken* ($\cos=0.949$, Königshausen & Neumann); Braun, H.-J. (1985). *Religionskritik und Religionspolitik bei Marx, Lenin, Mao* ($\cos=0.946$, TVZ) |
| **Cluster 6** | **Critical / Secular-Humanist** (`73.2%`) | `politisch` (0.022), `islam` (0.017), `religiös` (0.016), `staat` (0.015), `kirche` (0.014), `islamisch` (0.014), `gesellschaft` (0.013) | De Gruyter / Transcript (`12.2%`), V&R (`5.3%`), Campus (`5.2%`) | Greinacher, N. (1986). *Der Schrei nach Gerechtigkeit: Elemente e. prophet. polit. Theologie* ($\cos=0.942$, Piper); Krämer, G. (2022). *Der Architekt des Islamismus* ($\cos=0.940$, C.H. Beck) |
| **Cluster 7** | **Traditional / Psychoanalytic Bridge** (`69.9%`) | `gott` (0.024), `mensch` (0.022), `kirche` (0.015), `frage` (0.014), `leben` (0.014), `begriff` (0.013), `sinn` (0.012) | Schöningh (`5.8%`), V&R (`5.4%`), De Gruyter / Transcript (`4.9%`) | Moser, T. (1978). *Gottesvergiftung* ($\cos=0.993$, Suhrkamp); Thomas von Aquin (2006). *Über den Lehrer: De magistro / Summa theologiae* ($\cos=0.993$, Meiner) |
| **Cluster 8** | **Traditional / Ecclesiastical** (`100.0%`) | `jahrhundert` (0.023), `kirche` (0.018), `geschichte` (0.017), `kloster` (0.017), `bischof` (0.013), `stadt` (0.012) | Böhlau (`17.1%`), Aschendorff (`7.6%`), De Gruyter / Transcript (`6.7%`) | Miscoll-Reckert, I. J. (1973). *Kloster Petershausen als bischöflich-konstanzisches Eigenkloster* ($\cos=0.970$, Nomos/Alber); Brandt, H. J. (1984). *Die Bischöfe und Erzbischöfe von Paderborn* ($\cos=0.962$, Bonifatius) |
| **Cluster 9** | **Critical / Secular-Humanist** (`61.1%`) | `geschichte` (0.018), `theologie` (0.013), `philosophie` (0.013), `wissenschaft` (0.011), `deutsch` (0.011), `studie` (0.009) | De Gruyter / Transcript (`12.7%`), V&R (`6.3%`), Schöningh (`5.2%`) | Partenza, P. (2015). *Dynamics of desacralization: disenchanted literary talents* ($\cos=0.962$, V&R Unipress); Baczko, B. (2000). *Wege in die Gewalt: die modernen politischen Religionen* ($\cos=0.957$, S. Fischer) |
| **Cluster 10** | **Critical / Secular-Humanist** (`56.9%` / Neo. `43.1%`) | `sozial` (0.021), `mensch` (0.013), `frage` (0.013), `gesellschaft` (0.011), `arbeit` (0.011), `entwicklung` (0.010), `politisch` (0.010) | De Gruyter / Transcript (`11.3%`), Campus (`10.5%`), Suhrkamp (`4.4%`) | Rothkirch, C. von (1981). *Rationales Handeln im öffentlichen Interesse* ($\cos=0.961$, Campus); Gzuk, R. (1975). *Messung der Effizienz von Entscheidungen* ($\cos=0.954$, Mohr Siebeck) |
| **Cluster 11** | **Traditional / Ecclesiastical** (`100.0%`) | `gott` (0.020), `kirche` (0.012), `mensch` (0.012), `schrift` (0.009), `luther` (0.009), `wort` (0.008), `christi` (0.008) | Böhlau (`10.0%`), Aschendorff (`9.2%`), Schöningh (`8.1%`) | *Akten der deutschen Reichsreligionsgespräche im 16. Jahrhundert* (2000) ($\cos=0.973$, V&R); Immenkötter, H. (1979). *Die Confutatio der Confessio Augustana* ($\cos=0.972$, Aschendorff) |
| **Cluster 12** | **Traditional / Ecclesiastical** (`100.0%`) | `gott` (0.028), `text` (0.024), `israel` (0.014), `alt` (0.013), `testament` (0.012), `wort` (0.011), `jesus` (0.011) | Neukirchener (`10.9%`), V&R (`10.4%`), Mohr Siebeck (`9.3%`) | Taatz, I. (1991). *Frühjüdische Briefe: die paulinischen Briefe* ($\cos=0.958$, V&R); Böttrich, C. (2010). *Geschichte Melchisedeks* ($\cos=0.956$, Gütersloher) |

---

## References (APA 7th Edition)

- Andresen, M., Jacke, J., Kuhn, J., Pichler, A., et al. (2023). Urheberrechtlich geschützte Texte in der digitalen Literaturwissenschaft. *Zeitschrift für digitale Geisteswissenschaften (ZfdG)*, 8.
- Bayerschmidt, P. (2026). Das Offene Historische Topic-Modeling-Dashboard (OHTM). *Zeitschrift für digitale Geisteswissenschaften (ZfdG)*, 11.
- Blei, D. M., Ng, A. Y., & Jordan, M. I. (2003). Latent Dirichlet allocation. *Journal of Machine Learning Research*, 3, 993–1022.
- Bourdieu, P. (1993). *The field of cultural production: Essays on art and literature*. Columbia University Press.
- Carrette, J., & King, R. (2005). *Selling spirituality: The silent takeover of religion*. Routledge.
- Dunning, T. (1993). Accurate methods for the statistics of surprise and coincidence. *Computational Linguistics*, 19(1), 61–74.
- Gittel, B. (2021). Generic subtitles in German print history (1500–2020). *Journal of Cultural Analytics*, 6(2).
- Grootendorst, M. (2022). BERTopic: Neural topic modeling with a class-based TF-IDF procedure. *arXiv preprint arXiv:2203.05794*.
- Habermas, J. (2008). Notes on post-secular society. *New Perspectives Quarterly*, 25(4), 17–29.
- Hoffman, M., Bach, F. R., & Blei, D. M. (2010). Online learning for latent Dirichlet allocation. In *Advances in Neural Information Processing Systems* (Vol. 23, pp. 856–864).
- Illouz, E. (2008). *Saving the modern soul: Therapy, emotions, and the culture of self-help*. University of California Press.
- Jiménez-Badillo, D., Murrieta-Flores, P., Martins, B., Favila-Vázquez, M., & Liceras-Garrido, R. (2020). Developing computationally-enabled archival systems: A georeferenced corpus of 16th-century New Spain (*Relaciones Geográficas*). *Digital Humanities Quarterly*, 14(4). https://dhq.digitalhumanities.org/vol/14/4/000496/000496.html
- Joas, H. (2017). *Die Macht des Heiligen: Eine Alternative zur Geschichte von der Entzauberung*. Suhrkamp Verlag.
- Kilchör, F., & Lehmann, J. (2022). Begleittexte als Gegenstand digitaler Literaturwissenschaft. *Zeitschrift für digitale Geisteswissenschaften (ZfdG)*, 7.
- Roberts, M. E., Stewart, B. M., & Tingley, D. (2019). `stm`: An R package for structural topic models. *Journal of Statistical Software*, 91(2), 1–40.
- Röder, M., Both, A., & Hinneburg, A. (2015). Exploring the space of topic coherence measures. In *Proceedings of the Eighth ACM International Conference on Web Search and Data Mining* (pp. 399–408). ACM.
- Rosa, H. (2016). *Resonanz: Eine Soziologie der Weltbeziehung*. Suhrkamp Verlag.
- Santana, C., Vasques Filho, D., Bojanowski, M., & Błoch, A. (2025). Unveiling the critical nexus of data preprocessing and transparent documentation for result quality and reproducibility in digital history. *Digital Humanities Quarterly*, 19(2). https://dhq.digitalhumanities.org/vol/19/2/000788/000788.html
- Schöch, C., Leinen, P., et al. (2020). Abgeleitete Textformate: Text und Data Mining mit urheberrechtlich geschützten Textbeständen. *Zeitschrift für digitale Geisteswissenschaften (ZfdG)*, 5.
- Sievert, C., & Shirley, K. (2014). LDAvis: A method for visualizing and interpreting topics. In *Proceedings of the Workshop on Interactive Language Learning, Visualization, and Interfaces* (pp. 63–70). ACL.
- Sinykin, D., & Roland, E. (2021). Conglomeration and the contemporary literary field. *Journal of Cultural Analytics*, 6(1).
- Taylor, C. (2007). *A secular age*. Harvard University Press.

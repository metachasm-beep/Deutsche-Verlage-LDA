# PhD Dataset Acquisition Guide: Multi-Repository German National-Library & Full-Book Parquet Corpus (`10,008,751` Deduplicated Works · `10,612,079` Passages · `894.18M` Words)

This document outlines the methodological, archival, and FAIR/DDI-compliant technical architecture for constructing the **1970–2025 German-language multi-repository national-library and full-book corpus** (**`10,008,751` deduplicated base titles [`10,042,681` cataloged editions] · `10,612,079` analytical passages · `894,184,957` [`894.18M`] original German words across all `102` DNB *Sachgruppen* `000–990`, `5` DNB *Reihen* `A, B, C, H, O`, `11` *Publikationstypen*, and `713,838` raw imprint strings normalized into `109` active canonical German publishing houses**, stored across **`127` Zstd-19 Apache Parquet shards [`1,668.09 MB`]** in [`data/parquet/`](file:///f:/PhD%20AG/data/parquet)) for the dissertation **"Mediating Faith and Power: Religious Authority and the German Publishing Landscape (1970–2025)"**.

---

## 1. Master 4-Tier Verified Archival Provenance Summary (`1970–2025`, 127 Parquet Shards Audited)

Rather than conflating DNB catalog records with extracted book-body text, our audit ([`app/dnb_master_manifest_summary.json`](file:///f:/PhD%20AG/app/dnb_master_manifest_summary.json) & [`app/provenance_tiers_report.json`](file:///f:/PhD%20AG/app/provenance_tiers_report.json)) separates all `10,612,079` Parquet rows into **4 Verified Archival Provenance Tiers**:

| Provenance Tier / `corpus_layer` | Unique Works (`All DNB`) | Modeled Passages ($D$) | Total German Words *(Share)* | Core Verified Book Publishers (`1.43M`) | Legal Basis & Primary Storage Location |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Tier 1 · Complete Full-Text Books & Dissertations** (`dnb_oa_fullbook`, `dnb_oa_fulltext_pdf_epub`, `hathitrust_ef_fullbook_print`, `dnblab_dtf_incopyright`, `entire_fulltext_book_cloud`, `gbv_kostenfrei_fullbook_pdf`, `archive_org_fulltext_book`) | **`27,354` verified full-text books** *(`22,879` DNB `/34` OA + `4,289` HTRC print + `238` Cloud/GBV/IA)* | **`542,653`** *(~983.6 w/passage)* | **`533,771,683` (`59.69%`)** | `347,452` passages (`11,302` works · `344.3M` w) | Unrestricted `/34` OA deposits (`location=onlinefree`) + **§ 60d UrhG** Derived Text Formats (HTRC EF v2.0 & `DeLiKo-2025@DNB` / DNBLab DTF) in `data/parquet/` |
| **Tier 2 · Digitized Tables of Contents & Reading Samples** (`dnb_toc_pdf_fulltext`, `gbv_direct_fulltext_pdf`) | **`162,963` works** *(`149,789` DNB `/04` + DNBLab + `13,174` GBV K10plus)* | **`165,695`** *(~400.5 w/passage)* | **`66,355,839` (`7.42%`)** | `85,820` passages (`83,361` works · `40.3M` w) | `https://d-nb.info/{idn}/04` OCR TOC PDFs & `https://sru.k10plus.de/gvk` across `41` `Basisklassifikation` (`pica.bkl`) subcodes |
| **Tier 3 · Substantive Publisher Blurbs & Abstracts (≥100 words)** (`dnb_deposit_inhaltstext` ≥100w, `drm_fallback_multi_api_enriched`, `primary_cloud_oa_abstract`) | **`332,418` works** | **`332,662`** *(~189.0 w/passage)* | **`62,869,277` (`7.03%`)** | `82,997` passages (`82,856` works · `14.1M` w) | `deposit.dnb.de` *Inhaltstexte / Klappentexte*, `MARC 520` summaries, & OpenAlex `abstract_inverted_index` |
| **Tier 4 · DNB MARC21 Bibliographic Backbone (<100 words)** (`dnb_deposit_inhaltstext` <100w across *Reihen* A/B/H & DRM-locked *Reihe O*) | **`9,533,022` works** | **`9,571,069`** *(~24.2 w/record)* | **`231,188,158` (`25.85%`)** | `910,280` passages (`907,618` works · `26.9M` w) | DNB CC0 OpenData `MARC21-xml` dump (`245$a/$b` titles/subtitles, `264$b` imprints, DDC *Sachgruppen*, `650/689` GND headings); DRM respected under **§ 95a UrhG** |
| **Total Master Parquet Corpus (`1970–2025`)** | **`10,008,751` Deduplicated Works** *(tier sum `10,055,757`)* | **`10,612,079` passages** | **`894,184,957` (`100.0%`)** | **`1,426,549` passages (`1,085,137` works · `425.63M` w)** | **`127` Zstd-19 Apache Parquet Shards (`1,668.09 MB` in [`data/parquet/parquet_manifest.json`](file:///f:/PhD%20AG/data/parquet/parquet_manifest.json))** |

> **Critical Transparency Note on Digital Catalog Records vs. Extracted Full-Text Books:** Across the complete 1970–2025 DNB catalog, `1,295,009` `/34` Open-Access and `2,657,991` commercial *Reihe O* digital monographs exist bibliographically (`3,957,590` catalog entries). Of these, **`27,354` works** have verified complete multi-chapter book text extracted into **Tier 1** (`542,653` chapter windows = `59.69%` of all words), while DRM-protected commercial *Reihe O* works remain legally represented in **Tier 3/4** via blurbs and MARC21 metadata in strict compliance with **§ 95a UrhG** and **§ 60d UrhG**.

---

## 2. Three Built-In Acquisition & Selection-Bias Controls

1. **Bias Control 1 — 3-Way Institutional Publisher Classifier (`Core Verified Book Publishers` vs. `All DNB`):**
   - Implemented in [`app/domain/ideological_taxonomy.py`](file:///f:/PhD%20AG/app/domain/ideological_taxonomy.py) and audited across all 127 shards in [`scripts/compute_provenance_tier_analytics.py`](file:///f:/PhD%20AG/scripts/compute_provenance_tier_analytics.py).
   - Separates **`1,426,549` Core Verified Book Publisher passages** (`1,080,068` Secular/Trade/Academic vs. `346,481` Confessional/Theological — reaching a nearly `50/50` split in Tier 2 TOCs) from **`9,185,530` excluded non-book, POD, student-paper, audio, and unmapped rows** (`254,354` GRIN Verlag student essays, `168,802` BoD, `146,386` epubli/tredition, `174,023` EUROPA/Sony Music audio, `2,547,340` blank imprints, and `5,894,625` unmapped/thesis imprints).
   - Every pooled STM regression includes **Tier Fixed Effects ($\gamma_1, \gamma_2, \gamma_3$)** controlling for provenance stratum.
2. **Bias Control 2 — Canonical 8-Field DDC Classifier, Equal-Field IPW (`1/8`), Field FE ($\delta_1\text{–}\delta_7$), & Balanced Quota Harvesting:**
   - Implemented in [`app/domain/field_classification.py`](file:///f:/PhD%20AG/app/domain/field_classification.py), classifying `86.7%–99.1%` of `Core Book Publishers` (`80.0%–96.4%` of `All DNB`) into **8 canonical DDC macro-fields**: Religion & Theology (`200`), Philosophy & Ethics (`100`), Psychology & Self-Help (`150`), Social Sciences / Politics / Law (`300`), Literature & Arts (`700–899`), History & Biography (`900`), Natural Sciences & Medicine (`500, 610`), and Technology / Business / Management (`000, 600–699`).
   - Applies **Clipped Equal 8-Field IPW (`1/8` = `12.5%` target per field; $w_f = \text{clip}(0.125/p_f, 0.20, 5.0)$)** plus **8-Field Fixed Effects ($\delta_1\text{–}\delta_7$)** in STM, bringing Tier 1 and Tier 4 into **`cos = 0.958, Spearman ρ = 0.888 (p = 0.00011)`** convergence (Traditional share aligns within `0.2` percentage points: `29.1%` vs. `29.3%`).
   - Both [`scripts/dnb_harvester.py`](file:///f:/PhD%20AG/scripts/dnb_harvester.py) (`--balanced-ddc-quotas`) and [`scripts/gbv_harvester.py`](file:///f:/PhD%20AG/scripts/gbv_harvester.py) now support explicit **`8 Fields × 6 Decades` quota-balanced harvesting** and stamp every harvested record with its explicit `ddc_field`.
3. **Bias Control 3 — 6-Stage FAIR/DDI Funnel & Symmetrically Balanced Paradigm-2 Signifiers (`60` = `20/20/20`):**
   - Across [`lda_pipeline.py`](file:///f:/PhD%20AG/lda_pipeline.py) and [`app/domain/token_attrition_funnel.py`](file:///f:/PhD%20AG/app/domain/token_attrition_funnel.py), `894,184,957` raw tokens pass through length gating ($|w| \ge 3$), `312` Fraktur/MARC21 rules, `598` stopwords + `323` `PER`/`LOC` noise filters (preserving `14` sacred `CANONICAL_THEO_PHIL_WHITELIST` terms), `spaCy de_core_news_lg` POS tagging + German *Komposita-Zerlegung*, and organic sublinear `TfidfModel(smartirs='ntc') >= 0.065` (`keep_n=100,000`), yielding **`119,404,218` retained BoW tokens (`13.35%`) across `|V| = 38,416` active lemmas** (`34,892` in pure blind `unseeded` mode).
   - [`config.RELIGIOUS_VOICE_KEYWORDS`](file:///f:/PhD%20AG/config.py#L47-L62) is symmetrically balanced across **`60` German lemmas (`20 RQ₁ + 20 RQ₂ + 20 RQ₃`)** and editable live via `/api/boost-words` and the frontend `BoostSignifiersEditor` (disabled in Paradigm 1 `Unseeded`).

---

## 3. Automated Harvesting & Analytical Execution Suite

```powershell
# 1. Harvest DNB MARC21 /34 OA, /04 TOCs, & deposit.dnb.de Inhaltstexte (with Balanced 8-Field x 6-Decade DDC Quotas)
python scripts/dnb_harvester.py --workers 48 --max-oa-books 100000 --balanced-ddc-quotas

# 2. Harvest GBV/K10plus + HTRC Extracted Features v2.0 + OpenAlex & Pack Zstd-19 Parquet Shards
python scripts/gbv_harvester.py --balanced-ddc-quotas
python scripts/hathitrust_fullbook_harvester.py --workers 12

# 3. Compute 4-Tier Provenance Audit, Core Book Publishers Scope, 8-Field IPW (1/8), & 13-Covariate Tier+Field FE STM
python scripts/compute_provenance_tier_analytics.py

# 4. Train Federated Online Variational Bayes LDA across all 127 Parquet Shards (10,612,079 passages)
python scripts/run_federated_online_lda.py

# 5. Precompute all 4,196 Zero-Runtime Observatory Posterior Permutations (<15ms lookup)
python scripts/precompute_all_permutations.py

# 6. Run Quanteda + STM Analytics, Neural BERTopic, & Conceptual Drift Triangulation
python scripts/quanteda_stm_analytics.py
python scripts/bertopic_german_pipeline.py
python build_conceptual_drift_report.py
```

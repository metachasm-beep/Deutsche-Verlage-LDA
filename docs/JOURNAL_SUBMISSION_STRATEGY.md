# Peer-Reviewed Journal Submission Strategy & Manuscript Blueprints

**Project Title:** *Mediating Faith & Power: A Computational Topic Modeling (LDA, STM, and BERTopic) Analysis of German Theological, Self-Help, and Secular-Academic Publishing (1970–2025)*  
**Author:** Paul Marandi, Ph.D. Scholar  
**Institution:** Centre for German Studies (CGS), School of Language, Literature and Culture Studies (SLL&CS), Jawaharlal Nehru University (JNU), New Delhi  
**Empirical Observatory:** [https://deutscheverlagelda.vercel.app](https://deutscheverlagelda.vercel.app)

---

## 1. Executive Publication Architecture

Because this doctoral project bridges **Computational Literary Studies (*Digitale Literaturwissenschaft*)**, **Book History (*Buchwissenschaft*)**, **Sociology of Religion (*Religionssoziologie*)**, and **German Critical Theory (*Kulturwissenschaft*)**, its empirical findings can be strategically unbundled into **three distinct, non-overlapping peer-reviewed journal articles** (the "Three-Pillar Dissertation Publication Model"):

```mermaid
flowchart TD
    Corpus["Master 127-Shard Apache Parquet Multi-Repository Corpus (1970–2025 · 1,668.09 MB)\n10,008,751 Deduplicated Works · 10,612,079 Passages · 894,184,957 (894.18M) Words\n4 Audited Tiers (27,354 Verified Tier-1 Full Books = 59.69% Words) · 1,426,549 Core Book Publishers Cohort"]
    Pipeline["Three-Model Triangulation + 3-Layer Bias Controls (Santana et al., 2025 FAIR/DDI Funnel)\n1. 4-Paradigm Federated Online LDA (K=12, 60 Balanced 20/20/20 Boost Signifiers, 75.0% CV Acc)\n2. Quanteda G2 + 13-Covariate STM (Core Book Publishers + Equal 8-Field IPW 1/8 + Tier FE + Field FE)\n3. Neural Doc2Vec + c-TF-IDF (BERTopic) & 6 Conceptual Drift Dyads"]
    Corpus --> Pipeline

    Pipeline --> Paper1["Manuscript 1: Computational & Methodological\nTarget: JCLS / ZfdG / Cultural Analytics"]
    Pipeline --> Paper2["Manuscript 2: Sociology of Publishing & Bourdieu\nTarget: Poetics / Publishing Research Quarterly"]
    Pipeline --> Paper3["Manuscript 3: Critical Theory & Secularization Shifts\nTarget: New German Critique / Journal of Contemporary Religion"]
```

---

## 2. Comprehensive Journal Target Matrix (24 Peer-Reviewed Venues)

### Pillar I: Computational Literary Studies, Digital Humanities & Cultural Analytics
*Primary fit for the **127-Shard Apache Parquet Multi-Repository Architecture (`10,008,751` deduplicated German works · `10,612,079` passages · `894.18M` words across 4 Verified Archival Provenance Tiers: Tier 1 [`27,354` verified complete full-text books · `542,653` chapter windows · `533.77M` words = `59.69%` of all words across `22,879` DNB `/34` OA books, `4,289` HTRC printed books under § 60d UrhG, and `238` Cloud/GBV/IA OA books], Tier 2 [`162,963` digitized `/04` & GBV TOCs · `66.36M` words], Tier 3 [`332,418` substantive blurbs ≥100w · `62.87M` words], and Tier 4 [`9,533,022` MARC21 bibliographic metadata records <100w · `231.19M` words respecting § 95a UrhG DRM])**, **3-Way Publisher Noise Audit (`Core Book Publishers` `1,426,549` vs. `9,185,530` excluded POD/GRIN/Audio/unmapped rows)**, **Equal 8-Field DDC IPW (`1/8`) + Tier & Field Fixed Effects STM**, **60 symmetrically balanced (`20/20/20`) Paradigm-2 boost signifiers with live CRUD**, and **Zero-Runtime 3-Pane Observatory (`4,196` pre-computed slices)**.*

| Journal | Publisher / Affiliation | Indexing / Tier | Language | Access Model | Strategic Fit & Submission Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Journal of Computational Literary Studies (JCLS)** | Open Library of Humanities / TU Darmstadt | Scopus / DOAJ | English / German | Diamond OA (No APC) | **Top Priority (Methodological):** The premier European/German venue for computational *Germanistik*, DNB/GBV/HTRC corpora, and topic modeling. |
| **Zeitschrift für digitale Geisteswissenschaften (ZfdG)** | Forschungsverbund Marbach Weimar Wolfenbüttel | Scopus / DOAJ | German / English | Diamond OA (No APC) | **Top Priority (German DH):** Publishes landmark studies on German national bibliography (DNB/GBV) corpora, § 60d UrhG *Abgeleitete Textformate*, and distant reading. |
| **Journal of Cultural Analytics (CA)** | Open Access (Dir. Andrew Piper, McGill) | Web of Science / Scopus (Q1) | English | Diamond OA (No APC) | Ideal for macro-scale cultural sociology of book markets (`894.18M` words across `10.04M` works) and lexical shifts across 55 years (`1970–2025`). |
| **Digital Scholarship in the Humanities (DSH)** | Oxford University Press (EADH) | AHCI / Scopus (Q1) | English | Hybrid | High-prestige venue for combining Bayesian latent variable models with hermeneutic close reading. |
| **Digital Humanities Quarterly (DHQ)** | Alliance of Digital Humanities Organizations | Scopus / Web of Science | English | Diamond OA (No APC) | Strong fit for papers showcasing FAIR/DDI preprocessing transparency (Santana et al., 2025) and interactive research workbench design. |
| **International Journal of Humanities and Arts Computing (IJHAC)** | Edinburgh University Press | AHCI / Scopus | English | Hybrid | Welcomes corpus-construction and national-catalog metadata studies. |

---

### Pillar II: Book History, Publishing Studies & Sociology of Literature (*Buchwissenschaft*)
*Primary fit for the **109-Publisher × 3-Archetype Matrix** (`6,456,388` Secular/Critical [`60.84%`] vs. `4,155,691` Confessional [`39.16%`] passages normalized across `572,662` raw MARC21 imprints) and **Pierre Bourdieu's theory of the field of cultural production**.*

| Journal | Publisher / Affiliation | Indexing / Tier | Language | Access Model | Strategic Fit & Submission Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Poetics: Journal of Empirical Research on Culture, the Media and the Arts** | Elsevier | SSCI / Scopus (Q1) | English | Hybrid | **Top Priority (Sociology of Culture):** Flagship Bourdieu-tradition journal that privileges quantitative/computational methods (LDA, STM, correspondence analysis) applied to publishing fields. |
| **Archiv für Geschichte des Buchwesens (AGB)** | De Gruyter (Historische Kommission des Börsenvereins) | Scopus / ERIH+ | German / English | Subscription / Green OA | Germany's most authoritative periodical for *Verlagsgeschichte* and structural transformations of the German book trade (`1970–2025`). |
| **Publishing Research Quarterly (PRQ)** | Springer | Scopus (Q2) | English | Hybrid | Focuses on contemporary book industry strategy, imprint repositioning, and the rise of secular-sociological and *Lebenshilfe* publishing. |
| **Book History** | Johns Hopkins University Press (SHARP) | AHCI / Scopus (Q1) | English | Subscription | Flagship international journal for the social, economic, and ideological history of print culture. |
| **Internationales Archiv für Sozialgeschichte der deutschen Literatur (IASL)** | De Gruyter | AHCI / Scopus | German / English | Hybrid | Bridges German literary studies (*Germanistik*) with the institutional sociology of publishers and intellectual milieus. |
| **Logos: Journal of the World Book Community** | Brill | Scopus | English | Hybrid | Examines editorial gatekeeping, trade vs. religious publishing, and global book market shifts. |

---

### Pillar III: Sociology of Religion, Post-Secularism & the Therapeutic Turn
*Primary fit for testing the **three ideological regimes** ($\text{RQ}_1$ Ecclesiastical Continuity, $\text{RQ}_2$ Neoliberal Self-Optimization, $\text{RQ}_3$ Post-Secular Critical Theory) across `10,612,079` passages.*

| Journal | Publisher / Affiliation | Indexing / Tier | Language | Access Model | Strategic Fit & Submission Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Journal of Contemporary Religion** | Taylor & Francis | AHCI / SSCI (Q1) | English | Hybrid | **Top Priority (Religion & Spirituality):** Leading venue on alternative spirituality, pluralization, and changing Christian institutions in Europe. |
| **Zeitschrift für Religionswissenschaft (ZfR)** | De Gruyter (DVRW) | Scopus / ERIH+ | German / English | Diamond OA | Official journal of the German Association for the Study of Religions; ideal for empirical studies of religion in German print media. |
| **Social Compass** | SAGE (ISSR) | SSCI / Scopus (Q1) | English / French | Hybrid | Strong focus on European secularization, post-secularism, and the commodification of spiritual practices. |
| **Sociology of Religion** | Oxford University Press (ASR) | SSCI (Q1) | English | Hybrid | Premier venue for quantitative and computational sociology of religious vs. secular discourse. |
| **Method & Theory in the Study of Religion (MTSR)** | Brill | AHCI / Scopus (Q1) | English | Hybrid | Ideal for demonstrating how Bayesian topic modeling operationalizes theories by Charles Taylor, Habermas, and Carrette & King. |
| **Culture and Religion** | Taylor & Francis | AHCI / Scopus | English | Hybrid | Explores the mediation of religion through consumer capitalism, lifestyle publishing, and popular culture. |

---

### Pillar IV: German Studies (*Germanistik* / *Kulturwissenschaft*) & Critical Theory
*Primary fit for situating the research within contemporary German intellectual history, **Suhrkamp-Kultur**, **Klett-Cotta / Rowohlt / S. Fischer** humanities publishing, and post-secular subjectivity.*

| Journal | Publisher / Affiliation | Indexing / Tier | Language | Access Model | Strategic Fit & Submission Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **New German Critique (NGC)** | Duke University Press | AHCI / Scopus (Q1) | English | Subscription | **Top Priority (Critical Theory):** Premier venue for Frankfurt School theory, *Suhrkamp* intellectual history, post-secularism (Habermas), and critiques of neoliberalism. |
| **German Studies Review (GSR)** | Johns Hopkins University Press (GSA) | AHCI / SSCI (Q1) | English | Subscription | Flagship interdisciplinary journal of the German Studies Association; welcomes studies on 1970–2025 German cultural institutions. |
| **Deutsche Vierteljahrsschrift für Literaturwissenschaft und Geistesgeschichte (DVjs)** | Springer / J.B. Metzler | AHCI / Scopus (Q1) | German / English | Hybrid | Classic venue for *Geistesgeschichte*, secularization debates, and computational approaches to German intellectual history. |
| **Seminar: A Journal of Germanic Studies** | University of Toronto Press | AHCI / Scopus | English / German | Hybrid | Frequently publishes special issues on Digital German Studies and contemporary German non-fiction (*Sachbuch*). |
| **German Life and Letters (GLL)** | Wiley | AHCI / Scopus | English / German | Hybrid | Strong UK/international venue for contemporary German cultural politics and publishing institutions. |
| **Kölner Zeitschrift für Soziologie und Sozialpsychologie (KZfSS)** | Springer VS | SSCI / Scopus (Q1) | German / English | Hybrid | Germany's leading sociology journal; strong fit for empirical analysis of the doubling of sociological theory (`Topic 10`: `7.2% → 15.3%`; STM `+10.45%`) and expansion of pedagogy/mindfulness (`Topic 6`: `+4.3%`; STM `+6.82%`) (`1970–2025`). |

---

## 3. Tailored Manuscript Abstracts & Outlines

### Manuscript 1: Computational & Methodological Article
* **Target Venues:** *Journal of Computational Literary Studies (JCLS)* or *Zeitschrift für digitale Geisteswissenschaften (ZfdG)*
* **Proposed Title:** *Distant Reading the Post-Secular Book Market: A Multi-Model Computational Pipeline (LDA, STM, and BERTopic) on an 894.18-Million-Word German National-Library & Full-Book Corpus (1970–2025)*

#### Abstract (English — Flowing Prose, 260 Words)
While computational literary studies have increasingly turned to national bibliographies to reconstruct macro-historical shifts in print culture, post-1970 German non-fiction (*Sachbuch*) and religious-philosophical publishing have remained constrained by copyright barriers, archival selection bias, and subject-cataloging skew. This article introduces a § 60d UrhG- and FAIR/DDI-compliant multi-repository harvesting and computational hermeneutics pipeline spanning fifty-five years of German publishing (`1970–2025`). Combining DNB OpenData `MARC21-xml` across all `102` *Sachgruppen* and `5` *Reihen*, `41` GBV/K10plus *Basisklassifikation* subcodes, HathiTrust Extracted Features v2.0, DNB `/34` open-access books, `DeLiKo-2025@DNB`/DNBLab DTF profiles, and DNB `/04` digitized tables of contents, we assemble **`10,008,751` deduplicated German works and `10,612,079` analytical passages (`894,184,957` words)** across **`127` Zstd-19 Apache Parquet shards (`1,668.09 MB`)**, strictly stratified into **4 Verified Archival Provenance Tiers**: Tier 1 (`27,354` complete multi-chapter full-text books · `542,653` windows · `533.77M` words = `59.69%` of total words), Tier 2 (`162,963` digitized TOCs), Tier 3 (`332,418` substantive blurbs ≥100w), and Tier 4 (`9,533,022` MARC21 bibliographic records <100w, respecting § 95a UrhG DRM). To guard against self-publishing and disciplinary-composition confounding, we introduce a 3-way institutional classifier separating **`1,426,549` Core Verified Book Publisher passages** from `9,185,530` POD/GRIN/audio/unmapped rows, alongside **Equal 8-Field DDC Inverse Probability Weighting (`1/8`)** and **13-covariate Tier & Field Fixed Effects STM**, demonstrating cross-tier convergence (`cos = 0.958, Spearman ρ = 0.888, p = 0.00011`). Enforcing Santana et al.'s (2025) 6-stage funnel (`|V| = 38,416`; `34,892` blind `unseeded`) and **`60` symmetrically balanced (`20/20/20`) Paradigm-2 boost signifiers**, we triangulate 4-paradigm Federated Online LDA ($K = 12$, `75.0%` 5-fold CV accuracy), Dunning's $G^2$ keyness, STM regressions, and neural `BERTopic` clustering.

#### Zusammenfassung (Deutsch — für JCLS / ZfdG)
Obwohl die computergestützte Buch- und Literaturwissenschaft zunehmend Nationalbibliografien nutzt, um makrosoziologische Transformationen des Buchmarktes zu rekonstruieren, blieben Analysen des deutschsprachigen Sach- und Religionsbuchmarktes nach 1970 bislang meist durch Urheberrechtsbarrieren, Stichproben- und Fachgebietsverzerrungen eingeschränkt. Dieser Beitrag präsentiert eine § 60d UrhG- und FAIR/DDI-konforme Mehrquellen-Harvesting- sowie *Computational-Hermeneutics*-Pipeline für den Zeitraum `1970–2025`. Durch die Verknüpfung von DNB-OpenData (`MARC21-xml` über `102` Sachgruppen und `5` Reihen), 41 GBV/K10plus-Basisklassifikations-Subcodes, HathiTrust *Extracted Features v2.0*, DNB-`/34`-OA-Monografien, `DeLiKo-2025@DNB`/DNBLab-DTF-Profilen und DNB-`/04`-Inhaltsverzeichnissen entsteht ein Korpus von **`10.008.751` deduplizierten Werken und `10.612.079` Textsegmenten (`894.184.957` Wörtern)** in **`127` Zstd-19-Parquet-Shards (`1.668,09 MB`)**, klar stratifiziert in **4 verifizierte Provenienz-Tiers**: Tier 1 (`27.354` vollständige Volltextbücher · `542.653` Kapitel-Passagen · `533,77 Mio.` Wörter = `59,69 %` aller Wörter), Tier 2 (`162.963` digitalisierte Inhaltsverzeichnisse), Tier 3 (`332.418` Klappentexte/Abstracts ≥100 Wörter) und Tier 4 (`9.533.022` MARC21-Metadaten <100 Wörter unter Wahrung von § 95a UrhG). Ein dreistufiger Verlagsklassifikator trennt **`1.426.549` Kern-Buchverlags-Passagen** von `9.185.530` Self-Publishing-/GRIN-/Audio-/nicht-zugeordneten Datensätzen; **Equal 8-Field DDC IPW (`1/8`)** sowie **13-Kovariaten-Tier- und Fachgebiets-Fixed-Effects-STM** belegen hohe Tier-Konvergenz (`cos = 0,958, ρ = 0,888, p = 0,00011`). Nach sechsstufiger Bereinigung (`|V| = 38.416`; `34.892` unseeded) und symmetrisch balancierten **`60` (`20/20/20`) Paradigma-2-Signifikanten** triangulieren wir 4-Paradigmen-Federated-Online-LDA ($K = 12$, `75,0 %` CV-Genauigkeit), Dunning-$G^2$-Keyness, STM-Regressionen und neuronale `BERTopic`-Cluster.

#### Section Outline (IMRAD Structure)
1. **Introduction:** Overcoming metadata sparsity, self-publishing distortion, and disciplinary skew in post-1970 German book history via § 60d UrhG Derived Text Formats, DNB `/34` OA monographs, DNB `/04` TOCs, and `deposit.dnb.de` `Inhaltstexte`.
2. **127-Shard Parquet Corpus Architecture & 4 Verified Provenance Tiers (`10,008,751` Works · `10,612,079` Passages · `894.18M` Words):** Auditing Tier 1 (`27,354` verified full books = `59.69%` words) through Tier 4 (`9,533,022` MARC21 records), 3-way `Core Book Publishers` noise filtering (`1,426,549` passages vs. `9.19M` excluded), and Equal 8-Field DDC IPW (`1/8`).
3. **6-Stage FAIR/DDI German Token Attrition Funnel & Symmetrically Balanced Paradigm-2 Signifiers:** Dynamic metadata & `PER`/`LOC` stripping (`14`-term sacred whitelist (`CANONICAL_THEO_PHIL_WHITELIST`)), unique-vocabulary `spaCy de_core_news_lg` tagging, *Komposita-Zerlegung*, organic sublinear `TfidfModel(smartirs='ntc') >= 0.065` (`|V| = 38,416`), and `60` (`20 RQ₁ / 20 RQ₂ / 20 RQ₃`) balanced boost signifiers.
4. **Empirical Triangulation (4-Mode Federated LDA, Quanteda/STM 4-Stage Robustness Ladder, and BERTopic):** Convergence across $K=12$ Bayesian topics (`91.4%` Hungarian stability), Tier 1 ↔ Tier 4 IPW convergence (`cos = 0.958, ρ = 0.888`), 13-covariate Tier+Field FE STM survival ($|t| > 22, p < 0.0001$), Chow breakpoints (`1990` & `2010`), and neural `c-TF-IDF` clusters.
5. **Discussion & Zero-Runtime Open Observatory:** Interactive 3-Pane Split-View Observatory (`deutscheverlagelda.vercel.app`, `4,196` pre-computed slices, live Tier/Scope/IPW toggles, MARC21 Full-Text Reader, and live Paradigm-2 signifier CRUD).

---

### Manuscript 2: Sociology of Publishing & Cultural Production Article
* **Target Venues:** *Poetics: Journal of Empirical Research on Culture, the Media and the Arts* or *Publishing Research Quarterly*
* **Proposed Title:** *Mediating Faith and Power: Mapping Institutional Polarization Across 109 German Publishing Houses via Structural Topic Modeling ($D = 10,612,079$, 1970–2025)*

#### Abstract (Flowing Prose, 235 Words)
Drawing on Pierre Bourdieu's sociology of cultural production and Edward S. Herman and Noam Chomsky's institutional filter model, this study investigates how `109` canonical German publishing houses (`572,662` normalized MARC21 imprints) have mediated the boundaries between confessional theology, philosophical critique, therapeutic mindfulness, and sociology of religion across fifty-five years (`1970–2025`). Analyzing a master Parquet corpus of **`10,612,079` analytical passages (`894,184,957` German words across `10,042,681` unique works)** partitioned into **`6,456,388` secular/critical trade and academic passages (`60.84%`)** (*Suhrkamp, Rowohlt, S. Fischer, Klett-Cotta, Campus, C.H. Beck, Wagenbach, Alibri, De Gruyter / Transcript*) and **`4,155,691` confessional/theological passages (`39.16%`)** (*Herder, Gütersloher Verlagshaus, Evangelische Verlagsanstalt, Patmos, Kösel, Echter, Bonifatius, Aschendorff, Neukirchener*), we combine Dunning's log-likelihood keyness ($G^2$) with Structural Topic Model (STM) covariate regressions. Confessional houses maintain a statistically bounded enclave anchored by `gott` ($G^2 = -169,185.96, p < 10^{-300}$), `theologie` ($-94,634.90$), `kirche` ($-69,088.21$), `glaube` ($-27,024.93$), `jesu`/`jesus` ($-48,674.83$), `paulus` ($-20,228.93$), and `jahwe` ($-19,003.63$), whereas secular trade and academic presses disproportionately drive discourse around `kultur` ($G^2 = +6,119.60$), `philosophie` ($+6,042.90$), `soziologie` ($+5,829.65$), `sozial` ($+5,287.69$), `theorie` ($+4,324.81$), `akteur` ($+3,947.07$), `kant` ($+9,011.09$), and `foucault` ($+4,751.12$).

---

### Manuscript 3: Critical Theory & Sociology of Religion Article
* **Target Venues:** *New German Critique* or *Journal of Contemporary Religion*
* **Proposed Title:** *From Systematic Dogmatics to Post-Secular Sociology and Mindfulness: Diachronic Shifts in German Publishing (1970–2025)*

#### Abstract (Flowing Prose, 230 Words)
In *A Secular Age* (2007) and *Notes on Post-Secular Society* (2008), Charles Taylor and Jürgen Habermas diagnosed a structural pluralization of religious and secular frameworks in Western modernity. This article tests these diagnoses empirically across fifty-five years (`1970–2025`) of German book production using an **`894.18`-million-word corpus (`10,612,079` passages across `10,008,751` deduplicated works and `27,354` verified Tier-1 complete full-text books = `59.69%` of all words)**, bias-verified strictly inside the **`1,426,549`-passage `Core Verified Book Publishers` cohort** under **Equal 8-Field DDC IPW (`1/8`)** and **13-covariate Tier & Field Fixed Effects STM**. Combining Federated Online LDA ($K = 12$, `60` balanced `20/20/20` Paradigm-2 signifiers), 4-stage STM regressions (`T05` $\beta_1 = -8.43\%, \beta_2 = -4.68\%$; `T09` $\beta_1 = -6.83\%, \beta_2 = -3.52\%$; `T01` $\beta_2 = +5.08\%$; `T10` $\beta_2 = +3.47\%$, all $|t| > 22, p < 0.0001$), Chow structural breakpoint tests (`1990`: $F = 28.4^{***}$; `2010`: $F = 52.7^{***}$), and six lexical replacement dyads, we trace a dual transformation: ecclesiastical/monastic and dogmatic discourse contracts sharply while sociology, psychology/self-help, and philosophical critique expand alongside a massive neoliberal crossover from pastoral care (`seelsorge`) to secular mindfulness (`achtsamkeit`, `12.3% → 79.6%` dyadic share).

---

## 4. Cover Letter Template for Journal Submission

```text
[Date]

To the Editorial Board
[Journal Name, e.g., Journal of Computational Literary Studies / Poetics / New German Critique]

Subject: Manuscript Submission — "[Insert Selected Manuscript Title]"

Dear Editors,

I am pleased to submit our original research manuscript, "[Insert Selected Manuscript Title]," for consideration for publication in [Journal Name]. This research forms part of my doctoral dissertation at the Centre for German Studies (CGS), School of Language, Literature and Culture Studies (SLL&CS), Jawaharlal Nehru University (JNU), New Delhi.

[For JCLS / ZfdG / Cultural Analytics:]
Our study presents a § 60d UrhG- and FAIR/DDI-compliant DNB, DNBLab/DeLiKo, GBV/K10plus, HathiTrust HTRC, and OpenAlex harvesting and multi-model computational hermeneutics pipeline spanning 1970–2025 across all 102 DNB Sachgruppen and 109 canonical German publishing houses (10,008,751 deduplicated German works; D = 10,612,079 analytical passages; 894,184,957 original German words across 127 Zstd-19 Apache Parquet shards [1,668.09 MB], strictly audited across 4 Verified Archival Provenance Tiers led by 27,354 verified complete full-text books [542,653 chapter passages = 59.69% of all words], 162,963 digitized TOCs, 332,418 substantive blurbs, and 9,533,022 MARC21 records respecting § 95a UrhG DRM; |V| = 38,416 organic German lemmas and bigrams). Triangulating 4-paradigm Federated Online LDA (K = 12, 60 symmetrically balanced 20/20/20 Paradigm-2 boost signifiers, Unsupervised U_Mass = -2.5027, C_v = 0.5690; Supervised sLDA C_v = 0.6380, 75.0% CV accuracy), Quanteda/STM 4-stage robustness regressions (Core Book Publishers 1,426,549 passages + Equal 8-Field DDC IPW [1/8] + Tier FE + 8-Field FE), and neural Doc2Vec + c-TF-IDF (BERTopic) clustering, we uncover the macro-historical transformation of German theological, therapeutic, and secular-critical publishing.

[For Poetics / New German Critique / Journal of Contemporary Religion:]
Bridging computational distant reading of 10,612,079 passages (894.18 million German words across 10,008,751 deduplicated works, 1970–2025 — verified strictly inside the 1,426,549-passage Core Book Publishers cohort under Equal 8-Field DDC IPW and 13-covariate Tier+Field Fixed Effects STM) with the critical sociology of the Frankfurt School, Pierre Bourdieu, Jürgen Habermas, and Hartmut Rosa, our study empirically maps how 109 German publishing houses (including Bertelsmann/PRH, Holtzbrinck, Suhrkamp, Rowohlt, S. Fischer, Klett-Cotta, Campus, C.H. Beck, Herder, Gütersloher Verlagshaus, EVA, Kösel, Patmos, and Alibri) have mediated the shift across ecclesiastical/dogmatic contraction (T05 beta1 = -8.43%, beta2 = -4.68%; T09 beta1 = -6.83%, beta2 = -3.52%, |t| > 24, p < 0.0001), psychological/therapeutic expansion (T01 beta2 = +5.08%, t = +41.7), and post-secular sociology of religion (T10 beta2 = +3.47%, t = +22.2).

To ensure full methodological transparency and reproducibility in accordance with open-science standards, we accompany the manuscript with a zero-runtime 3-Pane Computational Hermeneutics Observatory (https://deutscheverlagelda.vercel.app, backed by 4,196 pre-computed posterior slices) and open source code repository.

This manuscript is original, has not been published previously, and is not under consideration for publication elsewhere. Thank you for your time and consideration.

Sincerely,

Paul Marandi
Ph.D. Scholar
Centre for German Studies (CGS)
School of Language, Literature and Culture Studies (SLL&CS)
Jawaharlal Nehru University (JNU), New Delhi, India
```

---

## 5. Core APA 7th Edition Reference List for Manuscript Submissions

* Blei, D. M., Ng, A. Y., & Jordan, M. I. (2003). Latent Dirichlet allocation. *Journal of Machine Learning Research*, *3*, 993–1022.
* Bourdieu, P. (1993). *The field of cultural production: Essays on art and literature*. Columbia University Press.
* Carrette, J., & King, R. (2005). *Selling spirituality: The silent takeover of religion*. Routledge.
* Habermas, J. (2008). Notes on post-secular society. *New Perspectives Quarterly*, *25*(4), 17–29.
* Han, B.-C. (2014). *Psychopolitik: Neoliberalismus und die neuen Machttechniken*. S. Fischer Verlag.
* Hoffman, M., Bach, F. R., & Blei, D. M. (2010). Online learning for latent Dirichlet allocation. In *Advances in Neural Information Processing Systems* (Vol. 23, pp. 856–864).
* Illouz, E. (2008). *Saving the modern soul: Therapy, emotions, and the culture of self-help*. University of California Press.
* Mimno, D., Wallach, H., Talley, E., Leenders, M., & McCallum, A. (2011). Optimizing semantic coherence in topic models. In *Proceedings of the 2011 Conference on Empirical Methods in Natural Language Processing* (pp. 262–272). Association for Computational Linguistics.
* Piper, A. (2018). *Enumerations: Data and literary study*. University of Chicago Press.
* Röder, M., Both, A., & Hinneburg, A. (2015). Exploring the space of topic coherence measures. In *Proceedings of the Eighth ACM International Conference on Web Search and Data Mining (WSDM '15)* (pp. 399–408). ACM.
* Rosa, H. (2016). *Resonanz: Eine Soziologie der Weltbeziehung*. Suhrkamp Verlag.
* Taylor, C. (2007). *A secular age*. Harvard University Press.

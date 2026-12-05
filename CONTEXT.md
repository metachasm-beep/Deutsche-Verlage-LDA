# Mediating Faith and Power (Deutsche-Verlage-LDA)

A computational topic modeling and discourse-analysis observatory investigating how German theological, self-help, and secular-critical book publishers mediated religious authority across `1970–2025`.

## Language

### Corpus & Archival Domain

**Monograph Work**:
A single distinct German book title (`10,008,751` deduplicated base titles across `1970–2025`) identified by its normalized MARC21 title and DNB identifier.
_Avoid_: document, record, item

**Corpus Passage**:
A single modeled text unit (`10,612,079` passages across `1970–2025`) — either a ~1,000-word sliding chapter window from a complete full-text book or a single-unit digitized table of contents, substantive blurb, or bibliographic metadata record.
_Avoid_: row, chunk, doc

**Provenance Tier**:
One of the four audited archival text-depth strata: **Tier 1** (Verified Complete Full-Text Books, `27,354` works · `59.69%` of all corpus words), **Tier 2** (Digitized Tables of Contents, `162,963` works), **Tier 3** (Substantive Publisher Blurbs ≥100 words, `332,418` works), and **Tier 4** (Population-Scale MARC21 Bibliographic Metadata <100 words, `9,533,022` works).
_Avoid_: source type, data bucket, slice

**Corpus Layer**:
The specific archival stream supplying a **Corpus Passage** within a **Provenance Tier** (e.g., unrestricted DNB `/34` open-access books, HathiTrust § 60d UrhG extracted features, DNB `/04` digitized tables of contents, or `deposit.dnb.de` publisher blurbs).
_Avoid_: ingestion source, feed

**Imprint**:
A canonical German publishing house (`109` active houses normalized from raw MARC21 publisher strings) whose editorial gatekeeping mediates religious and secular discourse.
_Avoid_: vendor, brand, company

**Corpus Scope**:
The institutional publisher cohort selected for analysis — either **All DNB** (all `10,612,079` passages) or **Core Verified Book Publishers** (`1,426,549` passages across verified German trade, academic, and confessional book houses, excluding `9,185,530` self-published POD, student-paper, audio, and unmapped rows).
_Avoid_: publisher filter, cleaned dump

**DDC Macro-Field**:
One of eight canonical disciplinary industries (`Religion & Theology`, `Philosophy, Psych & Self-Help`, `Social Sci, Politics & Education`, `Law, Economics & Business`, `Medicine & Health Sciences`, `Natural Sci, CS & Engineering`, `Literature, Fiction, Lang & Arts`, `History, Biography & Geography`) used to audit and balance disciplinary composition across **Provenance Tiers**.
_Avoid_: genre, category, subject bucket

**Equal-Field IPW**:
Clipped Inverse Probability Weighting assigning an equal `1/8` (`12.5%`) target weight to every **DDC Macro-Field** so cross-tier and cross-camp comparisons operate on a level disciplinary playing field without discarding records.
_Avoid_: downsampling, normalization

### NLP & Topic Modeling Domain

**Token Attrition Funnel**:
The six-stage deterministic German preprocessing pipeline reducing `894.18M` raw words to the active organic vocabulary (`|V| = 38,416` domain-weighted or `34,892` blind unseeded) while protecting the `14` canonical sacred terms and stripping non-canonical personal/geographic proper nouns.
_Avoid_: text cleaner, tokenizer pipeline

**Ideological Regime**:
One of the three theoretical voices tested by the dissertation: **Traditional / Ecclesiastical** ($\text{RQ}_1$), **Neoliberal / Self-Optimization** ($\text{RQ}_2$), or **Critical / Secular-Humanist** ($\text{RQ}_3$).
_Avoid_: category, class, sentiment

**LDA Paradigm**:
One of four Bayesian prior and lexical-weighting configurations: **Unseeded** (`1×` raw natural counts, zero boost, pure blind baseline), **Unsupervised** (`2×` salience on the `60` symmetrically balanced **Boost Signifiers** + compound splitting with learned symmetric $\eta$), **Seeded** (asymmetric $K \times |V|$ Dirichlet prior anchored to $\text{RQ}_1\text{–}\text{RQ}_3$ seed lexicons), and **Supervised (sLDA)** (empirical label-informed prior paired with a 5-fold cross-validated L2 Ridge discriminative head).
_Avoid_: model type, training mode, algorithm

**Boost Signifiers**:
The symmetrically balanced `60`-lemma German research vocabulary (`20` $\text{RQ}_1$ + `20` $\text{RQ}_2$ + `20` $\text{RQ}_3$) receiving `2×` salience weighting in **Unsupervised**, **Seeded**, and **Supervised** **LDA Paradigms** (and strictly disabled in **Unseeded**).
_Avoid_: keywords, seeds, boost list

**Posterior Topic**:
A latent multinomial word distribution $\phi_k$ over the active vocabulary, attributed to an **Ideological Regime** with lift-normalized **Imprint** dominance shares and ranked **Monograph Works**.
_Avoid_: cluster, group, bucket

## Relationships

- A **Monograph Work** belongs to one **Imprint**, one **DDC Macro-Field**, and one primary **Provenance Tier**, yielding one or more **Corpus Passages**.
- Each **Corpus Passage** enters the **Token Attrition Funnel** and is evaluated within a chosen **Corpus Scope** (with optional **Equal-Field IPW**).
- An **LDA Paradigm** estimates $K$ **Posterior Topics** mapped onto the three **Ideological Regimes**, using **Boost Signifiers** in Paradigms 2–4 and zero boosting in **Unseeded**.

## Example dialogue

> **Dev:** "When we switch **Corpus Scope** to **Core Verified Book Publishers** and enable **Equal-Field IPW**, are we deleting books from **Tier 4**?"
> **Domain expert:** "No — **Corpus Scope** isolates verified book **Imprints** (`1,426,549` **Corpus Passages**), while **Equal-Field IPW** reweights all eight **DDC Macro-Fields** to `12.5%` each without discarding any **Monograph Work**."
> **Dev:** "And if a scholar adds a custom lemma to **Boost Signifiers**, does it change **Unseeded** results?"
> **Domain expert:** "Never — **Unseeded** is the pure `1×` blind baseline and strictly ignores **Boost Signifiers**."

## Flagged ambiguities

- `"document"` / `"record"` previously blurred **Monograph Work** (`10,008,751` unique titles) and **Corpus Passage** (`10,612,079` modeled segments) — resolved: always distinguish **Monograph Work** from **Corpus Passage**.
- `"seeds"` vs. `"boost words"` previously blurred Paradigm-3 asymmetric $\eta$ seed lexicons with Paradigm-2 `2×` token salience weighting — resolved: call Paradigm-2 `2×` terms **Boost Signifiers** (`60` balanced `20/20/20`) and Paradigm-3/4 $\eta$ anchors **Seed Lexicons**.
- `"canonical whitelist"` previously conflicted in documentation (`66` thinkers vs. actual `14` sacred terms) — resolved: the Stage-4 whitelist preserves `14` core sacred/confessional terms (`gott, jesus, christus, bibel, kirche, islam, ...`), while personal author/philosopher names (`luther, kant, habermas, foucault`) are stripped in LDA per Santana et al. (2025) so topics model concepts rather than biographies (and remain tracked in Quanteda $G^2$ Keyness).

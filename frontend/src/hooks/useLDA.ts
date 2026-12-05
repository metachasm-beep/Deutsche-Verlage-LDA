import { useState } from 'react';
import { ldaClientAdapter } from '../adapters/ldaClientAdapter';

const API_BASE = '';

export interface CoherencePoint {
  k: number;
  c_v: number;
  u_mass: number;
  log_perplexity: number;
}

export interface RegimePreset {
  k: number;
  label: string;
  description: string;
}

export interface PublisherArchetypeRow {
  publisher: string;
  Traditional: number;
  Neoliberal: number;
  Critical: number;
}

export type LDAMode = 'unseeded' | 'unsupervised' | 'seeded' | 'supervised';
export type ProvenanceTier = 'all' | 'tier1' | 'tier2' | 'tier3' | 'tier4';
export type CorpusScope = 'core_publishers' | 'all_dnb';
export type FieldBalance = 'raw' | 'ipw_equal';

export interface FieldDefinition {
  id: string;
  label: string;
  short_label: string;
  ddc_range: string;
}

export interface ModeComparisonRow {
  mode: LDAMode;
  label: string;
  short_label: string;
  prior_type: string;
  supervision: string;
  u_mass: number;
  vocab_size: number;
  regime_cv_accuracy: number;
  regime_macro_f1: number;
  publisher_accuracy: number;
  r2_explanatory_power: number;
}

export interface TopicRegressionWeight {
  topic_id: number;
  predicted_regime: string;
  w_traditional: number;
  w_neoliberal: number;
  w_critical: number;
  discriminative_power: number;
}

export interface SLDADiagnostics {
  regime_cv_accuracy?: number;
  regime_in_sample_accuracy?: number;
  regime_macro_f1?: number;
  publisher_accuracy?: number;
  r2_explanatory_power?: number;
  regime_class_metrics?: Record<string, { precision: number; recall: number; f1: number; support: number }>;
  topic_regression_weights?: TopicRegressionWeight[];
}

export interface KeynessTermRow {
  feature: string;
  g2_keyness: number;
  log_odds_ratio: number;
  p_value: number;
  n_target: number;
  n_reference: number;
  rate_target_per_10k: number;
  rate_ref_per_10k: number;
}

export interface KeynessContrastGroup {
  top_target_keyness: KeynessTermRow[];
  top_reference_keyness: KeynessTermRow[];
}

export interface TierFixedEffectCoef {
  effect_pct: number;
  ci_95: [number, number];
  t_stat: number;
  p_value: number;
  significant: boolean;
}

export interface STMCovariateRow {
  topic_id: number;
  topic_label: string;
  secular_vs_confessional_effect_pct: number;
  secular_ci_95: [number, number];
  secular_t_stat: number;
  secular_p_value: number;
  secular_significant: boolean;
  diachronic_1970_2025_shift_pct: number;
  diachronic_ci_95: [number, number];
  diachronic_t_stat: number;
  diachronic_p_value: number;
  diachronic_significant: boolean;
  tier_fixed_effects?: {
    tier1_fe: TierFixedEffectCoef;
    tier2_fe: TierFixedEffectCoef;
    tier3_fe: TierFixedEffectCoef;
  };
  field_fixed_effects?: Record<string, { effect_pct: number; t_stat: number; significant: boolean }>;
}

export interface QuantedaSTMReport {
  corpus_scope?: CorpusScope;
  provenance_tier?: ProvenanceTier;
  field_balance?: FieldBalance;
  tier_label?: string;
  tier_fixed_effects_active?: boolean;
  field_fixed_effects_active?: boolean;
  kish_effective_n?: number;
  field_definitions?: FieldDefinition[];
  excluded_noise_audit?: Record<string, number>;
  total_excluded_nonbook_or_unmapped?: number;
  total_documents: number;
  secular_documents: number;
  confessional_documents: number;
  top_german_compound_splits?: { decomposition: string; count: number }[];
  keyness_secular_vs_confessional: KeynessContrastGroup;
  keyness_2000_2025_vs_1970_1999: KeynessContrastGroup;
  stm_covariate_regressions: STMCovariateRow[];
  kwic_sample_count?: number;
  kwic_samples?: {
    keyword: string;
    pre_context: string;
    keyword_in_text: string;
    post_context: string;
    publisher: string;
    year: string;
    apa_citation: string;
  }[];
}

export const useLDA = () => {
  const [isTraining, setIsTraining] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [trendsData, setTrendsData] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [topics, setTopics] = useState<any[]>([]);
  const [numTopics, setNumTopics] = useState<number>(12);
  const [ldaMode, setLdaMode] = useState<LDAMode>('unsupervised');
  const [ldaModeMeta, setLdaModeMeta] = useState<any>(null);
  const [modesComparison, setModesComparison] = useState<ModeComparisonRow[]>([]);
  const [sldaDiagnostics, setSldaDiagnostics] = useState<SLDADiagnostics | null>(null);
  const [corpusDocuments, setCorpusDocuments] = useState<number>(10612079);
  const [vocabSize, setVocabSize] = useState<number>(38416);
  const [coherenceScore, setCoherenceScore] = useState<number>(-2.4760);
  const [cvCoherence, setCvCoherence] = useState<number | null>(null);
  const [coherenceGrid, setCoherenceGrid] = useState<CoherencePoint[]>([]);
  const [recommendedRegimes, setRecommendedRegimes] = useState<RegimePreset[]>([]);
  const [publisherArchetypes, setPublisherArchetypes] = useState<PublisherArchetypeRow[]>([]);
  const [decadeBreakdown, setDecadeBreakdown] = useState<Record<string, Record<string, number>>>({});
  const [representativeDocs, setRepresentativeDocs] = useState<Record<number, any[]>>({});
  const [seedLexicons, setSeedLexicons] = useState<Record<string, string[]>>({});
  const [religiousBoostWords, setReligiousBoostWords] = useState<string[]>([]);
  const [conceptualDrift, setConceptualDrift] = useState<any>(null);
  const [quantedaStm, setQuantedaStm] = useState<QuantedaSTMReport | null>(null);
  const [robustnessTelemetry, setRobustnessTelemetry] = useState<any>(null);
  const [provenanceTier, setProvenanceTier] = useState<ProvenanceTier>('all');
  const [corpusScope, setCorpusScope] = useState<CorpusScope>('all_dnb');
  const [fieldBalance, setFieldBalance] = useState<FieldBalance>('raw');
  const [tierFixedEffects, setTierFixedEffects] = useState<boolean>(true);
  const [fieldFixedEffects, setFieldFixedEffects] = useState<boolean>(false);
  const [provenanceTiersSummary, setProvenanceTiersSummary] = useState<any>(null);
  const [activeFilters, setActiveFilters] = useState<{
    year: number | null;
    decade: number | null;
    publishers: string[];
    seed_boost?: number;
    base_eta?: number;
    provenance_tier?: ProvenanceTier;
    corpus_scope?: CorpusScope;
    field_balance?: FieldBalance;
  }>({ year: null, decade: null, publishers: [], seed_boost: 15.0, base_eta: 0.05, provenance_tier: 'all', corpus_scope: 'all_dnb', field_balance: 'raw' });

  const fetchProvenanceTiers = async (scopeOverride?: CorpusScope, fieldBalOverride?: FieldBalance) => {
    try {
      const targetScope = scopeOverride ?? corpusScope;
      const targetBal = fieldBalOverride ?? fieldBalance;
      const res = await fetch(
        `${API_BASE}/api/provenance-tiers?corpus_scope=${encodeURIComponent(targetScope)}&field_balance=${encodeURIComponent(targetBal)}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setProvenanceTiersSummary(data);
    } catch (e) {
      console.error("Failed to fetch provenance tiers report", e);
    }
  };

  const fetchConceptualDrift = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/conceptual-drift`);
      const data = await res.json();
      setConceptualDrift(data);
    } catch (e) {
      console.error("Failed to fetch conceptual drift", e);
    }
  };

  const fetchQuantedaStm = async (
    tierOverride?: ProvenanceTier,
    scopeOverride?: CorpusScope,
    tierFeOverride?: boolean,
    fieldFeOverride?: boolean,
    fieldBalOverride?: FieldBalance
  ) => {
    try {
      const targetTier = tierOverride ?? provenanceTier;
      const targetScope = scopeOverride ?? corpusScope;
      const targetFe = tierFeOverride !== undefined ? tierFeOverride : tierFixedEffects;
      const targetFieldFe = fieldFeOverride !== undefined ? fieldFeOverride : fieldFixedEffects;
      const targetBal = fieldBalOverride ?? fieldBalance;
      const params = new URLSearchParams();
      if (targetTier && targetTier !== 'all') params.set('provenance_tier', targetTier);
      params.set('corpus_scope', targetScope);
      if (targetBal !== 'raw') params.set('field_balance', targetBal);
      if (targetTier === 'all' && targetFe) params.set('tier_fe', 'true');
      if (targetTier === 'all' && targetFieldFe) params.set('field_fe', 'true');
      const res = await fetch(`${API_BASE}/api/quanteda-stm?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: QuantedaSTMReport = await res.json();
      setQuantedaStm(data);
    } catch (e) {
      console.error("Failed to fetch Quanteda Keyness & STM report", e);
    }
  };

  const fetchTrends = async () => {
    try {
      const data = await ldaClientAdapter.fetchTrends();
      setTrendsData(data);
    } catch (e) {
      console.error("Failed to fetch trends", e);
    }
  };

  const fetchCoherenceGrid = async () => {
    try {
      const data = await ldaClientAdapter.fetchCoherenceGrid();
      setCoherenceGrid(data.grid || []);
      setRecommendedRegimes(data.recommended_regimes || []);
    } catch (e) {
      console.error("Failed to fetch coherence grid", e);
    }
  };

  const fetchTopics = async (
    modeOverride?: LDAMode,
    kOverride?: number,
    yearOverride?: number | null,
    decadeOverride?: number | null,
    pubsOverride?: string[],
    seedBoostOverride?: number,
    baseEtaOverride?: number,
    tierOverride?: ProvenanceTier,
    scopeOverride?: CorpusScope,
    fieldBalOverride?: FieldBalance
  ) => {
    try {
      const targetMode = modeOverride ?? ldaMode;
      const targetK = kOverride ?? numTopics;
      const targetYear = yearOverride !== undefined ? yearOverride : activeFilters.year;
      const targetDecade = decadeOverride !== undefined ? decadeOverride : activeFilters.decade;
      const targetPubs = pubsOverride !== undefined ? pubsOverride : activeFilters.publishers;
      const targetSeedBoost = seedBoostOverride ?? activeFilters.seed_boost ?? 15.0;
      const targetBaseEta = baseEtaOverride ?? activeFilters.base_eta ?? 0.05;
      const targetTier = tierOverride ?? provenanceTier;
      const targetScope = scopeOverride ?? corpusScope;
      const targetBal = fieldBalOverride ?? fieldBalance;

      const data = await ldaClientAdapter.queryTopics({
        ldaMode: targetMode,
        numTopics: targetK,
        year: targetYear,
        decade: targetDecade,
        publishers: targetPubs,
        seedBoost: targetSeedBoost,
        baseEta: targetBaseEta,
        provenanceTier: targetTier,
        corpusScope: targetScope,
        fieldBalance: targetBal,
      });
      setTopics(data.topics || []);
      if (data.lda_mode) setLdaMode(data.lda_mode as LDAMode);
      if (data.lda_mode_meta) setLdaModeMeta(data.lda_mode_meta);
      if (data.modes_comparison) setModesComparison(data.modes_comparison);
      if (data.slda_diagnostics) setSldaDiagnostics(data.slda_diagnostics);
      if (data.num_topics) setNumTopics(data.num_topics);
      if (data.corpus_documents) setCorpusDocuments(data.corpus_documents);
      if (data.vocab_size) setVocabSize(data.vocab_size);
      if (data.active_provenance_tier) setProvenanceTier(data.active_provenance_tier as ProvenanceTier);
      if (data.active_corpus_scope) setCorpusScope(data.active_corpus_scope as CorpusScope);
      if (data.active_field_balance) setFieldBalance(data.active_field_balance as FieldBalance);
      setCoherenceScore(data.coherence_score ?? 0);
      setCvCoherence(data.cv_coherence ?? null);
      setPublisherArchetypes(data.publisher_archetypes || []);
      setDecadeBreakdown(data.decade_breakdown || {});
      setRepresentativeDocs(data.representative_docs || {});
      if (data.seed_lexicons) setSeedLexicons(data.seed_lexicons);
      if (data.religious_boost_words) setReligiousBoostWords(data.religious_boost_words);
      if (data.active_filters) {
        setActiveFilters({ ...data.active_filters, provenance_tier: targetTier, corpus_scope: targetScope, field_balance: targetBal });
      }
      if (data.robustness_telemetry) setRobustnessTelemetry(data.robustness_telemetry);
    } catch (e) {
      console.error("Failed to fetch topics", e);
    }
  };

  const fetchSummary = async () => {
    try {
      const data = await ldaClientAdapter.fetchDataSummary();
      setSummary(data);
    } catch (e) {
      console.error("Failed to fetch summary", e);
    }
  };

  const runLDA = async (
    year?: number | null,
    decade?: number | null,
    kOverride?: number,
    modeOverride?: LDAMode,
    publishersOverride?: string[],
    seedBoostOverride?: number,
    baseEtaOverride?: number,
    tierOverride?: ProvenanceTier,
    scopeOverride?: CorpusScope,
    fieldBalOverride?: FieldBalance
  ) => {
    const showSpinner = topics.length === 0;
    if (showSpinner) setIsTraining(true);
    try {
      const activeK = kOverride ?? numTopics;
      const activeMode = modeOverride ?? ldaMode;
      const activePubs = publishersOverride ?? activeFilters.publishers;
      const activeSeedBoost = seedBoostOverride ?? activeFilters.seed_boost ?? 15.0;
      const activeBaseEta = baseEtaOverride ?? activeFilters.base_eta ?? 0.05;
      const activeTier = tierOverride ?? provenanceTier;
      const activeScope = scopeOverride ?? corpusScope;
      const activeBal = fieldBalOverride ?? fieldBalance;
      if (kOverride) setNumTopics(kOverride);
      if (modeOverride) setLdaMode(modeOverride);
      if (tierOverride) setProvenanceTier(tierOverride);
      if (scopeOverride) setCorpusScope(scopeOverride);
      if (fieldBalOverride) setFieldBalance(fieldBalOverride);

      // Stateless single-roundtrip lookup of pre-computed posterior slice (Zero live training)
      await fetchTopics(
        activeMode,
        activeK,
        year ?? null,
        decade ?? null,
        activePubs,
        activeSeedBoost,
        activeBaseEta,
        activeTier,
        activeScope,
        activeBal
      );
    } catch (e) {
      console.error("LDA slice query failed", e);
    } finally {
      if (showSpinner) setIsTraining(false);
    }
  };

  const uploadDataset = async (file: File) => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_BASE}/api/upload-dataset`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      await fetchSummary();
      await fetchTrends();
      await runLDA(null, null, numTopics, ldaMode);
      return true;
    } catch (e) {
      console.error("Failed to upload dataset", e);
      return false;
    } finally {
      setIsUploading(false);
    }
  };

  const resetToMock = async () => {
    setIsUploading(true);
    try {
      await fetch(`${API_BASE}/api/reset-to-mock`, { method: 'POST' });
      await fetchSummary();
      await fetchTrends();
      await runLDA(null, null, numTopics, 'unsupervised');
      return true;
    } catch (e) {
      console.error("Failed to reset to default corpus", e);
      return false;
    } finally {
      setIsUploading(false);
    }
  };

  const updateCustomSeeds = async (
    newSeeds: Record<string, string[]>,
    seedBoost: number = 15.0,
    baseEta: number = 0.05,
    triggerRun: boolean = true
  ) => {
    setSeedLexicons(newSeeds);
    try {
      await ldaClientAdapter.updateCustomSeeds({
        seed_lexicons: newSeeds,
        seed_boost: seedBoost,
        base_eta: baseEta,
      });
      if (triggerRun) {
        const targetMode: LDAMode =
          ldaMode === 'seeded' || ldaMode === 'supervised' ? ldaMode : 'seeded';
        await fetchTopics(
          targetMode,
          numTopics,
          activeFilters.year,
          activeFilters.decade,
          activeFilters.publishers,
          seedBoost,
          baseEta
        );
      }
    } catch (e) {
      console.error('Failed to update custom seeds', e);
    }
  };

  const resetCustomSeeds = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/reset-seeds`, { method: 'POST' });
      const data = await res.json();
      if (data.seed_lexicons) setSeedLexicons(data.seed_lexicons);
      await runLDA(
        activeFilters.year,
        activeFilters.decade,
        numTopics,
        ldaMode,
        activeFilters.publishers,
        15.0,
        0.05
      );
    } catch (e) {
      console.error('Failed to reset custom seeds', e);
    }
  };

  const addBoostWords = async (rawInput: string) => {
    const cleanedTokens = rawInput
      .split(/[,;\n]+/)
      .map((s) => s.trim().toLowerCase().replace(/[^a-zäöüß\-_]/g, ''))
      .filter((s) => s.length >= 2);
    if (cleanedTokens.length === 0) return;

    const optimistic = Array.from(new Set([...religiousBoostWords, ...cleanedTokens]));
    setReligiousBoostWords(optimistic);
    try {
      const res = await fetch(`${API_BASE}/api/boost-words`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add', word: rawInput }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.religious_boost_words)) {
          setReligiousBoostWords(data.religious_boost_words);
        }
      }
      await fetchTopics(
        ldaMode,
        numTopics,
        activeFilters.year,
        activeFilters.decade,
        activeFilters.publishers,
        activeFilters.seed_boost ?? 15.0,
        activeFilters.base_eta ?? 0.05,
        provenanceTier,
        corpusScope,
        fieldBalance
      );
    } catch (e) {
      console.error('Failed to add Paradigm 2 boost signifier', e);
    }
  };

  const removeBoostWord = async (wordToRemove: string) => {
    const target = wordToRemove.trim().toLowerCase();
    setReligiousBoostWords((prev) => prev.filter((w) => w !== target));
    try {
      const res = await fetch(`${API_BASE}/api/boost-words`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove', word: target }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.religious_boost_words)) {
          setReligiousBoostWords(data.religious_boost_words);
        }
      }
      await fetchTopics(
        ldaMode,
        numTopics,
        activeFilters.year,
        activeFilters.decade,
        activeFilters.publishers,
        activeFilters.seed_boost ?? 15.0,
        activeFilters.base_eta ?? 0.05,
        provenanceTier,
        corpusScope,
        fieldBalance
      );
    } catch (e) {
      console.error('Failed to remove Paradigm 2 boost signifier', e);
    }
  };

  const resetBoostWords = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/reset-boost-words`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.religious_boost_words)) {
          setReligiousBoostWords(data.religious_boost_words);
        }
      }
      await fetchTopics(
        ldaMode,
        numTopics,
        activeFilters.year,
        activeFilters.decade,
        activeFilters.publishers,
        activeFilters.seed_boost ?? 15.0,
        activeFilters.base_eta ?? 0.05,
        provenanceTier,
        corpusScope,
        fieldBalance
      );
    } catch (e) {
      console.error('Failed to reset Paradigm 2 boost signifiers', e);
    }
  };

  const updateTopicLabel = async (
    topicId: number,
    customLabel: string,
    assignedLabels: string[] = [],
    regimeOverride: string = ''
  ) => {
    // Optimistically update local topics state immediately
    setTopics((prev: any[]) =>
      prev.map((t) => {
        if (t.id !== topicId) return t;
        const defaultLbl = t.default_label || `Topic ${topicId + 1}`;
        const resolvedCustom = customLabel.trim() || defaultLbl;
        const nextArch = { ...(t.archetype || {}) };
        if (regimeOverride.trim()) {
          nextArch.original_label = nextArch.original_label || nextArch.label;
          nextArch.label = regimeOverride.trim();
        } else if (nextArch.original_label) {
          nextArch.label = nextArch.original_label;
        }
        return {
          ...t,
          archetype: nextArch,
          custom_label: resolvedCustom,
          assigned_labels: assignedLabels,
          is_label_edited: Boolean(
            (customLabel.trim() && customLabel.trim() !== defaultLbl) ||
              assignedLabels.length > 0 ||
              regimeOverride.trim()
          ),
        };
      })
    );

    try {
      await ldaClientAdapter.updateTopicLabel({
        topic_id: topicId,
        lda_mode: ldaMode,
        custom_label: customLabel,
        assigned_labels: assignedLabels,
        regime_override: regimeOverride,
        apply_to_all_modes: true,
      });
    } catch (e) {
      console.error('Failed to persist custom topic label', e);
    }
  };

  const resetTopicLabel = async (topicId?: number) => {
    setTopics((prev: any[]) =>
      prev.map((t) => {
        if (topicId !== undefined && t.id !== topicId) return t;
        const defaultLbl = t.default_label || `Topic ${t.id + 1}`;
        const nextArch = { ...(t.archetype || {}) };
        if (nextArch.original_label) {
          nextArch.label = nextArch.original_label;
        }
        return {
          ...t,
          archetype: nextArch,
          custom_label: defaultLbl,
          assigned_labels: [],
          is_label_edited: false,
        };
      })
    );
    try {
      await ldaClientAdapter.resetTopicLabel(topicId);
    } catch (e) {
      console.error('Failed to reset topic label', e);
    }
  };

  return {
    isTraining,
    isUploading,
    trendsData,
    summary,
    topics,
    numTopics,
    setNumTopics,
    ldaMode,
    setLdaMode,
    ldaModeMeta,
    modesComparison,
    sldaDiagnostics,
    corpusDocuments,
    vocabSize,
    coherenceScore,
    cvCoherence,
    coherenceGrid,
    recommendedRegimes,
    publisherArchetypes,
    decadeBreakdown,
    representativeDocs,
    seedLexicons,
    setSeedLexicons,
    religiousBoostWords,
    conceptualDrift,
    quantedaStm,
    robustnessTelemetry,
    provenanceTier,
    setProvenanceTier,
    corpusScope,
    setCorpusScope,
    fieldBalance,
    setFieldBalance,
    tierFixedEffects,
    setTierFixedEffects,
    fieldFixedEffects,
    setFieldFixedEffects,
    provenanceTiersSummary,
    activeFilters,
    fetchTrends,
    fetchSummary,
    fetchTopics,
    fetchCoherenceGrid,
    fetchConceptualDrift,
    fetchQuantedaStm,
    fetchProvenanceTiers,
    runLDA,
    updateCustomSeeds,
    resetCustomSeeds,
    addBoostWords,
    removeBoostWord,
    resetBoostWords,
    updateTopicLabel,
    resetTopicLabel,
    uploadDataset,
    resetToMock
  };
};

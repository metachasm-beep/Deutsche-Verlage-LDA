import { useCallback, useRef, useState } from 'react';
import { type Topic, type RepresentativeDoc } from '../components/TopicModelViz';
import { ldaClientAdapter } from '../adapters/ldaClientAdapter';
import type {
  DataSummary,
  LDAModeMeta,
  RobustnessTelemetry,
  ProvenanceTiersReport,
  ConceptualDriftReport,
  TrendRow,
} from '../types/observatory';

export type LDAMode = 'unseeded' | 'unsupervised' | 'seeded' | 'supervised';
export type ProvenanceTier = 'all' | 'tier1' | 'tier2' | 'tier3' | 'tier4';
export type CorpusScope = 'all_dnb' | 'core_publishers';
export type FieldBalance = 'raw' | 'ipw_equal';

export interface FieldDefinition {
  id: string;
  label: string;
  short_label: string;
  ddc_range: string;
}

export interface CoherencePoint {
  k: number;
  c_v: number;
  u_mass: number;
  log_perplexity: number;
}

export interface RecommendedRegime {
  k: number;
  label: string;
  description: string;
}

export interface ModeComparisonRow {
  mode: LDAMode;
  name: string;
  short_label: string;
  u_mass: number;
  regime_cv_accuracy: number;
  regime_macro_f1: number;
  r2_explanatory_power: number;
  vocabulary_size: number;
  prior_formula: string;
}

export interface PublisherArchetypeRow {
  publisher: string;
  Traditional: number;
  Neoliberal: number;
  Critical: number;
  count?: number;
}

export interface SLDADiagnostics {
  regression_equation?: string;
  r2_explanatory_power: number;
  regime_cv_accuracy: number;
  regime_in_sample_accuracy?: number;
  regime_macro_f1: number;
  publisher_accuracy: number;
  regime_class_metrics?: Record<
    string,
    { precision: number; recall: number; f1: number; support: number }
  >;
  topic_regression_weights: {
    topic_id: number;
    predicted_regime: string;
    w_traditional: number;
    w_neoliberal: number;
    w_critical: number;
    discriminative_power?: number;
  }[];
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
  is_boilerplate?: boolean;
}
export type KeynessRow = KeynessTermRow;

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
  field_fixed_effects?: Record<
    string,
    { effect_pct: number; t_stat: number; significant: boolean }
  >;
}
export type STMTopicEffect = STMCovariateRow;

export interface CompoundSplitRow {
  compound: string;
  root: string;
  modifier: string;
  count: number;
}

export interface KWICRow {
  keyword: string;
  year: string;
  publisher: string;
  camp: string;
  pre: string;
  match: string;
  post: string;
  title: string;
}

export interface QuantedaSTMReport {
  total_documents: number;
  secular_documents: number;
  confessional_documents: number;
  provenance_tier?: ProvenanceTier;
  corpus_scope?: CorpusScope;
  field_balance?: FieldBalance;
  tier_label?: string;
  tier_fixed_effects_active?: boolean;
  field_fixed_effects_active?: boolean;
  kish_effective_n?: number;
  field_definitions?: FieldDefinition[];
  excluded_noise_audit?: Record<string, number>;
  total_excluded_nonbook_or_unmapped?: number;
  keyness_secular_vs_confessional: {
    target_label: string;
    reference_label: string;
    top_target_keyness: KeynessRow[];
    top_reference_keyness: KeynessRow[];
  };
  keyness_2000_2025_vs_1970_1999: {
    target_label: string;
    reference_label: string;
    top_target_keyness: KeynessRow[];
    top_reference_keyness: KeynessRow[];
  };
  stm_covariate_regressions: STMTopicEffect[];
  top_german_compound_splits: CompoundSplitRow[];
  kwic_samples: KWICRow[];
  kwic_sample_count?: number;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

function formatErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim()) return err.message;
  return fallback;
}

export const useLDA = () => {
  const [isTraining, setIsTraining] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [trendsData, setTrendsData] = useState<TrendRow[]>([]);
  const [summary, setSummary] = useState<DataSummary | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [numTopics, setNumTopics] = useState(12);
  const [ldaMode, setLdaMode] = useState<LDAMode>('unsupervised');
  const [ldaModeMeta, setLdaModeMeta] = useState<LDAModeMeta | null>(null);
  const [modesComparison, setModesComparison] = useState<ModeComparisonRow[]>([]);
  const [sldaDiagnostics, setSldaDiagnostics] = useState<SLDADiagnostics | null>(null);
  const [corpusDocuments, setCorpusDocuments] = useState(10612079);
  const [vocabSize, setVocabSize] = useState(38416);
  const [coherenceScore, setCoherenceScore] = useState(0);
  const [cvCoherence, setCvCoherence] = useState<number | null>(null);
  const [coherenceGrid, setCoherenceGrid] = useState<CoherencePoint[]>([]);
  const [recommendedRegimes, setRecommendedRegimes] = useState<RecommendedRegime[]>([]);
  const [publisherArchetypes, setPublisherArchetypes] = useState<
    { publisher: string; Traditional: number; Neoliberal: number; Critical: number }[]
  >([]);
  const [decadeBreakdown, setDecadeBreakdown] = useState<Record<string, Record<string, number>>>({});
  const [representativeDocs, setRepresentativeDocs] = useState<Record<string, RepresentativeDoc[]>>({});
  const [seedLexicons, setSeedLexicons] = useState<Record<string, string[]>>({});
  const [religiousBoostWords, setReligiousBoostWords] = useState<string[]>([]);
  const [conceptualDrift, setConceptualDrift] = useState<ConceptualDriftReport | null>(null);
  const [quantedaStm, setQuantedaStm] = useState<QuantedaSTMReport | null>(null);
  const [robustnessTelemetry, setRobustnessTelemetry] = useState<RobustnessTelemetry | null>(null);
  const [provenanceTier, setProvenanceTier] = useState<ProvenanceTier>('all');
  const [corpusScope, setCorpusScope] = useState<CorpusScope>('all_dnb');
  const [fieldBalance, setFieldBalance] = useState<FieldBalance>('raw');
  const [tierFixedEffects, setTierFixedEffects] = useState<boolean>(true);
  const [fieldFixedEffects, setFieldFixedEffects] = useState<boolean>(false);
  const [provenanceTiersSummary, setProvenanceTiersSummary] = useState<ProvenanceTiersReport | null>(null);
  const [activeFilters, setActiveFilters] = useState<{
    year: number | null;
    decade: number | null;
    publishers: string[];
    seed_boost?: number;
    base_eta?: number;
    provenance_tier?: ProvenanceTier;
    corpus_scope?: CorpusScope;
    field_balance?: FieldBalance;
  }>({
    year: null,
    decade: null,
    publishers: [],
    seed_boost: 15.0,
    base_eta: 0.05,
    provenance_tier: 'all',
    corpus_scope: 'all_dnb',
    field_balance: 'raw',
  });

  // Per-channel AbortController & monotonic sequence guards to prevent stale-response race clobbering
  const topicsAbortRef = useRef<AbortController | null>(null);
  const topicsSeqRef = useRef(0);
  const tiersAbortRef = useRef<AbortController | null>(null);
  const tiersSeqRef = useRef(0);
  const stmAbortRef = useRef<AbortController | null>(null);
  const stmSeqRef = useRef(0);
  const activeTopicsInFlightRef = useRef(0);

  // Ref snapshot of latest filter state so stabilized useCallback fetchers never trigger effect loops
  const stateRef = useRef({
    ldaMode,
    numTopics,
    activeFilters,
    provenanceTier,
    corpusScope,
    fieldBalance,
    tierFixedEffects,
    fieldFixedEffects,
    seedLexicons,
    religiousBoostWords,
    topics,
  });
  stateRef.current = {
    ldaMode,
    numTopics,
    activeFilters,
    provenanceTier,
    corpusScope,
    fieldBalance,
    tierFixedEffects,
    fieldFixedEffects,
    seedLexicons,
    religiousBoostWords,
    topics,
  };

  const clearApiError = useCallback(() => setApiError(null), []);

  const fetchProvenanceTiers = useCallback(
    async (scopeOverride?: CorpusScope, fieldBalOverride?: FieldBalance) => {
      tiersAbortRef.current?.abort();
      const controller = new AbortController();
      tiersAbortRef.current = controller;
      const reqId = ++tiersSeqRef.current;
      try {
        const targetScope = scopeOverride ?? stateRef.current.corpusScope;
        const targetBal = fieldBalOverride ?? stateRef.current.fieldBalance;
        const data = await ldaClientAdapter.fetchProvenanceTiers(targetScope, targetBal, controller.signal);
        if (reqId !== tiersSeqRef.current) return;
        setProvenanceTiersSummary(data);
      } catch (e) {
        if (isAbortError(e)) return;
        console.error('Failed to fetch provenance tiers report', e);
        setApiError(formatErrorMessage(e, 'Failed to load Provenance Tiers audit.'));
      }
    },
    []
  );

  const fetchConceptualDrift = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await ldaClientAdapter.fetchConceptualDrift(signal);
      setConceptualDrift(data);
    } catch (e) {
      if (isAbortError(e)) return;
      console.error('Failed to fetch conceptual drift', e);
    }
  }, []);

  const fetchQuantedaStm = useCallback(
    async (
      tierOverride?: ProvenanceTier,
      scopeOverride?: CorpusScope,
      tierFeOverride?: boolean,
      fieldFeOverride?: boolean,
      fieldBalOverride?: FieldBalance
    ) => {
      stmAbortRef.current?.abort();
      const controller = new AbortController();
      stmAbortRef.current = controller;
      const reqId = ++stmSeqRef.current;
      try {
        const snap = stateRef.current;
        const targetTier = tierOverride ?? snap.provenanceTier;
        const targetScope = scopeOverride ?? snap.corpusScope;
        const targetFe = tierFeOverride !== undefined ? tierFeOverride : snap.tierFixedEffects;
        const targetFieldFe = fieldFeOverride !== undefined ? fieldFeOverride : snap.fieldFixedEffects;
        const targetBal = fieldBalOverride ?? snap.fieldBalance;
        const data = await ldaClientAdapter.fetchQuantedaStm(
          {
            provenanceTier: targetTier,
            corpusScope: targetScope,
            fieldBalance: targetBal,
            includeTierFe: targetFe,
            includeFieldFe: targetFieldFe,
          },
          controller.signal
        );
        if (reqId !== stmSeqRef.current) return;
        setQuantedaStm(data);
      } catch (e) {
        if (isAbortError(e)) return;
        console.error('Failed to fetch Quanteda Keyness & STM report', e);
        setApiError(formatErrorMessage(e, 'Failed to load Quanteda Keyness & STM regressions.'));
      }
    },
    []
  );

  const fetchTrends = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await ldaClientAdapter.fetchTrends(signal);
      setTrendsData(data);
    } catch (e) {
      if (isAbortError(e)) return;
      console.error('Failed to fetch trends', e);
    }
  }, []);

  const fetchCoherenceGrid = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await ldaClientAdapter.fetchCoherenceGrid(signal);
      setCoherenceGrid(data.grid || []);
      setRecommendedRegimes(data.recommended_regimes || []);
    } catch (e) {
      if (isAbortError(e)) return;
      console.error('Failed to fetch coherence grid', e);
    }
  }, []);

  const fetchTopics = useCallback(
    async (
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
      topicsAbortRef.current?.abort();
      const controller = new AbortController();
      topicsAbortRef.current = controller;
      const reqId = ++topicsSeqRef.current;
      activeTopicsInFlightRef.current += 1;
      setIsTraining(true);

      try {
        const snap = stateRef.current;
        const targetMode = modeOverride ?? snap.ldaMode;
        const targetK = kOverride ?? snap.numTopics;
        const targetYear = yearOverride !== undefined ? yearOverride : snap.activeFilters.year;
        const targetDecade = decadeOverride !== undefined ? decadeOverride : snap.activeFilters.decade;
        const targetPubs = pubsOverride !== undefined ? pubsOverride : snap.activeFilters.publishers;
        const targetSeedBoost = seedBoostOverride ?? snap.activeFilters.seed_boost ?? 15.0;
        const targetBaseEta = baseEtaOverride ?? snap.activeFilters.base_eta ?? 0.05;
        const targetTier = tierOverride ?? snap.provenanceTier;
        const targetScope = scopeOverride ?? snap.corpusScope;
        const targetBal = fieldBalOverride ?? snap.fieldBalance;

        const data = await ldaClientAdapter.queryTopics(
          {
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
          },
          controller.signal
        );

        // Ignore superseded responses if a newer query was already issued
        if (reqId !== topicsSeqRef.current) return;

        setApiError(null);
        setTopics(data.topics || []);
        if (data.lda_mode) setLdaMode(data.lda_mode as LDAMode);
        if (data.lda_mode_meta) setLdaModeMeta(data.lda_mode_meta);
        if (data.modes_comparison) setModesComparison(data.modes_comparison);
        if (data.slda_diagnostics) setSldaDiagnostics(data.slda_diagnostics);
        if (data.num_topics) setNumTopics(data.num_topics);
        if (data.corpus_documents !== undefined) setCorpusDocuments(data.corpus_documents);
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
          setActiveFilters({
            ...data.active_filters,
            provenance_tier: targetTier,
            corpus_scope: targetScope,
            field_balance: targetBal,
          });
        }
        if (data.robustness_telemetry) setRobustnessTelemetry(data.robustness_telemetry);
      } catch (e) {
        if (isAbortError(e)) return;
        console.error('Failed to fetch topics', e);
        setApiError(formatErrorMessage(e, 'Failed to query posterior topics from backend API.'));
      } finally {
        activeTopicsInFlightRef.current = Math.max(0, activeTopicsInFlightRef.current - 1);
        if (activeTopicsInFlightRef.current === 0) {
          setIsTraining(false);
        }
      }
    },
    []
  );

  const fetchSummary = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await ldaClientAdapter.fetchDataSummary(signal);
      setSummary(data);
    } catch (e) {
      if (isAbortError(e)) return;
      console.error('Failed to fetch summary', e);
      setApiError(formatErrorMessage(e, 'Failed to load corpus summary telemetry.'));
    }
  }, []);

  const runLDA = useCallback(
    async (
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
      const snap = stateRef.current;
      const activeK = kOverride ?? snap.numTopics;
      const activeMode = modeOverride ?? snap.ldaMode;
      const activePubs = publishersOverride ?? snap.activeFilters.publishers;
      const activeSeedBoost = seedBoostOverride ?? snap.activeFilters.seed_boost ?? 15.0;
      const activeBaseEta = baseEtaOverride ?? snap.activeFilters.base_eta ?? 0.05;
      const activeTier = tierOverride ?? snap.provenanceTier;
      const activeScope = scopeOverride ?? snap.corpusScope;
      const activeBal = fieldBalOverride ?? snap.fieldBalance;

      if (kOverride) setNumTopics(kOverride);
      if (modeOverride) setLdaMode(modeOverride);
      if (tierOverride) setProvenanceTier(tierOverride);
      if (scopeOverride) setCorpusScope(scopeOverride);
      if (fieldBalOverride) setFieldBalance(fieldBalOverride);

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
    },
    [fetchTopics]
  );

  const uploadDataset = useCallback(
    async (file: File) => {
      setIsUploading(true);
      setApiError(null);
      try {
        await ldaClientAdapter.uploadDataset(file);
        await fetchSummary();
        await fetchTrends();
        await runLDA(null, null, stateRef.current.numTopics, stateRef.current.ldaMode);
        return true;
      } catch (e) {
        const msg = formatErrorMessage(e, "Failed to upload CSV. Required columns: 'publisher' and 'date'.");
        console.error('Failed to upload dataset', e);
        setApiError(msg);
        return false;
      } finally {
        setIsUploading(false);
      }
    },
    [fetchSummary, fetchTrends, runLDA]
  );

  const resetToMock = useCallback(async () => {
    setIsUploading(true);
    setApiError(null);
    try {
      await ldaClientAdapter.resetToMock();
      await fetchSummary();
      await fetchTrends();
      await runLDA(null, null, stateRef.current.numTopics, 'unsupervised');
      return true;
    } catch (e) {
      console.error('Failed to reset to default corpus', e);
      setApiError(formatErrorMessage(e, 'Failed to reset to default DNB research corpus.'));
      return false;
    } finally {
      setIsUploading(false);
    }
  }, [fetchSummary, fetchTrends, runLDA]);

  const updateCustomSeeds = useCallback(
    async (
      newSeeds: Record<string, string[]>,
      seedBoost: number = 15.0,
      baseEta: number = 0.05,
      triggerRun: boolean = true
    ) => {
      const prevSeeds = stateRef.current.seedLexicons;
      setSeedLexicons(newSeeds);
      try {
        await ldaClientAdapter.updateCustomSeeds({
          seed_lexicons: newSeeds,
          seed_boost: seedBoost,
          base_eta: baseEta,
        });
        if (triggerRun) {
          const snap = stateRef.current;
          const targetMode: LDAMode =
            snap.ldaMode === 'seeded' || snap.ldaMode === 'supervised' ? snap.ldaMode : 'seeded';
          await fetchTopics(
            targetMode,
            snap.numTopics,
            snap.activeFilters.year,
            snap.activeFilters.decade,
            snap.activeFilters.publishers,
            seedBoost,
            baseEta
          );
        }
      } catch (e) {
        setSeedLexicons(prevSeeds);
        console.error('Failed to update custom seeds', e);
        setApiError(formatErrorMessage(e, 'Failed to persist custom seed lexicons; reverted local edits.'));
      }
    },
    [fetchTopics]
  );

  const resetCustomSeeds = useCallback(async () => {
    try {
      const data = await ldaClientAdapter.resetCustomSeeds();
      if (data.seed_lexicons) setSeedLexicons(data.seed_lexicons);
      const snap = stateRef.current;
      await runLDA(
        snap.activeFilters.year,
        snap.activeFilters.decade,
        snap.numTopics,
        snap.ldaMode,
        snap.activeFilters.publishers,
        15.0,
        0.05
      );
    } catch (e) {
      console.error('Failed to reset custom seeds', e);
      setApiError(formatErrorMessage(e, 'Failed to reset custom seed lexicons.'));
    }
  }, [runLDA]);

  const addBoostWords = useCallback(
    async (rawInput: string) => {
      const cleanedTokens = rawInput
        .split(/[,;\n]+/)
        .map((s) => s.trim().toLowerCase().replace(/[^a-zäöüß\-_]/g, ''))
        .filter((s) => s.length >= 2);
      if (cleanedTokens.length === 0) return;

      const prevWords = stateRef.current.religiousBoostWords;
      const optimistic = Array.from(new Set([...prevWords, ...cleanedTokens]));
      setReligiousBoostWords(optimistic);
      try {
        const data = await ldaClientAdapter.mutateBoostWords('add', rawInput);
        if (Array.isArray(data.religious_boost_words)) {
          setReligiousBoostWords(data.religious_boost_words);
        }
        const snap = stateRef.current;
        await fetchTopics(
          snap.ldaMode,
          snap.numTopics,
          snap.activeFilters.year,
          snap.activeFilters.decade,
          snap.activeFilters.publishers,
          snap.activeFilters.seed_boost ?? 15.0,
          snap.activeFilters.base_eta ?? 0.05,
          snap.provenanceTier,
          snap.corpusScope,
          snap.fieldBalance
        );
      } catch (e) {
        setReligiousBoostWords(prevWords);
        console.error('Failed to add Paradigm 2 boost signifier', e);
        setApiError(formatErrorMessage(e, 'Failed to add boost signifier; reverted change.'));
      }
    },
    [fetchTopics]
  );

  const removeBoostWord = useCallback(
    async (wordToRemove: string) => {
      const target = wordToRemove.trim().toLowerCase();
      const prevWords = stateRef.current.religiousBoostWords;
      setReligiousBoostWords((prev) => prev.filter((w) => w !== target));
      try {
        const data = await ldaClientAdapter.mutateBoostWords('remove', target);
        if (Array.isArray(data.religious_boost_words)) {
          setReligiousBoostWords(data.religious_boost_words);
        }
        const snap = stateRef.current;
        await fetchTopics(
          snap.ldaMode,
          snap.numTopics,
          snap.activeFilters.year,
          snap.activeFilters.decade,
          snap.activeFilters.publishers,
          snap.activeFilters.seed_boost ?? 15.0,
          snap.activeFilters.base_eta ?? 0.05,
          snap.provenanceTier,
          snap.corpusScope,
          snap.fieldBalance
        );
      } catch (e) {
        setReligiousBoostWords(prevWords);
        console.error('Failed to remove Paradigm 2 boost signifier', e);
        setApiError(formatErrorMessage(e, 'Failed to remove boost signifier; reverted change.'));
      }
    },
    [fetchTopics]
  );

  const resetBoostWords = useCallback(async () => {
    try {
      const data = await ldaClientAdapter.resetBoostWords();
      if (Array.isArray(data.religious_boost_words)) {
        setReligiousBoostWords(data.religious_boost_words);
      }
      const snap = stateRef.current;
      await fetchTopics(
        snap.ldaMode,
        snap.numTopics,
        snap.activeFilters.year,
        snap.activeFilters.decade,
        snap.activeFilters.publishers,
        snap.activeFilters.seed_boost ?? 15.0,
        snap.activeFilters.base_eta ?? 0.05,
        snap.provenanceTier,
        snap.corpusScope,
        snap.fieldBalance
      );
    } catch (e) {
      console.error('Failed to reset Paradigm 2 boost signifiers', e);
      setApiError(formatErrorMessage(e, 'Failed to reset boost signifiers.'));
    }
  }, [fetchTopics]);

  const updateTopicLabel = useCallback(
    async (
      topicId: number,
      customLabel: string,
      assignedLabels: string[] = [],
      regimeOverride: string = ''
    ) => {
      const prevTopics = stateRef.current.topics;
      setTopics((prev: Topic[]) =>
        prev.map((t) => {
          if (t.id !== topicId) return t;
          const defaultLbl = t.default_label || `Topic ${topicId + 1}`;
          const resolvedCustom = customLabel.trim() || defaultLbl;
          const nextArch = {
            ...(t.archetype || { label: 'Hybrid / Cross-Discursive', confidence: 0 }),
          };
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
          lda_mode: stateRef.current.ldaMode,
          custom_label: customLabel,
          assigned_labels: assignedLabels,
          regime_override: regimeOverride,
          apply_to_all_modes: true,
        });
      } catch (e) {
        setTopics(prevTopics);
        console.error('Failed to persist custom topic label', e);
        setApiError(formatErrorMessage(e, 'Failed to save topic label; reverted edit.'));
      }
    },
    []
  );

  const resetTopicLabel = useCallback(async (topicId?: number) => {
    const prevTopics = stateRef.current.topics;
    setTopics((prev: Topic[]) =>
      prev.map((t) => {
        if (topicId !== undefined && t.id !== topicId) return t;
        const defaultLbl = t.default_label || `Topic ${t.id + 1}`;
        const nextArch = {
          ...(t.archetype || { label: 'Hybrid / Cross-Discursive', confidence: 0 }),
        };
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
      setTopics(prevTopics);
      console.error('Failed to reset topic label', e);
      setApiError(formatErrorMessage(e, 'Failed to reset topic label; reverted state.'));
    }
  }, []);

  return {
    isTraining,
    isUploading,
    apiError,
    clearApiError,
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
    resetToMock,
  };
};

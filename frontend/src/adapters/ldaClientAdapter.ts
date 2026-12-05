import type {
  LDAMode,
  ProvenanceTier,
  CorpusScope,
  FieldBalance,
  QuantedaSTMReport,
  ModeComparisonRow,
  SLDADiagnostics,
  CoherencePoint,
  RegimePreset,
  PublisherArchetypeRow,
} from '../hooks/useLDA';
import type { Topic, RepresentativeDoc } from '../components/TopicModelViz';
import type {
  DataSummary,
  LDAModeMeta,
  RobustnessTelemetry,
  ProvenanceTiersReport,
  ConceptualDriftReport,
  LemmaInspectorResponse,
  TrendRow,
} from '../types/observatory';

const API_BASE = '';

export type JsonRecord = Record<string, unknown>;

export interface PosteriorSliceParams {
  ldaMode: LDAMode;
  numTopics: number;
  year?: number | null;
  decade?: number | null;
  publishers?: string[];
  seedBoost?: number;
  baseEta?: number;
  provenanceTier?: ProvenanceTier;
  corpusScope?: CorpusScope;
  fieldBalance?: FieldBalance;
}

export interface Marc21SearchParams {
  q?: string;
  publisher?: string;
  year?: number | null;
  decade?: number | null;
  limit?: number;
}

export interface TopicsApiResponse {
  topics?: Topic[];
  num_topics?: number;
  lda_mode?: LDAMode;
  lda_mode_meta?: LDAModeMeta | null;
  modes_comparison?: ModeComparisonRow[];
  slda_diagnostics?: SLDADiagnostics | null;
  corpus_documents?: number;
  vocabulary_size?: number;
  vocab_size?: number;
  active_provenance_tier?: ProvenanceTier;
  active_corpus_scope?: CorpusScope;
  active_field_balance?: FieldBalance;
  coherence_score?: number;
  cv_coherence?: number | null;
  publisher_archetypes?: PublisherArchetypeRow[];
  decade_breakdown?: Record<string, Record<string, number>>;
  representative_docs?: Record<number, RepresentativeDoc[]>;
  seed_lexicons?: Record<string, string[]>;
  religious_boost_words?: string[];
  robustness_telemetry?: RobustnessTelemetry | null;
  active_filters?: {
    year: number | null;
    decade: number | null;
    publishers: string[];
    seed_boost?: number;
    base_eta?: number;
    provenance_tier?: ProvenanceTier;
    corpus_scope?: CorpusScope;
    field_balance?: FieldBalance;
  };
}

export interface BoostWordsResponse {
  status: string;
  religious_boost_words: string[];
  default_religious_boost_words: string[];
  regime_counts: Record<string, number>;
  is_customized: boolean;
}

export interface CoherenceGridResponse {
  grid?: CoherencePoint[];
  recommended_regimes?: RegimePreset[];
}

export interface QuantedaStmParams {
  provenanceTier: ProvenanceTier;
  corpusScope: CorpusScope;
  fieldBalance: FieldBalance;
  includeTierFe: boolean;
  includeFieldFe: boolean;
}

export interface LDAClientPort {
  queryTopics(slice: PosteriorSliceParams): Promise<TopicsApiResponse>;
  updateCustomSeeds(payload: {
    seed_lexicons?: Record<string, string[]>;
    seed_boost?: number;
    base_eta?: number;
  }): Promise<JsonRecord>;
  resetCustomSeeds(): Promise<{ seed_lexicons?: Record<string, string[]> }>;
  mutateBoostWords(action: 'add' | 'remove', word: string): Promise<BoostWordsResponse>;
  resetBoostWords(): Promise<BoostWordsResponse>;
  fetchTrends(): Promise<TrendRow[]>;
  fetchDataSummary(): Promise<DataSummary>;
  fetchCoherenceGrid(): Promise<CoherenceGridResponse>;
  fetchProvenanceTiers(corpusScope: CorpusScope, fieldBalance: FieldBalance): Promise<ProvenanceTiersReport>;
  fetchQuantedaStm(params: QuantedaStmParams): Promise<QuantedaSTMReport>;
  fetchConceptualDrift(): Promise<ConceptualDriftReport>;
  uploadDataset(file: File): Promise<JsonRecord>;
  resetToMock(): Promise<JsonRecord>;
  searchMarc21Catalog(params: Marc21SearchParams): Promise<JsonRecord>;
  inspectGermanLemma(queryWord: string, ldaMode?: LDAMode): Promise<LemmaInspectorResponse>;
  updateTopicLabel(payload: {
    topic_id: number;
    lda_mode?: string;
    custom_label?: string;
    assigned_labels?: string[];
    regime_override?: string;
    apply_to_all_modes?: boolean;
  }): Promise<JsonRecord>;
  resetTopicLabel(topicId?: number): Promise<JsonRecord>;
}

export class HttpLDAClientAdapter implements LDAClientPort {
  async queryTopics(slice: PosteriorSliceParams): Promise<TopicsApiResponse> {
    const params = new URLSearchParams();
    params.append('lda_mode', slice.ldaMode);
    params.append('num_topics', slice.numTopics.toString());
    params.append('year', slice.year ? slice.year.toString() : '0');
    params.append('decade', slice.decade ? slice.decade.toString() : '0');
    params.append('publishers', (slice.publishers || []).join(','));
    params.append('seed_boost', (slice.seedBoost ?? 15.0).toString());
    params.append('base_eta', (slice.baseEta ?? 0.05).toString());
    if (slice.provenanceTier && slice.provenanceTier !== 'all') {
      params.append('provenance_tier', slice.provenanceTier);
    }
    if (slice.corpusScope) {
      params.append('corpus_scope', slice.corpusScope);
    }
    if (slice.fieldBalance && slice.fieldBalance !== 'raw') {
      params.append('field_balance', slice.fieldBalance);
    }

    const res = await fetch(`${API_BASE}/api/topics?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`Failed to query posterior topics: ${res.status}`);
    }
    return (await res.json()) as TopicsApiResponse;
  }

  async updateCustomSeeds(payload: {
    seed_lexicons?: Record<string, string[]>;
    seed_boost?: number;
    base_eta?: number;
  }): Promise<JsonRecord> {
    const res = await fetch(`${API_BASE}/api/update-seeds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Failed to update custom seeds: ${res.status}`);
    }
    return (await res.json()) as JsonRecord;
  }

  async resetCustomSeeds(): Promise<{ seed_lexicons?: Record<string, string[]> }> {
    const res = await fetch(`${API_BASE}/api/reset-seeds`, { method: 'POST' });
    if (!res.ok) {
      throw new Error(`Failed to reset custom seeds: ${res.status}`);
    }
    return (await res.json()) as { seed_lexicons?: Record<string, string[]> };
  }

  async mutateBoostWords(action: 'add' | 'remove', word: string): Promise<BoostWordsResponse> {
    const res = await fetch(`${API_BASE}/api/boost-words`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, word }),
    });
    if (!res.ok) {
      throw new Error(`Failed to mutate boost signifiers: ${res.status}`);
    }
    return (await res.json()) as BoostWordsResponse;
  }

  async resetBoostWords(): Promise<BoostWordsResponse> {
    const res = await fetch(`${API_BASE}/api/reset-boost-words`, { method: 'POST' });
    if (!res.ok) {
      throw new Error(`Failed to reset boost signifiers: ${res.status}`);
    }
    return (await res.json()) as BoostWordsResponse;
  }

  async fetchTrends(): Promise<TrendRow[]> {
    const res = await fetch(`${API_BASE}/api/trends`);
    if (!res.ok) throw new Error(`Failed to fetch trends: ${res.status}`);
    return (await res.json()) as TrendRow[];
  }

  async fetchDataSummary(): Promise<DataSummary> {
    const res = await fetch(`${API_BASE}/api/data-summary`);
    if (!res.ok) throw new Error(`Failed to fetch data summary: ${res.status}`);
    return (await res.json()) as DataSummary;
  }

  async fetchCoherenceGrid(): Promise<CoherenceGridResponse> {
    const res = await fetch(`${API_BASE}/api/coherence-grid`);
    if (!res.ok) throw new Error(`Failed to fetch coherence grid: ${res.status}`);
    return (await res.json()) as CoherenceGridResponse;
  }

  async fetchProvenanceTiers(
    corpusScope: CorpusScope,
    fieldBalance: FieldBalance
  ): Promise<ProvenanceTiersReport> {
    const res = await fetch(
      `${API_BASE}/api/provenance-tiers?corpus_scope=${encodeURIComponent(corpusScope)}&field_balance=${encodeURIComponent(fieldBalance)}`
    );
    if (!res.ok) throw new Error(`Failed to fetch provenance tiers: ${res.status}`);
    return (await res.json()) as ProvenanceTiersReport;
  }

  async fetchQuantedaStm(params: QuantedaStmParams): Promise<QuantedaSTMReport> {
    const q = new URLSearchParams();
    if (params.provenanceTier && params.provenanceTier !== 'all') {
      q.set('provenance_tier', params.provenanceTier);
    }
    q.set('corpus_scope', params.corpusScope);
    if (params.fieldBalance !== 'raw') {
      q.set('field_balance', params.fieldBalance);
    }
    if (params.provenanceTier === 'all' && params.includeTierFe) {
      q.set('tier_fe', 'true');
    }
    if (params.provenanceTier === 'all' && params.includeFieldFe) {
      q.set('field_fe', 'true');
    }
    const res = await fetch(`${API_BASE}/api/quanteda-stm?${q.toString()}`);
    if (!res.ok) throw new Error(`Failed to fetch Quanteda STM: ${res.status}`);
    return (await res.json()) as QuantedaSTMReport;
  }

  async fetchConceptualDrift(): Promise<ConceptualDriftReport> {
    const res = await fetch(`${API_BASE}/api/conceptual-drift`);
    if (!res.ok) throw new Error(`Failed to fetch conceptual drift: ${res.status}`);
    return (await res.json()) as ConceptualDriftReport;
  }

  async uploadDataset(file: File): Promise<JsonRecord> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/api/upload-dataset`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      throw new Error(await res.text());
    }
    return (await res.json()) as JsonRecord;
  }

  async resetToMock(): Promise<JsonRecord> {
    const res = await fetch(`${API_BASE}/api/reset-to-mock`, { method: 'POST' });
    if (!res.ok) throw new Error(`Failed to reset corpus: ${res.status}`);
    return (await res.json()) as JsonRecord;
  }

  async searchMarc21Catalog(params: Marc21SearchParams): Promise<JsonRecord> {
    const q = new URLSearchParams();
    if (params.q) q.set('q', params.q);
    if (params.publisher) q.set('publisher', params.publisher);
    if (params.year) q.set('year', String(params.year));
    if (params.decade) q.set('decade', String(params.decade));
    q.set('limit', String(params.limit ?? 80));
    const res = await fetch(`${API_BASE}/api/marc21-search?${q.toString()}`);
    if (!res.ok) {
      throw new Error(`Failed to search MARC21 catalog: ${res.status}`);
    }
    return (await res.json()) as JsonRecord;
  }

  async inspectGermanLemma(queryWord: string, ldaMode?: LDAMode): Promise<LemmaInspectorResponse> {
    const modeQuery = ldaMode ? `&lda_mode=${encodeURIComponent(ldaMode)}` : '';
    const res = await fetch(
      `${API_BASE}/api/lemma-inspector?q=${encodeURIComponent(queryWord.trim())}${modeQuery}`
    );
    if (!res.ok) {
      throw new Error(`Failed to inspect German lemma: ${res.status}`);
    }
    return (await res.json()) as LemmaInspectorResponse;
  }

  async updateTopicLabel(payload: {
    topic_id: number;
    lda_mode?: string;
    custom_label?: string;
    assigned_labels?: string[];
    regime_override?: string;
    apply_to_all_modes?: boolean;
  }): Promise<JsonRecord> {
    const res = await fetch(`${API_BASE}/api/topic-labels`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Failed to update topic label: ${res.status}`);
    }
    return (await res.json()) as JsonRecord;
  }

  async resetTopicLabel(topicId?: number): Promise<JsonRecord> {
    const res = await fetch(`${API_BASE}/api/reset-topic-labels`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(topicId !== undefined ? { topic_id: topicId } : {}),
    });
    if (!res.ok) {
      throw new Error(`Failed to reset topic label: ${res.status}`);
    }
    return (await res.json()) as JsonRecord;
  }
}

export const ldaClientAdapter: LDAClientPort = new HttpLDAClientAdapter();

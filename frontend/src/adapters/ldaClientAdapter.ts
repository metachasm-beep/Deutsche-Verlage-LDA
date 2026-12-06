import type {
  LDAMode,
  ProvenanceTier,
  CorpusScope,
  FieldBalance,
  ModeComparisonRow,
  SLDADiagnostics,
  QuantedaSTMReport,
  CoherencePoint,
  RecommendedRegime,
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

// Uses relative path so Vite's dev proxy & Vercel rewrites handle routing seamlessly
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
  topicId?: number | null;
  ldaMode?: LDAMode;
  numTopics?: number;
  publishers?: string[];
  year?: number | null;
  decade?: number | null;
  provenanceTier?: ProvenanceTier;
  corpusScope?: CorpusScope;
  limit?: number;
  offset?: number;
}

export interface Marc21DocumentParams {
  title: string;
  publisher?: string;
  author?: string;
  year?: string | number;
  maxChunks?: number;
}

export interface TopicsApiResponse {
  topics?: Topic[];
  lda_mode?: string;
  lda_mode_meta?: LDAModeMeta;
  modes_comparison?: ModeComparisonRow[];
  slda_diagnostics?: SLDADiagnostics | null;
  num_topics?: number;
  corpus_documents?: number;
  vocab_size?: number;
  active_provenance_tier?: string;
  active_corpus_scope?: string;
  active_field_balance?: string;
  coherence_score?: number;
  cv_coherence?: number | null;
  coherence_scope?: string;
  publisher_archetypes?: Array<{
    publisher: string;
    Traditional: number;
    Neoliberal: number;
    Critical: number;
  }>;
  decade_breakdown?: Record<string, Record<string, number>>;
  representative_docs?: Record<string, RepresentativeDoc[]>;
  seed_lexicons?: Record<string, string[]>;
  religious_boost_words?: string[];
  active_filters?: {
    year: number | null;
    decade: number | null;
    publishers: string[];
    seed_boost?: number;
    base_eta?: number;
  };
  robustness_telemetry?: RobustnessTelemetry | null;
}

export interface BoostWordsResponse {
  status?: string;
  religious_boost_words?: string[];
  default_religious_boost_words?: string[];
  regime_counts?: Record<string, number>;
  is_customized?: boolean;
}

export interface CoherenceGridResponse {
  grid?: CoherencePoint[];
  recommended_regimes?: RecommendedRegime[];
}

export interface QuantedaStmParams {
  provenanceTier: ProvenanceTier;
  corpusScope: CorpusScope;
  fieldBalance: FieldBalance;
  includeTierFe: boolean;
  includeFieldFe: boolean;
}

export interface LDAClientPort {
  queryTopics(slice: PosteriorSliceParams, signal?: AbortSignal): Promise<TopicsApiResponse>;
  updateCustomSeeds(payload: {
    seed_lexicons?: Record<string, string[]>;
    seed_boost?: number;
    base_eta?: number;
  }): Promise<JsonRecord>;
  resetCustomSeeds(): Promise<{ seed_lexicons?: Record<string, string[]> }>;
  mutateBoostWords(action: 'add' | 'remove', word: string): Promise<BoostWordsResponse>;
  resetBoostWords(): Promise<BoostWordsResponse>;
  fetchTrends(signal?: AbortSignal): Promise<TrendRow[]>;
  fetchDataSummary(signal?: AbortSignal): Promise<DataSummary>;
  fetchCoherenceGrid(signal?: AbortSignal): Promise<CoherenceGridResponse>;
  fetchProvenanceTiers(
    corpusScope: CorpusScope,
    fieldBalance: FieldBalance,
    signal?: AbortSignal
  ): Promise<ProvenanceTiersReport>;
  fetchQuantedaStm(params: QuantedaStmParams, signal?: AbortSignal): Promise<QuantedaSTMReport>;
  fetchConceptualDrift(signal?: AbortSignal): Promise<ConceptualDriftReport>;
  uploadDataset(file: File): Promise<JsonRecord>;
  resetToMock(): Promise<JsonRecord>;
  searchMarc21Catalog(params: Marc21SearchParams, signal?: AbortSignal): Promise<JsonRecord>;
  fetchMarc21Document(params: Marc21DocumentParams, signal?: AbortSignal): Promise<JsonRecord>;
  inspectGermanLemma(queryWord: string, ldaMode?: LDAMode, signal?: AbortSignal): Promise<LemmaInspectorResponse>;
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

async function fetchJson<T>(url: string, init?: RequestInit, contextLabel = 'API request'): Promise<T> {
  const res = await fetch(url, init);
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!res.ok) {
    let detail = `${contextLabel} failed (HTTP ${res.status})`;
    if (isJson) {
      try {
        const errBody = (await res.json()) as { detail?: unknown; message?: string };
        if (typeof errBody.detail === 'string' && errBody.detail.trim()) {
          detail = errBody.detail;
        } else if (Array.isArray(errBody.detail) && errBody.detail.length > 0) {
          const first = errBody.detail[0] as { msg?: string; loc?: unknown[] };
          detail = `${first.msg || 'Validation error'} (${(first.loc || []).join('.')})`;
        } else if (errBody.message) {
          detail = errBody.message;
        }
      } catch {
        // Keep HTTP status message
      }
    }
    throw new Error(detail);
  }

  if (!isJson) {
    throw new Error(`${contextLabel} returned unexpected non-JSON content-type (${contentType || 'unknown'}).`);
  }

  return (await res.json()) as T;
}

export class HttpLDAClientAdapter implements LDAClientPort {
  async queryTopics(slice: PosteriorSliceParams, signal?: AbortSignal): Promise<TopicsApiResponse> {
    const params = new URLSearchParams();
    params.append('lda_mode', slice.ldaMode);
    params.append('num_topics', slice.numTopics.toString());
    if (slice.year && slice.year >= 1970) {
      params.append('year', slice.year.toString());
    }
    if (slice.decade && slice.decade >= 1970) {
      params.append('decade', slice.decade.toString());
    }
    if (slice.publishers && slice.publishers.length > 0) {
      params.append('publishers', slice.publishers.join(','));
    }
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

    return fetchJson<TopicsApiResponse>(
      `${API_BASE}/api/topics?${params.toString()}`,
      { signal },
      'Posterior topic query'
    );
  }

  async updateCustomSeeds(payload: {
    seed_lexicons?: Record<string, string[]>;
    seed_boost?: number;
    base_eta?: number;
  }): Promise<JsonRecord> {
    return fetchJson<JsonRecord>(
      `${API_BASE}/api/update-seeds`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      'Custom seed update'
    );
  }

  async resetCustomSeeds(): Promise<{ seed_lexicons?: Record<string, string[]> }> {
    return fetchJson<{ seed_lexicons?: Record<string, string[]> }>(
      `${API_BASE}/api/reset-seeds`,
      { method: 'POST' },
      'Custom seed reset'
    );
  }

  async mutateBoostWords(action: 'add' | 'remove', word: string): Promise<BoostWordsResponse> {
    return fetchJson<BoostWordsResponse>(
      `${API_BASE}/api/boost-words`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, word }),
      },
      `Boost signifier ${action}`
    );
  }

  async resetBoostWords(): Promise<BoostWordsResponse> {
    return fetchJson<BoostWordsResponse>(
      `${API_BASE}/api/reset-boost-words`,
      { method: 'POST' },
      'Boost signifier reset'
    );
  }

  async fetchTrends(signal?: AbortSignal): Promise<TrendRow[]> {
    return fetchJson<TrendRow[]>(`${API_BASE}/api/trends`, { signal }, 'Diachronic trends');
  }

  async fetchDataSummary(signal?: AbortSignal): Promise<DataSummary> {
    return fetchJson<DataSummary>(`${API_BASE}/api/data-summary`, { signal }, 'Corpus summary');
  }

  async fetchCoherenceGrid(signal?: AbortSignal): Promise<CoherenceGridResponse> {
    return fetchJson<CoherenceGridResponse>(
      `${API_BASE}/api/coherence-grid`,
      { signal },
      'Coherence grid'
    );
  }

  async fetchProvenanceTiers(
    corpusScope: CorpusScope,
    fieldBalance: FieldBalance,
    signal?: AbortSignal
  ): Promise<ProvenanceTiersReport> {
    const params = new URLSearchParams();
    params.append('corpus_scope', corpusScope);
    params.append('field_balance', fieldBalance);
    return fetchJson<ProvenanceTiersReport>(
      `${API_BASE}/api/provenance-tiers?${params.toString()}`,
      { signal },
      'Provenance tiers audit'
    );
  }

  async fetchQuantedaStm(params: QuantedaStmParams, signal?: AbortSignal): Promise<QuantedaSTMReport> {
    const qs = new URLSearchParams();
    qs.append('provenance_tier', params.provenanceTier);
    qs.append('corpus_scope', params.corpusScope);
    qs.append('field_balance', params.fieldBalance);
    qs.append('tier_fe', params.includeTierFe ? 'true' : 'false');
    qs.append('field_fe', params.includeFieldFe ? 'true' : 'false');
    return fetchJson<QuantedaSTMReport>(
      `${API_BASE}/api/quanteda-stm?${qs.toString()}`,
      { signal },
      'Quanteda Keyness & STM'
    );
  }

  async fetchConceptualDrift(signal?: AbortSignal): Promise<ConceptualDriftReport> {
    return fetchJson<ConceptualDriftReport>(
      `${API_BASE}/api/conceptual-drift`,
      { signal },
      'Conceptual drift'
    );
  }

  async uploadDataset(file: File): Promise<JsonRecord> {
    const formData = new FormData();
    formData.append('file', file);
    return fetchJson<JsonRecord>(
      `${API_BASE}/api/upload-dataset`,
      { method: 'POST', body: formData },
      'CSV dataset upload'
    );
  }

  async resetToMock(): Promise<JsonRecord> {
    return fetchJson<JsonRecord>(
      `${API_BASE}/api/reset-to-mock`,
      { method: 'POST' },
      'Corpus reset'
    );
  }

  async searchMarc21Catalog(params: Marc21SearchParams, signal?: AbortSignal): Promise<JsonRecord> {
    const qs = new URLSearchParams();
    if (params.q) qs.append('q', params.q);
    if (params.topicId !== undefined && params.topicId !== null) {
      qs.append('topic_id', String(params.topicId));
    }
    if (params.ldaMode) qs.append('lda_mode', params.ldaMode);
    if (params.numTopics) qs.append('num_topics', String(params.numTopics));
    if (params.publishers && params.publishers.length > 0) {
      qs.append('publishers', params.publishers.join(','));
    }
    if (params.year && params.year >= 1970) qs.append('year', String(params.year));
    if (params.decade && params.decade >= 1970) qs.append('decade', String(params.decade));
    if (params.provenanceTier && params.provenanceTier !== 'all') {
      qs.append('provenance_tier', params.provenanceTier);
    }
    if (params.corpusScope) qs.append('corpus_scope', params.corpusScope);
    qs.append('limit', String(params.limit ?? 60));
    qs.append('offset', String(params.offset ?? 0));

    return fetchJson<JsonRecord>(
      `${API_BASE}/api/marc21-search?${qs.toString()}`,
      { signal },
      'MARC21 catalog search'
    );
  }

  async fetchMarc21Document(params: Marc21DocumentParams, signal?: AbortSignal): Promise<JsonRecord> {
    const qs = new URLSearchParams();
    qs.append('title', params.title);
    if (params.publisher) qs.append('publisher', params.publisher);
    if (params.author) qs.append('author', params.author);
    if (params.year !== undefined && params.year !== null) qs.append('year', String(params.year));
    if (params.maxChunks) qs.append('max_chunks', String(params.maxChunks));

    return fetchJson<JsonRecord>(
      `${API_BASE}/api/marc21-document?${qs.toString()}`,
      { signal },
      'MARC21 document retrieval'
    );
  }

  async inspectGermanLemma(
    queryWord: string,
    ldaMode?: LDAMode,
    signal?: AbortSignal
  ): Promise<LemmaInspectorResponse> {
    const qs = new URLSearchParams({ q: queryWord, lda_mode: ldaMode || 'unsupervised' });
    return fetchJson<LemmaInspectorResponse>(
      `${API_BASE}/api/lemma-inspector?${qs.toString()}`,
      { signal },
      'German lemma inspection'
    );
  }

  async updateTopicLabel(payload: {
    topic_id: number;
    lda_mode?: string;
    custom_label?: string;
    assigned_labels?: string[];
    regime_override?: string;
    apply_to_all_modes?: boolean;
  }): Promise<JsonRecord> {
    return fetchJson<JsonRecord>(
      `${API_BASE}/api/topic-labels`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      'Topic label update'
    );
  }

  async resetTopicLabel(topicId?: number): Promise<JsonRecord> {
    return fetchJson<JsonRecord>(
      `${API_BASE}/api/reset-topic-labels`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(topicId !== undefined ? { topic_id: topicId } : {}),
      },
      'Topic label reset'
    );
  }
}

export const ldaClientAdapter: LDAClientPort = new HttpLDAClientAdapter();

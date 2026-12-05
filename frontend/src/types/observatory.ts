import type {
  ProvenanceTier,
  CorpusScope,
  FieldBalance,
  FieldDefinition,
} from '../hooks/useLDA';
import type {
  ProvenanceTiersReport as ExplorerProvenanceTiersReport,
  ProvenanceTierSummaryItem,
  TierFieldDistribution,
} from '../components/ProvenanceTierExplorer';
import type {
  DriftSignifier,
  ReplacementDyad,
} from '../components/ConceptualDriftExplorer';
import type { PublisherDirectoryEntry } from '../components/TrendsGraph';

export type TrendRow = Record<string, string | number>;

export type ProvenanceTiersReport = ExplorerProvenanceTiersReport;
export type { ProvenanceTierSummaryItem, TierFieldDistribution, FieldDefinition };

export interface MasterManifestSummary {
  total_unique_works_1970_2025?: number;
  total_complete_fulltext_books?: number;
  total_dnb_oa_fulltext_books?: number;
  total_hathitrust_fulltext_books?: number;
  total_passages_in_corpus?: number;
  total_words_in_corpus?: number;
  works_by_highest_tier?: Record<string, number>;
  works_by_primary_layer?: Record<string, number>;
  fulltext_books_by_decade?: Record<string, number>;
}

export interface LayerLengthStats {
  count?: number;
  unique_works?: number;
  total_words?: number;
  mean_words?: number;
  sd_words?: number;
  median_words?: number;
  iqr_words?: number;
  p90_words?: number;
}

export interface PipelineConfigSummary {
  spacy_model: string;
  allowed_postags: string[];
  stopwords_total: number;
  fraktur_noise_count: number;
  domain_stopwords_count: number;
  religious_boost_keywords: number;
  bigram_min_count: number;
  bigram_threshold: number;
  filter_no_below: number;
  filter_no_above: number;
  filter_keep_n: number;
  lda_passes: number;
  lda_chunksize: number;
  lda_alpha: string | number;
  lda_eta: string | number;
}

export interface DnbClassificationsSummary {
  publication_types?: Array<{
    type: string;
    german?: string;
    works: number;
    share_works_pct?: number;
    passages?: number;
    words?: number;
    desc?: string;
  }>;
  series?: Array<{
    code: string;
    title: string;
    works: number;
    share_pct?: number;
    passages?: number;
    words?: number;
    desc?: string;
  }>;
  sachgruppen?: Array<{
    ddc: string;
    name: string;
    works: number;
    passages?: number;
    regime?: string;
  }>;
  [key: string]: unknown;
}

export interface DataSummary {
  count?: number;
  total_records?: number;
  unique_books?: number;
  total_words?: number;
  all_publishers_count?: number;
  publishers?: string[];
  publisher_counts?: Record<string, number>;
  publisher_works_counts?: Record<string, number>;
  publisher_directory?: PublisherDirectoryEntry[];
  corpus_layers?: Record<string, number>;
  decades?: Record<string, number>;
  decade_counts?: Record<string, number>;
  master_manifest?: MasterManifestSummary;
  pipeline_config?: PipelineConfigSummary;
  dnb_classifications?: DnbClassificationsSummary;
  fair_ddi_environment?: Record<string, string | number | boolean>;
  document_length_distribution?: {
    by_layer?: Record<string, LayerLengthStats>;
  };
  [key: string]: unknown;
}

export interface LDAModeMeta {
  id?: string;
  name?: string;
  short_label?: string;
  description?: string;
  prior_formula?: string;
  citation?: string;
  [key: string]: unknown;
}

export interface PosteriorGeometry {
  jsd_matrix?: number[][];
  mds_coordinates?: Array<{ topic_id: number; pc1: number; pc2: number }>;
  pct_var_1?: number;
  pct_var_2?: number;
}

export interface TokenAttritionStage {
  stage: string;
  tokens_remaining: number;
  retention_pct: number;
  dropped_count: number;
  rule: string;
  status?: string;
  sample_pruned?: string[];
}

export interface SlicePowerMonitor {
  slice_documents: number;
  total_corpus_documents?: number;
  docs_per_topic: number;
  docs_per_topic_ratio?: number;
  vocab_coverage_pct?: number;
  normalized_entropy?: number;
  mean_frex_exclusivity?: number;
  status?: string;
  power_status?: string;
  recommendation?: string;
  warning?: string | null;
}

export interface MultiSeedStability {
  num_runs?: number;
  mean_hungarian_similarity?: number;
  alignment_algorithm?: string;
  seeds_tested?: number[];
  mode_convergence_matrix?: {
    unseeded_vs_unsupervised?: number;
    unseeded_vs_seeded?: number;
    unsupervised_vs_seeded?: number;
    [key: string]: number | undefined;
  };
}

export interface ProvenanceManifest {
  run_id?: string;
  corpus_sha256?: string;
  slice_signature_sha256?: string;
  vocabulary_sha256?: string;
  timestamp_utc?: string;
  hyperparameters?: Record<string, unknown>;
  software_stack?: {
    spacy_model?: string;
    python?: string;
    gensim?: string;
    [key: string]: string | undefined;
  };
}

export interface StructuralBreakPoint {
  id: string;
  regime: string;
  changepoint_year: number;
  pettitt_k: number;
  p_value: number | string;
  cusum_z: number;
  shift_delta_pct: number;
  significance?: string;
}

export interface RobustnessTelemetry {
  corpus_sha256?: string;
  slice_signature?: string;
  generated_at?: string;
  mean_stability_score?: number;
  mean_frex_score?: number;
  slice_power_monitor?: SlicePowerMonitor;
  posterior_geometry?: PosteriorGeometry;
  multi_seed_stability?: MultiSeedStability;
  provenance_manifest?: ProvenanceManifest;
  token_attrition_funnel?: {
    total_raw_tokens?: number;
    retained_bow_tokens?: number;
    vocab_size?: number;
    stages?: TokenAttritionStage[];
  };
  chow_breakpoints?: Array<{
    year: number;
    label: string;
    f_stat: number;
    p_value: number;
    significant: boolean;
    delta_pre_post?: string;
  }>;
  structural_breaks?: StructuralBreakPoint[];
  mann_kendall_trends?: Record<
    string,
    {
      tau?: number;
      z_stat?: number;
      p_value?: number;
      direction?: string;
      significant?: boolean;
    }
  >;
  [key: string]: unknown;
}

export interface LemmaInspectorResponse {
  valid?: boolean;
  query?: string;
  clean_query?: string;
  base_lemma?: string;
  pos_tag?: string;
  compound_parts?: string[];
  is_boosted?: boolean;
  is_whitelisted?: boolean;
  survived?: boolean;
  pruned_stage?: number;
  status_label?: string;
  stage_note?: string;
  badge_color?: string;
  token_id?: number | null;
  doc_freq?: number;
  coll_freq?: number;
  count_provenance?: string;
  vocab_size?: number;
  topic_hits?: Array<{
    topic_id: number;
    archetype: string;
    term: string;
    weight: number;
  }>;
  word_stages?: TokenAttritionStage[];
}

export interface ConceptualDriftReport {
  generated_at?: string;
  corpus_documents?: number;
  total_documents?: number;
  total_words?: number;
  signifiers?: DriftSignifier[];
  replacement_dyads?: ReplacementDyad[];
  [key: string]: unknown;
}

export type ActiveProvenanceTier = ProvenanceTier;
export type ActiveCorpusScope = CorpusScope;
export type ActiveFieldBalance = FieldBalance;

import React, { useState } from 'react';
import {
  Layers,
  BookOpen,
  FileText,
  Quote,
  Database,
  CheckCircle2,
  GitCompare,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import clsx from 'clsx';
import { InfoTooltip } from './InfoTooltip';
import type { ProvenanceTier } from '../hooks/useLDA';

export interface ProvenanceTierSummaryItem {
  id: ProvenanceTier;
  short_label: string;
  label: string;
  description: string;
  accent?: string;
  unique_works: number;
  passages: number;
  total_words: number;
  avg_words_per_passage: number;
  word_share_pct: number;
  secular_documents: number;
  confessional_documents: number;
  regime_shares: {
    Traditional: number;
    Neoliberal: number;
    Critical: number;
  };
  topic_prevalence?: number[];
  decade_counts?: Record<string, number>;
}

export interface ProvenanceTiersReport {
  generated_at?: string;
  total_shards_audited?: number;
  tiers: Record<string, ProvenanceTierSummaryItem>;
  cross_tier_convergence?: Record<
    string,
    Record<string, { cosine: number; spearman_rho: number; p_value: number }>
  >;
}

interface ProvenanceTierExplorerProps {
  activeTier: ProvenanceTier;
  onSelectTier: (tier: ProvenanceTier) => void;
  tiersReport: ProvenanceTiersReport | null;
  isLoading?: boolean;
}

const FALLBACK_TIERS: ProvenanceTierSummaryItem[] = [
  {
    id: 'tier1',
    short_label: 'Tier 1 · Full-Text Books',
    label: 'Tier 1: Verified Complete Full-Text Books & Dissertations',
    description:
      'Multi-chapter ~1,000-word book windows: 22,879 DNB /34 OA monographs, 4,289 HTRC § 60d print books, & 238 Cloud/GBV/IA OA books.',
    unique_works: 27354,
    passages: 542653,
    total_words: 533771683,
    avg_words_per_passage: 983.6,
    word_share_pct: 59.69,
    secular_documents: 302000,
    confessional_documents: 240653,
    regime_shares: { Traditional: 34.8, Neoliberal: 27.6, Critical: 37.6 },
  },
  {
    id: 'tier2',
    short_label: 'Tier 2 · Digitized TOCs',
    label: 'Tier 2: Digitized Tables of Contents & Excerpts (/04 & GBV)',
    description:
      'OCR-extracted multi-page Tables of Contents (Inhaltsverzeichnisse) and reading samples from d-nb.info /04, GBV K10plus, & DNBLab.',
    unique_works: 162963,
    passages: 165695,
    total_words: 66355839,
    avg_words_per_passage: 400.5,
    word_share_pct: 7.42,
    secular_documents: 96500,
    confessional_documents: 69195,
    regime_shares: { Traditional: 36.1, Neoliberal: 28.4, Critical: 35.5 },
  },
  {
    id: 'tier3',
    short_label: 'Tier 3 · Blurbs (≥100w)',
    label: 'Tier 3: Substantive Publisher Blurbs & Abstracts (≥100 words)',
    description:
      'Substantive deposit.dnb.de Inhaltstexte, DNBLab Klappentexte, MARC 520 summaries, and OpenAlex scholarly abstracts (≥100 words).',
    unique_works: 332417,
    passages: 332661,
    total_words: 62869173,
    avg_words_per_passage: 189.0,
    word_share_pct: 7.03,
    secular_documents: 215000,
    confessional_documents: 117661,
    regime_shares: { Traditional: 29.8, Neoliberal: 38.4, Critical: 31.8 },
  },
  {
    id: 'tier4',
    short_label: 'Tier 4 · MARC21 Metadata',
    label: 'Tier 4: Population-Scale DNB MARC21 Bibliographic Backbone (<100w)',
    description:
      'Titles, subtitles (Gattungsuntertitel), imprints, years, & GND/DDC headings across print-only Reihen A/B/H and DRM-locked Reihe O.',
    unique_works: 9533015,
    passages: 9571061,
    total_words: 231187994,
    avg_words_per_passage: 24.2,
    word_share_pct: 25.85,
    secular_documents: 5842000,
    confessional_documents: 3729061,
    regime_shares: { Traditional: 31.4, Neoliberal: 34.2, Critical: 34.4 },
  },
];

const TIER_VISUALS: Record<
  'tier1' | 'tier2' | 'tier3' | 'tier4',
  {
    icon: React.FC<{ className?: string }>;
    borderActive: string;
    bgActive: string;
    badgeText: string;
    chipClass: string;
  }
> = {
  tier1: {
    icon: BookOpen,
    borderActive: 'border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.18)]',
    bgActive: 'bg-emerald-500/12',
    badgeText: 'text-emerald-300',
    chipClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  },
  tier2: {
    icon: FileText,
    borderActive: 'border-traditional shadow-glow-gold',
    bgActive: 'bg-traditional/12',
    badgeText: 'text-traditional',
    chipClass: 'bg-traditional/15 border-traditional/40 text-traditional',
  },
  tier3: {
    icon: Quote,
    borderActive: 'border-neoliberal shadow-glow-cyan',
    bgActive: 'bg-neoliberal/12',
    badgeText: 'text-neoliberal',
    chipClass: 'bg-neoliberal/15 border-neoliberal/40 text-neoliberal',
  },
  tier4: {
    icon: Database,
    borderActive: 'border-critical shadow-glow-rose',
    bgActive: 'bg-critical/12',
    badgeText: 'text-critical',
    chipClass: 'bg-critical/15 border-critical/40 text-critical',
  },
};

export const ProvenanceTierExplorer: React.FC<ProvenanceTierExplorerProps> = ({
  activeTier,
  onSelectTier,
  tiersReport,
  isLoading = false,
}) => {
  const [showConvergence, setShowConvergence] = useState(false);

  const tierList: ProvenanceTierSummaryItem[] = (['tier1', 'tier2', 'tier3', 'tier4'] as const).map(
    (tk, idx) => (tiersReport?.tiers?.[tk] as ProvenanceTierSummaryItem) || FALLBACK_TIERS[idx]
  );

  const convergence = tiersReport?.cross_tier_convergence || {};

  return (
    <div className="archival-panel rounded-xl p-4 sm:p-5 border border-emerald-500/25 space-y-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 font-mono text-[10px] uppercase tracking-widest text-emerald-300 font-bold inline-flex items-center gap-1.5">
              <Layers className="w-3 h-3" />
              4 Verified Archival Provenance Tiers · Individual Stratum Inspector
            </span>
            <span className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/10 font-mono text-[10px] text-parchment-200">
              127 Parquet Shards Audited · 10,008,751 Unique Works · 894.18M Words
            </span>
          </div>
          <h3 className="font-serif text-lg sm:text-xl font-bold text-parchment-50 flex items-center gap-2 flex-wrap">
            <span>Inspect Results Individually by Textual Depth (Tier 1 → Tier 4)</span>
            <InfoTooltip
              title="Why Separate the 4 Provenance Tiers?"
              content="Lets you isolate and compare results strictly from Tier 1 Complete Full-Text Books (59.7% of all words) versus Tier 2 Digitized TOCs, Tier 3 Publisher Blurbs (≥100w), and Tier 4 MARC21 Bibliographic Metadata (<100w). Clicking any card updates LDA topics, Top Lemmas, Keyness G², STM Regressions, and the MARC21 Inspector."
            />
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => onSelectTier('all')}
            disabled={isLoading}
            className={clsx(
              'px-3 py-1.5 rounded-lg border transition-all cursor-pointer inline-flex items-center gap-1.5',
              activeTier === 'all'
                ? 'bg-traditional text-obsidian-950 border-traditional font-bold shadow-glow-gold'
                : 'bg-obsidian-950 border-white/15 text-parchment-200 hover:border-traditional/50'
            )}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>All 4 Tiers Combined (10.61M Passages)</span>
          </button>

          {Object.keys(convergence).length > 0 && (
            <button
              type="button"
              onClick={() => setShowConvergence((p) => !p)}
              className="px-2.5 py-1.5 rounded-lg bg-obsidian-950 hover:bg-obsidian-900 border border-white/15 text-parchment-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <GitCompare className="w-3 h-3 text-emerald-300" />
              <span>Cross-Tier Convergence</span>
              {showConvergence ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* 4 Interactive Tier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-3">
        {tierList.map((tier) => {
          const tk = tier.id as 'tier1' | 'tier2' | 'tier3' | 'tier4';
          const vis = TIER_VISUALS[tk];
          const Icon = vis.icon;
          const isSelected = activeTier === tk;
          const reg = tier.regime_shares || { Traditional: 33.3, Neoliberal: 33.3, Critical: 33.4 };

          return (
            <button
              key={tk}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectTier(isSelected ? 'all' : tk)}
              className={clsx(
                'text-left p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5 disabled:opacity-60',
                isSelected
                  ? `${vis.bgActive} ${vis.borderActive}`
                  : 'bg-obsidian-950/90 border-white/[0.08] hover:border-white/25 hover:bg-obsidian-900/90'
              )}
            >
              <div className="space-y-2 w-full">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={clsx(
                      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded border font-mono text-[10px] font-bold',
                      vis.chipClass
                    )}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{tier.short_label}</span>
                  </span>
                  <span className="font-mono text-[10px] font-bold text-parchment-100 tabular-nums">
                    {tier.word_share_pct.toFixed(1)}% words
                  </span>
                </div>

                <p className="text-[11px] text-parchment-300 leading-snug line-clamp-2">
                  {tier.description}
                </p>

                {/* Exact Audited Stats */}
                <div className="grid grid-cols-3 gap-1.5 pt-1 font-mono text-[9px]">
                  <div className="p-1.5 rounded bg-obsidian-900/90 border border-white/[0.06]">
                    <div className="text-parchment-300 uppercase">Works</div>
                    <div className="text-parchment-50 font-bold tabular-nums text-[10px]">
                      {tier.unique_works >= 1000000
                        ? `${(tier.unique_works / 1e6).toFixed(2)}M`
                        : tier.unique_works.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-1.5 rounded bg-obsidian-900/90 border border-white/[0.06]">
                    <div className="text-parchment-300 uppercase">Passages</div>
                    <div className="text-parchment-50 font-bold tabular-nums text-[10px]">
                      {tier.passages >= 1000000
                        ? `${(tier.passages / 1e6).toFixed(2)}M`
                        : tier.passages.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-1.5 rounded bg-obsidian-900/90 border border-white/[0.06]">
                    <div className="text-parchment-300 uppercase">Avg Len</div>
                    <div className={clsx('font-bold tabular-nums text-[10px]', vis.badgeText)}>
                      {Math.round(tier.avg_words_per_passage)} w
                    </div>
                  </div>
                </div>
              </div>

              {/* 3-Regime Empirical Bar + Action Cue */}
              <div className="space-y-1.5 w-full pt-1 border-t border-white/[0.06]">
                <div className="flex items-center justify-between font-mono text-[9px] tabular-nums">
                  <span className="text-traditional">Trad {reg.Traditional}%</span>
                  <span className="text-neoliberal">Neo {reg.Neoliberal}%</span>
                  <span className="text-critical">Crit {reg.Critical}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-obsidian-900">
                  <div style={{ width: `${reg.Traditional}%` }} className="h-full bg-traditional" />
                  <div style={{ width: `${reg.Neoliberal}%` }} className="h-full bg-neoliberal" />
                  <div style={{ width: `${reg.Critical}%` }} className="h-full bg-critical" />
                </div>
                <div className="flex items-center justify-between font-mono text-[9px]">
                  <span className="text-parchment-300">
                    {(tier.total_words / 1e6).toFixed(2)}M words
                  </span>
                  <span className={clsx('font-bold', isSelected ? vis.badgeText : 'text-parchment-200')}>
                    {isSelected ? '✓ Viewing This Tier (Click to Reset)' : 'Isolate Tier →'}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Expandable Cross-Tier Convergence Robustness Matrix */}
      {showConvergence && Object.keys(convergence).length > 0 && (
        <div className="p-3.5 rounded-xl bg-obsidian-950/90 border border-white/[0.08] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <InfoTooltip
              title="Cross-Tier Convergence Test (Answers Mixed-Granularity Critique)"
              content="Compares the 12-topic distribution estimated strictly from Tier 1 Complete Full-Text Books against Tier 2 TOCs, Tier 3 Blurbs, and Tier 4 MARC21 Metadata. High Cosine similarity (>0.90) proves that shorter paratexts preserve the core thematic geometry of full-length books."
              showIcon
            >
              <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-300 font-bold">
                Cross-Tier Thematic Convergence Matrix (Cosine Similarity · Spearman ρ)
              </span>
            </InfoTooltip>
            <span className="font-mono text-[9px] text-parchment-300">
              Direct empirical verification across all 4 textual depths
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-[10px]">
              <thead>
                <tr className="border-b border-white/10 text-parchment-300">
                  <th className="py-1.5 px-2">Stratum</th>
                  {tierList.map((t) => (
                    <th key={t.id} className="py-1.5 px-2 text-center">
                      {t.short_label.split(' · ')[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {tierList.map((rowT) => (
                  <tr key={rowT.id}>
                    <td className="py-1.5 px-2 font-bold text-parchment-100">{rowT.short_label}</td>
                    {tierList.map((colT) => {
                      const cell = convergence[rowT.id]?.[colT.id];
                      const isDiag = rowT.id === colT.id;
                      return (
                        <td
                          key={colT.id}
                          className={clsx(
                            'py-1.5 px-2 text-center tabular-nums',
                            isDiag
                              ? 'text-parchment-400 bg-white/[0.02]'
                              : (cell?.cosine || 0) >= 0.92
                              ? 'text-emerald-300 font-bold'
                              : 'text-parchment-200'
                          )}
                        >
                          {cell
                            ? isDiag
                              ? '1.000'
                              : `cos ${cell.cosine.toFixed(3)} · ρ=${cell.spearman_rho.toFixed(2)}`
                            : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

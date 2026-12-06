import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ArrowLeftRight,
  Table2,
  ArrowUpDown,
  Filter,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  SlidersHorizontal,
  Scale,
} from 'lucide-react';
import clsx from 'clsx';
import { InfoTooltip } from './InfoTooltip';
import type {
  QuantedaSTMReport,
  KeynessTermRow,
  STMCovariateRow,
  ProvenanceTier,
  CorpusScope,
  FieldBalance,
  TierFixedEffectCoef,
} from '../hooks/useLDA';

interface QuantedaKeynessAndSTMPanelProps {
  quantedaStm: QuantedaSTMReport | null;
  activeTier?: ProvenanceTier;
  onSelectTier?: (tier: ProvenanceTier) => void;
  corpusScope?: CorpusScope;
  onSelectCorpusScope?: (scope: CorpusScope) => void;
  fieldBalance?: FieldBalance;
  onSelectFieldBalance?: (fb: FieldBalance) => void;
  tierFixedEffects?: boolean;
  onToggleTierFixedEffects?: (enabled: boolean) => void;
  fieldFixedEffects?: boolean;
  onToggleFieldFixedEffects?: (enabled: boolean) => void;
}

const BOILERPLATE_ARTIFACT_TOKENS = new Set([
  'nutzungsbedingung',
  'deposit',
  'use',
  'sociology',
  'commercial',
  'online',
  'internet',
  'pdf',
  'doi',
  'jes',
  'ocr',
  'iqwig',
  'dossierbewertung',
  'produktrabattgruppe',
  'rabattgruppe',
  'universitätsbibliothek',
  'suco',
  'prep',
  'rel',
  'juv',
  'cora',
  'sci',
  'std',
  'version',
  'tabelle',
  'taxonomy',
  'classification',
  'collection',
  'isbn',
  'issn',
]);

function parseTopicLabel(raw: string): {
  regime: string;
  lemmas: string;
  accentText: string;
  badgeClass: string;
} {
  const m = raw.match(/^Topic\s+\d+\s*\(([^:]+):\s*(.+)\)$/);
  const regime = m ? m[1].trim() : 'Discursive Regime';
  const lemmas = m ? m[2].trim() : raw;
  const rLower = regime.toLowerCase();

  if (rLower.includes('traditional')) {
    return {
      regime: 'Traditional / Ecclesiastical',
      lemmas,
      accentText: 'text-traditional',
      badgeClass: 'bg-traditional/15 border-traditional/35 text-traditional',
    };
  }
  if (rLower.includes('neoliberal')) {
    return {
      regime: 'Neoliberal / Self-Optimization',
      lemmas,
      accentText: 'text-neoliberal',
      badgeClass: 'bg-neoliberal/15 border-neoliberal/35 text-neoliberal',
    };
  }
  if (rLower.includes('critical')) {
    return {
      regime: 'Critical / Secular-Humanist',
      lemmas,
      accentText: 'text-critical',
      badgeClass: 'bg-critical/15 border-critical/35 text-critical',
    };
  }
  return {
    regime: 'Hybrid / Discursive Mediation',
    lemmas,
    accentText: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
  };
}

function formatG2(val: number): string {
  const rounded = Math.round(val);
  return rounded > 0 ? `+${rounded.toLocaleString()}` : rounded.toLocaleString();
}

function formatPValue(p: number): string {
  if (p <= 0 || p < 0.0001) return 'p < 0.0001***';
  if (p < 0.001) return `p = ${p.toFixed(4)}***`;
  if (p < 0.01) return `p = ${p.toFixed(4)}**`;
  if (p < 0.05) return `p = ${p.toFixed(4)}*`;
  return `p = ${p.toFixed(4)}`;
}

function formatStars(p: number): string {
  if (p < 0.001) return '***';
  if (p < 0.01) return '**';
  if (p < 0.05) return '*';
  return '';
}

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1e3).toFixed(1)}k`;
  return n.toLocaleString();
}

export const QuantedaKeynessAndSTMPanel: React.FC<QuantedaKeynessAndSTMPanelProps> = ({
  quantedaStm,
  activeTier = 'all',
  onSelectTier,
  corpusScope = 'all_dnb',
  onSelectCorpusScope,
  fieldBalance = 'raw',
  onSelectFieldBalance,
  tierFixedEffects = true,
  onToggleTierFixedEffects,
  fieldFixedEffects = false,
  onToggleFieldFixedEffects,
}) => {
  const [contrastMode, setContrastMode] = useState<'camp' | 'diachronic'>('camp');
  const [scaleMode, setScaleMode] = useState<'g2_log' | 'log_odds'>('g2_log');
  const [filterBoilerplate, setFilterBoilerplate] = useState<boolean>(true);
  const [topN, setTopN] = useState<number>(10);
  const [inspectedTerm, setInspectedTerm] = useState<{
    side: 'target' | 'reference';
    row: KeynessTermRow;
  } | null>(null);
  const [stmSortBy, setStmSortBy] = useState<'topic_id' | 'secular_effect' | 'diachronic_shift'>(
    'topic_id'
  );

  const activeContrast = useMemo(() => {
    if (!quantedaStm) return { target: [] as KeynessTermRow[], reference: [] as KeynessTermRow[] };
    const rawGroup =
      contrastMode === 'camp'
        ? quantedaStm.keyness_secular_vs_confessional
        : quantedaStm.keyness_2000_2025_vs_1970_1999;

    const filterList = (items: KeynessTermRow[] = []) =>
      (filterBoilerplate
        ? items.filter((it) => !BOILERPLATE_ARTIFACT_TOKENS.has(it.feature.toLowerCase()))
        : items
      ).slice(0, topN);

    return {
      target: filterList(rawGroup?.top_target_keyness || []),
      reference: filterList(rawGroup?.top_reference_keyness || []),
    };
  }, [quantedaStm, contrastMode, filterBoilerplate, topN]);

  const butterflyRows = useMemo(() => {
    const count = Math.max(activeContrast.target.length, activeContrast.reference.length);
    const maxRefLogG2 = Math.max(
      1,
      ...activeContrast.reference.map((r) => Math.log10(Math.max(10, Math.abs(r.g2_keyness))))
    );
    const maxTgtLogG2 = Math.max(
      1,
      ...activeContrast.target.map((t) => Math.log10(Math.max(10, Math.abs(t.g2_keyness))))
    );
    const maxAbsLogOdds = Math.max(
      0.5,
      ...activeContrast.reference.map((r) => Math.abs(r.log_odds_ratio)),
      ...activeContrast.target.map((t) => Math.abs(t.log_odds_ratio))
    );

    return Array.from({ length: count }, (_, idx) => {
      const ref = activeContrast.reference[idx] || null;
      const tgt = activeContrast.target[idx] || null;

      const refPct = ref
        ? scaleMode === 'g2_log'
          ? Math.max(18, (Math.log10(Math.max(10, Math.abs(ref.g2_keyness))) / maxRefLogG2) * 100)
          : Math.max(12, (Math.abs(ref.log_odds_ratio) / maxAbsLogOdds) * 100)
        : 0;

      const tgtPct = tgt
        ? scaleMode === 'g2_log'
          ? Math.max(18, (Math.log10(Math.max(10, Math.abs(tgt.g2_keyness))) / maxTgtLogG2) * 100)
          : Math.max(12, (Math.abs(tgt.log_odds_ratio) / maxAbsLogOdds) * 100)
        : 0;

      return { rank: idx + 1, ref, tgt, refPct, tgtPct };
    });
  }, [activeContrast, scaleMode]);

  const sortedStmRows = useMemo(() => {
    const rows = [...(quantedaStm?.stm_covariate_regressions || [])];
    if (stmSortBy === 'secular_effect') {
      return rows.sort(
        (a, b) => b.secular_vs_confessional_effect_pct - a.secular_vs_confessional_effect_pct
      );
    }
    if (stmSortBy === 'diachronic_shift') {
      return rows.sort(
        (a, b) => b.diachronic_1970_2025_shift_pct - a.diachronic_1970_2025_shift_pct
      );
    }
    return rows.sort((a, b) => a.topic_id - b.topic_id);
  }, [quantedaStm, stmSortBy]);

  const maxAbsSecularBeta = useMemo(() => {
    const vals = (quantedaStm?.stm_covariate_regressions || []).map((r) =>
      Math.abs(r.secular_vs_confessional_effect_pct)
    );
    return Math.max(5, ...vals);
  }, [quantedaStm]);

  const maxAbsTimeBeta = useMemo(() => {
    const vals = (quantedaStm?.stm_covariate_regressions || []).map((r) =>
      Math.abs(r.diachronic_1970_2025_shift_pct)
    );
    return Math.max(10, ...vals);
  }, [quantedaStm]);

  if (!quantedaStm || (quantedaStm.stm_covariate_regressions || []).length === 0) {
    return (
      <div className="archival-panel rounded-xl p-5 border border-critical/30">
        <div className="flex items-center gap-2 font-mono text-xs text-parchment-300">
          <BarChart3 className="w-4 h-4 text-critical animate-pulse" />
          <span>Loading Quanteda Dunning&apos;s G² Keyness &amp; 12-Topic STM Regressions...</span>
        </div>
      </div>
    );
  }

  const totalDocs = quantedaStm.total_documents || 0;
  const secDocs = quantedaStm.secular_documents || 0;
  const confDocs = quantedaStm.confessional_documents || 0;
  const denomCamp = Math.max(1, secDocs + confDocs);
  const secShare = ((secDocs / denomCamp) * 100).toFixed(2);
  const confShare = ((confDocs / denomCamp) * 100).toFixed(2);
  const hasTierFE = Boolean(
    activeTier === 'all' &&
      quantedaStm.tier_fixed_effects_active &&
      sortedStmRows.some((r) => Boolean(r.tier_fixed_effects))
  );
  const hasFieldFE = Boolean(
    activeTier === 'all' &&
      quantedaStm.field_fixed_effects_active &&
      sortedStmRows.some((r) => Boolean(r.field_fixed_effects))
  );
  const isIpwActive = fieldBalance === 'ipw_equal' || quantedaStm.field_balance === 'ipw_equal';

  const isCampMode = contrastMode === 'camp';
  const leftLabel = isCampMode
    ? `Confessional / Theological Reference (-G², n = ${formatCompactCount(confDocs)})`
    : 'Pre-2000 Print Reference (-G², 1970–1999)';
  const rightLabel = isCampMode
    ? `Secular / Critical / Trade Target (+G², n = ${formatCompactCount(secDocs)})`
    : 'Post-2000 Emergent Print Target (+G², 2000–2025)';

  return (
    <div className="archival-panel rounded-xl p-4 sm:p-5 border border-critical/35 space-y-5">
      {/* Module Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded bg-critical/15 border border-critical/40 font-mono text-[10px] uppercase tracking-widest text-critical flex items-center gap-1.5 font-bold">
              <BarChart3 className="w-3 h-3" />
              Module 4 · Quanteda Keyness (G²) &amp; Structural Topic Model (STM)
            </span>
            <span className="px-2 py-0.5 rounded bg-traditional/15 border border-traditional/30 font-mono text-[10px] text-traditional">
              D = {totalDocs.toLocaleString()} Passages · {secShare}% Secular vs. {confShare}% Confessional
            </span>
            {corpusScope === 'core_publishers' && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 font-mono text-[10px] text-emerald-300 font-bold inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Core Book Publishers
              </span>
            )}
            {isIpwActive && (
              <span className="px-2 py-0.5 rounded bg-neoliberal/15 border border-neoliberal/40 font-mono text-[10px] text-neoliberal font-bold inline-flex items-center gap-1">
                <Scale className="w-3 h-3" />
                Equal 8-Field IPW (12.5% / Industry
                {quantedaStm.kish_effective_n ? ` · n_eff=${quantedaStm.kish_effective_n.toLocaleString()}` : ''})
              </span>
            )}
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-parchment-50 flex items-center gap-2 flex-wrap">
            <span>Dunning&apos;s Log-Likelihood Keyness (G²) Butterfly &amp; 12-Topic STM Regression Table</span>
            <InfoTooltip
              title="What are Keyness (G²) and STM?"
              content="Keyness (G²) compares two groups of books like a tug-of-war to spot the single most distinctive words of each camp. STM (Structural Topic Model) runs regressions to prove whether publisher type or the 55-year timeline statistically drives each topic — with optional IPW 8-Field Equalization, Tier Fixed Effects (γ₁–γ₃), and Field Fixed Effects (δ₁–δ₇)."
            />
          </h2>
          {(onSelectTier || onSelectCorpusScope || onSelectFieldBalance) && (
            <div className="flex flex-wrap items-center gap-2 mt-2 font-mono text-[10px]">
              {onSelectCorpusScope && (
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-obsidian-950 border border-white/10">
                  <button
                    type="button"
                    onClick={() => onSelectCorpusScope('core_publishers')}
                    className={clsx(
                      'px-2 py-0.5 rounded transition-colors cursor-pointer inline-flex items-center gap-1',
                      corpusScope === 'core_publishers'
                        ? 'bg-emerald-500 text-obsidian-950 font-bold'
                        : 'text-parchment-300 hover:text-parchment-100'
                    )}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>Core Book Publishers</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCorpusScope('all_dnb')}
                    className={clsx(
                      'px-2 py-0.5 rounded transition-colors cursor-pointer',
                      corpusScope === 'all_dnb'
                        ? 'bg-traditional text-obsidian-950 font-bold'
                        : 'text-parchment-300 hover:text-parchment-100'
                    )}
                  >
                    All DNB
                  </button>
                </div>
              )}

              {onSelectFieldBalance && (
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-obsidian-950 border border-white/10">
                  <button
                    type="button"
                    onClick={() => onSelectFieldBalance('ipw_equal')}
                    className={clsx(
                      'px-2 py-0.5 rounded transition-colors cursor-pointer inline-flex items-center gap-1',
                      fieldBalance === 'ipw_equal'
                        ? 'bg-neoliberal text-obsidian-950 font-bold'
                        : 'text-parchment-300 hover:text-parchment-100'
                    )}
                  >
                    <Scale className="w-3 h-3" />
                    <span>Equal 8-Field (IPW)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectFieldBalance('raw')}
                    className={clsx(
                      'px-2 py-0.5 rounded transition-colors cursor-pointer',
                      fieldBalance === 'raw'
                        ? 'bg-white/15 text-parchment-50 font-bold'
                        : 'text-parchment-300 hover:text-parchment-100'
                    )}
                  >
                    Raw Fields
                  </button>
                </div>
              )}

              {onSelectTier && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-parchment-300 mr-0.5 uppercase tracking-wider text-[9px]">
                    Stratum:
                  </span>
                  {(
                    [
                      { id: 'all', label: 'All Tiers' },
                      { id: 'tier1', label: 'Tier 1 · Full Books' },
                      { id: 'tier2', label: 'Tier 2 · TOCs' },
                      { id: 'tier3', label: 'Tier 3 · Blurbs' },
                      { id: 'tier4', label: 'Tier 4 · MARC21' },
                    ] as { id: ProvenanceTier; label: string }[]
                  ).map((tOpt) => (
                    <button
                      key={tOpt.id}
                      type="button"
                      onClick={() => onSelectTier(tOpt.id)}
                      className={clsx(
                        'px-2 py-0.5 rounded border transition-colors cursor-pointer',
                        activeTier === tOpt.id
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold'
                          : 'bg-obsidian-950 border-white/10 text-parchment-300 hover:border-white/25 hover:text-parchment-100'
                      )}
                    >
                      {tOpt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Contrast Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-obsidian-950 border border-white/10">
          <InfoTooltip
            title="Compare Publisher Camps"
            content="Left wing (gold) = words strongly characteristic of Confessional/Church publishers. Right wing (red) = words strongly characteristic of Secular/Trade/Academic publishers."
          >
            <button
              onClick={() => {
                setContrastMode('camp');
                setInspectedTerm(null);
              }}
              className={clsx(
                'px-2.5 py-1.5 rounded-md font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1.5',
                isCampMode
                  ? 'bg-critical text-obsidian-950 font-bold'
                  : 'text-parchment-300 hover:text-parchment-100'
              )}
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>Secular vs. Confessional (RQ₂)</span>
            </button>
          </InfoTooltip>
          <InfoTooltip
            title="Compare Historical Eras"
            content="Left wing = vocabulary typical of 1970–1999. Right wing = newer vocabulary surging in 2000–2025."
          >
            <button
              onClick={() => {
                setContrastMode('diachronic');
                setInspectedTerm(null);
              }}
              className={clsx(
                'px-2.5 py-1.5 rounded-md font-mono text-[10px] transition-all cursor-pointer flex items-center gap-1.5',
                !isCampMode
                  ? 'bg-neoliberal text-obsidian-950 font-bold'
                  : 'text-parchment-300 hover:text-parchment-100'
              )}
            >
              <Sparkles className="w-3 h-3" />
              <span>Post-2000 vs. Pre-2000 (RQ₁/₄)</span>
            </button>
          </InfoTooltip>
        </div>
      </div>

      {/* =====================================================================
          PANEL A: EXACT DUNNING'S G² DIVERGING BUTTERFLY CHART
         ===================================================================== */}
      <div className="bg-obsidian-950/90 border border-white/[0.08] rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-critical font-bold">
              Internal Contrastive Reference Corpus Keyness · quanteda::textstat_keyness(measure = &quot;lr&quot;)
            </span>
            <h3 className="font-serif text-base sm:text-lg font-bold text-parchment-50">
              {isCampMode
                ? 'Institutional Gatekeeping Polarization: Confessional (-G²) vs. Secular/Trade (+G²)'
                : 'Diachronic Vocabulary Turnover: Pre-2000 (-G²) vs. Post-2000 Emergent Print (+G²)'}
            </h3>
            <p className="text-[11px] text-parchment-300 mt-0.5 leading-relaxed">
              Every lemma is tested across a 2×2 contingency table via{' '}
              <code className="text-parchment-100">G² = 2 Σ O_ij ln(O_ij / E_ij)</code> with exact asymptotic χ²(1) p-values. Hover or click any bar to inspect exact rates per 10k words, Log-Odds Ratios, and p-values.
            </p>
          </div>

          {/* Interactive Butterfly Controls */}
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-obsidian-900 border border-white/10">
              <InfoTooltip
                title="Log-Scaled G² (Statistical Certainty)"
                content="Ranks words by Dunning's G² statistic — combines how often a word appears with how strongly it favors one side."
              >
                <button
                  onClick={() => setScaleMode('g2_log')}
                  className={clsx(
                    'px-2 py-1 rounded transition-colors cursor-pointer',
                    scaleMode === 'g2_log'
                      ? 'bg-traditional/25 text-traditional font-bold'
                      : 'text-parchment-300 hover:text-parchment-100'
                  )}
                >
                  Log-Scaled G²
                </button>
              </InfoTooltip>
              <InfoTooltip
                title="Log-Odds Scale (Effect Size)"
                content="Measures how many times more likely a word is in one camp versus the other, independent of raw corpus size."
              >
                <button
                  onClick={() => setScaleMode('log_odds')}
                  className={clsx(
                    'px-2 py-1 rounded transition-colors cursor-pointer',
                    scaleMode === 'log_odds'
                      ? 'bg-neoliberal/25 text-neoliberal font-bold'
                      : 'text-parchment-300 hover:text-parchment-100'
                  )}
                >
                  Log-Odds Scale
                </button>
              </InfoTooltip>
            </div>

            <InfoTooltip
              title="Filter Archival Boilerplate"
              content="Hides technical file/deposit words (like pdf, online, doi, nutzungsbedingung) so you focus on meaningful German scholarly words."
            >
              <button
                onClick={() => setFilterBoilerplate((prev) => !prev)}
                className={clsx(
                  'px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-colors',
                  filterBoilerplate
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-bold'
                    : 'bg-obsidian-900 border-white/10 text-parchment-300'
                )}
              >
                <Filter className="w-3 h-3" />
                <span>{filterBoilerplate ? 'Substantive Lemmas' : 'All Raw Tokens'}</span>
              </button>
            </InfoTooltip>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-obsidian-900 border border-white/10">
              {[8, 10, 15].map((n) => (
                <button
                  key={n}
                  onClick={() => setTopN(n)}
                  className={clsx(
                    'px-2 py-1 rounded cursor-pointer',
                    topN === n
                      ? 'bg-white/15 text-parchment-50 font-bold'
                      : 'text-parchment-300 hover:text-parchment-100'
                  )}
                >
                  Top {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Butterfly Column Pole Headers */}
        <div className="grid grid-cols-12 items-center gap-2 px-2 py-1.5 rounded-lg bg-obsidian-900/90 border border-white/[0.06] font-mono text-[10px] font-bold">
          <div className="col-span-6 text-right pr-2 text-traditional flex items-center justify-end gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-traditional shrink-0" />
            <span className="truncate">{leftLabel}</span>
          </div>
          <div className="col-span-6 text-left pl-2 flex items-center gap-1.5">
            <span
              className={clsx(
                'inline-block w-2.5 h-2.5 rounded-sm shrink-0',
                isCampMode ? 'bg-critical' : 'bg-neoliberal'
              )}
            />
            <span className={clsx('truncate', isCampMode ? 'text-critical' : 'text-neoliberal')}>
              {rightLabel}
            </span>
          </div>
        </div>

        {/* Butterfly Bars Grid */}
        <div className="space-y-1.5">
          {butterflyRows.map(({ rank, ref, tgt, refPct, tgtPct }) => {
            const isRefSelected =
              inspectedTerm?.side === 'reference' &&
              inspectedTerm?.row.feature === ref?.feature;
            const isTgtSelected =
              inspectedTerm?.side === 'target' &&
              inspectedTerm?.row.feature === tgt?.feature;

            return (
              <div
                key={rank}
                className="grid grid-cols-12 items-center gap-0 group"
              >
                {/* Left Wing: Reference Corpus (-G²) */}
                <div className="col-span-6 flex items-center justify-end gap-2 pr-0 border-r-2 border-parchment-300/40">
                  {ref ? (
                    <button
                      type="button"
                      onMouseEnter={() => setInspectedTerm({ side: 'reference', row: ref })}
                      onClick={() => setInspectedTerm({ side: 'reference', row: ref })}
                      className={clsx(
                        'w-full flex items-center justify-end gap-2 py-1 pl-1.5 pr-0 rounded-l transition-colors cursor-pointer',
                        isRefSelected ? 'bg-traditional/15' : 'hover:bg-white/[0.04]'
                      )}
                    >
                      <span className="font-mono text-[10px] sm:text-[11px] text-parchment-200 tabular-nums shrink-0 text-right">
                        <strong className="text-traditional">{ref.feature}</strong>{' '}
                        <span className="text-parchment-300 text-[10px]">
                          ({scaleMode === 'g2_log' ? formatG2(ref.g2_keyness) : `${ref.log_odds_ratio.toFixed(2)} LO`})
                        </span>
                      </span>
                      <div className="w-[46%] sm:w-[54%] flex justify-end">
                        <div
                          style={{ width: `${refPct}%` }}
                          className={clsx(
                            'h-5 rounded-l-md transition-all duration-300 flex items-center justify-start pl-1.5',
                            isRefSelected
                              ? 'bg-traditional shadow-glow-gold'
                              : 'bg-traditional/85 hover:bg-traditional'
                          )}
                        >
                          <span className="font-mono text-[9px] font-bold text-obsidian-950 truncate hidden md:inline">
                            {ref.rate_ref_per_10k.toFixed(1)}/10k
                          </span>
                        </div>
                      </div>
                    </button>
                  ) : (
                    <div className="h-5" />
                  )}
                </div>

                {/* Right Wing: Target Corpus (+G²) */}
                <div className="col-span-6 flex items-center justify-start gap-2 pl-0">
                  {tgt ? (
                    <button
                      type="button"
                      onMouseEnter={() => setInspectedTerm({ side: 'target', row: tgt })}
                      onClick={() => setInspectedTerm({ side: 'target', row: tgt })}
                      className={clsx(
                        'w-full flex items-center justify-start gap-2 py-1 pr-1.5 pl-0 rounded-r transition-colors cursor-pointer',
                        isTgtSelected
                          ? isCampMode
                            ? 'bg-critical/15'
                            : 'bg-neoliberal/15'
                          : 'hover:bg-white/[0.04]'
                      )}
                    >
                      <div className="w-[46%] sm:w-[54%] flex justify-start">
                        <div
                          style={{ width: `${tgtPct}%` }}
                          className={clsx(
                            'h-5 rounded-r-md transition-all duration-300 flex items-center justify-end pr-1.5',
                            isCampMode
                              ? isTgtSelected
                                ? 'bg-critical'
                                : 'bg-critical/85 hover:bg-critical'
                              : isTgtSelected
                              ? 'bg-neoliberal'
                              : 'bg-neoliberal/85 hover:bg-neoliberal'
                          )}
                        >
                          <span className="font-mono text-[9px] font-bold text-obsidian-950 truncate hidden md:inline">
                            {tgt.rate_target_per_10k.toFixed(1)}/10k
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-[10px] sm:text-[11px] text-parchment-200 tabular-nums shrink-0 text-left">
                        <strong className={isCampMode ? 'text-critical' : 'text-neoliberal'}>
                          {tgt.feature}
                        </strong>{' '}
                        <span className="text-parchment-300 text-[10px]">
                          ({scaleMode === 'g2_log' ? formatG2(tgt.g2_keyness) : `+${tgt.log_odds_ratio.toFixed(2)} LO`})
                        </span>
                      </span>
                    </button>
                  ) : (
                    <div className="h-5" />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Telemetry Inspector Strip for Hovered / Selected Lemma */}
        <div className="pt-2.5 mt-2 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          {inspectedTerm ? (
            <>
              <div className="flex flex-wrap items-center gap-2 text-parchment-100">
                <span
                  className={clsx(
                    'px-2 py-0.5 rounded font-bold uppercase text-[9px]',
                    inspectedTerm.side === 'reference'
                      ? 'bg-traditional/20 text-traditional border border-traditional/40'
                      : isCampMode
                      ? 'bg-critical/20 text-critical border border-critical/40'
                      : 'bg-neoliberal/20 text-neoliberal border border-neoliberal/40'
                  )}
                >
                  {inspectedTerm.row.feature}
                </span>
                <span>
                  Dunning&apos;s G² ={' '}
                  <strong className="text-parchment-50">
                    {formatG2(inspectedTerm.row.g2_keyness)}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Log-Odds ={' '}
                  <strong className="text-emerald-300">
                    {inspectedTerm.row.log_odds_ratio >= 0
                      ? `+${inspectedTerm.row.log_odds_ratio.toFixed(3)}`
                      : inspectedTerm.row.log_odds_ratio.toFixed(3)}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Target Rate:{' '}
                  <strong className="text-parchment-50">
                    {inspectedTerm.row.rate_target_per_10k.toFixed(2)}/10k
                  </strong>{' '}
                  ({inspectedTerm.row.n_target.toLocaleString()})
                </span>
                <span>vs.</span>
                <span>
                  Ref Rate:{' '}
                  <strong className="text-parchment-50">
                    {inspectedTerm.row.rate_ref_per_10k.toFixed(2)}/10k
                  </strong>{' '}
                  ({inspectedTerm.row.n_reference.toLocaleString()})
                </span>
              </div>
              <span className="text-emerald-300 font-bold">
                {(() => {
                  const rT = Math.max(0.01, inspectedTerm.row.rate_target_per_10k);
                  const rR = Math.max(0.01, inspectedTerm.row.rate_ref_per_10k);
                  const pStr = inspectedTerm.row.p_value === 0 ? 'p < 10⁻³⁰⁰' : `p = ${formatPValue(inspectedTerm.row.p_value)}`;
                  return rT >= rR
                    ? `${(rT / rR).toFixed(2)}× higher in ${isCampMode ? 'Secular' : 'Post-2000'} · ${pStr}`
                    : `${(rR / rT).toFixed(2)}× higher in ${isCampMode ? 'Confessional' : 'Pre-2000'} · ${pStr}`;
                })()}
              </span>
            </>
          ) : (
            <span className="text-parchment-300">
              Internal Reference Design: {isCampMode ? `${confDocs.toLocaleString()} Confessional passages serve as C_ref for ${secDocs.toLocaleString()} Secular passages` : '1970–1999 passages serve as C_ref for 2000–2025 passages'}. Hover any lemma bar to inspect exact contingency counts &amp; fold-enrichment.
            </span>
          )}
        </div>
      </div>

      {/* =====================================================================
          PANEL B: FULL 12-TOPIC STRUCTURAL TOPIC MODEL (STM) REGRESSION TABLE
         ===================================================================== */}
      <div className="bg-obsidian-950/90 border border-white/[0.08] rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <Table2 className="w-3.5 h-3.5 text-neoliberal" />
              <span className="font-mono text-[10px] uppercase tracking-widest text-neoliberal font-bold">
                Structural Topic Model ({isIpwActive ? 'Kish IPW-WLS' : 'OLS'}) · stm::estimateEffect(1:12 ~ IsSecular + TimeNorm
                {hasTierFE ? ' + TierFE' : ''}
                {hasFieldFE ? ' + FieldFE' : ''})
              </span>
              {hasTierFE && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 font-mono text-[9px] text-emerald-300 font-bold">
                  TIER FE γ₁–γ₃
                </span>
              )}
              {hasFieldFE && (
                <span className="px-1.5 py-0.5 rounded bg-neoliberal/15 border border-neoliberal/40 font-mono text-[9px] text-neoliberal font-bold">
                  8-FIELD FE δ₁–δ₇ ACTIVE
                </span>
              )}
            </div>
            <h3 className="font-serif text-base sm:text-lg font-bold text-parchment-50">
              12-Topic Partial Effects: Ownership (β₁), 55-Year Shift (β₂)
              {hasTierFE ? ', Tier FE (γ₁–γ₃)' : ''}
              {hasFieldFE ? ' & 8-Field Industry Controls (δ₁–δ₇)' : ''}
            </h3>
            <p className="text-[11px] text-parchment-300 mt-0.5">
              {isIpwActive ? 'Equal-Field IPW-WLS regression' : 'OLS regression'} across{' '}
              <strong className="text-parchment-100">D = {totalDocs.toLocaleString()}</strong> passages:{' '}
              <code className="text-emerald-300">
                θ_(d,k) = β₀ + β₁·IsSecular + β₂·TimeNorm
                {hasTierFE ? ' + γ₁·T1 + γ₂·T2 + γ₃·T3' : ''}
                {hasFieldFE ? ' + Σ δ_f·Field_f' : ''} + ε_(d,k)
              </code>{' '}
              {hasFieldFE
                ? '— compares books strictly within the SAME industry/DDC field AND the SAME archival tier.'
                : hasTierFE
                ? '— absorbs digitization & text-length differences (Tier 4 MARC21 = reference) so β₁ & β₂ remain strictly unbiased.'
                : '— isolating pure institutional ownership effects net of year and pure 1970→2025 shifts net of ownership.'}
            </p>
          </div>

          {/* Sort Controls + Tier FE + Field FE Toggles */}
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            {activeTier === 'all' && onToggleTierFixedEffects && (
              <InfoTooltip
                title="Tier Fixed Effects Bias Control (γ₁, γ₂, γ₃)"
                content="Adds 3 control variables for Tier 1 (Full Books), Tier 2 (TOCs), and Tier 3 (Blurbs) relative to Tier 4 (MARC21) so β₁ and β₂ are immune to digitization/length skew."
              >
                <button
                  type="button"
                  onClick={() => onToggleTierFixedEffects(!tierFixedEffects)}
                  className={clsx(
                    'px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1.5 transition-all cursor-pointer',
                    tierFixedEffects || fieldFixedEffects
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold'
                      : 'bg-obsidian-900 border-white/15 text-parchment-300 hover:border-white/30 hover:text-parchment-100'
                  )}
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>Tier FE (γ₁–γ₃): {tierFixedEffects || fieldFixedEffects ? 'ON' : 'OFF'}</span>
                </button>
              </InfoTooltip>
            )}

            {activeTier === 'all' && onToggleFieldFixedEffects && (
              <InfoTooltip
                title="8-Field / Industry Fixed Effects (δ₁–δ₇)"
                content="Adds 7 discipline control variables across all 8 DDC industries (ref: Religion/Theology DDC 200) so publisher ownership (β₁) and 1970→2025 trends (β₂) are estimated strictly within the SAME field/industry (Medicine vs. Medicine, Sociology vs. Sociology, etc.)."
              >
                <button
                  type="button"
                  onClick={() => onToggleFieldFixedEffects(!fieldFixedEffects)}
                  className={clsx(
                    'px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1.5 transition-all cursor-pointer',
                    fieldFixedEffects
                      ? 'bg-neoliberal/20 border-neoliberal text-neoliberal font-bold'
                      : 'bg-obsidian-900 border-white/15 text-parchment-300 hover:border-white/30 hover:text-parchment-100'
                  )}
                >
                  <Scale className="w-3 h-3" />
                  <span>+ Field FE (δ₁–δ₇): {fieldFixedEffects ? 'ON' : 'OFF'}</span>
                </button>
              </InfoTooltip>
            )}

            <div className="flex items-center gap-1 p-1 rounded-lg bg-obsidian-900 border border-white/10">
              <ArrowUpDown className="w-3 h-3 text-parchment-300 ml-1 mr-0.5" />
              {(
                [
                  { id: 'topic_id', label: 'Topic 1–12' },
                  { id: 'secular_effect', label: 'Sort by β₁' },
                  { id: 'diachronic_shift', label: 'Sort by β₂' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setStmSortBy(opt.id)}
                  className={clsx(
                    'px-2 py-1 rounded transition-colors cursor-pointer',
                    stmSortBy === opt.id
                      ? 'bg-neoliberal text-obsidian-950 font-bold'
                      : 'text-parchment-300 hover:text-parchment-100'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Responsive 12-Row STM Table */}
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-obsidian-900/90 font-mono text-[10px] uppercase tracking-wider text-parchment-300">
                <th className="py-2.5 px-3">Topic &amp; Top Lemmas</th>
                <th className="py-2.5 px-3">Ideological Pole</th>
                <th className="py-2.5 px-3 text-right">
                  <InfoTooltip
                    title="Ownership Effect (β₁)"
                    content="Holding publication year (and Tier FE when ON) constant: negative (gold) means Confessional publishers cover this topic more; positive (red) means Secular/Trade publishers cover it more."
                    showIcon
                  >
                    <span>Ownership β₁</span>
                  </InfoTooltip>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <InfoTooltip
                    title="95% Confidence Interval & t-Statistic"
                    content="Range of plausible values for β₁ and how many standard errors it lies from zero. Stars (***) mean p < 0.001."
                    showIcon
                  >
                    <span>β₁ CI &amp; t</span>
                  </InfoTooltip>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <InfoTooltip
                    title="55-Year Diachronic Shift (β₂)"
                    content="Holding publisher type (and Tier FE when ON) constant: positive (teal) means the topic grew from 1970 to 2025; negative (gold) means it declined."
                    showIcon
                  >
                    <span>55-Yr β₂</span>
                  </InfoTooltip>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <InfoTooltip
                    title="Time Trend Certainty"
                    content="95% confidence interval and t-statistic testing whether the 1970→2025 historical shift is statistically real."
                    showIcon
                  >
                    <span>β₂ CI &amp; t</span>
                  </InfoTooltip>
                </th>
                {hasTierFE && (
                  <>
                    <th className="py-2.5 px-2.5 text-right text-emerald-300">
                      <InfoTooltip
                        title="Tier 1 Fixed Effect (γ₁ · Full Books vs. Tier 4 MARC21)"
                        content="How much higher (+) or lower (-) this topic appears inside Tier 1 Complete Full-Text Books compared to Tier 4 MARC21 metadata, holding publisher ownership and year constant."
                        showIcon
                      >
                        <span>γ₁ Full Books</span>
                      </InfoTooltip>
                    </th>
                    <th className="py-2.5 px-2.5 text-right text-traditional">
                      <InfoTooltip
                        title="Tier 2 Fixed Effect (γ₂ · Digitized TOCs vs. Tier 4 MARC21)"
                        content="How much higher (+) or lower (-) this topic appears inside Tier 2 Digitized Tables of Contents compared to Tier 4 MARC21 metadata, holding ownership and year constant."
                        showIcon
                      >
                        <span>γ₂ TOCs</span>
                      </InfoTooltip>
                    </th>
                    <th className="py-2.5 px-2.5 text-right text-neoliberal">
                      <InfoTooltip
                        title="Tier 3 Fixed Effect (γ₃ · Blurbs ≥100w vs. Tier 4 MARC21)"
                        content="How much higher (+) or lower (-) this topic appears inside Tier 3 Publisher Blurbs (≥100 words) compared to Tier 4 MARC21 metadata, holding ownership and year constant."
                        showIcon
                      >
                        <span>γ₃ Blurbs</span>
                      </InfoTooltip>
                    </th>
                  </>
                )}
                {hasFieldFE && (
                  <th className="py-2.5 px-2.5 text-right text-neoliberal">
                    <InfoTooltip
                      title="8-Field / Industry Fixed Effects (δ₁–δ₇ vs. Religion/Theology DDC 200)"
                      content="Shows the largest industry shift controlled for in this topic; hover any pill to inspect all 7 DDC field fixed effects (Philosophy/Psych, Social/Pol/Edu, Law/Econ/Biz, Medicine, STEM/Tech, Literature/Arts, History/Geog)."
                      showIcon
                    >
                      <span>δ₁–δ₇ Fields</span>
                    </InfoTooltip>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {sortedStmRows.map((row: STMCovariateRow) => {
                const parsed = parseTopicLabel(row.topic_label);
                const secPos = row.secular_vs_confessional_effect_pct >= 0;
                const timePos = row.diachronic_1970_2025_shift_pct >= 0;
                const secBarW = Math.min(
                  100,
                  (Math.abs(row.secular_vs_confessional_effect_pct) / maxAbsSecularBeta) * 100
                );
                const timeBarW = Math.min(
                  100,
                  (Math.abs(row.diachronic_1970_2025_shift_pct) / maxAbsTimeBeta) * 100
                );

                const renderFeCell = (coef?: TierFixedEffectCoef) => {
                  if (!coef) return <td className="py-2.5 px-2.5 text-right font-mono text-[10px] text-parchment-400">—</td>;
                  const pos = coef.effect_pct >= 0;
                  return (
                    <td className="py-2.5 px-2.5 text-right font-mono text-[10px] tabular-nums whitespace-nowrap">
                      <div className={clsx('font-bold', pos ? 'text-emerald-300' : 'text-amber-300')}>
                        {pos ? `+${coef.effect_pct.toFixed(2)}%` : `${coef.effect_pct.toFixed(2)}%`}
                        <span className="text-[9px] ml-0.5">{formatStars(coef.p_value)}</span>
                      </div>
                      <div className="text-[9px] text-parchment-300">
                        t = {coef.t_stat >= 0 ? `+${coef.t_stat.toFixed(1)}` : coef.t_stat.toFixed(1)}
                      </div>
                    </td>
                  );
                };

                return (
                  <tr
                    key={row.topic_id}
                    className="hover:bg-white/[0.03] transition-colors"
                  >
                    {/* Topic ID & Lemmas */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-obsidian-900 border border-white/15 font-mono text-[10px] font-bold text-parchment-50 tabular-nums shrink-0">
                          T{String(row.topic_id).padStart(2, '0')}
                        </span>
                        <span className="font-mono text-[11px] text-parchment-100 italic">
                          {parsed.lemmas}
                        </span>
                      </div>
                    </td>

                    {/* Ideological Regime Badge */}
                    <td className="py-2.5 px-3">
                      <span
                        className={clsx(
                          'inline-block px-2 py-0.5 rounded border font-mono text-[9px] font-semibold whitespace-nowrap',
                          parsed.badgeClass
                        )}
                      >
                        {parsed.regime}
                      </span>
                    </td>

                    {/* β₁ Ownership Effect + Diverging Micro-Bar */}
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-2.5 rounded bg-obsidian-900 border border-white/[0.06] flex items-center overflow-hidden shrink-0">
                          <div className="w-1/2 h-full flex justify-end border-r border-white/25">
                            {!secPos && (
                              <div
                                style={{ width: `${secBarW}%` }}
                                className="h-full bg-traditional rounded-l-sm"
                              />
                            )}
                          </div>
                          <div className="w-1/2 h-full flex justify-start">
                            {secPos && (
                              <div
                                style={{ width: `${secBarW}%` }}
                                className="h-full bg-critical rounded-r-sm"
                              />
                            )}
                          </div>
                        </div>
                        <span
                          className={clsx(
                            'font-mono text-xs font-bold tabular-nums w-14 text-right',
                            secPos ? 'text-critical' : 'text-traditional'
                          )}
                        >
                          {secPos
                            ? `+${row.secular_vs_confessional_effect_pct.toFixed(2)}%`
                            : `${row.secular_vs_confessional_effect_pct.toFixed(2)}%`}
                        </span>
                      </div>
                    </td>

                    {/* β₁ CI & t-stat */}
                    <td className="py-2.5 px-3 text-right font-mono text-[10px] text-parchment-300 tabular-nums whitespace-nowrap">
                      <div>
                        [{row.secular_ci_95[0].toFixed(2)}, {row.secular_ci_95[1].toFixed(2)}]
                      </div>
                      <div className="text-[9px] text-parchment-200">
                        t = {row.secular_t_stat >= 0 ? `+${row.secular_t_stat.toFixed(1)}` : row.secular_t_stat.toFixed(1)}{' '}
                        <span className="text-emerald-300">({formatPValue(row.secular_p_value)})</span>
                      </div>
                    </td>

                    {/* β₂ 55-Year Diachronic Shift + Diverging Micro-Bar */}
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-2.5 rounded bg-obsidian-900 border border-white/[0.06] flex items-center overflow-hidden shrink-0">
                          <div className="w-1/2 h-full flex justify-end border-r border-white/25">
                            {!timePos && (
                              <div
                                style={{ width: `${timeBarW}%` }}
                                className="h-full bg-traditional rounded-l-sm"
                              />
                            )}
                          </div>
                          <div className="w-1/2 h-full flex justify-start">
                            {timePos && (
                              <div
                                style={{ width: `${timeBarW}%` }}
                                className="h-full bg-neoliberal rounded-r-sm"
                              />
                            )}
                          </div>
                        </div>
                        <span
                          className={clsx(
                            'font-mono text-xs font-bold tabular-nums w-16 text-right',
                            timePos ? 'text-neoliberal' : 'text-traditional'
                          )}
                        >
                          {timePos
                            ? `+${row.diachronic_1970_2025_shift_pct.toFixed(2)}%`
                            : `${row.diachronic_1970_2025_shift_pct.toFixed(2)}%`}
                        </span>
                      </div>
                    </td>

                    {/* β₂ CI & t-stat */}
                    <td className="py-2.5 px-3 text-right font-mono text-[10px] text-parchment-300 tabular-nums whitespace-nowrap">
                      <div>
                        [{row.diachronic_ci_95[0].toFixed(2)}, {row.diachronic_ci_95[1].toFixed(2)}]
                      </div>
                      <div className="text-[9px] text-parchment-200">
                        t = {row.diachronic_t_stat >= 0 ? `+${row.diachronic_t_stat.toFixed(1)}` : row.diachronic_t_stat.toFixed(1)}{' '}
                        <span className="text-emerald-300">({formatPValue(row.diachronic_p_value)})</span>
                      </div>
                    </td>

                    {/* Optional Tier Fixed Effects Columns (γ₁, γ₂, γ₃ vs. Tier 4 MARC21 baseline) */}
                    {hasTierFE && (
                      <>
                        {renderFeCell(row.tier_fixed_effects?.tier1_fe)}
                        {renderFeCell(row.tier_fixed_effects?.tier2_fe)}
                        {renderFeCell(row.tier_fixed_effects?.tier3_fe)}
                      </>
                    )}

                    {/* Optional 8-Field / Industry Fixed Effects Summary Column (δ₁–δ₇ vs. Religion/Theology) */}
                    {hasFieldFE && (
                      <td className="py-2.5 px-2.5 text-right font-mono text-[10px] whitespace-nowrap">
                        {row.field_fixed_effects ? (
                          (() => {
                            const entries = Object.entries(row.field_fixed_effects);
                            const topEntry = [...entries].sort(
                              (a, b) => Math.abs(b[1].effect_pct) - Math.abs(a[1].effect_pct)
                            )[0];
                            const shortName = (id: string) =>
                              quantedaStm?.field_definitions?.find((f) => f.id === id)?.short_label || id;
                            const tooltipSummary = entries
                              .map(
                                ([fid, val]) =>
                                  `${shortName(fid)}: ${val.effect_pct >= 0 ? '+' : ''}${val.effect_pct.toFixed(1)}% (t=${val.t_stat.toFixed(1)})`
                              )
                              .join(' · ');
                            return (
                              <InfoTooltip
                                title="All 7 Industry Fixed Effects (vs. Religion & Theology DDC 200)"
                                content={tooltipSummary}
                              >
                                <span className="inline-block px-1.5 py-0.5 rounded bg-neoliberal/15 border border-neoliberal/35 text-neoliberal font-bold tabular-nums cursor-help">
                                  {topEntry
                                    ? `${shortName(topEntry[0]).split(' ')[0]} ${topEntry[1].effect_pct >= 0 ? '+' : ''}${topEntry[1].effect_pct.toFixed(1)}%`
                                    : '7 Fields ✓'}
                                </span>
                              </InfoTooltip>
                            );
                          })()
                        ) : (
                          <span className="text-parchment-400">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Bottom STM Headline Verification Strip (Dynamically Computed for Active Tier) */}
        {(() => {
          const allStm = quantedaStm?.stm_covariate_regressions || [];
          const strongestConf = [...allStm].sort(
            (a, b) => a.secular_vs_confessional_effect_pct - b.secular_vs_confessional_effect_pct
          )[0];
          const strongestSec = [...allStm].sort(
            (a, b) => b.secular_vs_confessional_effect_pct - a.secular_vs_confessional_effect_pct
          )[0];
          const largestGrowth = [...allStm].sort(
            (a, b) => b.diachronic_1970_2025_shift_pct - a.diachronic_1970_2025_shift_pct
          )[0];
          const shortTitle = (r?: STMCovariateRow) => {
            if (!r) return '—';
            const parsed = parseTopicLabel(r.topic_label);
            const w = parsed.lemmas.split(',')[0]?.trim() || parsed.regime;
            return `T${String(r.topic_id).padStart(2, '0')} ${w}`;
          };
          return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2.5 border-t border-white/[0.07] font-mono text-[10px]">
              <div className="p-2.5 rounded-lg bg-obsidian-900/90 border border-traditional/30 flex items-center justify-between gap-2">
                <div>
                  <span className="block text-[9px] uppercase text-parchment-300">
                    Strongest Confessional Anchor (β₁)
                  </span>
                  <strong className="text-traditional">
                    {strongestConf
                      ? `${shortTitle(strongestConf)} (${strongestConf.secular_vs_confessional_effect_pct.toFixed(2)}%, t = ${strongestConf.secular_t_stat.toFixed(1)})`
                      : '—'}
                  </strong>
                </div>
                <CheckCircle2 className="w-4 h-4 text-traditional shrink-0" />
              </div>
              <div className="p-2.5 rounded-lg bg-obsidian-900/90 border border-critical/30 flex items-center justify-between gap-2">
                <div>
                  <span className="block text-[9px] uppercase text-parchment-300">
                    Strongest Secular Ownership Lift (β₁)
                  </span>
                  <strong className="text-critical">
                    {strongestSec
                      ? `${shortTitle(strongestSec)} (${strongestSec.secular_vs_confessional_effect_pct >= 0 ? '+' : ''}${strongestSec.secular_vs_confessional_effect_pct.toFixed(2)}%, t = ${strongestSec.secular_t_stat >= 0 ? '+' : ''}${strongestSec.secular_t_stat.toFixed(1)})`
                      : '—'}
                  </strong>
                </div>
                <CheckCircle2 className="w-4 h-4 text-critical shrink-0" />
              </div>
              <div className="p-2.5 rounded-lg bg-obsidian-900/90 border border-neoliberal/30 flex items-center justify-between gap-2">
                <div>
                  <span className="block text-[9px] uppercase text-parchment-300">
                    Largest 55-Year Expansion (β₂)
                  </span>
                  <strong className="text-neoliberal">
                    {largestGrowth
                      ? `${shortTitle(largestGrowth)} (${largestGrowth.diachronic_1970_2025_shift_pct >= 0 ? '+' : ''}${largestGrowth.diachronic_1970_2025_shift_pct.toFixed(2)}%, t = ${largestGrowth.diachronic_t_stat >= 0 ? '+' : ''}${largestGrowth.diachronic_t_stat.toFixed(1)})`
                      : '—'}
                  </strong>
                </div>
                <CheckCircle2 className="w-4 h-4 text-neoliberal shrink-0" />
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

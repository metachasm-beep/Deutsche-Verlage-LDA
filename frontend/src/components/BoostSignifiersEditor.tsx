import React, { useMemo, useState } from 'react';
import { Plus, X, RotateCcw, Search, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import { InfoTooltip } from './InfoTooltip';

const RQ1_SET = new Set([
  'glaube', 'gott', 'kirche', 'erlösung', 'transzendenz', 'gnade', 'offenbarung',
  'seelsorge', 'predigt', 'theologie', 'religiös', 'christlich', 'bibel', 'liturgie',
  'gemeinde', 'sakrament', 'gebet', 'ökumene', 'christentum', 'mystik', 'dogmatik',
  'gottesdienst', 'bischof', 'christus', 'jesus', 'jesu', 'katholisch', 'evangelisch',
  'pfarrer', 'eucharistie', 'diakonie', 'caritas', 'exegese', 'testament', 'psalm',
  'schöpfung', 'auferstehung', 'konfession', 'kloster', 'papst', 'konzil', 'frömmigkeit',
  'katechismus', 'synode', 'trinität', 'kirchengeschichte', 'kirchenrecht',
]);

const RQ2_SET = new Set([
  'spiritualität', 'sinn', 'selbsthilfe', 'achtsamkeit', 'resilienz', 'meditation',
  'heilung', 'selbstoptimierung', 'lebenshilfe', 'coaching', 'burnout', 'wohlbefinden',
  'selbstliebe', 'selbstfürsorge', 'psychologie', 'therapie', 'seele', 'bewusstsein',
  'gelassenheit', 'lebenskunst', 'erfolg', 'markt', 'glück', 'gesundheit', 'führung',
  'management', 'potenzial', 'erfüllung', 'spirituell', 'lebensführung', 'krise',
  'stressbewältigung', 'psychotherapie', 'beratung', 'körper', 'erfahrung', 'identität',
  'ganzheitlich', 'harmonie', 'trauma', 'biografiearbeit', 'sinnkrise',
]);

const RQ3_SET = new Set([
  'ethik', 'moral', 'atheismus', 'kirchenkritik', 'religionskritik', 'säkularität',
  'säkularisierung', 'aufklärung', 'humanismus', 'machtkritik', 'ideologiekritik',
  'laizismus', 'pluralismus', 'demokratie', 'vernunft', 'emanzipation', 'autonomie',
  'religionssoziologie', 'kirchenaustritt', 'konfessionslos', 'säkularismus', 'wissenschaft',
  'säkular', 'politik', 'politisch', 'ideologie', 'herrschaft', 'diktatur', 'antisemitismus',
  'kritik', 'kritisch', 'machtmissbrauch', 'klerikalismus', 'philosophie', 'gesellschaft',
  'staat', 'freiheit', 'moderne', 'diskurs', 'öffentlichkeit', 'soziologie', 'systemtheorie',
  'freidenker', 'materialismus', 'naturalismus', 'toleranz', 'menschenrechte',
]);

export const DEFAULT_BALANCED_BOOST_WORDS: string[] = [
  'glaube', 'gott', 'kirche', 'erlösung', 'transzendenz', 'gnade', 'offenbarung',
  'seelsorge', 'predigt', 'theologie', 'religiös', 'christlich', 'bibel', 'liturgie',
  'gemeinde', 'sakrament', 'gebet', 'ökumene', 'christentum', 'mystik',
  'spiritualität', 'sinn', 'selbsthilfe', 'achtsamkeit', 'resilienz', 'meditation',
  'heilung', 'selbstoptimierung', 'lebenshilfe', 'coaching', 'burnout', 'wohlbefinden',
  'selbstliebe', 'selbstfürsorge', 'psychologie', 'therapie', 'seele', 'bewusstsein',
  'gelassenheit', 'lebenskunst',
  'ethik', 'moral', 'atheismus', 'kirchenkritik', 'religionskritik', 'säkularität',
  'säkularisierung', 'aufklärung', 'humanismus', 'machtkritik', 'ideologiekritik',
  'laizismus', 'pluralismus', 'demokratie', 'vernunft', 'emanzipation', 'autonomie',
  'religionssoziologie', 'kirchenaustritt', 'konfessionslos',
];

type RegimeBucket = 'rq1' | 'rq2' | 'rq3' | 'custom';

function classifyBoostBucket(word: string): RegimeBucket {
  const w = word.trim().toLowerCase();
  if (RQ1_SET.has(w)) return 'rq1';
  if (RQ2_SET.has(w)) return 'rq2';
  if (RQ3_SET.has(w)) return 'rq3';
  return 'custom';
}

interface BoostSignifiersEditorProps {
  boostWords: string[];
  ldaMode?: string;
  onAddWords?: (rawInput: string) => void;
  onRemoveWord?: (word: string) => void;
  onResetWords?: () => void;
  compact?: boolean;
}

export const BoostSignifiersEditor: React.FC<BoostSignifiersEditorProps> = ({
  boostWords,
  ldaMode = 'unsupervised',
  onAddWords,
  onRemoveWord,
  onResetWords,
  compact = false,
}) => {
  const [newWordInput, setNewWordInput] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [activeBucket, setActiveBucket] = useState<'all' | RegimeBucket>('all');

  const resolvedWords =
    boostWords && boostWords.length > 0 ? boostWords : DEFAULT_BALANCED_BOOST_WORDS;

  const bucketCounts = useMemo(() => {
    const counts = { rq1: 0, rq2: 0, rq3: 0, custom: 0 };
    resolvedWords.forEach((w) => {
      counts[classifyBoostBucket(w)] += 1;
    });
    return counts;
  }, [resolvedWords]);

  const filteredWords = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return resolvedWords.filter((w) => {
      if (activeBucket !== 'all' && classifyBoostBucket(w) !== activeBucket) return false;
      if (q && !w.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [resolvedWords, activeBucket, searchFilter]);

  const isCustomized = useMemo(() => {
    if (resolvedWords.length !== DEFAULT_BALANCED_BOOST_WORDS.length) return true;
    const defSet = new Set(DEFAULT_BALANCED_BOOST_WORDS);
    return resolvedWords.some((w) => !defSet.has(w));
  }, [resolvedWords]);

  const handleAddSubmit = () => {
    if (!newWordInput.trim() || !onAddWords) return;
    onAddWords(newWordInput);
    setNewWordInput('');
  };

  const isEditable = Boolean(onAddWords && onRemoveWord);
  const totalCount = Math.max(1, resolvedWords.length);

  return (
    <div
      className={clsx(
        'rounded-xl bg-obsidian-950/90 border border-emerald-500/30 space-y-3',
        compact ? 'p-3' : 'p-4'
      )}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-0.5">
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 font-mono text-[10px] uppercase tracking-widest text-emerald-300 font-bold inline-flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" />
              Paradigm 2 · 2× Domain Salience Boost Signifiers (RELIGIOUS_VOICE_KEYWORDS)
            </span>
            <span className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/10 font-mono text-[10px] text-parchment-200 tabular-nums">
              {resolvedWords.length} Active Signifiers
            </span>
            {ldaMode === 'unseeded' && (
              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 font-mono text-[9px] text-amber-300 font-bold">
                Disabled in Pure Unseeded Mode
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <h4 className="font-serif text-sm sm:text-base font-bold text-parchment-50">
              Symmetrically Balanced 2× Research Signifiers (View, Add, Delete &amp; Reset Live)
            </h4>
            <InfoTooltip
              title="How Paradigm 2 Boost Signifiers Work"
              content="Active in Paradigm 2 (Unsupervised LDA), Paradigm 3 (Seeded), and Paradigm 4 (sLDA); disabled in Paradigm 1 (Unseeded). Default set is balanced 20 RQ₁ + 20 RQ₂ + 20 RQ₃ = 60 German lemmas so no single ideological pole dominates. Adding or removing words updates live posterior topic weights immediately while keeping your active LDA mode."
            />
          </div>
        </div>

        {onResetWords && (
          <button
            type="button"
            onClick={onResetWords}
            className={clsx(
              'px-2.5 py-1 rounded-lg border font-mono text-[10px] inline-flex items-center gap-1.5 cursor-pointer transition-colors',
              isCustomized
                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/50 text-emerald-300 font-bold'
                : 'bg-obsidian-900 hover:bg-obsidian-800 border-white/15 text-parchment-300'
            )}
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset to Balanced 60 (20/20/20)</span>
          </button>
        )}
      </div>

      {/* Live 3-Regime Symmetry Bar */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] tabular-nums">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-traditional font-bold">
              RQ₁ Traditional: {bucketCounts.rq1} ({((bucketCounts.rq1 / totalCount) * 100).toFixed(0)}%)
            </span>
            <span className="text-neoliberal font-bold">
              RQ₂ Neoliberal: {bucketCounts.rq2} ({((bucketCounts.rq2 / totalCount) * 100).toFixed(0)}%)
            </span>
            <span className="text-critical font-bold">
              RQ₃ Critical: {bucketCounts.rq3} ({((bucketCounts.rq3 / totalCount) * 100).toFixed(0)}%)
            </span>
            {bucketCounts.custom > 0 && (
              <span className="text-emerald-300 font-bold">
                Custom: {bucketCounts.custom}
              </span>
            )}
          </div>
          <span className="text-parchment-300">
            Showing {filteredWords.length} of {resolvedWords.length} lemmas
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-obsidian-900">
          <div
            style={{ width: `${(bucketCounts.rq1 / totalCount) * 100}%` }}
            className="h-full bg-traditional transition-all"
          />
          <div
            style={{ width: `${(bucketCounts.rq2 / totalCount) * 100}%` }}
            className="h-full bg-neoliberal transition-all"
          />
          <div
            style={{ width: `${(bucketCounts.rq3 / totalCount) * 100}%` }}
            className="h-full bg-critical transition-all"
          />
          {bucketCounts.custom > 0 && (
            <div
              style={{ width: `${(bucketCounts.custom / totalCount) * 100}%` }}
              className="h-full bg-emerald-400 transition-all"
            />
          )}
        </div>
      </div>

      {/* Controls: Add Input + Search + Regime Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {isEditable && (
          <div className="flex items-center gap-1.5 flex-1 min-w-[220px]">
            <input
              type="text"
              value={newWordInput}
              onChange={(e) => setNewWordInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddSubmit();
              }}
              placeholder="Add German signifier(s), e.g. synodalität, postkolonial, islam..."
              className="flex-1 min-w-0 bg-obsidian-900 border border-emerald-500/30 rounded-lg px-2.5 py-1.5 text-xs font-mono text-parchment-100 placeholder:text-parchment-300/45 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={handleAddSubmit}
              disabled={!newWordInput.trim()}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add (2×)</span>
            </button>
          </div>
        )}

        <div className="relative min-w-[160px] flex-1 sm:flex-initial">
          <Search className="w-3 h-3 text-parchment-300 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Filter signifiers..."
            className="w-full bg-obsidian-900 border border-white/10 rounded-lg pl-7 pr-2.5 py-1.5 text-[11px] font-mono text-parchment-100 placeholder:text-parchment-300/45 focus:outline-none focus:border-traditional"
          />
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-obsidian-900 border border-white/10 font-mono text-[9.5px]">
          {(
            [
              { id: 'all', label: `All (${resolvedWords.length})` },
              { id: 'rq1', label: `RQ₁ (${bucketCounts.rq1})` },
              { id: 'rq2', label: `RQ₂ (${bucketCounts.rq2})` },
              { id: 'rq3', label: `RQ₃ (${bucketCounts.rq3})` },
              ...(bucketCounts.custom > 0
                ? [{ id: 'custom' as const, label: `Custom (${bucketCounts.custom})` }]
                : []),
            ] as { id: 'all' | RegimeBucket; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveBucket(tab.id)}
              className={clsx(
                'px-2 py-1 rounded transition-colors cursor-pointer',
                activeBucket === tab.id
                  ? 'bg-white/15 text-parchment-50 font-bold'
                  : 'text-parchment-300 hover:text-parchment-100'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Signifier Chips */}
      <div className="flex flex-wrap gap-1.5 max-h-[190px] overflow-y-auto pr-1 custom-scrollbar">
        {filteredWords.length === 0 ? (
          <span className="font-mono text-[10px] text-parchment-300 py-2">
            No matching Paradigm 2 signifiers found. Type a German lemma above and click &quot;Add (2×)&quot;.
          </span>
        ) : (
          filteredWords.map((w) => {
            const bucket = classifyBoostBucket(w);
            const chipColor =
              bucket === 'rq1'
                ? 'bg-traditional/12 border-traditional/35 text-traditional'
                : bucket === 'rq2'
                ? 'bg-neoliberal/12 border-neoliberal/35 text-neoliberal'
                : bucket === 'rq3'
                ? 'bg-critical/12 border-critical/35 text-critical'
                : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300';
            return (
              <span
                key={w}
                className={clsx(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono text-[10px]',
                  chipColor
                )}
              >
                <span>{w}</span>
                <span className="text-[8.5px] opacity-70">(2×)</span>
                {onRemoveWord && (
                  <button
                    type="button"
                    onClick={() => onRemoveWord(w)}
                    title={`Delete "${w}" from Paradigm 2 2× Boost Signifiers`}
                    className="ml-0.5 hover:text-white cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </span>
            );
          })
        )}
      </div>
    </div>
  );
};

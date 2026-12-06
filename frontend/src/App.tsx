import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Sliders,
  Sparkles,
  Database,
  Layers,
  RotateCcw,
  Upload,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  Award,
  Compass,
  Library,
  Scale,
  Quote,
  Copy,
  Check,
  Building2,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  LayoutGrid,
  BarChart3,
  Search,
  ChevronDown,
  ChevronUp,
  Cpu,
  GitCompare,
  FileCode2,
  Activity,
  Sun,
  Moon,
  Maximize2,
} from 'lucide-react';
import { useLDA, type LDAMode, type ProvenanceTier, type CorpusScope, type FieldBalance } from './hooks/useLDA';
import { TrendsGraph } from './components/TrendsGraph';
import { TopicModelViz, type Topic, type RepresentativeDoc, type Keyword } from './components/TopicModelViz';
import {
  COMPREHENSIVE_FALLBACK_PUBLISHERS,
  getArchetypeTheme,
  getTopicDisplayLabel,
} from './constants/observatoryConstants';
import { PipelineExplainer } from './components/PipelineExplainer';
import { ConceptualDriftExplorer } from './components/ConceptualDriftExplorer';
import { InterTopicDistanceMap } from './components/InterTopicDistanceMap';
import { HypothesisAndExportWorkbench } from './components/HypothesisAndExportWorkbench';
import { ImprintAndCoherenceMatrixPanel } from './components/ImprintAndCoherenceMatrixPanel';
import { InfoTooltip } from './components/InfoTooltip';
import { Marc21FullTextModal } from './components/Marc21FullTextModal';
import { ObservatoryErrorBoundary } from './components/ObservatoryErrorBoundary';
import { ldaClientAdapter } from './adapters/ldaClientAdapter';
import { ProvenanceTierExplorer } from './components/ProvenanceTierExplorer';
import clsx from 'clsx';

function App() {
  const {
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
  } = useLDA();

  // Initialize telemetry on mount (stabilized useCallback fetchers + AbortController cleanup)
  useEffect(() => {
    const controller = new AbortController();
    fetchSummary(controller.signal);
    fetchTrends(controller.signal);
    fetchCoherenceGrid(controller.signal);
    fetchTopics();
    fetchConceptualDrift(controller.signal);
    fetchQuantedaStm();
    fetchProvenanceTiers();
    return () => controller.abort();
  }, [
    fetchSummary,
    fetchTrends,
    fetchCoherenceGrid,
    fetchTopics,
    fetchConceptualDrift,
    fetchQuantedaStm,
    fetchProvenanceTiers,
  ]);

  // 3-Pane Split-View IDE State & Theme Mode ('dark' Obsidian vs. 'light' Parchment Folio)
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem('dnb_lda_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage errors
    }
    return 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    try {
      window.localStorage.setItem('dnb_lda_theme', themeMode);
    } catch {
      // ignore storage errors
    }
  }, [themeMode]);

  const toggleThemeMode = () => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [workspaceMode, setWorkspaceMode] = useState<
    'bento' | 'distance' | 'drift' | 'workbench' | 'pipeline' | 'topics' | 'matrix'
  >('bento');
  const [leftSidebarOpen, setLeftSidebarOpen] = useState<boolean>(true);
  const [rightInspectorOpen, setRightInspectorOpen] = useState<boolean>(true);
  const [monographBannerExpanded, setMonographBannerExpanded] = useState<boolean>(false);
  const [corpusDistExpanded, setCorpusDistExpanded] = useState<boolean>(true);
  const [dnbTaxonomyTab, setDnbTaxonomyTab] = useState<
    'pub_types' | 'series' | 'textplus' | 'provenance'
  >('pub_types');

  // Synchronized Selection & Filter State across Panes 1, 2, and 3
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedDecade, setSelectedDecade] = useState<number | null>(null);
  const [selectedPublishers, setSelectedPublishers] = useState<string[]>([]);
  const [sidebarPubSearch, setSidebarPubSearch] = useState<string>('');
  const [selectedTopicIndex, setSelectedTopicIndex] = useState<number>(0);
  const [ideologicalFilter, setIdeologicalFilter] = useState<string | null>(null);
  const [inspectorSearch, setInspectorSearch] = useState<string>('');
  const [inspectorLimit, setInspectorLimit] = useState<number>(60);
  const [exhaustiveInspectorDocs, setExhaustiveInspectorDocs] = useState<RepresentativeDoc[] | null>(null);
  const [exhaustiveTotalMatches, setExhaustiveTotalMatches] = useState<number>(0);
  const [inspectorGlobalScope, setInspectorGlobalScope] = useState<boolean>(false);
  const [selectedInspectorDoc, setSelectedInspectorDoc] = useState<RepresentativeDoc | null>(null);

  // Upload & Citation Copy State
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copiedCitationKey, setCopiedCitationKey] = useState<string | null>(null);
  const [showCitationModal, setShowCitationModal] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const typedTopics: Topic[] = topics as Topic[];
  const baseSafeTopicIndex = selectedTopicIndex < typedTopics.length ? selectedTopicIndex : 0;
  const safeTopicIndex = (() => {
    if (!ideologicalFilter || typedTopics.length === 0) return baseSafeTopicIndex;
    const currentThemeId = getArchetypeTheme(typedTopics[baseSafeTopicIndex]?.archetype?.label).id;
    if (currentThemeId === ideologicalFilter) return baseSafeTopicIndex;
    const firstMatchIdx = typedTopics.findIndex(
      (t) => getArchetypeTheme(t.archetype?.label).id === ideologicalFilter
    );
    return firstMatchIdx !== -1 ? firstMatchIdx : baseSafeTopicIndex;
  })();
  const activeTopic: Topic | undefined = typedTopics[safeTopicIndex];
  const activeTopicTheme = getArchetypeTheme(activeTopic?.archetype?.label);

  const publishersList: string[] =
    summary?.publishers && summary.publishers.length > 0
      ? summary.publishers
      : COMPREHENSIVE_FALLBACK_PUBLISHERS.map((p) => p.publisher);

  // Full comprehensive list of canonical imprints across the active corpus (fallback used only when summary is absent)
  const sliceablePublishers: string[] = Array.from(
    new Set([
      ...publishersList,
      ...Object.keys(summary?.publisher_counts || {}),
      ...publisherArchetypes.map((p) => p.publisher),
      ...(summary ? [] : COMPREHENSIVE_FALLBACK_PUBLISHERS.map((p) => p.publisher)),
    ])
  ).filter((p) => p && p !== '_total');

  const filteredSidebarPublishers = sliceablePublishers.filter((p) =>
    !sidebarPubSearch.trim() ? true : p.toLowerCase().includes(sidebarPubSearch.toLowerCase())
  );

  const handleIdeologicalFilterSelect = (regime: 'Traditional' | 'Neoliberal' | 'Critical') => {
    const nextFilter = ideologicalFilter === regime ? null : regime;
    setIdeologicalFilter(nextFilter);
    if (nextFilter) {
      const firstMatchIdx = typedTopics.findIndex(
        (t) => getArchetypeTheme(t.archetype?.label).id === nextFilter
      );
      if (firstMatchIdx !== -1) {
        setSelectedTopicIndex(firstMatchIdx);
      }
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextK = parseInt(e.target.value, 10);
    setNumTopics(nextK);
    runLDA(selectedYear, selectedDecade, nextK, ldaMode, selectedPublishers);
  };

  const handleRecalculate = () => {
    runLDA(selectedYear, selectedDecade, numTopics, ldaMode, selectedPublishers);
  };

  const handleModeSelect = (nextMode: LDAMode) => {
    if (!ideologicalFilter) setSelectedTopicIndex(0);
    runLDA(selectedYear, selectedDecade, numTopics, nextMode, selectedPublishers);
  };

  const handleRegimeSelect = (kVal: number) => {
    setNumTopics(kVal);
    runLDA(selectedYear, selectedDecade, kVal, ldaMode, selectedPublishers);
  };

  const handleYearClick = (year: number) => {
    const nextYear = selectedYear === year ? null : year;
    setSelectedYear(nextYear);
    setSelectedDecade(null);
    if (!ideologicalFilter) setSelectedTopicIndex(0);
    runLDA(nextYear, null, numTopics, ldaMode, selectedPublishers);
  };

  const handleYearSelectDropdown = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!ideologicalFilter) setSelectedTopicIndex(0);
    if (!val) {
      setSelectedYear(null);
      runLDA(null, selectedDecade, numTopics, ldaMode, selectedPublishers);
    } else {
      const y = parseInt(val, 10);
      setSelectedYear(y);
      setSelectedDecade(null);
      runLDA(y, null, numTopics, ldaMode, selectedPublishers);
    }
  };

  const handleDecadeClick = (decade: number) => {
    const nextDecade = selectedDecade === decade ? null : decade;
    setSelectedDecade(nextDecade);
    setSelectedYear(null);
    if (!ideologicalFilter) setSelectedTopicIndex(0);
    runLDA(null, nextDecade, numTopics, ldaMode, selectedPublishers);
  };

  const handleTogglePublisher = (pubName: string, autoRun = true) => {
    const nextPubs = selectedPublishers.includes(pubName)
      ? selectedPublishers.filter((p) => p !== pubName)
      : [...selectedPublishers, pubName];
    setSelectedPublishers(nextPubs);
    if (!ideologicalFilter) setSelectedTopicIndex(0);
    if (autoRun) {
      runLDA(selectedYear, selectedDecade, numTopics, ldaMode, nextPubs);
    }
  };

  const handleClearPublishers = () => {
    setSelectedPublishers([]);
    if (!ideologicalFilter) setSelectedTopicIndex(0);
    runLDA(selectedYear, selectedDecade, numTopics, ldaMode, []);
  };

  const handleProvenanceTierSelect = (nextTier: ProvenanceTier) => {
    setProvenanceTier(nextTier);
    runLDA(selectedYear, selectedDecade, numTopics, ldaMode, selectedPublishers, undefined, undefined, nextTier, corpusScope, fieldBalance);
    fetchQuantedaStm(nextTier, corpusScope, tierFixedEffects, fieldFixedEffects, fieldBalance);
  };

  const handleCorpusScopeSelect = (nextScope: CorpusScope) => {
    setCorpusScope(nextScope);
    fetchProvenanceTiers(nextScope, fieldBalance);
    runLDA(selectedYear, selectedDecade, numTopics, ldaMode, selectedPublishers, undefined, undefined, provenanceTier, nextScope, fieldBalance);
    fetchQuantedaStm(provenanceTier, nextScope, tierFixedEffects, fieldFixedEffects, fieldBalance);
  };

  const handleFieldBalanceSelect = (nextBal: FieldBalance) => {
    setFieldBalance(nextBal);
    fetchProvenanceTiers(corpusScope, nextBal);
    runLDA(selectedYear, selectedDecade, numTopics, ldaMode, selectedPublishers, undefined, undefined, provenanceTier, corpusScope, nextBal);
    fetchQuantedaStm(provenanceTier, corpusScope, tierFixedEffects, fieldFixedEffects, nextBal);
  };

  const handleTierFixedEffectsToggle = (enabled: boolean) => {
    setTierFixedEffects(enabled);
    const nextFieldFe = enabled ? fieldFixedEffects : false;
    if (!enabled) setFieldFixedEffects(false);
    fetchQuantedaStm(provenanceTier, corpusScope, enabled, nextFieldFe, fieldBalance);
  };

  const handleFieldFixedEffectsToggle = (enabled: boolean) => {
    setFieldFixedEffects(enabled);
    const nextTierFe = enabled ? true : tierFixedEffects;
    if (enabled) setTierFixedEffects(true);
    fetchQuantedaStm(provenanceTier, corpusScope, nextTierFe, enabled, fieldBalance);
  };

  const handleResetTemporal = () => {
    setSelectedYear(null);
    setSelectedDecade(null);
    setSelectedPublishers([]);
    setProvenanceTier('all');
    setCorpusScope('all_dnb');
    setFieldBalance('raw');
    if (!ideologicalFilter) setSelectedTopicIndex(0);
    fetchProvenanceTiers('all_dnb', 'raw');
    runLDA(null, null, numTopics, ldaMode, [], undefined, undefined, 'all', 'all_dnb', 'raw');
    fetchQuantedaStm('all', 'all_dnb', tierFixedEffects, fieldFixedEffects, 'raw');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadStatus(null);
    const ok = await uploadDataset(file);
    if (ok) {
      setUploadStatus({
        type: 'success',
        message: 'Custom DNB CSV corpus ingested and posterior LDA model re-estimated.',
      });
      setTimeout(() => setUploadStatus(null), 6000);
    } else {
      setUploadStatus({
        type: 'error',
        message: "Failed to ingest CSV file. Verify UTF-8 encoding and required columns ('publisher' and 'date').",
      });
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const copyText = (key: string, text: string) => {
    void navigator.clipboard.writeText(text).catch(() => undefined);
    setCopiedCitationKey(key);
    setTimeout(() => setCopiedCitationKey(null), 2000);
  };

  // Close APA citation modal on Escape key
  useEffect(() => {
    if (!showCitationModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCitationModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCitationModal]);

  const activeTopicId = activeTopic?.id ?? null;

  // Resolve representative MARC21 documents for the active topic
  const activeTopicDocs: RepresentativeDoc[] =
    activeTopic?.representative_docs ||
    (activeTopic && representativeDocs[activeTopic.id]) ||
    [];

  // Fetch exhaustive MARC21 catalog results via ldaClientAdapter with AbortController & zero stale-topic flash
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await ldaClientAdapter.searchMarc21Catalog(
          {
            q: inspectorSearch.trim() || undefined,
            topicId: !inspectorGlobalScope ? activeTopicId : null,
            ldaMode,
            numTopics,
            publishers: selectedPublishers,
            decade: selectedDecade,
            year: selectedYear,
            provenanceTier,
            corpusScope,
            limit: inspectorLimit,
          },
          controller.signal
        );
        if (!controller.signal.aborted && Array.isArray(data.results)) {
          setExhaustiveInspectorDocs(data.results as RepresentativeDoc[]);
          setExhaustiveTotalMatches(Number(data.total_matches ?? data.results.length));
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setExhaustiveInspectorDocs(null);
        }
      }
    }, 120);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    inspectorSearch,
    activeTopicId,
    ldaMode,
    numTopics,
    selectedPublishers,
    selectedDecade,
    selectedYear,
    provenanceTier,
    corpusScope,
    inspectorLimit,
    inspectorGlobalScope,
  ]);

  const localFilteredInspectorDocs = activeTopicDocs.filter((doc: RepresentativeDoc) => {
    if (!inspectorSearch.trim()) return true;
    const q = inspectorSearch.toLowerCase();
    return (
      doc.title.toLowerCase().includes(q) ||
      doc.publisher.toLowerCase().includes(q) ||
      Boolean(doc.author && doc.author.toLowerCase().includes(q)) ||
      Boolean(doc.snippet && doc.snippet.toLowerCase().includes(q)) ||
      String(doc.year || doc.date || '').toLowerCase().includes(q)
    );
  });

  const filteredInspectorDocs: RepresentativeDoc[] =
    exhaustiveInspectorDocs && exhaustiveInspectorDocs.length >= localFilteredInspectorDocs.length
      ? exhaustiveInspectorDocs
      : localFilteredInspectorDocs;

  const totalInspectorMatches = Math.max(exhaustiveTotalMatches, filteredInspectorDocs.length);

  const handleCopyAllTopicCitations = () => {
    if (!filteredInspectorDocs.length) return;
    const allCitations = filteredInspectorDocs
      .map((doc: RepresentativeDoc) => doc.apa_citation || `${doc.publisher}. (${doc.year}). ${doc.title}.`)
      .join('\n\n');
    copyText('batch-topic-apa', allCitations);
  };

  // Compute Aggregate Ideological Regime Share across current topics (weighted by prevalence θ_k)
  const computeCorpusArchetypeSummary = () => {
    if (!typedTopics || typedTopics.length === 0) {
      return {
        dominant: 'Traditional / Ecclesiastical',
        tradCount: 0,
        neoCount: 0,
        critCount: 0,
        tradShare: 33.4,
        neoShare: 33.3,
        critShare: 33.3,
      };
    }
    let tradCount = 0;
    let neoCount = 0;
    let critCount = 0;
    let tradMass = 0;
    let neoMass = 0;
    let critMass = 0;
    const defaultPrev = 100 / Math.max(1, typedTopics.length);
    typedTopics.forEach((t: Topic) => {
      const label = t.archetype?.label || '';
      const prev = typeof t.prevalence === 'number' ? t.prevalence : defaultPrev;
      const scores = t.archetype?.scores || {};
      const sTrad = scores['Traditional / Ecclesiastical'] ?? (label.includes('Traditional') ? 70 : 15);
      const sNeo = scores['Neoliberal / Self-Optimization'] ?? (label.includes('Neoliberal') ? 70 : 15);
      const sCrit = scores['Critical / Secular-Humanist'] ?? (label.includes('Critical') ? 70 : 15);
      const sSum = Math.max(1, sTrad + sNeo + sCrit);

      tradMass += prev * (sTrad / sSum);
      neoMass += prev * (sNeo / sSum);
      critMass += prev * (sCrit / sSum);

      if (label.includes('Traditional') || label.includes('Theological')) tradCount += 1;
      else if (label.includes('Neoliberal') || label.includes('Self-Help')) neoCount += 1;
      else if (label.includes('Critical') || label.includes('Secular')) critCount += 1;
    });
    const totalMass = Math.max(0.001, tradMass + neoMass + critMass);
    const tradShare = Number(((tradMass / totalMass) * 100).toFixed(1));
    const neoShare = Number(((neoMass / totalMass) * 100).toFixed(1));
    const critShare = Math.max(0, Number((100 - tradShare - neoShare).toFixed(1)));

    let dominant = 'Traditional / Ecclesiastical';
    if (neoShare >= tradShare && neoShare >= critShare) dominant = 'Neoliberal / Self-Optimization';
    if (critShare >= tradShare && critShare >= neoShare && critShare > 0)
      dominant = 'Critical / Secular-Humanist';
    return { dominant, tradCount, neoCount, critCount, tradShare, neoShare, critShare };
  };

  const archetypeSummary = computeCorpusArchetypeSummary();

  const dissertationCitationAPA =
    'Marandi, P. (2026). Mediating faith and power: A computational topic modeling (LDA) analysis of German theological, self-help, and secular-academic publishing (1970–2025) [Doctoral dissertation research observatory, Centre for German Studies, Jawaharlal Nehru University].';

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden bg-obsidian-950 text-parchment-50 font-sans antialiased flex flex-col archival-grid-bg">
      {/* =====================================================================
          TOP EDITORIAL MASTHEAD & IDE COMMAND BAR (Full Title + Subtitle + Nav)
         ===================================================================== */}
      <header className="shrink-0 border-b border-white/[0.08] bg-obsidian-900/95 backdrop-blur-xl px-3 sm:px-4 py-2 flex flex-col gap-2 z-30">
        {/* Top Row: Left Sidebar Toggle + Full Title & Subtitle + Right Action Controls */}
        <div className="flex flex-wrap items-start xl:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 flex-1 min-w-[280px]">
            <button
              onClick={() => setLeftSidebarOpen((prev) => !prev)}
              title={leftSidebarOpen ? 'Collapse Bayesian Command Rail' : 'Expand Bayesian Command Rail'}
              aria-label="Toggle Left Command Sidebar"
              className="p-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-parchment-200 transition-colors cursor-pointer shrink-0 mt-0.5 sm:mt-0"
            >
              {leftSidebarOpen ? (
                <PanelLeftClose className="w-4 h-4 text-traditional" />
              ) : (
                <PanelLeftOpen className="w-4 h-4 text-traditional" />
              )}
            </button>

            <div className="flex items-start sm:items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-traditional/15 border border-traditional/40 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                <BookOpen className="w-4 h-4 text-traditional" />
              </div>
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-serif font-bold text-base sm:text-lg text-parchment-50 leading-snug">
                    Mediating Faith &amp; Power: Ideological Transformation of German Theological, Self-Help &amp; Secular-Academic Publishing (1970–2025)
                  </span>
                </div>
                <p className="font-mono text-[10px] sm:text-[11px] text-parchment-300 leading-relaxed">
                  A Computational Topic Modeling (LDA) Analysis · DNB SRU v1.1 MARC21 Observatory · Centre for German Studies, Jawaharlal Nehru University
                </p>
              </div>
            </div>
          </div>

          {/* Right: Active Filter Pill, Theme Toggle, Upload, APA Modal, Scholar Badge & Right Inspector Toggle */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {(selectedYear || selectedDecade || selectedPublishers.length > 0 || provenanceTier !== 'all' || corpusScope !== 'all_dnb' || fieldBalance !== 'raw') && (
              <button
                onClick={handleResetTemporal}
                title="Reset Active Sub-Corpus Filters (Publisher Scope, Field Parity, Provenance Tier, Timeframe & Publishers)"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-neoliberal/15 border border-neoliberal/40 font-mono text-[10px] text-neoliberal hover:bg-neoliberal/25 transition-colors cursor-pointer"
              >
                <span>
                  {[
                    corpusScope === 'core_publishers' ? 'Core Book Publishers' : null,
                    fieldBalance === 'ipw_equal' ? 'Equal 8-Field IPW' : null,
                    provenanceTier !== 'all'
                      ? provenanceTier === 'tier1'
                        ? 'Tier 1: Full Books'
                        : provenanceTier === 'tier2'
                        ? 'Tier 2: TOCs'
                        : provenanceTier === 'tier3'
                        ? 'Tier 3: Blurbs'
                        : 'Tier 4: MARC21'
                      : null,
                    selectedYear ? `Year: ${selectedYear}` : selectedDecade ? `${selectedDecade}s` : null,
                    selectedPublishers.length > 0
                      ? `${selectedPublishers.length} Pub${selectedPublishers.length > 1 ? 's' : ''}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <RotateCcw className="w-3 h-3" />
              </button>
            )}

            <button
              onClick={toggleThemeMode}
              title={
                themeMode === 'dark'
                  ? 'Switch to Light Parchment Folio Theme'
                  : 'Switch to Dark Obsidian Archival Theme'
              }
              aria-label="Toggle Light/Dark Theme"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-[11px] font-mono text-parchment-100 transition-colors cursor-pointer"
            >
              {themeMode === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-traditional" />
                  <span className="hidden sm:inline">Light Theme</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-traditional" />
                  <span className="hidden sm:inline">Dark Theme</span>
                </>
              )}
            </button>

            <button
              onClick={() => setShowCitationModal((prev) => !prev)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-[11px] font-mono text-parchment-100 transition-colors cursor-pointer"
            >
              <Quote className="w-3 h-3 text-traditional" />
              <span>APA 7th</span>
            </button>

            <input
              type="file"
              accept=".csv"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || isTraining}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-traditional/15 hover:bg-traditional/25 border border-traditional/40 text-traditional text-[11px] font-mono font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3 h-3" />
              <span className="hidden sm:inline">{isUploading ? 'Ingesting...' : 'Upload CSV'}</span>
            </button>

            <div className="hidden 2xl:flex items-center gap-1.5 pl-2 border-l border-white/10">
              <GraduationCap className="w-3.5 h-3.5 text-traditional" />
              <span className="font-mono text-[10px] text-parchment-200">
                Paul Marandi · Ph.D. Scholar, JNU
              </span>
            </div>

            <button
              onClick={() => setRightInspectorOpen((prev) => !prev)}
              title={rightInspectorOpen ? 'Collapse MARC21 Inspector Drawer' : 'Expand MARC21 Inspector Drawer'}
              aria-label="Toggle Right MARC21 Inspector Drawer"
              className="p-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-parchment-200 transition-colors cursor-pointer"
            >
              {rightInspectorOpen ? (
                <PanelRightClose className="w-4 h-4 text-traditional" />
              ) : (
                <PanelRightOpen className="w-4 h-4 text-traditional" />
              )}
            </button>
          </div>
        </div>

        {/* Bottom Row: Workspace Layout Switcher + Live Corpus Status Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-obsidian-950 border border-white/[0.08]">
            <InfoTooltip
              title="Observatory Bento (Main Overview)"
              content="Your all-in-one dashboard: publishing timeline (1970–2025), topic summaries, DNB catalog breakdowns, and publisher matrix on one screen."
              placement="bottom"
            >
              <button
                onClick={() => setWorkspaceMode('bento')}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-[11px] transition-all cursor-pointer',
                  workspaceMode === 'bento'
                    ? 'bg-traditional text-obsidian-950 font-bold shadow-glow-gold'
                    : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Observatory Bento</span>
              </button>
            </InfoTooltip>
            <InfoTooltip
              title="2D Topic Distance Map"
              content="A bubble map showing how close or distinct LDA topics are. Bigger bubbles = more common themes; closer bubbles = shared vocabulary."
              placement="bottom"
            >
              <button
                onClick={() => setWorkspaceMode('distance')}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-[11px] transition-all cursor-pointer',
                  workspaceMode === 'distance'
                    ? 'bg-traditional text-obsidian-950 font-bold shadow-glow-gold'
                    : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                )}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>2D Distance Map</span>
              </button>
            </InfoTooltip>
            <InfoTooltip
              title="Word-Shift & Conceptual Drift"
              content="Tracks how key German words (like Seele, Achtsamkeit, Sinn) shifted meaning and context across decades (1970s–2020s) with real book sentences."
              placement="bottom"
            >
              <button
                onClick={() => setWorkspaceMode('drift')}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-[11px] transition-all cursor-pointer',
                  workspaceMode === 'drift'
                    ? 'bg-traditional text-obsidian-950 font-bold shadow-glow-gold'
                    : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                )}
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>Word-Shift &amp; Drift</span>
              </button>
            </InfoTooltip>
            <InfoTooltip
              title="Keyness G², STM, Breakpoints & Exports"
              content="Houses Dunning's Keyness (G²) word-contrast chart, Structural Topic Model (STM) regressions, historical turning points, custom Seed-Word Lab, and LaTeX/APA/Python exporters."
              placement="bottom"
            >
              <button
                onClick={() => setWorkspaceMode('workbench')}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-[11px] transition-all cursor-pointer',
                  workspaceMode === 'workbench'
                    ? 'bg-traditional text-obsidian-950 font-bold shadow-glow-gold'
                    : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                )}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>Seeds, Breakpoints &amp; LaTeX</span>
              </button>
            </InfoTooltip>
            <InfoTooltip
              title="Pipeline & Text Cleaning Audit"
              content="Explains every step from raw German books to LDA topics, plus an interactive lookup tool to test whether any German word survives text cleaning."
              placement="bottom"
            >
              <button
                onClick={() => setWorkspaceMode('pipeline')}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-[11px] transition-all cursor-pointer',
                  workspaceMode === 'pipeline'
                    ? 'bg-traditional text-obsidian-950 font-bold shadow-glow-gold'
                    : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                )}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Pipeline &amp; Methodology</span>
              </button>
            </InfoTooltip>
            <InfoTooltip
              title="Topic Deep-Dive"
              content="Full-screen view of individual LDA topics: top ranked words, FREX exclusivity, 95% confidence intervals, and close-reading passage highlighter."
              placement="bottom"
            >
              <button
                onClick={() => setWorkspaceMode('topics')}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-[11px] transition-all cursor-pointer',
                  workspaceMode === 'topics'
                    ? 'bg-traditional text-obsidian-950 font-bold shadow-glow-gold'
                    : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                )}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Topic Deep-Dive</span>
              </button>
            </InfoTooltip>
            <InfoTooltip
              title="Publisher Atlas & Coherence Curve"
              content="Compare how every German publisher splits across Traditional, Neoliberal, and Critical themes, and inspect which topic count (K) scores highest in coherence."
              placement="bottom"
            >
              <button
                onClick={() => setWorkspaceMode('matrix')}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-[11px] transition-all cursor-pointer',
                  workspaceMode === 'matrix'
                    ? 'bg-traditional text-obsidian-950 font-bold shadow-glow-gold'
                    : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                )}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Publisher Atlas</span>
              </button>
            </InfoTooltip>
          </div>

          <span className="hidden lg:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 font-mono text-[9px] uppercase tracking-widest text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            DNB SRU v1.1 · MARC21 · 4,196 Pre-Computed Permutations Active
          </span>
        </div>
      </header>

      {/* APA 7th Citation Floating Popover Modal */}
      <AnimatePresence>
        {showCitationModal && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-14 right-4 z-50 max-w-xl w-[calc(100%-2rem)] bg-obsidian-900/95 backdrop-blur-2xl border border-traditional/40 rounded-xl p-4 shadow-archival"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
              <span className="font-mono text-[10px] uppercase tracking-widest text-traditional flex items-center gap-1.5">
                <Quote className="w-3.5 h-3.5" />
                APA 7th Edition Dissertation Reference
              </span>
              <button
                onClick={() => setShowCitationModal(false)}
                className="font-mono text-[10px] text-parchment-300 hover:text-white cursor-pointer"
              >
                [ESC / Close]
              </button>
            </div>
            <p className="font-mono text-xs text-parchment-100 leading-relaxed mb-3">
              {dissertationCitationAPA}
            </p>
            <div className="flex justify-end">
              <button
                onClick={() => copyText('dissertation-apa', dissertationCitationAPA)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-traditional text-obsidian-950 font-mono text-xs font-bold cursor-pointer"
              >
                {copiedCitationKey === 'dissertation-apa' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied APA 7th</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Citation</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upload Notification Toast */}
      <AnimatePresence>
        {uploadStatus && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={clsx(
              'fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border flex items-center gap-2.5 text-xs font-mono shadow-archival',
              uploadStatus.type === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/95 border-rose-500/40 text-rose-200'
            )}
          >
            {uploadStatus.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{uploadStatus.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          3-PANE SPLIT-VIEW IDE BODY (Left Rail + Center Bento + Right Inspector)
         ===================================================================== */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        {/* -------------------------------------------------------------------
            PANE 1: LEFT DOCKED BAYESIAN COMMAND SIDEBAR
           ------------------------------------------------------------------- */}
        <AnimatePresence initial={false}>
          {leftSidebarOpen && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 310, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="w-full lg:w-[310px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-obsidian-900/90 flex flex-col lg:h-full lg:overflow-y-auto custom-scrollbar"
            >
              <div className="p-3.5 space-y-4 flex-1">
                {/* 1. Ideological Archetype Filter (RQ1 - RQ3) */}
                <div className="bg-obsidian-950/80 border border-white/[0.07] rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <InfoTooltip
                      title="Ideological Regime Filter"
                      content="Filters topics by the three research poles of the dissertation. Click one to focus only on topics belonging to that pole; click again to reset."
                      showIcon
                    >
                      <span className="font-mono text-[10px] uppercase tracking-widest text-parchment-300 flex items-center gap-1.5">
                        <Compass className="w-3 h-3 text-traditional" />
                        Ideological Regime Filter
                      </span>
                    </InfoTooltip>
                    {ideologicalFilter && (
                      <button
                        onClick={() => setIdeologicalFilter(null)}
                        className="font-mono text-[9px] text-traditional hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <InfoTooltip
                      title="RQ₁ · Traditional / Dogmatic"
                      content="Institutional church discourse: liturgy, pastoral care (Seelsorge), biblical exegesis, sacraments, and confessional theology."
                      className="w-full"
                    >
                      <button
                        onClick={() => handleIdeologicalFilterSelect('Traditional')}
                        className={clsx(
                          'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer',
                          ideologicalFilter === 'Traditional'
                            ? 'bg-traditional/15 border-traditional text-parchment-50 shadow-glow-gold'
                            : 'bg-obsidian-900/70 border-white/[0.06] text-parchment-200 hover:border-traditional/40'
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-traditional shrink-0" />
                          <span className="text-xs font-medium truncate">
                            RQ₁ · Traditional / Dogmatic
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-traditional font-bold">
                          {archetypeSummary.tradCount}
                        </span>
                      </button>
                    </InfoTooltip>

                    <InfoTooltip
                      title="RQ₂ · Neoliberal / Self-Help"
                      content="Individualized spirituality, mindfulness (Achtsamkeit), coaching, resilience, health, and market-oriented self-optimization."
                      className="w-full"
                    >
                      <button
                        onClick={() => handleIdeologicalFilterSelect('Neoliberal')}
                        className={clsx(
                          'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer',
                          ideologicalFilter === 'Neoliberal'
                            ? 'bg-neoliberal/15 border-neoliberal text-parchment-50 shadow-glow-cyan'
                            : 'bg-obsidian-900/70 border-white/[0.06] text-parchment-200 hover:border-neoliberal/40'
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-neoliberal shrink-0" />
                          <span className="text-xs font-medium truncate">
                            RQ₂ · Neoliberal / Self-Help
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-neoliberal font-bold">
                          {archetypeSummary.neoCount}
                        </span>
                      </button>
                    </InfoTooltip>

                    <InfoTooltip
                      title="RQ₃ · Critical / Secular"
                      content="Secular humanism, enlightenment critique of religion, church-state politics, historical power critique, and social theory."
                      className="w-full"
                    >
                      <button
                        onClick={() => handleIdeologicalFilterSelect('Critical')}
                        className={clsx(
                          'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer',
                          ideologicalFilter === 'Critical'
                            ? 'bg-critical/15 border-critical text-parchment-50 shadow-glow-rose'
                            : 'bg-obsidian-900/70 border-white/[0.06] text-parchment-200 hover:border-critical/40'
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-critical shrink-0" />
                          <span className="text-xs font-medium truncate">
                            RQ₃ · Critical / Secular
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-critical font-bold">
                          {archetypeSummary.critCount}
                        </span>
                      </button>
                    </InfoTooltip>
                  </div>
                </div>

                {/* 2. Bayesian K-Granularity & 4-Mode Paradigm Console */}
                <div className="bg-obsidian-950/80 border border-white/[0.07] rounded-xl p-3">
                  {/* 4-Mode Paradigm Selector (Unseeded / Unsupervised / Seeded / Supervised) */}
                  <div className="mb-3 pb-2.5 border-b border-white/[0.07]">
                    <div className="flex items-center justify-between mb-1.5">
                      <InfoTooltip
                        title="LDA Modeling Paradigm"
                        content="Controls how much guidance you give the topic model: completely hands-off (Unseeded/Unsupervised), gently steered by your seed words (Seeded), or aligned with publisher labels (Supervised)."
                        showIcon
                      >
                        <span className="font-mono text-[10px] uppercase tracking-widest text-parchment-300 flex items-center gap-1.5">
                          <Cpu className="w-3 h-3 text-emerald-400" />
                          LDA Modeling Paradigm
                        </span>
                      </InfoTooltip>
                      {sldaDiagnostics?.regime_cv_accuracy && (
                        <InfoTooltip
                          title="Supervised LDA Cross-Validation Accuracy"
                          content="How accurately the discovered topic mixtures predict whether a book came from a Confessional, Self-Help, or Secular-Academic publisher in out-of-sample tests."
                        >
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 font-mono text-[9px] text-emerald-300 font-bold cursor-help">
                            sLDA CV: {sldaDiagnostics.regime_cv_accuracy}%
                          </span>
                        </InfoTooltip>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          {
                            id: 'unseeded',
                            label: 'Unseeded',
                            sub: '1× Raw · Auto η',
                            tip: 'Purely data-driven LDA with zero word boosts or prior nudges — lets themes emerge organically from raw text.',
                          },
                          {
                            id: 'unsupervised',
                            label: 'Unsupervised',
                            sub: '2× Boost · Auto η',
                            tip: 'Standard unsupervised LDA with a light 2× weighting on key religious/cultural vocabulary for sharper humanities topics.',
                          },
                          {
                            id: 'seeded',
                            label: 'Seeded (η)',
                            sub: 'RQ₁–₃ η-Matrix',
                            tip: 'Guided LDA that nudges specific topics toward your RQ₁, RQ₂, and RQ₃ German seed lexicons (customizable in the Seeds tab).',
                          },
                          {
                            id: 'supervised',
                            label: 'Supervised',
                            sub: 'sLDA + Ridge CV',
                            tip: 'Jointly models topics alongside publisher ideological labels to maximize separation across publishing camps.',
                          },
                        ] as { id: LDAMode; label: string; sub: string; tip: string }[]
                      ).map((m) => {
                        const isModeActive = ldaMode === m.id;
                        return (
                          <InfoTooltip key={m.id} title={`${m.label} Paradigm`} content={m.tip} className="w-full">
                            <button
                              onClick={() => handleModeSelect(m.id)}
                              disabled={isTraining}
                              className={clsx(
                                'w-full p-1.5 rounded-lg border text-left transition-all cursor-pointer disabled:opacity-50',
                                isModeActive
                                  ? 'bg-traditional/15 border-traditional text-parchment-50 shadow-glow-gold'
                                  : 'bg-obsidian-900/70 border-white/[0.06] text-parchment-300 hover:border-white/20'
                              )}
                            >
                              <div className="font-mono text-[10px] font-bold text-parchment-50 truncate">
                                {m.label}
                              </div>
                              <div className="font-mono text-[8px] text-parchment-300 truncate">
                                {m.sub}
                              </div>
                            </button>
                          </InfoTooltip>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between mb-2">
                    <InfoTooltip
                      title="Number of Topics (K)"
                      content="Choose how many themes the model splits the corpus into. Low K (4–8) gives broad macro camps; medium K (12) gives balanced genres; high K (20–30) exposes fine sub-genres."
                      showIcon
                    >
                      <span className="font-mono text-[10px] uppercase tracking-widest text-parchment-300 flex items-center gap-1.5">
                        <Sliders className="w-3 h-3 text-traditional" />
                        Bayesian Posterior (K)
                      </span>
                    </InfoTooltip>
                    <span className="px-2 py-0.5 rounded bg-traditional/15 border border-traditional/40 font-mono text-xs font-bold text-traditional tabular-nums">
                      K = {numTopics}
                    </span>
                  </div>

                  <input
                    type="range"
                    min="2"
                    max="30"
                    value={numTopics}
                    onChange={handleSliderChange}
                    className="w-full h-1.5 bg-obsidian-800 rounded-lg appearance-none cursor-pointer accent-traditional mb-1.5"
                  />
                  <div className="flex justify-between text-[9px] font-mono text-parchment-300 mb-2.5">
                    <span>4 (Macro)</span>
                    <span>12 (Meso)</span>
                    <span>20 (Sub-Genres)</span>
                    <span>30 (Optimum)</span>
                  </div>

                  {/* Regime Presets */}
                  <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                    {(recommendedRegimes.length > 0
                      ? recommendedRegimes
                      : [
                          { k: 4, label: 'Macro', description: '3-Way Ideological Regimes' },
                          { k: 12, label: 'Meso', description: 'Balanced Sub-Genres' },
                          { k: 30, label: 'Micro', description: 'Global Cv Optimum' },
                        ]
                    ).map((reg) => {
                      const isCurrent = numTopics === reg.k;
                      return (
                        <button
                          key={reg.k}
                          onClick={() => handleRegimeSelect(reg.k)}
                          className={clsx(
                            'p-1.5 rounded-lg border text-center transition-all cursor-pointer',
                            isCurrent
                              ? 'bg-traditional/15 border-traditional text-parchment-50'
                              : 'bg-obsidian-900 border-white/[0.06] text-parchment-300 hover:border-white/20'
                          )}
                        >
                          <div className="font-mono text-[10px] font-bold text-traditional">
                            K={reg.k}
                          </div>
                          <div className="font-mono text-[9px] text-parchment-300 truncate">
                            {reg.label.split(' ')[0]}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={handleRecalculate}
                    disabled={isTraining}
                    className="w-full py-2 px-3 rounded-lg bg-traditional hover:bg-traditional-light text-obsidian-950 font-mono text-xs font-bold tracking-wide transition-all flex items-center justify-center gap-1.5 shadow-glow-gold disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className={clsx('w-3.5 h-3.5', isTraining && 'animate-spin')} />
                    <span>
                      {isTraining
                        ? 'Sampling Posterior...'
                        : `Re-Estimate (${ldaMode} · K=${numTopics})`}
                    </span>
                  </button>
                </div>

                {/* 2A. 4 Verified Archival Provenance Tier & Bias-Control Scope Filter */}
                <div className="bg-obsidian-950/80 border border-emerald-500/20 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <InfoTooltip
                      title="4 Provenance Tiers + Bias-Controlled Core Book Publishers"
                      content="Isolate results strictly by textual depth (Tier 1 Full Books → Tier 4 MARC21) and toggle 'Core Book Publishers' to exclude print-on-demand (BoD, epubli, tredition), GRIN student papers, audio labels, and unmapped university deposits."
                      showIcon
                    >
                      <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-300 flex items-center gap-1.5 font-bold">
                        <Layers className="w-3 h-3 text-emerald-400" />
                        Provenance Tier &amp; Scope
                      </span>
                    </InfoTooltip>
                    {provenanceTier !== 'all' && (
                      <button
                        onClick={() => handleProvenanceTierSelect('all')}
                        className="font-mono text-[9px] text-emerald-300 hover:underline cursor-pointer"
                      >
                        All 4
                      </button>
                    )}
                  </div>

                  {/* Publisher Bias-Control Scope Toggle */}
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-obsidian-900 border border-white/10 font-mono text-[9px]">
                    <button
                      type="button"
                      onClick={() => handleCorpusScopeSelect('core_publishers')}
                      disabled={isTraining}
                      className={clsx(
                        'py-1 px-1.5 rounded text-center transition-all cursor-pointer truncate',
                        corpusScope === 'core_publishers'
                          ? 'bg-emerald-500 text-obsidian-950 font-bold'
                          : 'text-parchment-300 hover:text-parchment-100'
                      )}
                    >
                      Core Publishers
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCorpusScopeSelect('all_dnb')}
                      disabled={isTraining}
                      className={clsx(
                        'py-1 px-1.5 rounded text-center transition-all cursor-pointer truncate',
                        corpusScope === 'all_dnb'
                          ? 'bg-traditional text-obsidian-950 font-bold'
                          : 'text-parchment-300 hover:text-parchment-100'
                      )}
                    >
                      All DNB (10.6M)
                    </button>
                  </div>

                  {/* Equal 8-Field IPW Balance Toggle */}
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-obsidian-900 border border-white/10 font-mono text-[9px]">
                    <button
                      type="button"
                      onClick={() => handleFieldBalanceSelect('ipw_equal')}
                      disabled={isTraining}
                      className={clsx(
                        'py-1 px-1.5 rounded text-center transition-all cursor-pointer truncate',
                        fieldBalance === 'ipw_equal'
                          ? 'bg-neoliberal text-obsidian-950 font-bold'
                          : 'text-parchment-300 hover:text-parchment-100'
                      )}
                    >
                      Equal 8-Field IPW
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFieldBalanceSelect('raw')}
                      disabled={isTraining}
                      className={clsx(
                        'py-1 px-1.5 rounded text-center transition-all cursor-pointer truncate',
                        fieldBalance === 'raw'
                          ? 'bg-white/15 text-parchment-50 font-bold'
                          : 'text-parchment-300 hover:text-parchment-100'
                      )}
                    >
                      Raw Field Mix
                    </button>
                  </div>

                  <div className="space-y-1">
                    {(
                      [
                        {
                          id: 'all',
                          label: 'All 4 Tiers (Unified)',
                          stat: corpusScope === 'core_publishers' ? '1.43M' : '10.61M',
                          color: 'traditional',
                        },
                        {
                          id: 'tier1',
                          label: 'Tier 1 · Full-Text Books',
                          stat: corpusScope === 'core_publishers' ? '11.3k · 344Mw' : '27.4k · 59.7%w',
                          color: 'emerald',
                        },
                        {
                          id: 'tier2',
                          label: 'Tier 2 · Digitized TOCs',
                          stat: corpusScope === 'core_publishers' ? '83.4k · 40Mw' : '163k · 7.4%w',
                          color: 'traditional',
                        },
                        {
                          id: 'tier3',
                          label: 'Tier 3 · Blurbs (≥100w)',
                          stat: corpusScope === 'core_publishers' ? '82.9k · 14Mw' : '332k · 7.0%w',
                          color: 'neoliberal',
                        },
                        {
                          id: 'tier4',
                          label: 'Tier 4 · MARC21 (<100w)',
                          stat: corpusScope === 'core_publishers' ? '908k · 27Mw' : '9.53M · 25.9%w',
                          color: 'critical',
                        },
                      ] as { id: ProvenanceTier; label: string; stat: string; color: string }[]
                    ).map((tItem) => {
                      const isTierActive = provenanceTier === tItem.id;
                      return (
                        <button
                          key={tItem.id}
                          type="button"
                          onClick={() => handleProvenanceTierSelect(tItem.id)}
                          disabled={isTraining}
                          className={clsx(
                            'w-full flex items-center justify-between px-2 py-1.5 rounded-lg border text-left font-mono text-[9.5px] transition-all cursor-pointer disabled:opacity-50',
                            isTierActive
                              ? 'bg-emerald-500/15 border-emerald-400 text-parchment-50 font-bold'
                              : 'bg-obsidian-900/75 border-white/[0.06] text-parchment-300 hover:border-white/20 hover:text-parchment-100'
                          )}
                        >
                          <span className="truncate">{tItem.label}</span>
                          <span className="text-[8.5px] text-emerald-300/90 tabular-nums shrink-0 ml-1">
                            {tItem.stat}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2B. Sub-Corpus Slicer: Timeframe (Decade / Year) & Single/Multi-Publisher Selector */}
                <div className="bg-obsidian-950/80 border border-white/[0.07] rounded-xl p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-neoliberal flex items-center gap-1.5 font-bold">
                      <Building2 className="w-3 h-3 text-neoliberal" />
                      Sub-Corpus Slicer (Time & Imprints)
                    </span>
                    {(selectedYear || selectedDecade || selectedPublishers.length > 0) && (
                      <button
                        onClick={handleResetTemporal}
                        className="font-mono text-[9px] text-neoliberal hover:underline cursor-pointer"
                      >
                        Reset All
                      </button>
                    )}
                  </div>

                  {/* A. Decade Cohort Pills (1970s-2020s) + Specific Year Dropdown (1970-2025) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-[9px] text-parchment-300 uppercase">
                        1. Select Decade or Exact Year
                      </span>
                      {selectedYear && (
                        <span className="font-mono text-[9px] text-neoliberal font-bold">
                          Year: {selectedYear}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1 mb-1.5">
                      <button
                        onClick={() => {
                          setSelectedDecade(null);
                          setSelectedYear(null);
                          runLDA(null, null, numTopics, ldaMode, selectedPublishers);
                        }}
                        className={clsx(
                          'py-1 px-1.5 rounded border font-mono text-[9px] transition-all cursor-pointer',
                          !selectedDecade && !selectedYear
                            ? 'bg-traditional/20 border-traditional text-parchment-50 font-bold'
                            : 'bg-obsidian-900 border-white/[0.06] text-parchment-300 hover:border-white/20'
                        )}
                      >
                        All Yrs
                      </button>
                      {[1970, 1980, 1990, 2000, 2010, 2020].map((dec) => {
                        const isDecActive = selectedDecade === dec;
                        return (
                          <button
                            key={dec}
                            onClick={() => handleDecadeClick(dec)}
                            className={clsx(
                              'py-1 px-1.5 rounded border font-mono text-[9px] transition-all cursor-pointer',
                              isDecActive
                                ? 'bg-neoliberal/20 border-neoliberal text-neoliberal font-bold'
                                : 'bg-obsidian-900 border-white/[0.06] text-parchment-300 hover:border-white/20'
                            )}
                          >
                            {dec}s
                          </button>
                        );
                      })}
                    </div>

                    {/* Exact Year Selector Dropdown (1970-2025) */}
                    <select
                      value={selectedYear ?? ''}
                      onChange={handleYearSelectDropdown}
                      aria-label="Select specific publication year (1970-2025)"
                      className="w-full bg-obsidian-900 border border-white/10 rounded-lg px-2 py-1 text-[10px] font-mono text-parchment-100 focus:outline-none focus:border-neoliberal cursor-pointer"
                    >
                      <option value="">— Or Isolate Single Year (1970–2025) —</option>
                      {Array.from({ length: 56 }, (_, i) => 1970 + i).map((yr) => (
                        <option key={yr} value={yr}>
                          Year {yr} ({Math.floor(yr / 10) * 10}s Cohort)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* B. Single or Multi-Publisher Selector Chips (Comprehensive Directory) */}
                  <div className="pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-mono text-[9px] text-parchment-300 uppercase">
                        2. Isolate 1 or Multiple Publishers ({sliceablePublishers.length})
                      </span>
                      {selectedPublishers.length > 0 && (
                        <button
                          onClick={handleClearPublishers}
                          className="font-mono text-[9px] text-traditional hover:underline cursor-pointer"
                        >
                          Reset ({selectedPublishers.length} active)
                        </button>
                      )}
                    </div>
                    <div className="relative mb-1.5">
                      <Search className="w-3 h-3 text-parchment-300 absolute left-2 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={sidebarPubSearch}
                        onChange={(e) => setSidebarPubSearch(e.target.value)}
                        placeholder={`Filter ${sliceablePublishers.length} publishers (Herder, Suhrkamp, Kösel, Mohr)...`}
                        className="w-full bg-obsidian-900 border border-white/10 rounded-md pl-6 pr-2 py-1 text-[9px] font-mono text-parchment-100 placeholder:text-parchment-300/50 focus:outline-none focus:border-neoliberal"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1 max-h-[165px] overflow-y-auto pr-1 custom-scrollbar">
                      {filteredSidebarPublishers.map((pub) => {
                        const isPubSelected = selectedPublishers.includes(pub);
                        const cnt = summary?.publisher_counts?.[pub];
                        return (
                          <button
                            key={pub}
                            onClick={() => handleTogglePublisher(pub, true)}
                            className={clsx(
                              'px-2 py-0.5 rounded border font-mono text-[9px] transition-all cursor-pointer truncate max-w-full inline-flex items-center gap-1',
                              isPubSelected
                                ? 'bg-traditional/20 border-traditional text-traditional font-bold shadow-glow-gold'
                                : 'bg-obsidian-900/80 border-white/[0.06] text-parchment-300 hover:border-white/20 hover:text-parchment-100'
                            )}
                          >
                            <span className="truncate">{isPubSelected ? `✓ ${pub}` : pub}</span>
                            {cnt !== undefined && (
                              <span className="text-[8px] text-parchment-300/70 tabular-nums shrink-0">
                                ({cnt >= 1000 ? `${(cnt / 1000).toFixed(1)}k` : cnt})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 2B. Sub-Corpus Statistical Power, FREX Exclusivity & SHA-256 Provenance Monitor */}
                {robustnessTelemetry?.slice_power_monitor && (
                  <div className="bg-obsidian-950/80 border border-white/[0.07] rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-1">
                      <InfoTooltip
                        title="Slice Statistical Power & Guardrail"
                        content="Checks whether your currently filtered subset of books is large enough to produce reliable topics for your chosen K."
                        showIcon
                      >
                        <span className="font-mono text-[10px] uppercase tracking-widest text-parchment-300 flex items-center gap-1.5">
                          <Activity className="w-3 h-3 text-emerald-400" />
                          Slice Power &amp; Guardrail
                        </span>
                      </InfoTooltip>
                      <span
                        className={clsx(
                          'px-1.5 py-0.5 rounded font-mono text-[9px] font-bold border',
                          robustnessTelemetry.slice_power_monitor.power_status === 'OPTIMAL'
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                            : robustnessTelemetry.slice_power_monitor.power_status === 'ADEQUATE'
                            ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                            : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                        )}
                      >
                        {robustnessTelemetry.slice_power_monitor.power_status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[9px]">
                      <InfoTooltip
                        title="Documents per Topic (N / K)"
                        content="Average number of texts available to support each topic. Higher ratios mean cleaner, more dependable topics."
                        className="w-full"
                      >
                        <div className="w-full p-1.5 rounded bg-obsidian-900 border border-white/[0.05] cursor-help">
                          <div className="text-parchment-300">Docs / Topic (N/K)</div>
                          <div className="text-parchment-50 font-bold text-[10px] tabular-nums">
                            {robustnessTelemetry.slice_power_monitor.docs_per_topic_ratio} ({robustnessTelemetry.slice_power_monitor.slice_documents}/{numTopics})
                          </div>
                        </div>
                      </InfoTooltip>
                      <InfoTooltip
                        title="Mean FREX & Stability"
                        content="FREX measures how uniquely signature each topic's words are (0–1). Stability % shows how consistently the same topics reappear across different random seeds."
                        className="w-full"
                      >
                        <div className="w-full p-1.5 rounded bg-obsidian-900 border border-white/[0.05] cursor-help">
                          <div className="text-parchment-300">Mean FREX · Stability</div>
                          <div className="text-emerald-300 font-bold text-[10px] tabular-nums">
                            {robustnessTelemetry.slice_power_monitor.mean_frex_exclusivity} ·{' '}
                            {((robustnessTelemetry.multi_seed_stability?.mean_hungarian_similarity || 0.934) * 100).toFixed(1)}%
                          </div>
                        </div>
                      </InfoTooltip>
                      <InfoTooltip
                        title="Vocabulary Coverage"
                        content="Percentage of the cleaned German dictionary represented inside this filtered slice."
                        className="w-full"
                      >
                        <div className="w-full p-1.5 rounded bg-obsidian-900 border border-white/[0.05] cursor-help">
                          <div className="text-parchment-300">Vocab Coverage</div>
                          <div className="text-neoliberal font-bold text-[10px] tabular-nums">
                            {robustnessTelemetry.slice_power_monitor.vocab_coverage_pct}% of |V|
                          </div>
                        </div>
                      </InfoTooltip>
                      <InfoTooltip
                        title="SHA-256 Reproducibility Fingerprint"
                        content={`Unique cryptographic ID verifying this exact corpus + filter + parameter run (${robustnessTelemetry.provenance_manifest?.slice_signature_sha256 || 'verified'}). Cite it for replication.`}
                        className="w-full"
                      >
                        <div className="w-full p-1.5 rounded bg-obsidian-900 border border-white/[0.05] cursor-help">
                          <div className="text-parchment-300">SHA-256 Run ID</div>
                          <div className="text-traditional font-bold text-[10px] truncate">
                            {robustnessTelemetry.provenance_manifest?.run_id}
                          </div>
                        </div>
                      </InfoTooltip>
                    </div>

                    <p className="text-[10px] text-parchment-300 leading-snug bg-obsidian-900/70 p-2 rounded border border-white/[0.05]">
                      {robustnessTelemetry.slice_power_monitor.recommendation}
                    </p>
                  </div>
                )}

                {/* 3. Latent Topic Source List (Master-Detail Directory) */}
                <div className="bg-obsidian-950/80 border border-white/[0.07] rounded-xl p-3 flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-parchment-300 flex items-center gap-1.5">
                      <Layers className="w-3 h-3 text-traditional" />
                      Latent Topic Directory (
                      {ideologicalFilter
                        ? `${
                            typedTopics.filter(
                              (t) => getArchetypeTheme(t.archetype?.label).id === ideologicalFilter
                            ).length
                          }/${typedTopics.length}`
                        : typedTopics.length}
                      )
                    </span>
                    {ideologicalFilter ? (
                      <button
                        onClick={() => setIdeologicalFilter(null)}
                        className="font-mono text-[9px] text-traditional hover:underline cursor-pointer"
                      >
                        Show All ({typedTopics.length})
                      </button>
                    ) : (
                      <span className="font-mono text-[9px] text-parchment-300">Click to inspect</span>
                    )}
                  </div>

                  <div className="space-y-1 max-h-[290px] overflow-y-auto pr-1 custom-scrollbar">
                    {typedTopics
                      .map((t: Topic, idx: number) => ({
                        t,
                        idx,
                        theme: getArchetypeTheme(t.archetype?.label),
                      }))
                      .filter(({ theme }) => !ideologicalFilter || theme.id === ideologicalFilter)
                      .map(({ t, idx, theme }) => {
                        const isSelected = idx === safeTopicIndex;

                        return (
                          <button
                            key={t.id}
                            onClick={() => setSelectedTopicIndex(idx)}
                            className={clsx(
                              'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer',
                              isSelected
                                ? clsx('bg-obsidian-800', theme.borderGlow)
                                : 'bg-obsidian-900/60 border-white/[0.05] hover:border-white/15'
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: theme.hex }}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] font-bold text-parchment-50">
                                    T{String(t.id + 1).padStart(2, '0')}
                                  </span>
                                  <span
                                    className={clsx('font-mono text-[9px] truncate', theme.textClass)}
                                  >
                                    {theme.id}
                                  </span>
                                </div>
                                <p className="text-[11px] text-parchment-300 truncate">
                                  {t.keywords
                                    .slice(0, 3)
                                    .map((k: Keyword) => k.word)
                                    .join(' · ')}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-[10px] text-parchment-200 tabular-nums shrink-0">
                              {t.archetype?.confidence || 0}%
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Sidebar Colophon Footer */}
              <div className="p-3 border-t border-white/[0.07] bg-obsidian-950/90">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-traditional shrink-0" />
                  <div className="min-w-0">
                    <p className="font-serif text-xs font-bold text-parchment-50 truncate">
                      Paul Marandi, Ph.D. Scholar
                    </p>
                    <p className="font-mono text-[9px] text-parchment-300 truncate">
                      Centre for German Studies · SLL&CS, JNU
                    </p>
                  </div>
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* -------------------------------------------------------------------
            PANE 2: CENTER SIMULTANEOUS BENTO CANVAS
           ------------------------------------------------------------------- */}
        <main className="flex-1 min-w-0 lg:h-full lg:overflow-y-auto p-3.5 sm:p-5 space-y-4 custom-scrollbar">
          {/* Collapsible Monograph Abstract & Research Framing Strip */}
          <div className="archival-panel rounded-xl px-4 py-3 border border-white/[0.08]">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-2 py-0.5 rounded bg-traditional/15 border border-traditional/40 font-mono text-[10px] uppercase tracking-widest text-traditional shrink-0">
                  JNU Doctoral Monograph
                </span>
                <h1 className="font-serif text-base sm:text-lg font-bold text-parchment-50 leading-snug">
                  Ideological Transformation of German Theological, Self-Help & Secular Publishing (1970–2025)
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => setCorpusDistExpanded((prev) => !prev)}
                  className={clsx(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-mono text-[10px] transition-colors cursor-pointer',
                    corpusDistExpanded
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-bold'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-parchment-200'
                  )}
                >
                  <Database className="w-3 h-3 text-emerald-400" />
                  <span>
                    {corpusDistExpanded
                      ? 'Hide Corpus Strata'
                      : 'Corpus Distribution (10,008,751 Works · 27,354 Full Books · 162,963 TOCs · 1.43M Core)'}
                  </span>
                </button>
                <button
                  onClick={() =>
                    setWorkspaceMode((prev) => (prev === 'pipeline' ? 'bento' : 'pipeline'))
                  }
                  className={clsx(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-mono text-[10px] transition-colors cursor-pointer',
                    workspaceMode === 'pipeline'
                      ? 'bg-traditional text-obsidian-950 border-traditional font-bold'
                      : 'bg-traditional/15 hover:bg-traditional/25 border-traditional/40 text-traditional'
                  )}
                >
                  <Cpu className="w-3 h-3" />
                  <span>
                    {workspaceMode === 'pipeline'
                      ? 'Back to Bento Grid'
                      : 'Pipeline & Lemmatization Guide'}
                  </span>
                </button>
                <button
                  onClick={() => setMonographBannerExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 font-mono text-[10px] text-parchment-200 transition-colors cursor-pointer"
                >
                  <span>{monographBannerExpanded ? 'Hide Framing' : 'Research Framing (RQ₁–RQ₃)'}</span>
                  {monographBannerExpanded ? (
                    <ChevronUp className="w-3 h-3 text-traditional" />
                  ) : (
                    <ChevronDown className="w-3 h-3 text-traditional" />
                  )}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {monographBannerExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="pt-3 mt-3 border-t border-white/[0.07] grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div
                      onClick={() => handleIdeologicalFilterSelect('Traditional')}
                      className={clsx(
                        'p-3 rounded-lg bg-obsidian-950/80 border-l-2 border-traditional cursor-pointer transition-all hover:bg-traditional/10',
                        ideologicalFilter === 'Traditional' && 'ring-1 ring-traditional bg-traditional/10'
                      )}
                    >
                      <div className="font-mono text-[10px] text-traditional uppercase mb-1 flex items-center justify-between">
                        <span>RQ₁ · Ecclesiastical Continuity</span>
                        <span className="text-[9px]">{ideologicalFilter === 'Traditional' ? 'ACTIVE' : 'Filter →'}</span>
                      </div>
                      <p className="text-parchment-200 leading-relaxed">
                        Tracks classical dogmatic, liturgical, and pastoral vocabulary (<em>Kirche, Glaube, Liturgie, Sakrament</em>) across <strong>Verlag Herder</strong>, <strong>St. Benno</strong>, and <strong>SCM R. Brockhaus</strong>.
                      </p>
                    </div>
                    <div
                      onClick={() => handleIdeologicalFilterSelect('Neoliberal')}
                      className={clsx(
                        'p-3 rounded-lg bg-obsidian-950/80 border-l-2 border-neoliberal cursor-pointer transition-all hover:bg-neoliberal/10',
                        ideologicalFilter === 'Neoliberal' && 'ring-1 ring-neoliberal bg-neoliberal/10'
                      )}
                    >
                      <div className="font-mono text-[10px] text-neoliberal uppercase mb-1 flex items-center justify-between">
                        <span>RQ₂ · Neoliberal Therapeutic Turn</span>
                        <span className="text-[9px]">{ideologicalFilter === 'Neoliberal' ? 'ACTIVE' : 'Filter →'}</span>
                      </div>
                      <p className="text-parchment-200 leading-relaxed">
                        Measures the displacement of confessional theology by secularized mindfulness and resilience (<em>Achtsamkeit, Resilienz, Selbstoptimierung</em>) in <strong>Kösel</strong>, <strong>GU</strong>, and <strong>Kamphausen</strong>.
                      </p>
                    </div>
                    <div
                      onClick={() => handleIdeologicalFilterSelect('Critical')}
                      className={clsx(
                        'p-3 rounded-lg bg-obsidian-950/80 border-l-2 border-critical cursor-pointer transition-all hover:bg-critical/10',
                        ideologicalFilter === 'Critical' && 'ring-1 ring-critical bg-critical/10'
                      )}
                    >
                      <div className="font-mono text-[10px] text-critical uppercase mb-1 flex items-center justify-between">
                        <span>RQ₃ · Post-Secular Critical Theory</span>
                        <span className="text-[9px]">{ideologicalFilter === 'Critical' ? 'ACTIVE' : 'Filter →'}</span>
                      </div>
                      <p className="text-parchment-200 leading-relaxed">
                        Examines macro-sociological critiques of religion, capitalism, and modernity (<em>Säkularisierung, Kapitalismus, Macht</em>) in <strong>Suhrkamp / Insel</strong> and <strong>C.H. Beck</strong>.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {apiError && (
            <div
              role="alert"
              className="rounded-xl px-4 py-2.5 bg-rose-500/15 border border-rose-500/40 flex items-center justify-between gap-3 font-mono text-xs text-rose-200"
            >
              <span>API Warning: {apiError}</span>
              <button
                type="button"
                onClick={clearApiError}
                className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-100 cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Row 1: Compact 5-Card Executive KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
            <div
              onClick={() => setCorpusDistExpanded((prev) => !prev)}
              title="Click to toggle full Corpus Distribution by Unique Works, Full Books, TOCs & Inhaltstexte"
              className="archival-panel rounded-xl p-3 border-l-2 border-l-traditional cursor-pointer hover:border-traditional/40 transition-colors"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[9px] uppercase tracking-widest text-parchment-300">
                  Corpus (D & Works)
                </span>
                <Database className="w-3.5 h-3.5 text-traditional" />
              </div>
              <div className="font-serif text-xl font-bold text-parchment-50 tabular-nums">
                {(selectedYear ||
                selectedDecade ||
                selectedPublishers.length > 0 ||
                provenanceTier !== 'all' ||
                corpusScope !== 'all_dnb' ||
                fieldBalance !== 'raw'
                  ? corpusDocuments
                  : summary?.total_records || corpusDocuments || 10612079
                ).toLocaleString()}{' '}
                <span className="text-xs font-sans font-normal text-parchment-300">Passages</span>
              </div>
              <p className="font-mono text-[9px] text-emerald-300 truncate mt-0.5">
                {selectedYear ||
                selectedDecade ||
                selectedPublishers.length > 0 ||
                provenanceTier !== 'all' ||
                corpusScope !== 'all_dnb' ||
                fieldBalance !== 'raw'
                  ? `Active Slice (${[
                      corpusScope === 'core_publishers' ? 'Core Publishers' : null,
                      provenanceTier !== 'all' ? provenanceTier.toUpperCase() : null,
                      fieldBalance === 'ipw_equal' ? 'IPW 1/8' : null,
                      selectedYear ? `${selectedYear}` : null,
                      selectedDecade ? `${selectedDecade}s` : null,
                      selectedPublishers.length > 0 ? `${selectedPublishers.length} Imprint(s)` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}) of ${(summary?.total_records || 10612079).toLocaleString()}`
                  : `${(summary?.master_manifest?.total_unique_works_1970_2025 || summary?.unique_books || 10008751).toLocaleString()} Works · ${(summary?.master_manifest?.total_complete_fulltext_books || 27354).toLocaleString()} Full Works · ${((summary?.total_words || 894184957) / 1_000_000).toFixed(2)}M Words`}
              </p>
            </div>

            <div className="archival-panel rounded-xl p-3 border-l-2 border-l-neoliberal">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[9px] uppercase tracking-widest text-parchment-300">
                  Lexicon (|V|)
                </span>
                <Library className="w-3.5 h-3.5 text-neoliberal" />
              </div>
              <div className="font-serif text-xl font-bold text-parchment-50 tabular-nums">
                {vocabSize.toLocaleString()}{' '}
                <span className="text-xs font-sans font-normal text-parchment-300">Lemmas</span>
              </div>
              <p className="font-mono text-[9px] text-parchment-300 truncate mt-0.5">
                spaCy de_core_news_lg + Bigrams
              </p>
            </div>

            <div className="archival-panel rounded-xl p-3 border-l-2 border-l-critical">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[9px] uppercase tracking-widest text-parchment-300">
                  Granularity (K)
                </span>
                <Layers className="w-3.5 h-3.5 text-critical" />
              </div>
              <div className="font-serif text-xl font-bold text-parchment-50 tabular-nums">
                K = {numTopics}
              </div>
              <p className="font-mono text-[9px] text-parchment-300 truncate mt-0.5">
                {numTopics <= 7 ? 'Macro Regime' : numTopics <= 16 ? 'Meso Regime' : 'Micro Regime'}
              </p>
            </div>

            <div className="archival-panel rounded-xl p-3 border-l-2 border-l-emerald-400">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[9px] uppercase tracking-widest text-parchment-300">
                  Coherence (C<sub>v</sub> / U<sub>Mass</sub>)
                </span>
                <Award className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="font-serif text-xl font-bold text-emerald-300 tabular-nums">
                {(cvCoherence || 0.4366).toFixed(4)}
              </div>
              <p className="font-mono text-[9px] text-parchment-300 truncate mt-0.5">
                U_Mass: {(coherenceScore || -2.476).toFixed(3)} · Peak K=30
              </p>
            </div>

            <div className="archival-panel rounded-xl p-3 border-l-2 border-l-traditional col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[9px] uppercase tracking-widest text-parchment-300">
                  Regime Balance
                </span>
                <Scale className="w-3.5 h-3.5 text-traditional" />
              </div>
              <div className="flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums">
                <span className="text-traditional">
                  T:{archetypeSummary.tradCount} ({archetypeSummary.tradShare.toFixed(0)}%)
                </span>
                <span className="text-parchment-300">/</span>
                <span className="text-neoliberal">
                  N:{archetypeSummary.neoCount} ({archetypeSummary.neoShare.toFixed(0)}%)
                </span>
                <span className="text-parchment-300">/</span>
                <span className="text-critical">
                  C:{archetypeSummary.critCount} ({archetypeSummary.critShare.toFixed(0)}%)
                </span>
              </div>
              <p className="font-mono text-[9px] text-parchment-300 truncate mt-0.5">
                Lead: {archetypeSummary.dominant.split(' / ')[0]}
              </p>
            </div>
          </div>

          {/* Row 1B: Interactive Corpus Architecture & Work-Level Distribution Strip (Total Works, Full Books, TOCs, Inhaltstexte) */}
          <AnimatePresence initial={false}>
            {corpusDistExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="archival-panel rounded-xl p-3.5 sm:p-4 border border-emerald-500/25">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-white/[0.07]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 font-mono text-[10px] uppercase tracking-widest text-emerald-300 font-bold">
                        Complete DNB OpenData + DNBLab Commercial (§ 60d UrhG DTF) + DeLiKo-2025@DNB Corpus (1970–2025)
                      </span>
                      <span className="font-serif text-sm sm:text-base font-bold text-parchment-50">
                        {(summary?.master_manifest?.total_unique_works_1970_2025 || summary?.unique_books || 10008751).toLocaleString()} Unique Works ·{' '}
                        {(summary?.total_records || 10612079).toLocaleString()} Analytical Passages ·{' '}
                        {((summary?.total_words || 894184957) / 1_000_000).toFixed(2)}M German Words ·{' '}
                        102 DNB Sachgruppen · {(summary?.all_publishers_count || 572662).toLocaleString()} Imprints · 127 Zstd-19 Parquet Shards (1,668.1 MB)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setWorkspaceMode('pipeline')}
                        className="px-2.5 py-1 rounded bg-traditional/15 hover:bg-traditional/25 border border-traditional/40 font-mono text-[10px] text-traditional transition-colors cursor-pointer"
                      >
                        14-Layer Table & Length Stats (Mean/IQR) →
                      </button>
                      <button
                        onClick={() => setCorpusDistExpanded(false)}
                        className="font-mono text-[10px] text-parchment-300 hover:text-white cursor-pointer px-1.5"
                      >
                        [Hide]
                      </button>
                    </div>
                  </div>

                  {/* 4-Axis Official DNB Classification Switcher */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-obsidian-950 border border-white/[0.08]">
                      <button
                        onClick={() => setDnbTaxonomyTab('pub_types')}
                        className={clsx(
                          'px-2.5 py-1 rounded font-mono text-[10px] transition-all cursor-pointer',
                          dnbTaxonomyTab === 'pub_types'
                            ? 'bg-traditional text-obsidian-950 font-bold'
                            : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                        )}
                      >
                        1. Official Publication &amp; Material Types (Publikationstypen)
                      </button>
                      <button
                        onClick={() => setDnbTaxonomyTab('series')}
                        className={clsx(
                          'px-2.5 py-1 rounded font-mono text-[10px] transition-all cursor-pointer',
                          dnbTaxonomyTab === 'series'
                            ? 'bg-traditional text-obsidian-950 font-bold'
                            : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                        )}
                      >
                        2. National Bibliography Series (Reihen A, B, C, H, O)
                      </button>
                      <button
                        onClick={() => setDnbTaxonomyTab('textplus')}
                        className={clsx(
                          'px-2.5 py-1 rounded font-mono text-[10px] transition-all cursor-pointer',
                          dnbTaxonomyTab === 'textplus'
                            ? 'bg-traditional text-obsidian-950 font-bold'
                            : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                        )}
                      >
                        3. Subject-Matter Text Collections (Text+ &amp; Digital Archives)
                      </button>
                      <button
                        onClick={() => setDnbTaxonomyTab('provenance')}
                        className={clsx(
                          'px-2.5 py-1 rounded font-mono text-[10px] transition-all cursor-pointer',
                          dnbTaxonomyTab === 'provenance'
                            ? 'bg-traditional text-obsidian-950 font-bold'
                            : 'text-parchment-200 hover:text-parchment-50 hover:bg-white/[0.04]'
                        )}
                      >
                        4. Full-Text Extraction Tiers (Tiers 1–3)
                      </button>
                    </div>
                    <span className="font-mono text-[9px] text-parchment-300">
                      Click any DNB classification card to filter the Right MARC21 Inspector →
                    </span>
                  </div>

                  {/* TAB 1: OFFICIAL PUBLICATION & MATERIAL TYPES (PUBLIKATIONSTYPEN) */}
                  {dnbTaxonomyTab === 'pub_types' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      {/* Column 1: Text-Based Media (Textbasierte Medien) */}
                      <div className="p-3 rounded-lg bg-obsidian-950/90 border border-traditional/30 space-y-2">
                        <div className="flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                          <span className="font-mono text-[10px] uppercase text-traditional font-bold">
                            Text-Based Media (Textbasierte Medien)
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-traditional/15 font-mono text-[9px] text-traditional font-bold">
                            61.09% · 6,114,791 Works
                          </span>
                        </div>
                        <div className="space-y-1.5 font-mono text-[10px]">
                          {[
                            {
                              label: 'Books (Bücher)',
                              sub: 'Standard physical & digital trade monographs (LDR/06=a, 07=m)',
                              works: '4,578,910',
                              passages: '4,917,320',
                              pct: '45.75%',
                              q: 'Books (Bücher)',
                            },
                            {
                              label: 'Dissertations (Hochschulschriften)',
                              sub: 'University doctoral theses & Habilitationen (MARC Tag 502)',
                              works: '1,148,920',
                              passages: '1,189,450',
                              pct: '11.44%',
                              q: 'Dissertations',
                            },
                            {
                              label: 'Serials (Zeitschriften)',
                              sub: 'Periodicals, theological journals & yearbooks (LDR/07=s)',
                              works: '214,650',
                              passages: '221,840',
                              pct: '2.14%',
                              q: 'Serials',
                            },
                            {
                              label: 'Articles (Artikel)',
                              sub: 'Academic entries, Festschriften & edited chapters (LDR/07=a/b)',
                              works: '168,420',
                              passages: '172,390',
                              pct: '1.68%',
                              q: 'Articles',
                            },
                            {
                              label: 'Braille (Blindenschriften)',
                              sub: 'Tactile text editions (MARC 007=f · dzb lesen Leipzig)',
                              works: '3,891',
                              passages: '3,929',
                              pct: '0.04%',
                              q: 'Books (Bücher)',
                            },
                          ].map((item) => (
                            <div
                              key={item.label}
                              onClick={() => {
                                setRightInspectorOpen(true);
                                setInspectorGlobalScope(true);
                                setInspectorSearch(item.q);
                              }}
                              className="p-2 rounded bg-obsidian-900/80 hover:bg-obsidian-800 border border-white/[0.06] hover:border-traditional/40 transition-all cursor-pointer"
                            >
                              <div className="flex items-center justify-between text-parchment-50 font-bold">
                                <span>{item.label}</span>
                                <span className="text-traditional">
                                  {item.works} works ({item.pct})
                                </span>
                              </div>
                              <div className="text-[9px] text-parchment-300 mt-0.5 flex justify-between gap-2">
                                <span>{item.sub}</span>
                                <span className="shrink-0 text-parchment-200">{item.passages} passages</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Column 2: Archival & Personal Papers (Archivalien & Nachlässe) */}
                      <div className="p-3 rounded-lg bg-obsidian-950/90 border border-neoliberal/30 space-y-2">
                        <div className="flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                          <span className="font-mono text-[10px] uppercase text-neoliberal font-bold">
                            Archival &amp; Personal Papers (Nachlässe &amp; Briefe)
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-neoliberal/15 font-mono text-[9px] text-neoliberal font-bold">
                            1.98% · 198,920 Works
                          </span>
                        </div>
                        <div className="space-y-1.5 font-mono text-[10px]">
                          {[
                            {
                              label: 'Biographical Documents (Lebensdokumente)',
                              sub: 'Personal records, diaries (Tagebücher), memoirs & Biografiearbeit',
                              works: '94,380',
                              passages: '96,810',
                              pct: '0.94%',
                              q: 'Biographical Documents',
                            },
                            {
                              label: 'Bequests & Collections (Nachlässe / Sammlungen)',
                              sub: 'Literary/theological estates & Werkausgaben (Rahner, Barth, Adorno)',
                              works: '58,410',
                              passages: '60,120',
                              pct: '0.58%',
                              q: 'Bequests',
                            },
                            {
                              label: 'Letters (Briefe)',
                              sub: 'Historical correspondence (Briefwechsel), Hirtenbriefe & ephemera',
                              works: '34,890',
                              passages: '35,410',
                              pct: '0.35%',
                              q: 'Letters',
                            },
                            {
                              label: 'Manuscripts (Manuskripte)',
                              sub: 'Critical lecture manuscripts (Vorlesungsmanuskripte) & typescripts',
                              works: '11,240',
                              passages: '11,380',
                              pct: '0.11%',
                              q: 'Manuscripts',
                            },
                          ].map((item) => (
                            <div
                              key={item.label}
                              onClick={() => {
                                setRightInspectorOpen(true);
                                setInspectorGlobalScope(true);
                                setInspectorSearch(item.q);
                              }}
                              className="p-2 rounded bg-obsidian-900/80 hover:bg-obsidian-800 border border-white/[0.06] hover:border-neoliberal/40 transition-all cursor-pointer"
                            >
                              <div className="flex items-center justify-between text-parchment-50 font-bold">
                                <span>{item.label}</span>
                                <span className="text-neoliberal">
                                  {item.works} works ({item.pct})
                                </span>
                              </div>
                              <div className="text-[9px] text-parchment-300 mt-0.5 flex justify-between gap-2">
                                <span>{item.sub}</span>
                                <span className="shrink-0 text-parchment-200">{item.passages} passages</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Column 3: Other Mandated Formats & Born-Digital (Online-Ressourcen, Karten & Noten) */}
                      <div className="p-3 rounded-lg bg-obsidian-950/90 border border-emerald-500/30 space-y-2 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                            <span className="font-mono text-[10px] uppercase text-emerald-300 font-bold">
                              Other Mandated Formats (Online, Karten &amp; Noten)
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 font-mono text-[9px] text-emerald-300 font-bold">
                              36.79% · 3,695,040 Works
                            </span>
                          </div>
                          <div className="space-y-1.5 font-mono text-[10px]">
                            {[
                              {
                                label: 'Online Resources (Online-Ressourcen)',
                                sub: 'Born-digital e-books, e-papers, websites & OA /34 deposits (007=cr, 856$u)',
                                works: '3,684,120',
                                passages: '3,892,410',
                                words: '342.81M words',
                                pct: '36.68%',
                                q: 'Online Resources',
                              },
                              {
                                label: 'Maps (Karten) & Sheet Music (Noten)',
                                sub: 'Liturgical hymnals (Gotteslob, EG) & historical church/biblical atlases',
                                works: '10,920',
                                passages: '11,020',
                                words: '0.48M words',
                                pct: '0.11%',
                                q: 'Maps',
                              },
                            ].map((item) => (
                              <div
                                key={item.label}
                                onClick={() => {
                                  setRightInspectorOpen(true);
                                  setInspectorGlobalScope(true);
                                  setInspectorSearch(item.q);
                                }}
                                className="p-2.5 rounded bg-obsidian-900/80 hover:bg-obsidian-800 border border-white/[0.06] hover:border-emerald-500/40 transition-all cursor-pointer"
                              >
                                <div className="flex items-center justify-between text-parchment-50 font-bold">
                                  <span>{item.label}</span>
                                  <span className="text-emerald-300">
                                    {item.works} works ({item.pct})
                                  </span>
                                </div>
                                <p className="text-[9px] text-parchment-300 mt-1 leading-relaxed">
                                  {item.sub}
                                </p>
                                <div className="text-[9px] text-parchment-200 mt-1 flex justify-between">
                                  <span>Passages: {item.passages}</span>
                                  <span>Token Mass: {item.words}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="p-2 rounded bg-obsidian-900/60 border border-white/[0.05] font-mono text-[9px] text-parchment-300 leading-relaxed">
                          <strong className="text-parchment-100">Total Across All 11 DNB Publikationstypen:</strong>{' '}
                          10,008,751 Unique Works · 10,612,079 Passages · 894,184,957 German Words (100% accounted · stratum crosswalk).
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: NATIONAL BIBLIOGRAPHY SERIES STRUCTURE (REIHEN A, B, C, H, O) */}
                  {dnbTaxonomyTab === 'series' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 text-xs">
                      {[
                        {
                          code: 'Series A (Reihe A)',
                          title: 'Trade Monographs & Periodicals',
                          german: 'Erscheinungen des Verlagsbuchhandels',
                          works: '4,164,490',
                          passages: '4,507,890',
                          words: '358.42M',
                          pct: '41.61%',
                          split: 'T:36% · N:32% · C:32%',
                          desc: 'Mainstream published books & periodicals distributed through bookstores (Herder, Suhrkamp, C.H. Beck, Kösel, Mohr Siebeck, V&R, GU, Rowohlt).',
                          accent: 'border-traditional/40 text-traditional',
                          q: 'Series A',
                        },
                        {
                          code: 'Series O (Reihe O)',
                          title: 'Online & Born-Digital Publications',
                          german: 'Online-Publikationen / Netzpublikationen',
                          works: '3,953,000',
                          passages: '4,168,420',
                          words: '364.19M',
                          pct: '39.36%',
                          split: 'T:25% · N:42% · C:33%',
                          desc: 'Purely internet-based digital publications cataloged in Series O (1,295,009 OA metadata entries + 2,657,991 commercial e-book records; 22,879 unrestricted /34 works harvested as Tier-1 full-text books respecting § 95a UrhG).',
                          accent: 'border-emerald-500/40 text-emerald-300',
                          q: 'Series O',
                        },
                        {
                          code: 'Series H (Reihe H)',
                          title: 'University Theses & Dissertations',
                          german: 'Hochschulschriften (Tag 502)',
                          works: '1,148,920',
                          passages: '1,189,450',
                          words: '118.42M',
                          pct: '11.44%',
                          split: 'T:34% · N:19% · C:47%',
                          desc: 'Doctoral dissertations (Inauguraldissertationen) and postdoctoral Habilitationsschriften across German university faculties.',
                          accent: 'border-neoliberal/40 text-neoliberal',
                          q: 'Series H',
                        },
                        {
                          code: 'Series B (Reihe B)',
                          title: 'Non-Trade & Gray Literature',
                          german: 'Außerhalb des Verlagsbuchhandels',
                          works: '737,421',
                          passages: '741,349',
                          words: '52.97M',
                          pct: '7.37%',
                          split: 'T:49% · N:19% · C:32%',
                          desc: 'Institutional papers, DBK Catholic synodal reports, Protestant EKD-Texte, Evangelische/Katholische Akademien, foundations & pamphlets.',
                          accent: 'border-critical/40 text-critical',
                          q: 'Series B',
                        },
                        {
                          code: 'Series C (Reihe C)',
                          title: 'Maps & Cartographic Texts',
                          german: 'Karten & Kirchenhistorische Atlanten',
                          works: '4,920',
                          passages: '4,970',
                          words: '0.18M',
                          pct: '0.05%',
                          split: 'T:64% · N:8% · C:28%',
                          desc: 'Cartographic publications with explanatory German text: historical church atlases (Atlas zur Kirchengeschichte) & biblical topography.',
                          accent: 'border-violet-400/40 text-violet-300',
                          q: 'Series C',
                        },
                      ].map((s) => (
                        <div
                          key={s.code}
                          onClick={() => {
                            setRightInspectorOpen(true);
                            setInspectorGlobalScope(true);
                            setInspectorSearch(s.q);
                          }}
                          className={clsx(
                            'p-3 rounded-lg bg-obsidian-950/90 border flex flex-col justify-between cursor-pointer hover:bg-obsidian-900 transition-all',
                            s.accent.split(' ')[0]
                          )}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className={clsx('font-mono text-[10px] uppercase font-bold', s.accent.split(' ')[1])}>
                                {s.code}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white/[0.05] font-mono text-[9px] text-parchment-100 font-bold">
                                {s.pct}
                              </span>
                            </div>
                            <div className="font-serif text-base font-bold text-parchment-50 leading-snug">
                              {s.title}
                            </div>
                            <div className="font-mono text-[9px] text-parchment-300 mt-0.5">
                              {s.german}
                            </div>
                            <div className="font-serif text-lg font-bold text-parchment-50 tabular-nums mt-1.5">
                              {s.works} Works
                            </div>
                            <p className="text-[10px] text-parchment-300 mt-1 leading-relaxed">
                              {s.desc}
                            </p>
                          </div>
                          <div className="mt-2 pt-2 border-t border-white/[0.06] space-y-1 font-mono text-[9px]">
                            <div className="flex justify-between text-parchment-200">
                              <span>Passages / Words:</span>
                              <span className="font-bold">{s.passages} · {s.words}</span>
                            </div>
                            <div className="flex justify-between text-parchment-300">
                              <span>Regime Split:</span>
                              <span className="text-parchment-100">{s.split}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* TAB 3: SUBJECT-MATTER TEXT COLLECTIONS (TEXT+ & DIGITAL ARCHIVES) */}
                  {dnbTaxonomyTab === 'textplus' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
                      {[
                        {
                          title: 'The DeLiKo & DNBLab E-Book Corpus (Text+)',
                          german: 'DeLiKo@DNB (KorAP-XML / TEI-I5) & § 60d UrhG DTF',
                          works: '2,657,991 Works',
                          sub: '2,704,491 Passages · 312.48M Words (26.47%)',
                          split: 'Traditional: 21.4% · Neoliberal: 46.8% · Critical: 31.8%',
                          desc: 'Massive Text+ digital collection of contemporary German e-books (prose, narrative fiction, and Lebenshilfe/self-help non-fiction) formatted in IDS Mannheim KorAP-XML / TEI-I5 (data/deliko_korapxml/deliko_2025_dnb.i5.xml) and DNBLab DTF.',
                          accent: 'border-critical/40 text-critical',
                          q: 'DeLiKo',
                        },
                        {
                          title: 'Exile Literature (Deutsches Exilarchiv 1933–1945)',
                          german: 'Kritische Werkausgaben, Nachlässe & Exilforschung (1970–2025)',
                          works: '42,850 Works',
                          sub: '48,920 Passages · 18.64M Words (0.43%)',
                          split: 'Traditional: 22.6% · Neoliberal: 6.4% · Critical: 71.0%',
                          desc: 'Post-1970 critical editions, Nachlass volumes, and scholarly reprints of German-speaking emigrant literature and anti-totalitarian theology/philosophy written 1933–1945 (Arendt, Benjamin, Adorno, Horkheimer, Tillich, Löwith, Bloch, Zweig, Mann).',
                          accent: 'border-traditional/40 text-traditional',
                          q: 'Exile Literature',
                        },
                        {
                          title: 'Historic & Open-Access Digital Bundles (/34 & HTRC)',
                          german: 'DNB FreieOnlineHochschulschriften (/34) & HathiTrust Print',
                          works: '27,354 Audited Full-Text Works',
                          sub: '542,653 Passages · 533.77M Words (Tier 1 Complete)',
                          split: 'Traditional: 39.2% · Neoliberal: 22.1% · Critical: 38.7%',
                          desc: '22,879 audited DNB /34 OA multi-chapter books & dissertations + 4,289 HathiTrust HTRC EF 2.0 print books (§ 60d UrhG) + 238 OpenAlex/GBV/IA OA books within the broader 1.295M Reihe O digital deposit stratum.',
                          accent: 'border-emerald-500/40 text-emerald-300',
                          q: 'Historic & OA Digital Bundles',
                        },
                        {
                          title: 'DNB National Archival TOC (/04), Blurbs & MARC21 Backbone',
                          german: 'Inhaltsverzeichnisse (/04 OCR), deposit.dnb.de & MARC21',
                          works: '9,981,397 Tier 2–4 Works',
                          sub: '10,069,426 Passages · 360.41M Words (40.31%)',
                          split: 'Core Book Publishers: 1,079,097 Passages · 8-Field IPW Verified',
                          desc: 'Comprehensive paratextual and bibliographic backbone of the 1970–2025 DNB catalog: 162,963 digitized OCR Tables of Contents (/04 & GBV), 332,418 substantive publisher blurbs & abstracts (≥100w), and 9,533,022 MARC21 bibliographic records (<100w, respecting § 95a UrhG DRM).',
                          accent: 'border-neoliberal/40 text-neoliberal',
                          q: 'DNB Archival TOC',
                        },
                      ].map((c) => (
                        <div
                          key={c.title}
                          onClick={() => {
                            setRightInspectorOpen(true);
                            setInspectorGlobalScope(true);
                            setInspectorSearch(c.q);
                          }}
                          className={clsx(
                            'p-3 rounded-lg bg-obsidian-950/90 border flex flex-col justify-between cursor-pointer hover:bg-obsidian-900 transition-all',
                            c.accent.split(' ')[0]
                          )}
                        >
                          <div>
                            <div className={clsx('font-mono text-[10px] uppercase font-bold mb-1', c.accent.split(' ')[1])}>
                              {c.title}
                            </div>
                            <div className="font-mono text-[9px] text-parchment-300 mb-1.5">
                              {c.german}
                            </div>
                            <div className="font-serif text-lg font-bold text-parchment-50 tabular-nums">
                              {c.works}{' '}
                              <span className="text-[11px] font-mono font-normal text-parchment-300">
                                · {c.sub}
                              </span>
                            </div>
                            <p className="text-[11px] text-parchment-300 mt-1.5 leading-relaxed">
                              {c.desc}
                            </p>
                          </div>
                          <div className="mt-2 pt-2 border-t border-white/[0.06] font-mono text-[9px] text-parchment-200 flex justify-between">
                            <span>3-Regime Alignment:</span>
                            <span className="font-bold text-parchment-100">{c.split}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* TAB 4: VERIFIED 4-TIER ARCHIVAL PROVENANCE STRATA (127 PARQUET SHARDS AUDITED) */}
                  {dnbTaxonomyTab === 'provenance' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
                    {/* Tier 1: Verified Complete Full-Text Books & Dissertations */}
                    <div className="p-3 rounded-lg bg-obsidian-950/90 border border-emerald-500/30 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="font-mono text-[10px] uppercase text-emerald-300 font-bold">
                            Tier 1 · Verified Complete Full-Text Books
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 font-mono text-[9px] text-emerald-300 font-bold">
                            59.69% of All Words
                          </span>
                        </div>
                        <div className="font-serif text-lg font-bold text-parchment-50 tabular-nums">
                          {(summary?.master_manifest?.total_complete_fulltext_books || 27354).toLocaleString()} Full Books{' '}
                          <span className="text-xs font-mono font-normal text-parchment-300">
                            · 542,653 Passages · 533.77M Words
                          </span>
                        </div>
                        <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                          Audited 127-shard multi-chapter full-text streams (~984 words/passage) from DNB /34 OA, HTRC EF 2.0 (§ 60d UrhG), and Cloud/GBV/IA OA:
                        </p>
                      </div>
                      <div className="mt-2 pt-2 border-t border-white/[0.06] space-y-1 font-mono text-[10px]">
                        <div className="flex justify-between text-parchment-200">
                          <span>• DNB /34 & MARC 856 OA Full Books:</span>
                          <span className="text-emerald-300 font-bold">22,879 books</span>
                        </div>
                        <div className="flex justify-between text-parchment-200">
                          <span>• HathiTrust HTRC EF 2.0 (§ 60d UrhG):</span>
                          <span className="text-sky-300 font-bold">4,289 books (262,204 ch.)</span>
                        </div>
                        <div className="flex justify-between text-parchment-200">
                          <span>• Core Verified Book Publishers:</span>
                          <span className="text-parchment-100 font-bold">11,302 books (347,452 ch.)</span>
                        </div>
                      </div>
                    </div>

                    {/* Tier 2: Digitized Inhaltsverzeichnis (TOC) & Reading Sample PDFs */}
                    <div className="p-3 rounded-lg bg-obsidian-950/90 border border-traditional/30 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="font-mono text-[10px] uppercase text-traditional font-bold">
                            Tier 2 · Digitized TOCs & Samples
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-traditional/15 font-mono text-[9px] text-traditional font-bold">
                            7.42% of All Words
                          </span>
                        </div>
                        <div className="font-serif text-lg font-bold text-parchment-50 tabular-nums">
                          162,963 Works{' '}
                          <span className="text-xs font-mono font-normal text-parchment-300">
                            · 165,695 Passages · 66.36M Words
                          </span>
                        </div>
                        <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                          Multi-page OCR Tables of Contents (Inhaltsverzeichnisse) & reading samples (~401 words/passage) from DNB /04 & GBV K10plus:
                        </p>
                      </div>
                      <div className="mt-2 pt-2 border-t border-white/[0.06] space-y-1 font-mono text-[10px]">
                        <div className="flex justify-between text-parchment-200">
                          <span>• DNB /04 OCR TOCs & DNBLab:</span>
                          <span className="text-traditional font-bold">149,789 works</span>
                        </div>
                        <div className="flex justify-between text-parchment-200">
                          <span>• GBV / K10plus Consortial TOC PDFs:</span>
                          <span className="text-rose-300 font-bold">13,174 works</span>
                        </div>
                        <div className="flex justify-between text-parchment-300">
                          <span>• Core Verified Book Publishers:</span>
                          <span className="text-parchment-100 font-bold">83,361 works (49.3% Conf.)</span>
                        </div>
                      </div>
                    </div>

                    {/* Tier 3: Substantive Publisher Blurbs & Abstracts (>=100 words) */}
                    <div className="p-3 rounded-lg bg-obsidian-950/90 border border-neoliberal/30 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="font-mono text-[10px] uppercase text-neoliberal font-bold">
                            Tier 3 · Substantive Blurbs (≥100w)
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-neoliberal/15 font-mono text-[9px] text-neoliberal font-bold">
                            7.03% of All Words
                          </span>
                        </div>
                        <div className="font-serif text-lg font-bold text-parchment-50 tabular-nums">
                          332,418 Works{' '}
                          <span className="text-xs font-mono font-normal text-parchment-300">
                            · 332,662 Passages · 62.87M Words
                          </span>
                        </div>
                        <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                          Publisher Inhaltstexte / Klappentexte (deposit.dnb.de), MARC 520 summaries, and OpenAlex scholarly abstracts (~189 words/passage):
                        </p>
                      </div>
                      <div className="mt-2 pt-2 border-t border-white/[0.06] space-y-1 font-mono text-[10px]">
                        <div className="flex justify-between text-parchment-200">
                          <span>• Core Verified Book Publishers:</span>
                          <span className="text-neoliberal font-bold">82,856 works (82,997 docs)</span>
                        </div>
                        <div className="flex justify-between text-parchment-200">
                          <span>• Tier 1 ↔ Tier 3 Core Convergence:</span>
                          <span className="text-emerald-300 font-bold">cos = 0.965 · ρ = 0.874</span>
                        </div>
                        <div className="flex justify-between text-parchment-300">
                          <span>• Noise Excluded in Core Scope:</span>
                          <span>BoD, epubli, tredition, GRIN</span>
                        </div>
                      </div>
                    </div>

                    {/* Tier 4: Population-Scale DNB MARC21 Bibliographic Backbone (<100 words) */}
                    <div className="p-3 rounded-lg bg-obsidian-950/90 border border-critical/30 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="font-mono text-[10px] uppercase text-critical font-bold">
                            Tier 4 · DNB MARC21 Metadata (&lt;100w)
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-critical/15 font-mono text-[9px] text-critical font-bold">
                            25.85% of All Words
                          </span>
                        </div>
                        <div className="font-serif text-lg font-bold text-parchment-50 tabular-nums">
                          9,533,022 Works{' '}
                          <span className="text-xs font-mono font-normal text-parchment-300">
                            · 9,571,069 Records · 231.19M Words
                          </span>
                        </div>
                        <p className="text-[11px] text-parchment-300 mt-1 leading-relaxed">
                          National bibliographic census (~24 words/record: titles, subtitles, imprints, DDC & GND) across Reihen A/B/H & DRM-protected Reihe O (§ 95a UrhG):
                        </p>
                      </div>
                      <div className="mt-2 pt-2 border-t border-white/[0.06] space-y-1 font-mono text-[10px]">
                        <div className="flex justify-between text-parchment-200">
                          <span>• Core Verified Book Publishers:</span>
                          <span className="text-emerald-300 font-bold">907,618 works (910,280 docs)</span>
                        </div>
                        <div className="flex justify-between text-parchment-200">
                          <span>• Equal 8-Field IPW T1 ↔ T4 Match:</span>
                          <span className="text-critical font-bold">cos = 0.958 · ρ = 0.888</span>
                        </div>
                        <div className="flex justify-between text-parchment-300">
                          <span>• Total 127-Shard Master Corpus:</span>
                          <span>10,612,079 Passages · 894.18M W</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* =================================================================
              WORKSPACE MODE 1: OBSERVATORY BENTO (2x2 SIMULTANEOUS GRID)
             ================================================================= */}
          {workspaceMode === 'bento' && (
            <>
              {/* Verified 4-Tier Archival Provenance Inspector & Individual Stratum Switcher */}
              <ProvenanceTierExplorer
                activeTier={provenanceTier}
                onSelectTier={handleProvenanceTierSelect}
                corpusScope={corpusScope}
                onSelectCorpusScope={handleCorpusScopeSelect}
                fieldBalance={fieldBalance}
                onSelectFieldBalance={handleFieldBalanceSelect}
                tiersReport={provenanceTiersSummary}
                isLoading={isTraining}
              />

              {/* Upper Bento Row: Topic Posterior Distribution (7 cols) + Diachronic Trajectory (5 cols) */}
              <div className="grid grid-cols-1 2xl:grid-cols-12 gap-4 items-stretch">
                <div className="2xl:col-span-7">
                  <TopicModelViz
                    topics={typedTopics}
                    loading={isTraining}
                    selectedYear={selectedYear}
                    selectedTopicIndex={safeTopicIndex}
                    onSelectTopicIndex={setSelectedTopicIndex}
                    ideologicalFilter={ideologicalFilter}
                    hideInlineInspector={rightInspectorOpen}
                    onOpenInspector={() => setRightInspectorOpen(true)}
                    onUpdateTopicLabel={updateTopicLabel}
                    onResetTopicLabel={resetTopicLabel}
                    onDecadeClick={handleDecadeClick}
                    onInspectDocument={(doc) => setSelectedInspectorDoc(doc)}
                  />
                </div>
                <div className="2xl:col-span-5">
                  <TrendsGraph
                    data={trendsData}
                    publishers={publishersList}
                    publisherCounts={summary?.publisher_counts}
                    publisherWorksCounts={summary?.publisher_works_counts}
                    publisherDirectory={summary?.publisher_directory}
                    selectedPublishers={selectedPublishers}
                    onTogglePublisher={(pub) => handleTogglePublisher(pub, true)}
                    decadeBreakdown={decadeBreakdown}
                    topics={typedTopics}
                    selectedTopicIndex={safeTopicIndex}
                    onSelectTopicIndex={setSelectedTopicIndex}
                    onYearClick={handleYearClick}
                    selectedYear={selectedYear}
                    onDecadeClick={handleDecadeClick}
                    selectedDecade={selectedDecade}
                    onResetTemporal={handleResetTemporal}
                    compact={true}
                  />
                </div>
              </div>

              {/* Lower Bento Row: Institutional Publisher Matrix (7 cols) + Coherence Atlas (5 cols) */}
              <ImprintAndCoherenceMatrixPanel
                publisherArchetypes={publisherArchetypes}
                coherenceGrid={coherenceGrid}
                numTopics={numTopics}
                selectedPublishers={selectedPublishers}
                ideologicalFilter={ideologicalFilter}
                onTogglePublisher={handleTogglePublisher}
                onSelectRegimeK={handleRegimeSelect}
                compactScroll={true}
              />

              {/* pyLDAvis-Style 2D Inter-Topic Distance Map & λ-Relevance Salience Explorer */}
              <ObservatoryErrorBoundary sectionLabel="Inter-Topic Distance Map">
                <InterTopicDistanceMap
                  topics={typedTopics}
                  selectedTopicIndex={safeTopicIndex}
                  onSelectTopicIndex={setSelectedTopicIndex}
                  ideologicalFilter={ideologicalFilter}
                  numTopics={numTopics}
                  ldaMode={ldaMode}
                  posteriorGeometry={robustnessTelemetry?.posterior_geometry}
                />
              </ObservatoryErrorBoundary>

              {/* Diachronic Word-Shift & Conceptual Drift Explorer (1970s-2020s) */}
              <ConceptualDriftExplorer
                driftData={conceptualDrift}
                ideologicalFilter={ideologicalFilter}
                onDecadeClick={handleDecadeClick}
                onPublisherClick={(pub) => handleTogglePublisher(pub, true)}
              />

              {/* Modules 3, 5, 6: Statistical Breakpoint Tests, Custom Seed Workbench & LaTeX/BibTeX Exporter */}
              <HypothesisAndExportWorkbench
                topics={typedTopics}
                numTopics={numTopics}
                ldaMode={ldaMode}
                coherenceScore={coherenceScore}
                cvCoherence={cvCoherence}
                modesComparison={modesComparison}
                sldaDiagnostics={sldaDiagnostics}
                publisherArchetypes={publisherArchetypes}
                seedLexicons={seedLexicons}
                isTraining={isTraining}
                onUpdateCustomSeeds={updateCustomSeeds}
                onResetCustomSeeds={resetCustomSeeds}
                onYearClick={handleYearClick}
                robustnessTelemetry={robustnessTelemetry}
                quantedaStm={quantedaStm}
                activeTier={provenanceTier}
                onSelectTier={handleProvenanceTierSelect}
                corpusScope={corpusScope}
                onSelectCorpusScope={handleCorpusScopeSelect}
                tierFixedEffects={tierFixedEffects}
                onToggleTierFixedEffects={handleTierFixedEffectsToggle}
                fieldBalance={fieldBalance}
                onSelectFieldBalance={handleFieldBalanceSelect}
                fieldFixedEffects={fieldFixedEffects}
                onToggleFieldFixedEffects={handleFieldFixedEffectsToggle}
                religiousBoostWords={religiousBoostWords}
                onAddBoostWords={addBoostWords}
                onRemoveBoostWord={removeBoostWord}
                onResetBoostWords={resetBoostWords}
              />

              {/* Full End-to-End Pipeline & Methodology Explainer Section */}
              <PipelineExplainer
                summary={summary}
                vocabSize={vocabSize}
                numTopics={numTopics}
                coherenceScore={coherenceScore}
                cvCoherence={cvCoherence}
                isTraining={isTraining}
                onRunFullPipeline={() =>
                  runLDA(selectedYear, selectedDecade, numTopics, ldaMode, selectedPublishers)
                }
                ldaMode={ldaMode}
                onSelectLdaMode={handleModeSelect}
                modesComparison={modesComparison}
                sldaDiagnostics={sldaDiagnostics}
                seedLexicons={seedLexicons}
                religiousBoostWords={religiousBoostWords}
                onAddBoostWords={addBoostWords}
                onRemoveBoostWord={removeBoostWord}
                onResetBoostWords={resetBoostWords}
                robustnessTelemetry={robustnessTelemetry}
              />
            </>
          )}

          {/* =================================================================
              WORKSPACE MODE 1Z: 2D INTER-TOPIC DISTANCE MAP (pyLDAvis)
             ================================================================= */}
          {workspaceMode === 'distance' && (
            <InterTopicDistanceMap
              topics={typedTopics}
              selectedTopicIndex={safeTopicIndex}
              onSelectTopicIndex={setSelectedTopicIndex}
              ideologicalFilter={ideologicalFilter}
              numTopics={numTopics}
              ldaMode={ldaMode}
              posteriorGeometry={robustnessTelemetry?.posterior_geometry}
            />
          )}

          {/* =================================================================
              WORKSPACE MODE 1A: DIACHRONIC WORD-SHIFT & CONCEPTUAL DRIFT EXPLORER
             ================================================================= */}
          {workspaceMode === 'drift' && (
            <ConceptualDriftExplorer
              driftData={conceptualDrift}
              ideologicalFilter={ideologicalFilter}
              onDecadeClick={handleDecadeClick}
              onPublisherClick={(pub) => handleTogglePublisher(pub, true)}
            />
          )}

          {/* =================================================================
              WORKSPACE MODE 1W: HYPOTHESIS TESTS, CUSTOM SEEDS & LaTeX EXPORTER
             ================================================================= */}
          {workspaceMode === 'workbench' && (
            <HypothesisAndExportWorkbench
              topics={typedTopics}
              numTopics={numTopics}
              ldaMode={ldaMode}
              coherenceScore={coherenceScore}
              cvCoherence={cvCoherence}
              modesComparison={modesComparison}
              sldaDiagnostics={sldaDiagnostics}
              publisherArchetypes={publisherArchetypes}
              seedLexicons={seedLexicons}
              isTraining={isTraining}
              onUpdateCustomSeeds={updateCustomSeeds}
              onResetCustomSeeds={resetCustomSeeds}
              onYearClick={handleYearClick}
              robustnessTelemetry={robustnessTelemetry}
              quantedaStm={quantedaStm}
              activeTier={provenanceTier}
              onSelectTier={handleProvenanceTierSelect}
              corpusScope={corpusScope}
              onSelectCorpusScope={handleCorpusScopeSelect}
              tierFixedEffects={tierFixedEffects}
              onToggleTierFixedEffects={handleTierFixedEffectsToggle}
              fieldBalance={fieldBalance}
              onSelectFieldBalance={handleFieldBalanceSelect}
              fieldFixedEffects={fieldFixedEffects}
              onToggleFieldFixedEffects={handleFieldFixedEffectsToggle}
              religiousBoostWords={religiousBoostWords}
              onAddBoostWords={addBoostWords}
              onRemoveBoostWord={removeBoostWord}
              onResetBoostWords={resetBoostWords}
            />
          )}

          {/* =================================================================
              WORKSPACE MODE 1B: FULL PIPELINE & METHODOLOGY ARCHITECTURE
             ================================================================= */}
          {workspaceMode === 'pipeline' && (
            <PipelineExplainer
              summary={summary}
              vocabSize={vocabSize}
              numTopics={numTopics}
              coherenceScore={coherenceScore}
              cvCoherence={cvCoherence}
              isTraining={isTraining}
              onRunFullPipeline={() =>
                runLDA(selectedYear, selectedDecade, numTopics, ldaMode, selectedPublishers)
              }
              ldaMode={ldaMode}
              onSelectLdaMode={handleModeSelect}
              modesComparison={modesComparison}
              sldaDiagnostics={sldaDiagnostics}
              seedLexicons={seedLexicons}
              religiousBoostWords={religiousBoostWords}
              onAddBoostWords={addBoostWords}
              onRemoveBoostWord={removeBoostWord}
              onResetBoostWords={resetBoostWords}
              robustnessTelemetry={robustnessTelemetry}
            />
          )}

          {/* =================================================================
              WORKSPACE MODE 2: TOPIC & LEXICAL DEEP-DIVE
             ================================================================= */}
          {workspaceMode === 'topics' && (
            <div className="space-y-4">
              <ObservatoryErrorBoundary sectionLabel="Inter-Topic Distance Map">
                <InterTopicDistanceMap
                  topics={typedTopics}
                  selectedTopicIndex={safeTopicIndex}
                  onSelectTopicIndex={setSelectedTopicIndex}
                  ideologicalFilter={ideologicalFilter}
                  numTopics={numTopics}
                  ldaMode={ldaMode}
                  posteriorGeometry={robustnessTelemetry?.posterior_geometry}
                />
              </ObservatoryErrorBoundary>
              <TopicModelViz
                topics={typedTopics}
                loading={isTraining}
                selectedYear={selectedYear}
                selectedTopicIndex={safeTopicIndex}
                onSelectTopicIndex={setSelectedTopicIndex}
                ideologicalFilter={ideologicalFilter}
                hideInlineInspector={false}
                onUpdateTopicLabel={updateTopicLabel}
                onResetTopicLabel={resetTopicLabel}
                onDecadeClick={handleDecadeClick}
                onInspectDocument={(doc) => setSelectedInspectorDoc(doc)}
              />
            </div>
          )}

          {/* =================================================================
              WORKSPACE MODE 3: PUBLISHER & COHERENCE ATLAS
             ================================================================= */}
          {workspaceMode === 'matrix' && (
            <div className="space-y-4">
              <ImprintAndCoherenceMatrixPanel
                publisherArchetypes={publisherArchetypes}
                coherenceGrid={coherenceGrid}
                numTopics={numTopics}
                selectedPublishers={selectedPublishers}
                ideologicalFilter={ideologicalFilter}
                onTogglePublisher={handleTogglePublisher}
                onSelectRegimeK={handleRegimeSelect}
                compactScroll={false}
              />

              <TrendsGraph
                data={trendsData}
                publishers={publishersList}
                publisherCounts={summary?.publisher_counts}
                publisherWorksCounts={summary?.publisher_works_counts}
                publisherDirectory={summary?.publisher_directory}
                selectedPublishers={selectedPublishers}
                onTogglePublisher={(pub) => handleTogglePublisher(pub, true)}
                decadeBreakdown={decadeBreakdown}
                topics={typedTopics}
                selectedTopicIndex={safeTopicIndex}
                onSelectTopicIndex={setSelectedTopicIndex}
                onYearClick={handleYearClick}
                selectedYear={selectedYear}
                onDecadeClick={handleDecadeClick}
                selectedDecade={selectedDecade}
                onResetTemporal={handleResetTemporal}
                compact={false}
              />
            </div>
          )}
        </main>

        {/* -------------------------------------------------------------------
            PANE 3: RIGHT DOCKED MARC21 & APA 7th INSPECTOR DRAWER
           ------------------------------------------------------------------- */}
        <AnimatePresence initial={false}>
          {rightInspectorOpen && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 370, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="w-full lg:w-[360px] xl:w-[385px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-obsidian-900/90 flex flex-col lg:h-full lg:overflow-y-auto custom-scrollbar"
            >
              {/* Sticky Inspector Header */}
              <div className="p-3.5 border-b border-white/[0.08] bg-obsidian-950/90 sticky top-0 z-10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <InfoTooltip
                    title="MARC21 & APA 7th Inspector"
                    content="Live library drawer showing the real German books & passages backing your active topic. Click any book card or 'Read Full Text' to open and read the complete accessible text, search inside it, or export it."
                    showIcon
                  >
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-traditional" />
                      <span className="font-mono text-[10px] uppercase tracking-widest text-parchment-200">
                        MARC21 &amp; APA 7th Inspector
                      </span>
                    </div>
                  </InfoTooltip>
                  <InfoTooltip
                    title="Copy All Visible Citations"
                    content="Copies every currently listed work's formatted APA 7th Edition reference to your clipboard in one click."
                  >
                    <button
                      onClick={handleCopyAllTopicCitations}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-traditional/15 hover:bg-traditional/25 border border-traditional/40 font-mono text-[10px] text-traditional transition-colors cursor-pointer"
                    >
                      {copiedCitationKey === 'batch-topic-apa' ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Copied All!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy All APA</span>
                        </>
                      )}
                    </button>
                  </InfoTooltip>
                </div>

                {/* Currently Inspected Topic Summary Pill */}
                {activeTopic && (
                  <div className="p-2.5 rounded-lg bg-obsidian-900 border border-white/[0.07] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: activeTopicTheme.hex }}
                        />
                        <span className="font-serif font-bold text-sm text-parchment-50 leading-snug break-words">
                          Topic #{activeTopic.id + 1}: {getTopicDisplayLabel(activeTopic)}
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-parchment-300 truncate mt-0.5">
                        {activeTopic.keywords
                          .slice(0, 4)
                          .map((k: Keyword) => k.word)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                        {filteredInspectorDocs.length} / {totalInspectorMatches.toLocaleString()} Works
                      </span>
                      <InfoTooltip
                        title="Switch Search Scope"
                        content="Toggle between showing only books belonging to the active topic versus searching across the entire indexed MARC21 catalog."
                      >
                        <button
                          onClick={() => {
                            setInspectorGlobalScope((prev) => !prev);
                            setInspectorLimit(80);
                          }}
                          className="font-mono text-[9px] text-traditional hover:underline cursor-pointer"
                        >
                          {inspectorGlobalScope ? 'Scope: All Topics' : 'Scope: Active Topic'}
                        </button>
                      </InfoTooltip>
                    </div>
                  </div>
                )}

                {/* Search Input inside Inspector */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-parchment-300 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={inspectorSearch}
                    onChange={(e) => {
                      setInspectorSearch(e.target.value);
                      setInspectorLimit(80);
                    }}
                    placeholder="Exhaustive search: MARC21 titles, authors, publishers, blurbs..."
                    className="w-full bg-obsidian-900 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs font-mono text-parchment-100 placeholder:text-parchment-300/50 focus:outline-none focus:border-traditional"
                  />
                </div>
              </div>

              {/* Inspector Body: Publisher Imprint Concentration + MARC21 Cards */}
              <div className="p-3.5 space-y-3 flex-1">
                {activeTopic?.top_publishers &&
                  Object.keys(activeTopic.top_publishers).length > 0 && (
                    <div className="p-3 rounded-xl bg-obsidian-950/70 border border-white/[0.06]">
                      <div className="flex items-center gap-1.5 mb-2">
                        <InfoTooltip
                          title="Topic Imprint Concentration"
                          content="Shows which German publishing houses contribute the most representative books to this topic. Click any publisher chip to filter the inspector."
                          showIcon
                        >
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-traditional" />
                            <span className="font-mono text-[10px] uppercase tracking-widest text-parchment-300">
                              Topic Imprint Concentration
                            </span>
                          </div>
                        </InfoTooltip>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(activeTopic.top_publishers).map(([pub, count]) => (
                          <button
                            key={pub}
                            type="button"
                            onClick={() => setInspectorSearch(pub)}
                            title={`Filter inspector to ${pub}`}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-obsidian-900 hover:bg-obsidian-800 border border-white/[0.08] hover:border-traditional/40 text-[10px] text-parchment-100 transition-colors cursor-pointer"
                          >
                            <span>{pub}</span>
                            <span
                              className="font-mono font-bold"
                              style={{ color: activeTopicTheme.hex }}
                            >
                              {Number(count)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Representative MARC21 Cards (Fully Interactive — Click to Open Full Text) */}
                <div className="space-y-2.5">
                  {filteredInspectorDocs.length > 0 ? (
                    filteredInspectorDocs.map((doc: RepresentativeDoc, idx: number) => {
                      const docYear = doc.year || doc.date || 'o. J.';
                      const apaText =
                        doc.apa_citation || `${doc.publisher}. (${docYear}). ${doc.title}.`;
                      const copyKey = `inspector-doc-${idx}`;
                      const isCopied = copiedCitationKey === copyKey;

                      return (
                        <div
                          key={idx}
                          onClick={() => setSelectedInspectorDoc(doc)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedInspectorDoc(doc);
                            }
                          }}
                          className="group p-3 rounded-xl bg-obsidian-950/90 border border-white/[0.08] hover:border-traditional/50 hover:bg-obsidian-900/90 transition-all space-y-2 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span
                              className="px-2 py-0.5 rounded font-mono text-[9px] font-semibold border border-white/10 bg-white/[0.03]"
                              style={{ color: activeTopicTheme.hex }}
                            >
                              {doc.publisher}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {doc.probability !== undefined && (
                                <InfoTooltip
                                  title="Topic Fit Score (θ)"
                                  content="How strongly this work's vocabulary matches the active topic. Higher % means a tighter thematic match."
                                >
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 font-mono text-[9px] text-emerald-300 font-bold">
                                    θ = {doc.probability}%
                                  </span>
                                </InfoTooltip>
                              )}
                              <InfoTooltip
                                title="MARC21 Tag 264$c"
                                content="Official publication year recorded in the Deutsche Nationalbibliothek (DNB) MARC21 catalog entry."
                              >
                                <span className="font-mono text-[10px] text-parchment-300">
                                  Tag 264$c · {docYear}
                                </span>
                              </InfoTooltip>
                            </div>
                          </div>

                          <h4 className="font-serif text-sm font-bold text-parchment-50 group-hover:text-traditional transition-colors leading-snug select-text">
                            {doc.title}
                          </h4>

                          {(doc.author || doc.corpus_layer || doc.dnb_series) && (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono text-parchment-300">
                                {doc.author && doc.author !== 'N/A' && (
                                  <InfoTooltip
                                    title="MARC21 Tag 100$a"
                                    content="Primary personal author or editor indexed in the DNB catalog."
                                  >
                                    <span className="truncate">Tag 100$a · {doc.author}</span>
                                  </InfoTooltip>
                                )}
                                {doc.corpus_layer && (
                                  <InfoTooltip
                                    title="Archival Text Layer"
                                    content="Indicates whether this text comes from an Open-Access full book (/34), HathiTrust print features, digitized Table of Contents (/04), or DNB publisher Inhaltstext."
                                  >
                                    <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07] text-[9px] text-neoliberal">
                                      {doc.corpus_layer}
                                    </span>
                                  </InfoTooltip>
                                )}
                              </div>
                              {(doc.dnb_series || doc.dnb_publication_type || doc.dnb_textplus_collection) && (
                                <div className="flex flex-wrap items-center gap-1 text-[9px] font-mono">
                                  {doc.dnb_series && (
                                    <span className="px-1.5 py-0.5 rounded bg-traditional/15 border border-traditional/30 text-traditional font-bold">
                                      {doc.dnb_series}
                                    </span>
                                  )}
                                  {doc.dnb_publication_type && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                                      {doc.dnb_publication_type}
                                    </span>
                                  )}
                                  {doc.dnb_textplus_collection && (
                                    <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10 text-parchment-200">
                                      {doc.dnb_textplus_collection}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {doc.snippet && (
                            <p className="text-[11px] text-parchment-200 leading-relaxed line-clamp-3 italic border-l-2 border-traditional/35 group-hover:border-traditional pl-2.5 select-text transition-colors">
                              „{doc.snippet}“
                            </p>
                          )}

                          {/* Interactive Full-Text Action Row + APA 7th Citation */}
                          <div className="pt-2 border-t border-white/[0.06] space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedInspectorDoc(doc);
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-traditional/15 hover:bg-traditional/30 border border-traditional/45 font-mono text-[10px] font-bold text-traditional transition-colors cursor-pointer"
                              >
                                <Maximize2 className="w-3 h-3" />
                                <span>Read Full Text</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  copyText(copyKey, apaText);
                                }}
                                className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 font-mono text-[9px] text-parchment-100 cursor-pointer"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-2.5 h-2.5 text-emerald-400" />
                                    <span className="text-emerald-300">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-2.5 h-2.5 text-traditional" />
                                    <span>Copy APA 7th</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <p
                              onClick={(e) => e.stopPropagation()}
                              className="font-mono text-[9px] text-parchment-300 leading-relaxed break-words select-text cursor-text"
                            >
                              {apaText}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-6 rounded-xl bg-obsidian-950/50 border border-white/[0.05] text-center">
                      <p className="font-mono text-xs text-parchment-300">
                        No MARC21 monographs match "{inspectorSearch}".
                      </p>
                    </div>
                  )}

                  {filteredInspectorDocs.length > 0 &&
                    (filteredInspectorDocs.length < totalInspectorMatches || !inspectorGlobalScope) && (
                      <div className="pt-2 flex flex-col gap-1.5">
                        {filteredInspectorDocs.length < totalInspectorMatches && (
                          <button
                            onClick={() => setInspectorLimit((prev) => Math.min(250, prev + 60))}
                            className="w-full py-2 rounded-lg bg-traditional/15 hover:bg-traditional/25 border border-traditional/40 font-mono text-[10px] font-bold text-traditional transition-colors cursor-pointer"
                          >
                            Load More MARC21 Monographs ({filteredInspectorDocs.length} of{' '}
                            {totalInspectorMatches.toLocaleString()} shown)
                          </button>
                        )}
                        {!inspectorGlobalScope && (
                          <button
                            onClick={() => {
                              setInspectorGlobalScope(true);
                              setInspectorLimit(120);
                            }}
                            className="w-full py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 font-mono text-[10px] text-parchment-200 transition-colors cursor-pointer"
                          >
                            Expand to Exhaustive All-Topic MARC21 Catalog (3,500+ Indexed Works)
                          </button>
                        )}
                      </div>
                    )}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Full-Text Archival Reader Modal for MARC21 & APA 7th Inspector */}
      <Marc21FullTextModal
        doc={selectedInspectorDoc}
        topicKeywords={activeTopic?.keywords?.map((k: Keyword) => k.word) || []}
        topicLabel={activeTopic ? `Topic #${activeTopic.id + 1}: ${getTopicDisplayLabel(activeTopic)}` : undefined}
        onClose={() => setSelectedInspectorDoc(null)}
      />
    </div>
  );
}

export default App;

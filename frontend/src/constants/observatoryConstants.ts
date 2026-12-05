import type { Topic } from '../components/TopicModelViz';
import type { PublisherDirectoryEntry } from '../components/TrendsGraph';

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

export interface ArchetypeTheme {
  id: 'Traditional' | 'Neoliberal' | 'Critical' | 'Mixed';
  hex: string;
  hexSecondary: string;
  badgeClass: string;
  borderGlow: string;
  textClass: string;
  bgSubtle: string;
  shortLabel: string;
  germanSubtitle: string;
}

export function getTopicDisplayLabel(topic?: Topic): string {
  if (!topic) return 'Topic 01';
  if (topic.custom_label && topic.custom_label.trim()) {
    return topic.custom_label.trim();
  }
  if (topic.default_label && topic.default_label.trim()) {
    return topic.default_label.trim();
  }
  const topWords = (topic.keywords || [])
    .slice(0, 2)
    .map((k) => k.word.replace(/_/g, ' '))
    .join(' & ');
  const shortArch = (topic.archetype?.label || 'Hybrid').split(' / ')[0];
  return topWords ? `${topWords} (${shortArch})` : `Topic ${topic.id + 1} · ${shortArch}`;
}

export const getArchetypeTheme = (label?: string): ArchetypeTheme => {
  if (!label) {
    return {
      id: 'Mixed',
      hex: '#C99A5B',
      hexSecondary: '#A3763A',
      badgeClass: 'bg-traditional-subtle text-traditional border-traditional/30',
      borderGlow: 'border-traditional/40 shadow-glow-gold',
      textClass: 'text-traditional',
      bgSubtle: 'bg-traditional/10',
      shortLabel: 'Unclassified Regime',
      germanSubtitle: 'Allgemeiner Diskurs',
    };
  }
  if (label.includes('Traditional') || label.includes('Theological')) {
    return {
      id: 'Traditional',
      hex: '#C99A5B',
      hexSecondary: '#A3763A',
      badgeClass: 'bg-traditional-subtle text-traditional border-traditional/30',
      borderGlow: 'border-traditional/40 shadow-glow-gold',
      textClass: 'text-traditional',
      bgSubtle: 'bg-traditional/10',
      shortLabel: 'Traditional / Ecclesiastical',
      germanSubtitle: 'Kirchlich-Dogmatischer Diskurs',
    };
  }
  if (label.includes('Neoliberal') || label.includes('Self-Help')) {
    return {
      id: 'Neoliberal',
      hex: '#5B9EA6',
      hexSecondary: '#407C84',
      badgeClass: 'bg-neoliberal-subtle text-neoliberal border-neoliberal/30',
      borderGlow: 'border-neoliberal/40 shadow-glow-cyan',
      textClass: 'text-neoliberal',
      bgSubtle: 'bg-neoliberal/10',
      shortLabel: 'Neoliberal / Self-Optimization',
      germanSubtitle: 'Achtsamkeit & Lebenshilfe-Markt',
    };
  }
  if (label.includes('Critical') || label.includes('Secular')) {
    return {
      id: 'Critical',
      hex: '#C6716B',
      hexSecondary: '#A4524C',
      badgeClass: 'bg-critical-subtle text-critical border-critical/30',
      borderGlow: 'border-critical/40 shadow-glow-rose',
      textClass: 'text-critical',
      bgSubtle: 'bg-critical/10',
      shortLabel: 'Critical / Secular-Humanist',
      germanSubtitle: 'Kritische Theorie & Säkularisierung',
    };
  }
  return {
    id: 'Mixed',
    hex: '#9283B8',
    hexSecondary: '#726298',
    badgeClass: 'bg-violet-500/10 text-violet-300 border-violet-500/30',
    borderGlow: 'border-violet-500/40',
    textClass: 'text-violet-300',
    bgSubtle: 'bg-violet-500/10',
    shortLabel: 'Hybrid / Cross-Discursive',
    germanSubtitle: 'Interdisziplinärer Übergang',
  };
};

export const COMPREHENSIVE_FALLBACK_PUBLISHERS: PublisherDirectoryEntry[] = [
  { publisher: 'De Gruyter / Transcript', passages: 33759, works: 6840, category: 'Academic & Philosophical' },
  { publisher: 'Vandenhoeck & Ruprecht', passages: 23948, works: 4920, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Schöningh', passages: 22289, works: 3180, category: 'Academic & Philosophical' },
  { publisher: 'Böhlau', passages: 22036, works: 3110, category: 'Academic & Philosophical' },
  { publisher: 'Mohr Siebeck', passages: 15238, works: 3890, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Kohlhammer', passages: 15044, works: 4120, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Aschendorff', passages: 12905, works: 2450, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Suhrkamp', passages: 12734, works: 3640, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Campus', passages: 12589, works: 2980, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Frommann-Holzboog', passages: 12502, works: 1420, category: 'Academic & Philosophical' },
  { publisher: 'Wilhelm Fink', passages: 11495, works: 1680, category: 'Academic & Philosophical' },
  { publisher: 'Neukirchener', passages: 11238, works: 2890, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Klett-Cotta', passages: 11237, works: 2150, category: 'RQ₂ · Self-Help, Psychology & Hybrid' },
  { publisher: 'Gütersloher Verlagshaus', passages: 10823, works: 3120, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Fischer', passages: 10652, works: 2410, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Herder', passages: 10511, works: 6420, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Evangelische Verlagsanstalt', passages: 9984, works: 4510, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'C.H. Beck', passages: 9020, works: 3280, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Rowohlt', passages: 8879, works: 2190, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Nomos / Alber', passages: 8280, works: 2840, category: 'Academic & Philosophical' },
  { publisher: 'Gütersloher Verlagshaus (Chr. Kaiser)', passages: 7941, works: 1920, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Echter', passages: 6668, works: 2340, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Springer Nature (Holtzbrinck)', passages: 6457, works: 2180, category: 'Academic & Philosophical' },
  { publisher: 'Herder (Grünewald)', passages: 6336, works: 2490, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Meiner', passages: 6118, works: 1390, category: 'Academic & Philosophical' },
  { publisher: 'Pustet', passages: 6023, works: 1980, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Patmos', passages: 4970, works: 2140, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Kösel', passages: 4225, works: 2080, category: 'RQ₂ · Self-Help, Psychology & Hybrid' },
  { publisher: 'Schwabe', passages: 4048, works: 1120, category: 'Academic & Philosophical' },
  { publisher: 'Calwer', passages: 3354, works: 1240, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Wallstein', passages: 2911, works: 980, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Insel', passages: 2698, works: 890, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Bonifatius', passages: 2415, works: 1050, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Kiepenheuer', passages: 2401, works: 760, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Herder (Benziger)', passages: 2390, works: 940, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Herder (Kreuz)', passages: 2119, works: 1320, category: 'RQ₂ · Self-Help, Psychology & Hybrid' },
  { publisher: 'Peter Lang', passages: 2044, works: 1150, category: 'Academic & Philosophical' },
  { publisher: 'Wagenbach', passages: 1023, works: 490, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'LIT Verlag', passages: 962, works: 680, category: 'Academic & Philosophical' },
  { publisher: 'TVZ (Theologischer Verlag Zürich)', passages: 808, works: 590, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Bibelwelt-Verlag', passages: 723, works: 410, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Alibri', passages: 587, works: 390, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Patmos (Schwabenverlag)', passages: 556, works: 380, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Budrich', passages: 543, works: 310, category: 'RQ₃ · Critical & Secular-Humanist' },
  { publisher: 'Brill', passages: 526, works: 290, category: 'Academic & Philosophical' },
  { publisher: 'Luther-Verlag', passages: 305, works: 210, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Duncker & Humblot', passages: 287, works: 195, category: 'Academic & Philosophical' },
  { publisher: 'SCM R. Brockhaus', passages: 265, works: 215, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'St. Benno Verlag', passages: 240, works: 190, category: 'RQ₁ · Theological & Confessional' },
  { publisher: 'Gräfe und Unzer (GU)', passages: 220, works: 175, category: 'RQ₂ · Self-Help, Psychology & Hybrid' },
  { publisher: 'J. Kamphausen', passages: 195, works: 155, category: 'RQ₂ · Self-Help, Psychology & Hybrid' },
];

export function inferPublisherCategory(pub: string): string {
  const p = pub.toLowerCase();
  if (
    /herder|vandenhoeck|mohr|kohlhammer|aschendorff|neukirchener|gütersloher|kaiser|evangelisch|echter|grünewald|pustet|patmos|calwer|bonifatius|benziger|tvz|theologisch|bibel|luther|benno|brockhaus|scm|schwabenverlag|brunnen|butzon|bosco|eos|paulinus|wichern|lembeck/.test(
      p
    ) &&
    !/kreuz/.test(p)
  ) {
    return 'RQ₁ · Theological & Confessional';
  }
  if (
    /kösel|koesel|kreuz|klett|gräfe|gu\b|kamphausen|beltz|hogrefe|psychosozial|junfermann|arkana|knaur|goldmann|windpferd|schirner|scorpio|theseus|integral/.test(
      p
    )
  ) {
    return 'RQ₂ · Self-Help, Psychology & Hybrid';
  }
  if (
    /suhrkamp|fischer|beck\b|rowohlt|campus|insel|wallstein|kiepenheuer|wagenbach|alibri|budrich|reclam|hanser|piper|ullstein|dtv|matthes|diaphanes|velbrück|oekom|dietz|vsa|nautilus/.test(
      p
    )
  ) {
    return 'RQ₃ · Critical & Secular-Humanist';
  }
  return 'Academic & Philosophical';
}

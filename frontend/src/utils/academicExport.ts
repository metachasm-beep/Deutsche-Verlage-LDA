/**
 * Academic Export Sanitizers (LaTeX Booktabs, BibTeX .bib, APA 7th).
 *
 * Guarantees compiled `.tex` and `.bib` exports never break XeLaTeX/pdfLaTeX
 * or classic BibTeX on German diacritics, ampersands, multi-underscore bigrams,
 * percent signs, or corporate publisher fallback authors.
 */

const LATEX_ESCAPE_MAP: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  '&': '\\&',
  '%': '\\%',
  '$': '\\$',
  '#': '\\#',
  '_': '\\_',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
  'η': '$\\eta$',
};

/**
 * Escapes ALL occurrences of LaTeX reserved metacharacters and Greek eta globally.
 */
export function escapeLatex(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input).replace(/[\\{}&%$#_~^η]/g, (ch) => LATEX_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Transliterates German diacritics and strips non-ASCII characters so every BibTeX
 * citation key strictly matches `/^[a-z0-9]+$/` (required by classic `bibtex`).
 */
export function toAsciiBibtexKey(
  authorRaw: string | null | undefined,
  yearRaw: string | number | null | undefined,
  suffix = ''
): string {
  const firstToken = String(authorRaw || '')
    .split(',')[0]
    .split(/\s+/)[0]
    .toLowerCase();

  const transliterated = firstToken
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

  const stem = transliterated || 'monograph';
  const yr = String(yearRaw || '2020').replace(/\D/g, '').slice(0, 4) || '2020';
  const cleanSuffix = String(suffix || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${stem}${yr}${cleanSuffix}`;
}

/**
 * Formats a BibTeX `author` field value:
 * - Personal authors are single-braced (`{Habermas, Jürgen}`) with LaTeX escaping.
 * - Missing/`o. V.` authors fall back to the corporate publisher wrapped in double
 *   braces (`{{Vandenhoeck \& Ruprecht}}`) so BibTeX does not invert corporate names.
 */
export function formatBibtexAuthor(
  author: string | null | undefined,
  publisher: string | null | undefined
): string {
  const cleanAuthor = String(author || '').trim();
  const isMissing =
    !cleanAuthor ||
    cleanAuthor.toLowerCase() === 'o. v.' ||
    cleanAuthor.toLowerCase() === 'o.v.' ||
    cleanAuthor.toLowerCase() === 'unknown' ||
    cleanAuthor.toLowerCase() === 'nan';

  if (isMissing) {
    const corp = escapeLatex(String(publisher || 'Unbekannter Verlag').trim());
    return `{{${corp}}}`;
  }
  return `{${escapeLatex(cleanAuthor)}}`;
}

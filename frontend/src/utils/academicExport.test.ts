import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeLatex,
  toAsciiBibtexKey,
  formatBibtexAuthor,
} from './academicExport.ts';

test('escapeLatex escapes ALL occurrences of LaTeX special characters and Greek eta', () => {
  assert.equal(escapeLatex('katholisch_kirche_staat'), 'katholisch\\_kirche\\_staat');
  assert.equal(escapeLatex('Vandenhoeck & Ruprecht & Co.'), 'Vandenhoeck \\& Ruprecht \\& Co.');
  assert.equal(escapeLatex('100% $5 #1 ~a ^2'), '100\\% \\$5 \\#1 \\textasciitilde{}a \\textasciicircum{}2');
  assert.equal(escapeLatex('Seeded (η-Matrix)'), 'Seeded ($\\eta$-Matrix)');
  assert.equal(escapeLatex('{braces} and \\slash'), '\\{braces\\} and \\textbackslash{}slash');
});

test('toAsciiBibtexKey transliterates German umlauts/eszett into pure ASCII citation keys', () => {
  const key1 = toAsciiBibtexKey('Müller, Hans', '2018', 't1d1');
  assert.equal(key1, 'mueller2018t1d1');
  assert.match(key1, /^[a-z0-9]+$/);

  const key2 = toAsciiBibtexKey('Kösel-Verlag', '1999', 't2d3');
  assert.equal(key2, 'koeselverlag1999t2d3');
  assert.match(key2, /^[a-z0-9]+$/);

  const key3 = toAsciiBibtexKey('Groß, Bärbel', '2021', 't3d1');
  assert.equal(key3, 'gross2021t3d1');
  assert.match(key3, /^[a-z0-9]+$/);
});

test('formatBibtexAuthor double-braces corporate publishers and escapes ampersands', () => {
  assert.equal(
    formatBibtexAuthor('o. V.', 'Vandenhoeck & Ruprecht'),
    '{{Vandenhoeck \\& Ruprecht}}'
  );
  assert.equal(
    formatBibtexAuthor('', 'Evangelische Verlagsanstalt'),
    '{{Evangelische Verlagsanstalt}}'
  );
  assert.equal(
    formatBibtexAuthor('Habermas, Jürgen', 'Suhrkamp'),
    '{Habermas, Jürgen}'
  );
});

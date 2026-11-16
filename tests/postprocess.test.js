// Unit tests for the deterministic guards. Run with `npm test`
// (compiles electron/ first, then runs these against electron/dist).
const test = require('node:test');
const assert = require('node:assert/strict');
const pp = require('../electron/dist/postprocess.js');

const RESUME = `PROFESSIONAL SUMMARY
Full-stack engineer with 3 years of experience.

TECHNICAL SKILLS
Languages: Java, TypeScript, C++

CERTIFICATIONS
• AWS Certified Developer
• Oracle Java SE 11

EDUCATION
B.Tech in Computer Science (2017 – 2021)`;

const HEADINGS = ['PROFESSIONAL SUMMARY', 'TECHNICAL SKILLS', 'CERTIFICATIONS', 'EDUCATION'];

test('extractSectionContent slices between headings', () => {
  assert.equal(pp.extractSectionContent(RESUME, 'TECHNICAL SKILLS', HEADINGS), 'Languages: Java, TypeScript, C++');
  assert.equal(pp.extractSectionContent(RESUME, 'EDUCATION', HEADINGS), 'B.Tech in Computer Science (2017 – 2021)');
  assert.equal(pp.extractSectionContent(RESUME, 'MISSING', HEADINGS), '');
});

test('removeExcludedBullets handles symbol-heavy terms like C++ without throwing', () => {
  const text = '• Built a game engine in C++\n• Wrote Java services\nLanguages: C++, Java';
  const out = pp.removeExcludedBullets(text, ['C++']);
  assert.equal(out, '• Wrote Java services\nLanguages: C++, Java');
});

test('removeExcludedBullets matches whole terms only', () => {
  const text = '• Used Java daily\n• Used JavaScript daily';
  assert.equal(pp.removeExcludedBullets(text, ['Java']), '• Used JavaScript daily');
});

test('collapseBlankLines collapses real newlines', () => {
  assert.equal(pp.collapseBlankLines('a\n\n\n\nb'), 'a\n\nb');
});

test('stripPreamble drops model chatter before the first heading', () => {
  assert.equal(pp.stripPreamble('Here is your resume:\nSUMMARY\nText'), 'SUMMARY\nText');
});

test('guardSmallSections re-injects certifications the formatter dropped', () => {
  const formatted = 'CERTIFICATIONS\n• AWS Certified Developer';
  const out = pp.guardSmallSections(RESUME, HEADINGS, formatted, []);
  assert.match(out, /Oracle Java SE 11/);
});

test('guardSmallSections respects exclusions', () => {
  const formatted = 'CERTIFICATIONS\n• AWS Certified Developer';
  const out = pp.guardSmallSections(RESUME, HEADINGS, formatted, ['Oracle']);
  assert.doesNotMatch(out, /Oracle/);
});

test('restoreSummary puts back the verbatim summary', () => {
  const draft = 'PROFESSIONAL SUMMARY\nOriginal wording, 3 years.\n\nEDUCATION\nX';
  const formatted = 'PROFESSIONAL SUMMARY\nReworded by the model.\n\nEDUCATION\nX';
  assert.match(pp.restoreSummary(draft, formatted), /Original wording, 3 years\./);
});

test('sanitizeOutput falls back to the draft when formatting loses content', () => {
  const draft = 'SKILLS\n' + '• Item number one with detail\n'.repeat(10);
  const { text } = pp.sanitizeOutput(draft, 'SKILLS\n• Item', draft, ['SKILLS'], []);
  assert.equal(text.split('\n').length, 11);
});

test('findMissingMetrics reports dropped numbers', () => {
  assert.deepEqual(pp.findMissingMetrics('cut latency 40% for 50K+ users', 'cut latency for users'), ['40%', '50K+']);
});

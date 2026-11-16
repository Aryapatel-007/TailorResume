/**
 * Deterministic post-processing for the resume pipeline.
 *
 * Local models are good at deciding *what* to keep and bad at leaving
 * everything else alone. Every function in this file is a code-level guard
 * that repairs a specific, observed failure mode of the LLM nodes. They are
 * pure functions so they can be unit-tested without a model running.
 */

export const NOT_APPLICABLE = '[Not applicable for this role]';

/** Escapes a string for literal use inside a RegExp. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds a case-insensitive matcher for a whole term. `\b` breaks on terms
 * that end in symbols ("C++", "C#", ".NET"), so word edges are expressed as
 * "not preceded/followed by a letter or digit" instead.
 */
export function termMatcher(term: string, flags = 'i'): RegExp {
  return new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(term.trim())}(?![A-Za-z0-9])`, flags);
}

const BULLET_RE = /^\s*[•\-*–]\s/;

export function isBulletLine(line: string): boolean {
  return BULLET_RE.test(line);
}

/** Collapses three or more consecutive newlines into one blank line. */
export function collapseBlankLines(text: string): string {
  return text.replace(/\n{3,}/g, '\n\n');
}

/** Removes markdown code fences a model sometimes wraps its answer in. */
export function stripCodeFences(text: string): string {
  return text.replace(/^```[a-z]*\s*\n/i, '').replace(/\n```\s*$/, '').trim();
}

/**
 * Returns the body of one section of the master resume: everything between
 * its heading line and the next detected heading.
 */
export function extractSectionContent(masterResume: string, heading: string, allHeadings: string[]): string {
  const currentIndex = allHeadings.indexOf(heading);
  if (currentIndex === -1) return '';

  const startRegex = new RegExp(`^\\s*${escapeRegExp(heading)}\\s*:?\\s*$`, 'im');
  const startMatch = masterResume.match(startRegex);
  if (!startMatch || startMatch.index === undefined) return '';

  const startIndex = startMatch.index + startMatch[0].length;
  const rest = masterResume.substring(startIndex);

  // The next heading that actually occurs after this one ends the section.
  let endIndex = rest.length;
  for (const next of allHeadings.slice(currentIndex + 1)) {
    const endMatch = rest.match(new RegExp(`^\\s*${escapeRegExp(next)}\\s*:?\\s*$`, 'im'));
    if (endMatch && endMatch.index !== undefined) {
      endIndex = endMatch.index;
      break;
    }
  }

  return rest.substring(0, endIndex).trim();
}

/**
 * Deletes bullet lines whose text mentions an explicitly excluded technology.
 * Only bullets are touched: headings, project titles and skill category lines
 * are left for the model to handle, because deleting those breaks structure.
 */
export function removeExcludedBullets(text: string, exclusions: string[] | undefined): string {
  const terms = (exclusions ?? []).map((t) => t.trim()).filter((t) => t.length >= 2);
  if (terms.length === 0) return text;

  const matchers = terms.map((t) => termMatcher(t));
  const kept = text
    .split('\n')
    .filter((line) => !(isBulletLine(line) && matchers.some((m) => m.test(line))));
  return collapseBlankLines(kept.join('\n'));
}

/** Drops any chatter the model wrote before the first ALL-CAPS heading. */
export function stripPreamble(text: string): string {
  const lines = text.split('\n');
  const firstHeadingIndex = lines.findIndex((line) => /^[A-Z][A-Z\s&/]{2,}$/.test(line.trim()));
  return firstHeadingIndex > 0 ? lines.slice(firstHeadingIndex).join('\n') : text;
}

/** Removes horizontal-rule dividers (---, ***, ===). */
export function stripDividers(text: string): string {
  return collapseBlankLines(text.replace(/^\s*([-*=_])\1{2,}\s*$/gm, ''));
}

const META_PREFIXES = ['note:', 'i removed', 'i kept', 'i have', "i've", 'this was', 'not included', 'here is', "here's"];
const META_FRAGMENTS = ['as it is not relevant', 'because it is not', 'was removed because', 'were removed because'];

/** Removes lines where the model explains itself instead of writing the resume. */
export function removeMetaCommentary(text: string): string {
  return text
    .split('\n')
    .filter((line) => {
      const l = line.trim().toLowerCase();
      if (!l) return true;
      if (META_PREFIXES.some((p) => l.startsWith(p))) return false;
      if (META_FRAGMENTS.some((f) => l.includes(f))) return false;
      return true;
    })
    .join('\n');
}

/** Ensures a blank line before each "Title — Company (Dates)" job line. */
export function fixJobSpacing(text: string): string {
  const lines = text.split('\n');
  const result: string[] = [];
  for (const line of lines) {
    const isJobLine = /^[A-Z].*\s[—–-]\s.*\([^)]+\)\s*$/.test(line);
    if (isJobLine && result.length > 0 && result[result.length - 1].trim() !== '') {
      result.push('');
    }
    result.push(line);
  }
  return result.join('\n');
}

/** Keeps the not-applicable tag only directly beneath a "Project (Tech)" title. */
export function fixNotApplicablePlacement(text: string): string {
  const result: string[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === NOT_APPLICABLE) {
      const prev = result.filter((l) => l.trim()).slice(-1)[0] || '';
      if (!/^[A-Z][^\n]+\([^)]+\)$/.test(prev.trim())) continue;
    }
    result.push(line);
  }
  return result.join('\n');
}

/** Rewrites "-" and "*" bullets to "•" so the document uses one style. */
export function normalizeBullets(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/^(\s*)[-*]\s/, '$1• '))
    .join('\n');
}

/** Numbers and metrics present in `before` but missing from `after`. */
export function findMissingMetrics(before: string, after: string): string[] {
  const pattern = /\d+(?:\.\d+)?[K%+]*/g;
  const inputNumbers = before.match(pattern) || [];
  const outputNumbers = new Set(after.match(pattern) || []);
  return [...new Set(inputNumbers.filter((n) => !outputNumbers.has(n)))];
}

/**
 * Certifications and languages are short lists the formatter likes to drop.
 * Any original entry that vanished (and is not excluded) is put back.
 */
export function guardSmallSections(
  masterResume: string,
  detectedHeadings: string[],
  text: string,
  exclusions?: string[],
): string {
  let final = text;
  const matchers = (exclusions ?? []).filter((e) => e.trim().length >= 2).map((e) => termMatcher(e));

  for (const keyword of ['CERT', 'LANG']) {
    const heading = detectedHeadings.find((h) => h.toUpperCase().includes(keyword));
    if (!heading) continue;

    const original = extractSectionContent(masterResume, heading, detectedHeadings);
    const missing = original
      .split('\n')
      .map((l) => l.replace(/^[^a-zA-Z0-9]+/, '').replace(/\r/g, '').trim())
      .filter((l) => l.length > 3 && l !== heading)
      .filter((l) => !matchers.some((m) => m.test(l)))
      .filter((l) => !final.includes(l));

    if (missing.length === 0) continue;

    const lines = final.split('\n');
    const idx = lines.findIndex((l) => l.trim().toUpperCase() === heading.toUpperCase());
    const injected = missing.map((c) => `• ${c}`);
    if (idx !== -1) {
      lines.splice(idx + 1, 0, ...injected);
      final = lines.join('\n');
    } else {
      final += `\n\n${heading}\n${injected.join('\n')}`;
    }
  }
  return final;
}

const SUMMARY_HEADING = /^(?:PROFESSIONAL\s+)?(?:SUMMARY|PROFILE|OBJECTIVE)$/i;
const ANY_HEADING = /^[A-Z][A-Z\s&/]{2,}$/;

function summaryBounds(lines: string[]): [number, number] | null {
  const start = lines.findIndex((l) => SUMMARY_HEADING.test(l.trim()));
  if (start === -1) return null;
  let end = lines.findIndex((l, i) => i > start && ANY_HEADING.test(l.trim()));
  if (end === -1) end = lines.length;
  return [start, end];
}

/** The formatter must never reword the summary; restore it from the tailored draft. */
export function restoreSummary(draft: string, formatted: string): string {
  const draftLines = draft.split('\n');
  const draftBounds = summaryBounds(draftLines);
  if (!draftBounds) return formatted;
  const summary = draftLines.slice(draftBounds[0] + 1, draftBounds[1]).join('\n').trim();
  if (!summary) return formatted;

  const lines = formatted.split('\n');
  const bounds = summaryBounds(lines);
  if (!bounds) return formatted;

  return [...lines.slice(0, bounds[0] + 1), summary, '', ...lines.slice(bounds[1])].join('\n');
}

/**
 * Runs every guard over the formatter's output. `draft` is the assembled,
 * already-tailored resume the formatter received; it is the source of truth
 * for content.
 */
export function sanitizeOutput(
  draft: string,
  formatted: string,
  masterResume: string,
  detectedHeadings: string[],
  exclusions?: string[],
): { text: string; missingMetrics: string[] } {
  // If formatting threw away a meaningful amount of content, distrust it entirely.
  let result = formatted.length < draft.length * 0.85 ? draft : formatted;

  result = stripPreamble(result);
  result = stripDividers(result);
  result = removeMetaCommentary(result);
  result = fixJobSpacing(result);
  result = fixNotApplicablePlacement(result);
  result = removeExcludedBullets(result, exclusions);
  result = normalizeBullets(result);
  result = guardSmallSections(masterResume, detectedHeadings, result, exclusions);
  result = restoreSummary(draft, result);
  result = collapseBlankLines(result).trim();

  return { text: result, missingMetrics: findMissingMetrics(draft, result) };
}

/**
 * Deliverable extraction patterns and negation-aware regex matching helpers.
 */

/**
 * Maximum number of preceding words inspected for a negation cue inside the same clause.
 * Four words catches phrases like "not sure about the budget" without drifting too far.
 */
const NEGATION_LOOKBACK_WORDS = 4;

/**
 * Clause separators that stop negation from bleeding across phrases, e.g.
 * "No deadline yet, but build a 5 page site."
 */
const CLAUSE_BOUNDARY_RE = /[.,;:!?\n]|\b(?:but|however|although|though|yet)\b/gi;

const DELIVERABLE_NOUN_SOURCE =
  "(?:e-?commerce\\s+(?:store|site|website|shop|platform)|web\\s+app|webapp|mobile\\s+app|landing\\s+page|saas\\s+(?:app|platform|product)|website|site|application|app|portfolio|logo|dashboard|platform|store|shop|page|portal|blog|crm|mvp)";

/**
 * Modifier word allowed before a deliverable noun. Stops before conjunctions/prepositions
 * so "build a website and a logo" stays two deliverables instead of one run-on span.
 */
const MODIFIER_WORD_SOURCE = "(?:(?!(?:and|plus|with|for|that|which)\\b)[a-z0-9][\\w-]*,?\\s+)";

/**
 * Patterns capturing explicitly requested deliverable noun phrases.
 * Longer noun alternatives appear before shorter ones so "web app" and "website"
 * are not truncated to "app" or "site".
 *
 * All patterns omit the global (/g) flag so exported instances stay stateless.
 *
 * @type {ReadonlyArray<RegExp>}
 */
export const DELIVERABLE_PATTERNS = Object.freeze([
  new RegExp(
    `\\b(?:build|create|design|develop|make|redesign|rebuild|launch|ship)\\s+(?:(?:a|an|the|my|our)\\s+)?(${MODIFIER_WORD_SOURCE}{0,6}?${DELIVERABLE_NOUN_SOURCE})\\b`,
    "i"
  ),
  new RegExp(
    `\\b(?:need|want|require|looking\\s+for)\\s+(?:a|an|the|my|our)\\s+(${MODIFIER_WORD_SOURCE}{0,6}?${DELIVERABLE_NOUN_SOURCE})\\b`,
    "i"
  ),
]);

/**
 * Pattern matching an additional deliverable chained immediately after a primary
 * deliverable via a conjunction, e.g. "build a website and a logo".
 * Kept separate from `DELIVERABLE_PATTERNS` so standalone clauses like
 * "we already have a site and a logo" are not misclassified as requests.
 */
export const CONJUNCTION_DELIVERABLE_PATTERN = new RegExp(
  `^\\s*(?:,\\s*(?:\\band\\b|\\bplus\\b|&)?|\\band\\b|\\bplus\\b|&)\\s*(?:(?:a|an|the|my|our)\\s+)?(${MODIFIER_WORD_SOURCE}{0,4}?${DELIVERABLE_NOUN_SOURCE})\\b`,
  "i"
);

/**
 * Patterns indicating that a nearby phrase is negated, deferred, or undecided.
 *
 * @type {ReadonlyArray<RegExp>}
 */
export const NEGATION_HINTS = Object.freeze([
  /\bno\b/i,
  /\bnot\b/i,
  /\bnone\b/i,
  /\bnever\b/i,
  /\bneither\b/i,
  /\bnor\b/i,
  /\bwithout\b/i,
  /\bdon['’]t\b/i,
  /\bdoesn['’]t\b/i,
  /\bdidn['’]t\b/i,
  /\bwon['’]t\b/i,
  /\bwouldn['’]t\b/i,
  /\bcan['’]t\b/i,
  /\bcannot\b/i,
  /\bcouldn['’]t\b/i,
  /\bshouldn['’]t\b/i,
  /\bisn['’]t\b/i,
  /\baren['’]t\b/i,
  /\bhaven['’]t\b/i,
  /\bhasn['’]t\b/i,
  /\bunsure\b/i,
  /\bundecided\b/i,
  /\bunknown\b/i,
  /\btbd\b/i,
  /\btba\b/i,
  /\bexclude\b/i,
  /\bexcluding\b/i,
  /\bskip\b/i,
  /\bout\s+of\s+scope\b/i,
  /\binstead\s+of\b/i,
  /\brather\s+than\b/i,
  /\bno\s+idea\b/i,
  /\bnot\s+sure\b/i,
  /\bdo\s+not\s+need\b/i,
  /\bdon['’]t\s+need\b/i,
]);

/**
 * Return the text window immediately preceding `matchIndex`, stopping at the
 * nearest clause boundary and limiting to `NEGATION_LOOKBACK_WORDS` words.
 *
 * @param {string} text
 * @param {number} matchIndex
 * @returns {string}
 */
function getPrecedingWindow(text, matchIndex) {
  const before = text.slice(0, matchIndex);
  let clauseStart = 0;

  CLAUSE_BOUNDARY_RE.lastIndex = 0;
  let boundary;
  while ((boundary = CLAUSE_BOUNDARY_RE.exec(before)) !== null) {
    clauseStart = boundary.index + boundary[0].length;
  }

  const clauseSlice = before.slice(clauseStart).trim();
  if (!clauseSlice) {
    return "";
  }

  const words = clauseSlice.split(/\s+/);
  return words.slice(-NEGATION_LOOKBACK_WORDS).join(" ");
}

/**
 * Check whether a snippet contains any negation cue from `NEGATION_HINTS`.
 *
 * @param {string} snippet
 * @returns {boolean}
 */
function hasNegationCue(snippet) {
  if (!snippet) {
    return false;
  }
  for (const hint of NEGATION_HINTS) {
    const flags = hint.flags.replace("g", "");
    const safeHint = new RegExp(hint.source, flags);
    if (safeHint.test(snippet)) {
      return true;
    }
  }
  return false;
}

/**
 * @typedef {{
 *   match: string,
 *   index: number,
 *   end: number,
 *   groups: string[],
 * }} NegationAwareMatch
 */

/**
 * Run `pattern` across `text` and return all matches that are NOT immediately
 * preceded by a negation cue within the same clause (~3–4 words).
 *
 * Never mutates the caller's RegExp `lastIndex`.
 *
 * @param {string} text
 * @param {RegExp} pattern
 * @returns {NegationAwareMatch[]}
 */
export function matchWithNegation(text, pattern) {
  if (typeof text !== "string" || !(pattern instanceof RegExp)) {
    return [];
  }

  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const globalPattern = new RegExp(pattern.source, flags);
  const results = [];

  let current;
  while ((current = globalPattern.exec(text)) !== null) {
    const matchedText = current[0];
    if (matchedText.length === 0) {
      globalPattern.lastIndex += 1;
      continue;
    }

    const start = current.index;
    const end = start + matchedText.length;
    const preceding = getPrecedingWindow(text, start);

    if (!hasNegationCue(preceding)) {
      results.push({
        match: matchedText,
        index: start,
        end,
        groups: current.slice(1).map((g) => (g === undefined ? "" : g)),
      });
    }
  }

  return results;
}

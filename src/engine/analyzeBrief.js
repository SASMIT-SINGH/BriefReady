/**
 * BriefReady core analysis engine.
 *
 * Pure, zero-dependency, deterministic 6-stage pipeline:
 *   1. Validate & normalize — return an empty result for blank input; keep `original`
 *      untouched for exact quoting and build a lowercase working copy with an index
 *      map back into `original`.
 *   2. Deliverable extraction — match `DELIVERABLE_PATTERNS` against the working copy
 *      (ignoring negated phrases) and emit de-duplicated confirmed deliverable items.
 *   3. Vague-term scan — scan `VAGUE_TERMS` longest-match first so multi-word phrases
 *      take precedence over component words, recording exact original spans.
 *   4. Category audit — evaluate each `CATEGORIES` entry with `matchWithNegation`;
 *      missing categories go to `missing[]`, non-negated hits record confirmed facts.
 *   5. Quote binding — strictly verify `original.slice(span[0], span[1]) === quote`
 *      for every confirmed/unclear item, dropping any item that fails verification.
 *   6. Assembly — build `quotes`, `checklist`, and ordered/de-duplicated `questions`
 *      in the fixed, JSON-serializable BriefResult shape.
 */

import { CATEGORIES, CATEGORY_PRIORITY } from "./categories.js";
import {
  CONJUNCTION_DELIVERABLE_PATTERN,
  DELIVERABLE_PATTERNS,
  matchWithNegation,
} from "./extractors.js";
import { VAGUE_TERMS } from "./lexicon.js";
import { buildQuestions } from "./questions.js";

/**
 * Terms sorted once by length descending, then lexicographically for deterministic
 * longest-match-first scanning.
 *
 * @type {ReadonlyArray<string>}
 */
const SORTED_VAGUE_TERMS = Object.freeze(
  Object.keys(VAGUE_TERMS).sort((a, b) => {
    if (b.length !== a.length) {
      return b.length - a.length;
    }
    return a < b ? -1 : a > b ? 1 : 0;
  })
);

/**
 * @typedef {{
 *   text: string,
 *   quote: string,
 *   span: [number, number],
 *   source: "deliverable" | "category",
 * }} ConfirmedItem
 */

/**
 * @typedef {{
 *   term: string,
 *   why: string,
 *   question: string,
 *   quote: string,
 *   span: [number, number],
 * }} UnclearItem
 */

/**
 * @typedef {{
 *   id: string,
 *   label: string,
 *   toConfirmText: string,
 *   question: string,
 * }} MissingItem
 */

/**
 * @typedef {{
 *   text: string,
 *   span: [number, number],
 *   kind: "confirmed" | "unclear",
 * }} QuoteItem
 */

/**
 * @typedef {{
 *   text: string,
 *   status: "confirmed" | "to_confirm",
 * }} ChecklistItem
 */

/**
 * @typedef {{
 *   empty: boolean,
 *   original: string,
 *   confirmed: ConfirmedItem[],
 *   unclear: UnclearItem[],
 *   missing: MissingItem[],
 *   quotes: QuoteItem[],
 *   checklist: ChecklistItem[],
 *   questions: string[],
 * }} BriefResult
 */

/**
 * Build a lowercase working string together with exact character offset bounds
 * mapping every index in `lower` back to `[origStart, origEnd]` in `original`.
 * Handles rare Unicode characters whose lowercase expansion changes length (e.g. `İ`).
 *
 * @param {string} original
 * @returns {{ lower: string, starts: number[], ends: number[] }}
 */
function buildLowercaseIndex(original) {
  let lower = "";
  const starts = [];
  const ends = [];

  for (let i = 0; i < original.length; i += 1) {
    const ch = original[i];
    const low = ch.toLowerCase();
    for (let j = 0; j < low.length; j += 1) {
      starts.push(i);
      ends.push(i + 1);
    }
    lower += low;
  }

  return { lower, starts, ends };
}

/**
 * Convert a half-open span `[lowerStart, lowerEnd]` in the lowercase working copy
 * to an exact half-open span `[origStart, origEnd]` in `original`.
 *
 * @param {number} lowerStart
 * @param {number} lowerEnd
 * @param {{ starts: number[], ends: number[] }} indexMap
 * @returns {[number, number]}
 */
function toOriginalSpan(lowerStart, lowerEnd, indexMap) {
  if (lowerEnd <= lowerStart || lowerStart < 0 || lowerEnd > indexMap.starts.length) {
    return [0, 0];
  }
  return [indexMap.starts[lowerStart], indexMap.ends[lowerEnd - 1]];
}

/**
 * Escape a literal string for use inside a RegExp.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Test whether a character is ASCII alphanumeric (used for word-boundary checks).
 *
 * @param {string | undefined} ch
 * @returns {boolean}
 */
function isAsciiAlphaNum(ch) {
  if (!ch) {
    return false;
  }
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) || // 0-9
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122)   // a-z
  );
}

/**
 * Collapse internal runs of whitespace into single spaces and trim edges.
 *
 * @param {string} value
 * @returns {string}
 */
function normalizeWhitespace(value) {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Check whether `[start, end]` overlaps any already-claimed span.
 *
 * @param {number} start
 * @param {number} end
 * @param {Array<[number, number]>} claimed
 * @returns {boolean}
 */
function overlapsClaimed(start, end, claimed) {
  for (const [cStart, cEnd] of claimed) {
    if (start < cEnd && end > cStart) {
      return true;
    }
  }
  return false;
}

/**
 * Remove vague modifier terms from a deliverable label so confirmed scope items
 * do not visually contradict entries flagged in `unclear[]`.
 * Always falls back to `cleanPhrase` if stripping would empty the label.
 *
 * @param {string} cleanPhrase
 * @returns {string}
 */
function stripVagueModifiers(cleanPhrase) {
  let result = cleanPhrase;

  for (const term of SORTED_VAGUE_TERMS) {
    const parts = term.split(" ").map(escapeRegExp);
    const re = new RegExp(`(?:^|[^a-zA-Z0-9])(${parts.join("\\s+")})(?=$|[^a-zA-Z0-9])`, "gi");
    result = result.replace(re, (full, captured) => full.slice(0, full.length - captured.length));
  }

  result = result
    .replace(/\s*,\s*/g, ", ")
    .replace(/(?:,\s*){2,}/g, ", ")
    .replace(/^[\s,;-]+|[\s,;-]+$/g, "");
  result = normalizeWhitespace(result);
  return result || cleanPhrase;
}

/**
 * Push a deliverable item (if non-empty, non-overlapping, and unique) and also
 * capture any immediately chained conjunction deliverables ("and a logo").
 *
 * @param {string} original
 * @param {{ lower: string, starts: number[], ends: number[] }} indexMap
 * @param {number} matchStart
 * @param {number} matchEnd
 * @param {string} rawPhrase
 * @param {Set<string>} seenText
 * @param {Array<[number, number]>} claimedSpans
 * @param {ConfirmedItem[]} deliverables
 */
function addDeliverableWithChain(
  original,
  indexMap,
  matchStart,
  matchEnd,
  rawPhrase,
  seenText,
  claimedSpans,
  deliverables
) {
  const span = toOriginalSpan(matchStart, matchEnd, indexMap);
  const quote = original.slice(span[0], span[1]);
  if (!quote || overlapsClaimed(span[0], span[1], claimedSpans)) {
    return;
  }

  const matchedText = indexMap.lower.slice(matchStart, matchEnd);
  const phraseLowerStart = rawPhrase ? matchStart + matchedText.lastIndexOf(rawPhrase) : matchStart;
  const phraseLowerEnd = rawPhrase ? phraseLowerStart + rawPhrase.length : matchEnd;
  const phraseSpan = toOriginalSpan(phraseLowerStart, phraseLowerEnd, indexMap);
  const rawLabel = normalizeWhitespace(original.slice(phraseSpan[0], phraseSpan[1]));
  const cleanPhrase = stripVagueModifiers(rawLabel);
  const normKey = cleanPhrase.toLowerCase();

  if (!normKey || seenText.has(normKey)) {
    return;
  }

  seenText.add(normKey);
  claimedSpans.push(span);
  deliverables.push({
    text: cleanPhrase,
    quote,
    span,
    source: "deliverable",
  });

  // Follow chained deliverables such as "build a website and a logo".
  let cursor = matchEnd;
  while (cursor < indexMap.lower.length) {
    const rest = indexMap.lower.slice(cursor);
    const chained = CONJUNCTION_DELIVERABLE_PATTERN.exec(rest);
    if (!chained || !chained[1]) {
      break;
    }

    const fullLead = chained[0];
    const phrase = chained[1];
    const phraseOffset = fullLead.lastIndexOf(phrase);
    const chainedStart = cursor + phraseOffset;
    const chainedEnd = chainedStart + phrase.length;
    const chainedSpan = toOriginalSpan(chainedStart, chainedEnd, indexMap);
    const chainedQuote = original.slice(chainedSpan[0], chainedSpan[1]);
    const chainedClean = stripVagueModifiers(normalizeWhitespace(chainedQuote));
    const chainedKey = chainedClean.toLowerCase();

    if (chainedQuote && chainedKey && !seenText.has(chainedKey) && !overlapsClaimed(chainedSpan[0], chainedSpan[1], claimedSpans)) {
      seenText.add(chainedKey);
      claimedSpans.push(chainedSpan);
      deliverables.push({
        text: chainedClean,
        quote: chainedQuote,
        span: chainedSpan,
        source: "deliverable",
      });
    }

    cursor += fullLead.length;
  }
}

/**
 * Stage 2: Extract explicitly requested deliverables as confirmed items.
 *
 * @param {string} original
 * @param {{ lower: string, starts: number[], ends: number[] }} indexMap
 * @returns {ConfirmedItem[]}
 */
function extractDeliverables(original, indexMap) {
  const seenText = new Set();
  const claimedSpans = [];
  const deliverables = [];

  for (const pattern of DELIVERABLE_PATTERNS) {
    const matches = matchWithNegation(indexMap.lower, pattern);
    for (const m of matches) {
      addDeliverableWithChain(
        original,
        indexMap,
        m.index,
        m.end,
        m.groups[0] || "",
        seenText,
        claimedSpans,
        deliverables
      );
    }
  }

  return deliverables.sort((a, b) => a.span[0] - b.span[0] || a.span[1] - b.span[1]);
}

/**
 * Stage 3: Scan for vague terms and phrases using longest-match-first precedence.
 *
 * @param {string} original
 * @param {{ lower: string, starts: number[], ends: number[] }} indexMap
 * @returns {UnclearItem[]}
 */
function scanVagueTerms(original, indexMap) {
  const claimedSpans = [];
  const seenTermSpan = new Set();
  const unclear = [];

  for (const term of SORTED_VAGUE_TERMS) {
    const entry = VAGUE_TERMS[term];
    // Allow flexible whitespace inside multi-word phrases (e.g. newlines/double spaces).
    const parts = term.split(" ").map(escapeRegExp);
    const termRe = new RegExp(parts.join("\\s+"), "g");

    let hit;
    while ((hit = termRe.exec(indexMap.lower)) !== null) {
      const lowerStart = hit.index;
      const lowerEnd = lowerStart + hit[0].length;

      if (isAsciiAlphaNum(indexMap.lower[lowerStart - 1]) || isAsciiAlphaNum(indexMap.lower[lowerEnd])) {
        continue;
      }

      const span = toOriginalSpan(lowerStart, lowerEnd, indexMap);
      if (overlapsClaimed(span[0], span[1], claimedSpans)) {
        continue;
      }

      const key = `${term}@${span[0]}:${span[1]}`;
      if (seenTermSpan.has(key)) {
        continue;
      }

      const quote = original.slice(span[0], span[1]);
      if (!quote) {
        continue;
      }

      seenTermSpan.add(key);
      claimedSpans.push(span);
      unclear.push({
        term,
        why: entry.why,
        question: entry.question,
        quote,
        span,
      });
    }
  }

  return unclear.sort((a, b) => a.span[0] - b.span[0] || b.span[1] - a.span[1]);
}

/**
 * Stage 4: Audit required project categories with negation-aware matching.
 *
 * @param {string} original
 * @param {{ lower: string, starts: number[], ends: number[] }} indexMap
 * @returns {{ confirmedFacts: ConfirmedItem[], missing: MissingItem[] }}
 */
function auditCategories(original, indexMap) {
  const priorityRank = new Map(CATEGORY_PRIORITY.map((id, idx) => [id, idx]));
  const confirmedFacts = [];
  const missing = [];
  const seenFactKey = new Set();

  for (const category of CATEGORIES) {
    let bestHit = null;

    for (const pattern of category.patterns) {
      const matches = matchWithNegation(indexMap.lower, pattern);
      for (const m of matches) {
        if (!bestHit || m.index < bestHit.index || (m.index === bestHit.index && m.end > bestHit.end)) {
          bestHit = m;
        }
      }
    }

    if (!bestHit) {
      missing.push({
        id: category.id,
        label: category.label,
        toConfirmText: category.toConfirmText,
        question: category.question,
      });
      continue;
    }

    const span = toOriginalSpan(bestHit.index, bestHit.end, indexMap);
    const quote = original.slice(span[0], span[1]);
    const cleanQuote = normalizeWhitespace(quote);
    const factKey = `${category.id}@${span[0]}:${span[1]}`;

    if (quote && !seenFactKey.has(factKey)) {
      seenFactKey.add(factKey);
      confirmedFacts.push({
        text: `${category.label}: ${cleanQuote}`,
        quote,
        span,
        source: "category",
      });
    }
  }

  missing.sort((a, b) => {
    const aRank = priorityRank.has(a.id) ? priorityRank.get(a.id) : Number.MAX_SAFE_INTEGER;
    const bRank = priorityRank.has(b.id) ? priorityRank.get(b.id) : Number.MAX_SAFE_INTEGER;
    return aRank - bRank;
  });

  confirmedFacts.sort((a, b) => a.span[0] - b.span[0] || a.span[1] - b.span[1]);
  return { confirmedFacts, missing };
}

/**
 * Stage 5: Verify that an item's quote is an exact substring of `original` at `span`.
 *
 * @template {{ quote: string, span: [number, number] }} T
 * @param {string} original
 * @param {T[]} items
 * @returns {T[]}
 */
function verifyQuoteBindings(original, items) {
  const verified = [];

  for (const item of items) {
    if (!item || typeof item.quote !== "string" || !Array.isArray(item.span) || item.span.length !== 2) {
      continue;
    }
    const [start, end] = item.span;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end <= start ||
      end > original.length
    ) {
      continue;
    }
    if (original.slice(start, end) !== item.quote) {
      continue;
    }
    verified.push({
      ...item,
      span: [start, end],
    });
  }

  return verified;
}

/**
 * Analyze a raw client project request and produce a structured, deterministic
 * draft brief separating confirmed requirements, unclear wording, and missing decisions.
 *
 * Never invents details—only quotes, flags, and templates.
 *
 * @param {string} rawText
 * @returns {BriefResult}
 */
export function analyzeBrief(rawText) {
  // Stage 1: Validate & normalize
  const original = typeof rawText === "string" ? rawText : "";
  if (original.trim().length === 0) {
    return {
      empty: true,
      original,
      confirmed: [],
      unclear: [],
      missing: [],
      quotes: [],
      checklist: [],
      questions: [],
    };
  }

  const indexMap = buildLowercaseIndex(original);

  // Stage 2: Deliverable extraction
  const deliverables = extractDeliverables(original, indexMap);

  // Stage 3: Vague-term scan (longest match first)
  const rawUnclear = scanVagueTerms(original, indexMap);

  // Stage 4: Category audit (negation-aware)
  const { confirmedFacts, missing } = auditCategories(original, indexMap);

  // Stage 5: Strict quote binding verification
  const confirmed = verifyQuoteBindings(original, [...deliverables, ...confirmedFacts]).sort(
    (a, b) => a.span[0] - b.span[0] || a.span[1] - b.span[1] || (a.source < b.source ? -1 : a.source > b.source ? 1 : 0)
  );
  const unclear = verifyQuoteBindings(original, rawUnclear);

  // Stage 6: Assembly
  /** @type {QuoteItem[]} */
  const quotes = [
    ...confirmed.map((item) => ({
      text: item.quote,
      span: /** @type {[number, number]} */ ([item.span[0], item.span[1]]),
      kind: /** @type {"confirmed"} */ ("confirmed"),
    })),
    ...unclear.map((item) => ({
      text: item.quote,
      span: /** @type {[number, number]} */ ([item.span[0], item.span[1]]),
      kind: /** @type {"unclear"} */ ("unclear"),
    })),
  ].sort((a, b) => a.span[0] - b.span[0] || a.span[1] - b.span[1] || (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));

  /** @type {ChecklistItem[]} */
  const checklist = [
    ...confirmed.map((item) => ({
      text: item.text,
      status: /** @type {"confirmed"} */ ("confirmed"),
    })),
    ...missing.map((item) => ({
      text: item.toConfirmText,
      status: /** @type {"to_confirm"} */ ("to_confirm"),
    })),
  ];

  const questions = buildQuestions({
    unclear,
    missing,
    priority: CATEGORY_PRIORITY,
  });

  return {
    empty: false,
    original,
    confirmed,
    unclear,
    missing,
    quotes,
    checklist,
    questions,
  };
}

export default analyzeBrief;

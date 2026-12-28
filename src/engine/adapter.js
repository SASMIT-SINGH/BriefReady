/**
 * Pure adapter that maps BriefReady's canonical `BriefResult` (from `analyzeBrief`)
 * into the view-model shape consumed by `index.html`.
 *
 * Keeps zero DOM/Node dependencies so it runs identically in the browser and in Node.
 */

import { CATEGORIES } from "./categories.js";

/** Category ids treated as High priority when missing. */
const HIGH_PRIORITY_CATEGORIES = new Set(["pages", "features", "deadline", "budget"]);

/** Vague terms treated as High priority because they impact schedule, cost, or scope. */
const HIGH_PRIORITY_TERMS = new Set([
  "quickly",
  "asap",
  "as soon as possible",
  "soon",
  "next month",
  "simple",
  "affordable",
  "cheap",
  "budget friendly",
  "budget-friendly",
  "fast",
  "good enough",
  "maybe",
  "reasonable",
]);

const CATEGORY_LABEL_BY_ID = new Map(CATEGORIES.map((c) => [c.id, c.label]));

/**
 * Determine priority badge for a missing category.
 *
 * @param {string} categoryId
 * @returns {"High" | "Medium"}
 */
function getCategoryPriority(categoryId) {
  return HIGH_PRIORITY_CATEGORIES.has(categoryId) ? "High" : "Medium";
}

/**
 * Determine priority badge for a flagged vague term.
 *
 * @param {string} term
 * @returns {"High" | "Medium"}
 */
function getTermPriority(term) {
  return HIGH_PRIORITY_TERMS.has(term.toLowerCase()) ? "High" : "Medium";
}

/**
 * Extract the display category label from a confirmed item.
 *
 * @param {{ text: string, source: "deliverable" | "category" }} item
 * @returns {{ category: string, summary: string }}
 */
function splitConfirmedDisplay(item) {
  if (item.source === "deliverable") {
    return {
      category: "Core Deliverable",
      summary: `Deliver ${item.text}`,
    };
  }
  const sepIdx = item.text.indexOf(": ");
  if (sepIdx !== -1) {
    return {
      category: item.text.slice(0, sepIdx),
      summary: item.text.slice(sepIdx + 2),
    };
  }
  return {
    category: "Confirmed Fact",
    summary: item.text,
  };
}

/**
 * Convert a `BriefResult` produced by `analyzeBrief(rawText)` into the UI model
 * expected by the BriefReady HTML frontend.
 *
 * Preserves exact `[start, end]` character spans so inline source highlights
 * always bind to the exact occurrence in `rawText`.
 *
 * @param {import("./analyzeBrief.js").BriefResult} result
 * @param {number} [elapsedMs=0]
 * @returns {object}
 */
export function toUiBrief(result, elapsedMs = 0) {
  const confirmed = result.confirmed.map((item, idx) => {
    const { category, summary } = splitConfirmedDisplay(item);
    return {
      id: `conf-${item.source}-${idx}`,
      category,
      summary,
      quote: item.quote,
      span: [item.span[0], item.span[1]],
      source: item.source,
    };
  });

  const unclear = result.unclear.map((item, idx) => ({
    id: `unc-${idx}`,
    term: item.quote,
    normalizedTerm: item.term,
    quote: item.quote,
    span: [item.span[0], item.span[1]],
    reason: item.why,
    question: item.question,
    priority: getTermPriority(item.term),
  }));

  const missing = result.missing.map((item) => ({
    id: `miss-${item.id}`,
    categoryId: item.id,
    category: item.label || CATEGORY_LABEL_BY_ID.get(item.id) || item.id,
    status: "To be confirmed",
    toConfirmText: item.toConfirmText,
    question: item.question,
    priority: getCategoryPriority(item.id),
  }));

  const checklist = result.checklist.map((item, idx) => ({
    id: `chk-${idx}`,
    text: item.text,
    confirmed: item.status === "confirmed",
    checked: false,
  }));

  // Prioritized, de-duplicated client questions (High first, keeping engine order within tier)
  const seen = new Set();
  const questions = [];
  const pushQ = (text, priority, sourceLabel) => {
    const cleaned = typeof text === "string" ? text.trim() : "";
    if (!cleaned || seen.has(cleaned)) return;
    seen.add(cleaned);
    questions.push({
      id: `q-${questions.length}`,
      text: cleaned,
      priority,
      sourceLabel,
      included: true,
    });
  };

  missing.filter((m) => m.priority === "High").forEach((m) => pushQ(m.question, "High", `Missing: ${m.category}`));
  unclear.filter((u) => u.priority === "High").forEach((u) => pushQ(u.question, "High", `Unclear: "${u.term}"`));
  missing.filter((m) => m.priority !== "High").forEach((m) => pushQ(m.question, "Medium", `Missing: ${m.category}`));
  unclear.filter((u) => u.priority !== "High").forEach((u) => pushQ(u.question, "Medium", `Unclear: "${u.term}"`));

  return {
    empty: result.empty,
    rawText: result.original,
    totalCategories: CATEGORIES.length,
    confirmed,
    unclear,
    missing,
    quotes: result.quotes,
    checklist,
    questions,
    elapsedMs: Math.max(0.1, elapsedMs).toFixed(1),
  };
}

export default toUiBrief;

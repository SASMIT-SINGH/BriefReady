/**
 * Question ordering and deduplication for BriefReady analysis output.
 */

import { CATEGORY_PRIORITY } from "./categories.js";

/**
 * Build an ordered, de-duplicated list of client clarification questions.
 *
 * Order:
 * 1. Questions for unclear terms, sorted by first appearance in the source text.
 * 2. Questions for missing categories, sorted by `priority` (default: `CATEGORY_PRIORITY`).
 *
 * Identical question strings (after trimming) appear only once.
 *
 * @param {{
 *   unclear?: Array<{ question?: string, span?: [number, number] }>,
 *   missing?: Array<{ id?: string, question?: string }>,
 *   priority?: ReadonlyArray<string>,
 * }} params
 * @returns {string[]}
 */
export function buildQuestions({ unclear = [], missing = [], priority = CATEGORY_PRIORITY } = {}) {
  const rank = new Map();
  priority.forEach((id, idx) => {
    if (!rank.has(id)) {
      rank.set(id, idx);
    }
  });

  const sortedUnclear = unclear
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const aStart = Array.isArray(a.item.span) ? a.item.span[0] : Number.MAX_SAFE_INTEGER;
      const bStart = Array.isArray(b.item.span) ? b.item.span[0] : Number.MAX_SAFE_INTEGER;
      if (aStart !== bStart) {
        return aStart - bStart;
      }
      const aEnd = Array.isArray(a.item.span) ? a.item.span[1] : Number.MAX_SAFE_INTEGER;
      const bEnd = Array.isArray(b.item.span) ? b.item.span[1] : Number.MAX_SAFE_INTEGER;
      if (aEnd !== bEnd) {
        return bEnd - aEnd;
      }
      return a.idx - b.idx;
    });

  const sortedMissing = missing
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const aRank = rank.has(a.item.id) ? rank.get(a.item.id) : Number.MAX_SAFE_INTEGER;
      const bRank = rank.has(b.item.id) ? rank.get(b.item.id) : Number.MAX_SAFE_INTEGER;
      if (aRank !== bRank) {
        return aRank - bRank;
      }
      return a.idx - b.idx;
    });

  const seen = new Set();
  const questions = [];

  for (const { item } of sortedUnclear) {
    const q = typeof item.question === "string" ? item.question.trim() : "";
    if (q && !seen.has(q)) {
      seen.add(q);
      questions.push(q);
    }
  }

  for (const { item } of sortedMissing) {
    const q = typeof item.question === "string" ? item.question.trim() : "";
    if (q && !seen.has(q)) {
      seen.add(q);
      questions.push(q);
    }
  }

  return questions;
}

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import analyzeBrief, { analyzeBrief as namedAnalyzeBrief } from "./analyzeBrief.js";
import { CATEGORIES, CATEGORY_PRIORITY } from "./categories.js";
import { DELIVERABLE_PATTERNS, NEGATION_HINTS, matchWithNegation } from "./extractors.js";
import { VAGUE_TERMS } from "./lexicon.js";
import { buildQuestions } from "./questions.js";
import { toUiBrief } from "./adapter.js";

/**
 * Assert that every confirmed item, unclear item, and quote points to an exact
 * substring of `result.original` at its reported `[start, end]` span.
 */
function assertQuoteIntegrity(result) {
  for (const item of result.confirmed) {
    assert.ok(Array.isArray(item.span) && item.span.length === 2, "confirmed span must be a pair");
    assert.equal(
      result.original.slice(item.span[0], item.span[1]),
      item.quote,
      `confirmed quote mismatch for "${item.quote}"`
    );
  }
  for (const item of result.unclear) {
    assert.ok(Array.isArray(item.span) && item.span.length === 2, "unclear span must be a pair");
    assert.equal(
      result.original.slice(item.span[0], item.span[1]),
      item.quote,
      `unclear quote mismatch for "${item.quote}"`
    );
  }
  for (const item of result.quotes) {
    assert.ok(Array.isArray(item.span) && item.span.length === 2, "quote span must be a pair");
    assert.equal(
      result.original.slice(item.span[0], item.span[1]),
      item.text,
      `quotes[] mismatch for "${item.text}"`
    );
    assert.ok(item.kind === "confirmed" || item.kind === "unclear");
  }
}

describe("BriefReady engine", () => {
  it("exports analyzeBrief as both named and default export", () => {
    assert.equal(analyzeBrief, namedAnalyzeBrief);
  });

  it("analyzes 'Build a modern website quickly.' with expected confirmed, unclear, missing, and exact quotes", () => {
    const input = "Build a modern website quickly.";
    const result = analyzeBrief(input);

    assert.equal(result.empty, false);
    assert.equal(result.original, input);

    const hasWebsite = result.confirmed.some(
      (item) => item.source === "deliverable" && item.text.toLowerCase().includes("website")
    );
    assert.ok(hasWebsite, "confirmed should contain a website deliverable");

    const unclearTerms = result.unclear.map((item) => item.term);
    assert.ok(unclearTerms.includes("modern"), "unclear should include 'modern'");
    assert.ok(unclearTerms.includes("quickly"), "unclear should include 'quickly'");

    const missingIds = result.missing.map((item) => item.id);
    for (const id of ["pages", "features", "content", "deadline", "budget", "dod"]) {
      assert.ok(missingIds.includes(id), `missing should include '${id}'`);
    }

    // Unclear items must not be listed as confirmed in the checklist.
    const confirmedChecklist = result.checklist.filter((c) => c.status === "confirmed");
    const toConfirmChecklist = result.checklist.filter((c) => c.status === "to_confirm");
    assert.equal(confirmedChecklist.length, result.confirmed.length);
    assert.equal(toConfirmChecklist.length, result.missing.length);

    assertQuoteIntegrity(result);
    assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
  });

  it("returns empty result shape for empty and whitespace-only inputs", () => {
    for (const input of ["", "   ", "\n\t  \n"]) {
      const result = analyzeBrief(input);
      assert.deepEqual(result, {
        empty: true,
        original: input,
        confirmed: [],
        unclear: [],
        missing: [],
        quotes: [],
        checklist: [],
        questions: [],
      });
    }
  });

  it("is 100% deterministic across repeated calls", () => {
    const input =
      "Please build a modern, responsive 5 page website ASAP.\n" +
      "Budget is $3,000 and we will provide the copy. Not sure about deadline.";
    const first = analyzeBrief(input);
    const second = analyzeBrief(input);
    assert.deepEqual(first, second);
    assert.equal(JSON.stringify(first), JSON.stringify(second));
  });

  it("maintains strict quote integrity across varied inputs, casing, punctuation, and Unicode", () => {
    const samples = [
      "Build a modern website quickly.",
      "  Create a CLEAN, sleek dashboard ASAP!  ",
      "No deadline yet, but build a 5 page site.\nHosted on Vercel with login.",
      "İnternational client wants a USER FRIENDLY portfolio and a logo, high-quality, soon.",
      "Design a landing page inspired by Figma mockups; budget around 2500 USD; sign-off after 2 rounds of revisions.",
    ];

    for (const sample of samples) {
      const result = analyzeBrief(sample);
      assert.equal(result.empty, false);
      assertQuoteIntegrity(result);
    }
  });

  it("suppresses negated categories while keeping non-negated facts", () => {
    const input = "No deadline yet, but build a 5 page site.";
    const result = analyzeBrief(input);

    const missingIds = result.missing.map((item) => item.id);
    assert.ok(missingIds.includes("deadline"), "deadline must remain missing when negated");
    assert.ok(!missingIds.includes("pages"), "pages must be detected from '5 page'");

    const pageFact = result.confirmed.find(
      (item) => item.source === "category" && item.quote.toLowerCase().includes("5 page")
    );
    assert.ok(pageFact, "confirmed should include a category quote containing '5 page'");
    assertQuoteIntegrity(result);
  });

  it("suppresses negated features and budgets without mutating RegExp lastIndex", () => {
    const pattern = /\blogin\b/gi;
    pattern.lastIndex = 5;
    const matches = matchWithNegation("We don't need login, just a contact page with login later.", pattern);
    assert.equal(pattern.lastIndex, 5, "matchWithNegation must not mutate caller lastIndex");
    assert.equal(matches.length, 1);
    assert.equal(matches[0].match, "login");
    assert.ok(matches[0].index > 30);

    const brief = analyzeBrief("Not sure about budget and don't need login.");
    const missingIds = brief.missing.map((item) => item.id);
    assert.ok(missingIds.includes("budget"));
    assert.ok(missingIds.includes("features"));
  });

  it("matches multi-word vague phrases using longest-match precedence", () => {
    const input = "Please make it user friendly and as soon as possible.";
    const result = analyzeBrief(input);
    const terms = result.unclear.map((item) => item.term);

    assert.ok(terms.includes("user friendly"), "should include 'user friendly'");
    assert.ok(terms.includes("as soon as possible"), "should include 'as soon as possible'");
    assert.ok(!terms.includes("soon"), "should not separately emit 'soon' inside 'as soon as possible'");
    assertQuoteIntegrity(result);
  });

  it("deduplicates identical questions and orders unclear before missing by priority", () => {
    const input = "Make it state of the art, state-of-the-art, user friendly, and user-friendly.";
    const result = analyzeBrief(input);
    const uniqueCount = new Set(result.questions).size;
    assert.equal(result.questions.length, uniqueCount, "questions must contain no duplicates");

    // Verify missing-category questions appear in CATEGORY_PRIORITY order after unclear ones.
    const ordered = buildQuestions({
      unclear: [
        { question: "Second?", span: [10, 15] },
        { question: "First?", span: [2, 6] },
        { question: "First?", span: [20, 24] },
      ],
      missing: [
        { id: "hosting", question: "Where hosted?" },
        { id: "pages", question: "How many pages?" },
        { id: "First?", question: "First?" },
      ],
      priority: CATEGORY_PRIORITY,
    });
    assert.deepEqual(ordered, ["First?", "Second?", "How many pages?", "Where hosted?"]);
  });

  it("exposes required lexicon terms, categories, patterns, and negation hints", () => {
    const requiredTerms = [
      "modern",
      "quickly",
      "soon",
      "asap",
      "simple",
      "clean",
      "nice",
      "professional",
      "user-friendly",
      "affordable",
      "cheap",
      "responsive",
      "scalable",
      "robust",
      "sleek",
      "minimal",
      "fast",
      "easy",
      "intuitive",
      "user friendly",
      "as soon as possible",
      "high quality",
      "state of the art",
      "look and feel",
    ];
    for (const term of requiredTerms) {
      assert.ok(Object.hasOwn(VAGUE_TERMS, term), `lexicon missing '${term}'`);
      assert.ok(VAGUE_TERMS[term].why.length > 0);
      assert.ok(VAGUE_TERMS[term].question.length > 0);
    }

    const categoryIds = CATEGORIES.map((c) => c.id);
    assert.deepEqual(CATEGORY_PRIORITY, [
      "pages",
      "features",
      "content",
      "deadline",
      "design",
      "budget",
      "dod",
      "hosting",
    ]);
    for (const id of CATEGORY_PRIORITY) {
      assert.ok(categoryIds.includes(id), `CATEGORIES missing '${id}'`);
    }

    assert.ok(Array.isArray(DELIVERABLE_PATTERNS) && DELIVERABLE_PATTERNS.length > 0);
    assert.ok(Array.isArray(NEGATION_HINTS) && NEGATION_HINTS.length > 0);
  });

  it("strips vague modifiers from confirmed deliverable labels while keeping exact quotes", () => {
    const result = analyzeBrief("Build a modern, sleek 5-page website quickly.");
    const deliverable = result.confirmed.find((item) => item.source === "deliverable");
    assert.ok(deliverable);
    assert.equal(deliverable.text, "5-page website");
    assert.equal(deliverable.quote, "Build a modern, sleek 5-page website");
    assert.ok(result.unclear.some((item) => item.term === "modern"));
    assert.ok(result.unclear.some((item) => item.term === "sleek"));
    assertQuoteIntegrity(result);
  });

  it("captures chained conjunction deliverables without false-positiving on standalone clauses", () => {
    const chained = analyzeBrief("Build a website and a logo, plus a mobile app.");
    const deliverableTexts = chained.confirmed
      .filter((item) => item.source === "deliverable")
      .map((item) => item.text.toLowerCase());
    assert.deepEqual(deliverableTexts, ["website", "logo", "mobile app"]);
    assertQuoteIntegrity(chained);

    const standalone = analyzeBrief("We already have a site and a logo.");
    assert.equal(
      standalone.confirmed.filter((item) => item.source === "deliverable").length,
      0
    );
  });

  it("detects common real-world phrasings for pages, features, deadline, and budget", () => {
    const input = "Launch an e-commerce store with about us, FAQ, around 5k budget, by this Friday.";
    const result = analyzeBrief(input);
    const missingIds = result.missing.map((item) => item.id);
    assert.ok(!missingIds.includes("pages"), "should detect 'about us' / 'FAQ'");
    assert.ok(!missingIds.includes("features"), "should detect 'e-commerce'");
    assert.ok(!missingIds.includes("budget"), "should detect 'around 5k'");
    assert.ok(!missingIds.includes("deadline"), "should detect 'this Friday'");
    assertQuoteIntegrity(result);
  });

  it("adapts engine output to the HTML UI view-model cleanly for all demo samples", () => {
    const chatSample =
      "Hey! We need a clean, simple landing page + contact form and maybe a blog ASAP. Keep it affordable and user-friendly. Let's launch next month!";
    const chatResult = analyzeBrief(chatSample);
    const chatUi = toUiBrief(chatResult, 0.4);

    assert.equal(chatUi.rawText, chatSample);
    assert.equal(chatUi.totalCategories, CATEGORIES.length);
    assert.ok(chatUi.unclear.some((u) => u.normalizedTerm === "maybe"));
    assert.ok(chatUi.unclear.some((u) => u.normalizedTerm === "next month"));
    assert.ok(chatUi.missing.some((m) => m.categoryId === "deadline"), "'next month' must stay missing/unclear");
    for (const u of chatUi.unclear) {
      assert.equal(chatSample.slice(u.span[0], u.span[1]), u.quote);
    }
    for (const c of chatUi.confirmed) {
      assert.equal(chatSample.slice(c.span[0], c.span[1]), c.quote);
    }

    const detailedSample =
      "Build a 5-page marketing website (Home, About, Services, Pricing, Contact) with a contact form and CMS blog. Client will provide all copy and images by Jan 10. Final launch deadline is Feb 15, 2027. Definition of done: mobile-responsive, Lighthouse score above 90, and deployed to Vercel.";
    const detailedResult = analyzeBrief(detailedSample);
    const detailedMissing = detailedResult.missing.map((m) => m.id);
    for (const id of ["pages", "features", "content", "deadline", "dod", "hosting"]) {
      assert.ok(!detailedMissing.includes(id), `detailed sample should detect '${id}'`);
    }
    assert.ok(detailedMissing.includes("budget"));
    assert.ok(detailedMissing.includes("design"));
    assertQuoteIntegrity(detailedResult);
  });
});

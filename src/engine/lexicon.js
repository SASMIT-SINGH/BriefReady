/**
 * Lexicon of vague, subjective, or underspecified terms commonly found in client briefs.
 *
 * Each key MUST be lowercase. Multi-word and hyphenated variants are included so the
 * longest-match scanner prefers specific phrases over their component words.
 *
 * @typedef {{ why: string, question: string }} VagueTermEntry
 */

/** @type {Readonly<Record<string, VagueTermEntry>>} */
export const VAGUE_TERMS = Object.freeze({
  // Multi-word and hyphenated phrases (matched ahead of shorter single words)
  "as soon as possible": {
    why: "Gives no concrete date, milestone, or urgency tier for scheduling.",
    question: "What specific calendar date do you need this delivered or launched by?",
  },
  "state of the art": {
    why: "Does not specify which technologies, standards, or benchmarks define success.",
    question: "Are there specific technologies, integrations, or quality benchmarks you expect us to meet?",
  },
  "state-of-the-art": {
    why: "Does not specify which technologies, standards, or benchmarks define success.",
    question: "Are there specific technologies, integrations, or quality benchmarks you expect us to meet?",
  },
  "easy to use": {
    why: "Usability depends on who the target users are and what core tasks they need to finish.",
    question: "Who are the primary users, and what are the top two or three tasks they must complete effortlessly?",
  },
  "best in class": {
    why: "Implies a comparison without naming competitors or measurable standards.",
    question: "Which competitor products or examples represent the standard you want to match?",
  },
  "user friendly": {
    why: "Does not define the target audience, accessibility bar, or key user flows.",
    question: "Who will use this most often, and are there specific accessibility or usability goals to hit?",
  },
  "user-friendly": {
    why: "Does not define the target audience, accessibility bar, or key user flows.",
    question: "Who will use this most often, and are there specific accessibility or usability goals to hit?",
  },
  "look and feel": {
    why: "References visual style without naming colors, typography, or example sites.",
    question: "Can you share two or three reference sites or brand guidelines that capture the visual direction you want?",
  },
  "high quality": {
    why: "Quality is subjective unless tied to acceptance criteria, testing, or polish expectations.",
    question: "What specific standards—such as visual polish, test coverage, or performance—define a high-quality result for you?",
  },
  "high-quality": {
    why: "Quality is subjective unless tied to acceptance criteria, testing, or polish expectations.",
    question: "What specific standards—such as visual polish, test coverage, or performance—define a high-quality result for you?",
  },
  "cutting edge": {
    why: "Does not clarify whether you mean visual style, newest frameworks, or specific capabilities.",
    question: "Which specific modern capabilities or visual trends are important to include?",
  },
  "cutting-edge": {
    why: "Does not clarify whether you mean visual style, newest frameworks, or specific capabilities.",
    question: "Which specific modern capabilities or visual trends are important to include?",
  },
  "world class": {
    why: "Sets an open-ended expectation without measurable scope or reference benchmarks.",
    question: "Which existing products or measurable criteria best represent the bar you have in mind?",
  },
  "world-class": {
    why: "Sets an open-ended expectation without measurable scope or reference benchmarks.",
    question: "Which existing products or measurable criteria best represent the bar you have in mind?",
  },
  "budget friendly": {
    why: "Signals cost sensitivity without stating an actual budget ceiling or priority trade-offs.",
    question: "What is your target budget range, and which features could be deferred to stay within it?",
  },
  "budget-friendly": {
    why: "Signals cost sensitivity without stating an actual budget ceiling or priority trade-offs.",
    question: "What is your target budget range, and which features could be deferred to stay within it?",
  },
  "next level": {
    why: "Expresses ambition without describing concrete upgrades over the current state.",
    question: "What concrete improvements would make this feel like a clear step up for your users?",
  },
  "good enough": {
    why: "Leaves unclear which defects or omissions are acceptable for an initial release.",
    question: "Which requirements are must-haves for launch, and what can safely wait for a later phase?",
  },

  // Single words
  modern: {
    why: "Means different things visually and technically—from layout trends to current frameworks.",
    question: "Could you share two or three examples of sites or apps whose visual style feels modern to you?",
  },
  quickly: {
    why: "Signals urgency without specifying a delivery date or turnaround window.",
    question: "What specific deadline or target launch window are you working toward?",
  },
  soon: {
    why: "Provides no concrete timeframe, which can mean days, weeks, or months.",
    question: "When you say soon, what exact date or week do you need the project completed?",
  },
  asap: {
    why: "Indicates high urgency without defining a concrete deadline or what can be cut to move faster.",
    question: "What is the earliest date you need this live, and is scope flexible to hit that date?",
  },
  simple: {
    why: "Does not specify whether simplicity means fewer pages, fewer features, or a minimalist design.",
    question: "Which core pages or features must be included so we can keep the scope simple and focused?",
  },
  clean: {
    why: "Describes a subjective aesthetic that could mean whitespace, restrained color, or minimal content.",
    question: "Do you have reference examples that show the level of visual simplicity and layout density you prefer?",
  },
  nice: {
    why: "Gives no actionable direction on visual style, tone, or polish level.",
    question: "What specific qualities or visual references would make the final result look right to you?",
  },
  professional: {
    why: "Varies widely by industry—from corporate and formal to understated and editorial.",
    question: "What brand tone or industry examples reflect the professional image you want to convey?",
  },
  affordable: {
    why: "Does not state an actual price ceiling or budget band.",
    question: "What budget range feels affordable for this project?",
  },
  cheap: {
    why: "Signals low cost without identifying which features or polish levels can be reduced.",
    question: "What is your maximum budget, and which items are highest priority within it?",
  },
  responsive: {
    why: "Leaves open which devices, breakpoints, and mobile-specific behaviors must be supported.",
    question: "Which devices and screen sizes should we prioritize and test (for example, mobile, tablet, and desktop)?",
  },
  scalable: {
    why: "Does not quantify expected traffic, users, data volume, or future feature growth.",
    question: "What expected traffic, user count, or growth horizon should the architecture support?",
  },
  robust: {
    why: "Does not define reliability requirements such as uptime, error handling, backups, or security.",
    question: "What reliability, security, or error-handling requirements are most critical for this project?",
  },
  sleek: {
    why: "Describes a subjective look without concrete references for palette, typography, or motion.",
    question: "Are there specific designs, color palettes, or animations that represent the sleek style you want?",
  },
  minimal: {
    why: "Could refer to restrained visual styling or a reduced set of features and copy.",
    question: "Should minimal apply only to the visual design, or also to keeping features and content concise?",
  },
  fast: {
    why: "Gives no measurable performance target or distinction between build speed and load speed.",
    question: "Do you mean fast delivery on the schedule, fast page load performance, or both—and what target do you have?",
  },
  easy: {
    why: "Does not clarify whether ease applies to end users, content editors, or maintenance.",
    question: "Who needs this to be easy for—end visitors, your team editing content, or future developers?",
  },
  intuitive: {
    why: "Usability intuition depends on what workflows your users already expect.",
    question: "Which user flows or tasks are most important to keep effortless without instructions?",
  },
  seamless: {
    why: "Does not specify which transitions, integrations, or edge cases must feel unified.",
    question: "Which specific steps or third-party integrations need to work smoothly together?",
  },
  polished: {
    why: "Does not identify the expected level of micro-interactions, QA, or visual refinement.",
    question: "What specific finish—such as animations, responsive tweaks, or QA rounds—do you expect before launch?",
  },
  flexible: {
    why: "Leaves unclear what parts of the product or design need to change easily over time.",
    question: "Which elements—such as page layouts, pricing, or integrations—will your team need to change frequently?",
  },
  engaging: {
    why: "Does not explain what keeps visitors engaged, such as interactivity, video, or clear calls to action.",
    question: "What action should visitors take, and do you want interactive elements, media, or copy-led storytelling?",
  },
  trendy: {
    why: "Visual trends shift rapidly and vary across audiences and industries.",
    question: "Which current sites or brands reflect the style you consider trendy for your audience?",
  },
  fresh: {
    why: "Gives no concrete contrast with any existing site or brand direction.",
    question: "What feels outdated today, and what examples show the fresh direction you want instead?",
  },
  lightweight: {
    why: "Does not specify page-weight limits, dependency constraints, or reduced feature scope.",
    question: "Do you mean a smaller bundle/fast load time, minimal dependencies, or a pared-down feature set?",
  },
  reasonable: {
    why: "Sets no concrete boundary for cost, timeline, or revision count.",
    question: "What specific budget or timeline range would feel reasonable for this scope?",
  },
  pop: {
    why: "Describes visual emphasis without indicating color contrast, typography, or focal points.",
    question: "Which call to action or section should stand out most visually on the page?",
  },
  maybe: {
    why: "Leaves feature commitment undecided—it is unclear whether this belongs in v1 or a later phase.",
    question: "Should optional items marked \"maybe\" be included in this phase or deferred to phase 2?",
  },
  "next month": {
    why: "Gives a broad calendar window without a concrete launch or handoff date.",
    question: "Which exact date next month do you need the final deliverable live?",
  },
});

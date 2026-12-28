/**
 * Required project-brief categories and their detection patterns.
 *
 * All patterns are case-insensitive and intentionally omit the global (/g) flag so
 * exported RegExp instances remain stateless. Callers that need multiple matches
 * should run them through `matchWithNegation`.
 *
 * @typedef {{
 *   id: string,
 *   label: string,
 *   patterns: RegExp[],
 *   question: string,
 *   toConfirmText: string,
 * }} BriefCategory
 */

/** @type {ReadonlyArray<string>} */
export const CATEGORY_PRIORITY = Object.freeze([
  "pages",
  "features",
  "content",
  "deadline",
  "design",
  "budget",
  "dod",
  "hosting",
]);

/** @type {ReadonlyArray<BriefCategory>} */
export const CATEGORIES = Object.freeze([
  {
    id: "pages",
    label: "Pages / Screens",
    patterns: [
      /\b\d+\s*[-–]?\s*pages?\b/i,
      /\b\d+\s*[-–]?\s*screens?\b/i,
      /\b\d+\s*[-–]?\s*views?\b/i,
      /\bhome\s*page\b/i,
      /\blanding\s+page\b/i,
      /\bcontact\s+page\b/i,
      /\babout\s+page\b/i,
      /\bpricing\s+page\b/i,
      /\bblog\s+page\b/i,
      /\bfaq\s+page\b/i,
      /\bcheckout\s+page\b/i,
      /\bproduct\s+pages?\b/i,
      /\bportfolio\s+page\b/i,
      /\babout\s+us\b/i,
      /\bcontact\s+us\b/i,
      /\bpricing\s+(?:section|table|tiers?)\b/i,
      /\bprivacy\s+policy\b/i,
      /\bterms\s+(?:of\s+service|and\s+conditions)\b/i,
      /\bfaq\b/i,
      /\bmulti[- ]?page\b/i,
      /\bsingle[- ]?page\b/i,
    ],
    question: "How many pages or screens are needed, and what should each one be?",
    toConfirmText: "To be confirmed: page count and which pages",
  },
  {
    id: "features",
    label: "Features / Functionality",
    patterns: [
      /\b(?:login|log in|sign[- ]?in|sign[- ]?up|auth(?:entication)?|user accounts?)\b/i,
      /\b(?:contact|intake|feedback|signup)\s+form\b/i,
      /\b(?:payment|checkout|stripe|paypal|billing|subscriptions?|shopping cart|cart)\b/i,
      /\b(?:search|filter(?:ing)?|sorting|pagination)\b/i,
      /\b(?:cms|admin panel|analytics|notifications?|messaging|live chat|chat)\b/i,
      /\b(?:booking|calendar|scheduling|appointments?)\b/i,
      /\b(?:api|webhooks?|integrations?|database|file upload|csv export|newsletter)\b/i,
      /\b(?:dark mode|multi[- ]?language|i18n|localization)\b/i,
      /\b(?:e-?commerce|inventory|reviews?|email notifications?|role[- ]based access)\b/i,
    ],
    question: "Which specific features or interactive flows are required (for example, forms, login, search, or payments)?",
    toConfirmText: "To be confirmed: required features and functionality",
  },
  {
    id: "content",
    label: "Content Ownership",
    patterns: [
      /\b(?:copy|text|images|photos|videos|assets|media|brand assets|content)\s+(?:is|are|will be)?\s*(?:provided|supplied|ready|included|written|delivered)\b/i,
      /\b(?:we|i|client|you|team)\s+(?:will|can|should)?\s*(?:provide|supply|write|draft|create|send|deliver)\s+(?:the\s+|our\s+|my\s+|all\s+)?(?:copy|text|content|images|photos|videos|assets|logo)\b/i,
      /\bcontent\s+(?:ownership|responsibility|migration|writing|creation)\b/i,
      /\bcopywriting\b/i,
      /\bstock\s+(?:photos?|images?|videos?)\b/i,
      /\bplaceholder\s+(?:text|copy|content|images?)\b/i,
    ],
    question: "Who will provide the final text copy, images, and brand assets—and when will they be ready?",
    toConfirmText: "To be confirmed: who provides copy, images, and assets",
  },
  {
    id: "deadline",
    label: "Deadline",
    patterns: [
      /\bby\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b(?:\s+\d{1,2}(?:st|nd|rd|th)?)?(?:,?\s+\d{4})?/i,
      /\bby\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next\s+(?:week|month|quarter|year)|end\s+of\s+(?:the\s+)?(?:week|month|quarter|year)|eow|eom)\b/i,
      /\b(?:this|next)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week)\b/i,
      /\bend\s+of\s+(?:the\s+)?(?:week|month|quarter|year|q[1-4])\b/i,
      /\b(?:deadline|due\s+date|target\s+date|launch\s+date|go[- ]?live\s+date)\b/i,
      /\b(?:within|in)\s+\d+\s*(?:days?|weeks?|months?|hours?)\b/i,
      /\b\d{4}-\d{2}-\d{2}\b/,
      /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/,
      /\bQ[1-4]\s+\d{4}\b/i,
    ],
    question: "What is your target launch or delivery deadline, and are there any interim review milestones?",
    toConfirmText: "To be confirmed: delivery deadline and milestones",
  },
  {
    id: "budget",
    label: "Budget",
    patterns: [
      /[$€£¥]\s?\d[\d,]*(?:\.\d{1,2})?(?:\s*k)?\b/i,
      /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|eur|gbp|inr|cad|aud|dollars?|euros?|pounds?|rupees?)\b/i,
      /\bbudget(?:\s+of|\s+is|\s+around|\s+range)?\b/i,
      /\bunder\s+\d[\d,]*k?\b/i,
      /\b(?:around|about|up\s+to|max(?:imum)?|under)\s+[$€£¥]?\d[\d,]*(?:\.\d{1,2})?\s*k\b/i,
      /\b\d+(?:\.\d+)?k\s+budget\b/i,
      /\bfixed[- ]?price\b/i,
      /\bhourly\s+rate\b/i,
      /\bprice\s+range\b/i,
    ],
    question: "What is your budget or approved price range for this project?",
    toConfirmText: "To be confirmed: budget range",
  },
  {
    id: "dod",
    label: "Definition of Done",
    patterns: [
      /\bdefinition\s+of\s+done\b/i,
      /\bacceptance\s+criteria\b/i,
      /\bsign[- ]?off\b/i,
      /\bsuccess\s+(?:criteria|metrics?)\b/i,
      /\bdeliverables?\s+(?:list|include|are)\b/i,
      /\b(?:approved|accepted|complete|done)\s+when\b/i,
      /\bhand[- ]?off\b/i,
      /\b\d+\s+rounds?\s+of\s+revisions?\b/i,
      /\bapproval\s+process\b/i,
    ],
    question: "How will we confirm the project is finished and approved (acceptance criteria, sign-off, and revision rounds)?",
    toConfirmText: "To be confirmed: definition of done and sign-off criteria",
  },
  {
    id: "design",
    label: "Design References",
    patterns: [
      /\bfigma\b/i,
      /\bsketch\s+file\b/i,
      /\bwireframes?\b/i,
      /\bmockups?\b/i,
      /\bprototypes?\b/i,
      /\bbrand\s+(?:guidelines?|guide|kit|book|colors?|palette)\b/i,
      /\bstyle\s+guide\b/i,
      /\bdesign\s+(?:system|file|references?|examples?|inspiration)\b/i,
      /\binspired\s+by\b/i,
      /\breference\s+(?:sites?|websites?|links?|examples?)\b/i,
    ],
    question: "Do you have existing brand guidelines, wireframes, or reference websites we should follow?",
    toConfirmText: "To be confirmed: design references and brand guidelines",
  },
  {
    id: "hosting",
    label: "Hosting / Deployment",
    patterns: [
      /\b(?:vercel|netlify|cloudflare|aws|amazon web services|azure|gcp|google cloud|heroku|digitalocean|render|fly\.io|railway|github pages|wordpress|webflow|shopify|wix|squarespace)\b/i,
      /\b(?:hosting|hosted|self[- ]?host(?:ed)?|deployment|deploy(?:ed|ing)?|cloud|docker|ci\/cd)\b/i,
      /\b(?:custom domain|domain|dns|ssl|https|tls)\b/i,
      /\b(?:staging|production)\s+(?:env(?:ironment)?|server|site)\b/i,
    ],
    question: "Where should this be hosted or deployed, and who manages the domain and hosting accounts?",
    toConfirmText: "To be confirmed: hosting platform and deployment ownership",
  },
]);

// Lightweight, dependency-free text analysis utilities.
// No external AI/LLM calls — pure local heuristics (TF-IDF cosine similarity,
// keyword scoring). Good enough for MVP triage assistance without network access.

const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "been", "to", "of", "in", "on",
  "for", "and", "or", "it", "this", "that", "with", "as", "at", "by", "from", "then",
  "i", "you", "we", "they", "he", "she", "it's", "its", "your", "my", "our", "can",
  "will", "would", "could", "should", "has", "have", "had", "not", "no", "yes", "but",
  "so", "if", "when", "there", "here", "which", "what", "how", "do", "does", "did",
]);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9']+/g) || []).filter(
    (t) => t.length > 1 && !STOPWORDS.has(t)
  );
}

function termFrequency(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  return tf;
}

/** Cosine similarity between the term-frequency vectors of two texts (0..1). */
export function textSimilarity(a: string, b: string): number {
  const tfA = termFrequency(tokenize(a));
  const tfB = termFrequency(tokenize(b));
  if (tfA.size === 0 || tfB.size === 0) return 0;

  let dot = 0;
  for (const [term, freqA] of tfA) {
    const freqB = tfB.get(term);
    if (freqB) dot += freqA * freqB;
  }
  const normA = Math.sqrt([...tfA.values()].reduce((s, v) => s + v * v, 0));
  const normB = Math.sqrt([...tfB.values()].reduce((s, v) => s + v * v, 0));
  if (normA === 0 || normB === 0) return 0;
  return dot / (normA * normB);
}

const SEVERITY_KEYWORDS: Record<string, string[]> = {
  CRITICAL: [
    "rce", "remote code execution", "arbitrary code execution", "privilege escalation",
    "root access", "full account takeover", "auth bypass", "authentication bypass",
    "sql injection", "sqli", "command injection", "deserialization", "pre-auth",
    "unauthenticated", "admin takeover", "ssrf to internal", "wildcard dns",
  ],
  HIGH: [
    "xss", "cross-site scripting", "csrf", "ssrf", "idor", "broken access control",
    "account takeover", "session hijack", "path traversal", "directory traversal",
    "file upload", "sensitive data exposure", "secret key", "api key leak", "token leak",
  ],
  MEDIUM: [
    "information disclosure", "open redirect", "clickjacking", "rate limit", "enumeration",
    "misconfiguration", "verbose error", "stack trace", "cors misconfiguration",
  ],
  LOW: [
    "missing header", "security header", "best practice", "self-xss", "ui bug",
    "cosmetic", "outdated library", "version disclosure", "banner grabbing",
  ],
};

const SEVERITY_ORDER = ["NONE", "LOW", "MEDIUM", "HIGH", "CRITICAL"];

/** Suggest a severity from report text by matching known vulnerability-class keywords. */
export function suggestSeverity(text: string): { severity: string; matchedKeywords: string[] } {
  const lower = text.toLowerCase();
  let best = "NONE";
  const matched: string[] = [];

  for (const level of ["CRITICAL", "HIGH", "MEDIUM", "LOW"]) {
    for (const kw of SEVERITY_KEYWORDS[level]) {
      if (lower.includes(kw)) {
        matched.push(kw);
        if (SEVERITY_ORDER.indexOf(level) > SEVERITY_ORDER.indexOf(best)) {
          best = level;
        }
      }
    }
  }
  return { severity: best, matchedKeywords: matched };
}

/** Extract bare domains/hosts mentioned in text (e.g. from URLs or plain mentions). */
export function extractDomains(text: string): string[] {
  const urlDomains = [...text.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1].toLowerCase());
  const bareDomains = [...text.matchAll(/\b([a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?)\b/gi)].map((m) =>
    m[1].toLowerCase()
  );
  return [...new Set([...urlDomains, ...bareDomains])];
}

function domainMatchesScopeEntry(domain: string, scopeEntry: string): boolean {
  const cleaned = scopeEntry.trim().toLowerCase().replace(/^\*\./, "");
  if (!cleaned) return false;
  // Match only if `domain` IS `cleaned` or a subdomain of it — never the reverse
  // (e.g. "acme.com" must not match a scope entry of "staging.acme.com").
  return domain === cleaned || domain.endsWith(`.${cleaned}`);
}

export interface ScopeCheckResult {
  verdict: "IN_SCOPE" | "OUT_OF_SCOPE" | "UNCLEAR";
  mentionedDomains: string[];
  reason: string;
}

/** Best-effort check of whether domains mentioned in a report match a program's declared scope. */
export function checkScope(reportText: string, scope: string, outOfScope?: string | null): ScopeCheckResult {
  const mentioned = extractDomains(reportText);
  if (mentioned.length === 0) {
    return { verdict: "UNCLEAR", mentionedDomains: [], reason: "No domain/URL found in the report text." };
  }

  const scopeEntries = scope.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  const outEntries = (outOfScope || "").split(/[,\n]/).map((s) => s.trim()).filter(Boolean);

  const outOfScopeHits = mentioned.filter((d) => outEntries.some((e) => domainMatchesScopeEntry(d, e)));
  if (outOfScopeHits.length > 0) {
    return {
      verdict: "OUT_OF_SCOPE",
      mentionedDomains: mentioned,
      reason: `Mentions ${outOfScopeHits.join(", ")}, which matches the program's out-of-scope list.`,
    };
  }

  const inScopeHits = mentioned.filter((d) => scopeEntries.some((e) => domainMatchesScopeEntry(d, e)));
  if (inScopeHits.length > 0) {
    return {
      verdict: "IN_SCOPE",
      mentionedDomains: mentioned,
      reason: `Mentions ${inScopeHits.join(", ")}, which matches the program's scope.`,
    };
  }

  return {
    verdict: "UNCLEAR",
    mentionedDomains: mentioned,
    reason: `Mentions ${mentioned.join(", ")}, none of which clearly match the declared scope — worth a manual check.`,
  };
}

export interface QualityResult {
  score: number; // 0-100
  flags: string[];
}

const VAGUE_PHRASES = [
  "please check", "found a vulnerability", "something is wrong", "not secure",
  "please fix", "i think there is a bug", "could be an issue",
];

/** Heuristic quality score for a report, to help triagers prioritize. */
export function scoreQuality(description: string, stepsToReproduce: string): QualityResult {
  let score = 100;
  const flags: string[] = [];

  if (description.trim().length < 40) {
    score -= 25;
    flags.push("Description is very short.");
  }
  if (stepsToReproduce.trim().length < 30) {
    score -= 25;
    flags.push("Steps to reproduce are very short.");
  }
  const hasNumberedSteps = /(^|\n)\s*(\d+[\.\)]|step\s*\d+)/i.test(stepsToReproduce);
  if (!hasNumberedSteps && stepsToReproduce.split(/\n|\. /).length < 2) {
    score -= 15;
    flags.push("Steps don't look numbered/sequential — hard to follow.");
  }
  const hasUrlOrPath = /(https?:\/\/|\/[a-z0-9_-]+)/i.test(stepsToReproduce + description);
  if (!hasUrlOrPath) {
    score -= 10;
    flags.push("No URL or endpoint path mentioned.");
  }
  const lowerAll = (description + " " + stepsToReproduce).toLowerCase();
  const vagueHit = VAGUE_PHRASES.find((p) => lowerAll.includes(p));
  if (vagueHit) {
    score -= 15;
    flags.push(`Contains vague language ("${vagueHit}") instead of concrete detail.`);
  }

  score = Math.max(0, Math.min(100, score));
  if (flags.length === 0) flags.push("Looks well-structured.");
  return { score, flags };
}

/** Naive extractive summary: first N sentences, capped to a max length. */
export function summarize(text: string, maxSentences = 2, maxChars = 220): string {
  const sentences = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/);
  let out = sentences.slice(0, maxSentences).join(" ");
  if (out.length > maxChars) out = out.slice(0, maxChars - 1).trimEnd() + "…";
  return out;
}

import { Router } from "express";
import { z } from "zod";
import { db } from "../db";
import { requireAuth, requireRole, AuthedRequest } from "../middleware/auth";
import { textSimilarity, suggestSeverity, checkScope, scoreQuality, summarize } from "../analysis/textUtils";
import { parseManifest, matchAdvisories, getRoadmapNote } from "../analysis/advisoryMatch";

const router = Router();

const analyzeSchema = z.object({
  programId: z.string().min(1),
  title: z.string().default(""),
  description: z.string().default(""),
  stepsToReproduce: z.string().default(""),
});

const DUPLICATE_THRESHOLD = 0.35;

/**
 * Runs all local heuristic checks (duplicate detection, severity suggestion,
 * scope check, quality score) against a draft report, without saving anything.
 * Used by the submit form to show live feedback before the hacker submits.
 */
router.post("/report-preview", requireAuth, requireRole("HACKER"), (req: AuthedRequest, res) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
  const { programId, title, description, stepsToReproduce } = parsed.data;

  const program = db.prepare("SELECT * FROM programs WHERE id = ?").get(programId) as any;
  if (!program) return res.status(404).json({ error: "Program not found" });
  // Mirror the same active-program gate as POST /reports — without it, this
  // endpoint would let any hacker probe a draft/paused/closed program for other
  // hackers' report titles/status and the program's manifest-derived advisory
  // data, even though submitting to it is (correctly) already blocked.
  if (program.status !== "ACTIVE") {
    return res.status(400).json({ error: "This program is not currently accepting reports" });
  }

  const combinedText = `${title} ${description} ${stepsToReproduce}`;

  // Duplicate detection: compare against existing reports in the same program.
  const existing = db
    .prepare("SELECT id, title, description, status FROM reports WHERE programId = ?")
    .all(programId) as any[];

  let bestMatch: { id: string; title: string; status: string; score: number } | null = null;
  for (const r of existing) {
    const score = textSimilarity(`${title} ${description}`, `${r.title} ${r.description}`);
    if (score >= DUPLICATE_THRESHOLD && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { id: r.id, title: r.title, status: r.status, score };
    }
  }

  const severitySuggestion = suggestSeverity(combinedText);
  const scopeCheck = checkScope(combinedText, program.scope, program.outOfScope);
  const quality = description || stepsToReproduce ? scoreQuality(description, stepsToReproduce) : null;
  const summary = description.length > 240 ? summarize(description) : null;

  // USP 1 + USP 4 preview: let the hacker see a known-advisory flag and any
  // roadmap context before they even submit, same as the other live checks.
  const manifest = parseManifest(program.dependencyManifest);
  const advisoryMatch = matchAdvisories(manifest, combinedText);
  const roadmapNote = getRoadmapNote(manifest, combinedText);

  res.json({
    duplicate: bestMatch,
    suggestedSeverity: severitySuggestion.severity,
    matchedSeverityKeywords: severitySuggestion.matchedKeywords,
    scope: scopeCheck,
    quality,
    summary,
    knownAdvisory: advisoryMatch
      ? {
          cveId: advisoryMatch.advisory.cveId,
          title: advisoryMatch.advisory.title,
          severity: advisoryMatch.advisory.severity,
          packageName: advisoryMatch.matchedPackage,
          confidence: advisoryMatch.confidence,
        }
      : null,
    roadmapNote,
  });
});

export default router;

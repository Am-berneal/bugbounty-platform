import { Router } from "express";
import { z } from "zod";
import { db, newId } from "../db";
import { requireAuth, requireRole, AuthedRequest } from "../middleware/auth";
import { textSimilarity, suggestSeverity, checkScope, scoreQuality } from "../analysis/textUtils";
import { parseManifest, matchAdvisories, getRoadmapNote, findAffectedPrograms } from "../analysis/advisoryMatch";
import { computeEngagement } from "../analysis/engagement";

const router = Router();
const DUPLICATE_THRESHOLD = 0.35;

function serializeReport<T extends { qualityFlags?: string | null; status: string; createdAt: string; lastCompanyResponseAt?: string | null }>(
  row: T
): T & { engagement: ReturnType<typeof computeEngagement> } {
  if (!row) return row as any;
  return {
    ...row,
    qualityFlags: (row as any).qualityFlags ? JSON.parse((row as any).qualityFlags) : null,
    engagement: computeEngagement({
      status: row.status,
      createdAt: row.createdAt,
      lastCompanyResponseAt: row.lastCompanyResponseAt ?? null,
    }),
  };
}

function reportWithAccessCheck(reportId: string, user: { id: string; role: string }) {
  const report = db
    .prepare(
      `SELECT r.*, p.companyUserId, p.title as programTitle, p.openTriageMode, p.dependencyManifest as programManifest
       FROM reports r JOIN programs p ON p.id = r.programId
       WHERE r.id = ?`
    )
    .get(reportId) as any;
  if (!report) return { report: null, allowed: false };
  const allowed = user.role === "ADMIN" || report.hackerId === user.id || report.companyUserId === user.id;
  return { report, allowed };
}

function logTriage(
  reportId: string,
  actorId: string | null,
  actorRole: string | null,
  action: string,
  note: string | null,
  visibility: "public" | "internal" = "public"
) {
  db.prepare(
    `INSERT INTO triage_log (id, reportId, actorId, actorRole, action, note, visibility) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(newId("tlog"), reportId, actorId, actorRole, action, note, visibility);
}

// List reports: hackers see their own; companies see reports on their programs
router.get("/", requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (user.role === "HACKER") {
    const rows = db
      .prepare(
        `SELECT r.*, p.title as programTitle
         FROM reports r JOIN programs p ON p.id = r.programId
         WHERE r.hackerId = ? ORDER BY r.createdAt DESC`
      )
      .all(user.id);
    return res.json((rows as any[]).map(serializeReport));
  }
  if (user.role === "COMPANY") {
    const rows = db
      .prepare(
        `SELECT r.*, p.title as programTitle, u.name as hackerName
         FROM reports r
         JOIN programs p ON p.id = r.programId
         JOIN users u ON u.id = r.hackerId
         WHERE p.companyUserId = ? ORDER BY r.createdAt DESC`
      )
      .all(user.id);
    return res.json((rows as any[]).map(serializeReport));
  }
  const rows = db.prepare(`SELECT * FROM reports ORDER BY createdAt DESC`).all();
  res.json((rows as any[]).map(serializeReport));
});

// Lightweight natural-language-ish search: parses simple filter tokens out of a
// free-text query (severity:, status:, unpaid, "older than N days") and treats
// whatever's left as a full-text match against title/description.
router.get("/search", requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const q = String(req.query.q || "").trim();

  const filters: { field: string; value: string }[] = [];
  let remaining = q;

  const severityMatch = remaining.match(/severity:\s*(\w+)/i);
  if (severityMatch) {
    filters.push({ field: "severity", value: severityMatch[1].toUpperCase() });
    remaining = remaining.replace(severityMatch[0], "");
  }
  const statusMatch = remaining.match(/status:\s*(\w+)/i);
  if (statusMatch) {
    filters.push({ field: "status", value: statusMatch[1].toUpperCase() });
    remaining = remaining.replace(statusMatch[0], "");
  }
  let unpaid = false;
  if (/\bunpaid\b|\bno reward\b|\bnot paid\b/i.test(remaining)) {
    unpaid = true;
    remaining = remaining.replace(/\bunpaid\b|\bno reward\b|\bnot paid\b/i, "");
  }
  let olderThanDays: number | null = null;
  const olderMatch = remaining.match(/older than (\d+)\s*days?/i);
  if (olderMatch) {
    olderThanDays = Number(olderMatch[1]);
    remaining = remaining.replace(olderMatch[0], "");
  }
  const freeText = remaining.replace(/\s+/g, " ").trim();

  let baseSql: string;
  let baseParams: any[];
  if (user.role === "HACKER") {
    baseSql = `SELECT r.*, p.title as programTitle FROM reports r JOIN programs p ON p.id = r.programId WHERE r.hackerId = ?`;
    baseParams = [user.id];
  } else if (user.role === "COMPANY") {
    baseSql = `SELECT r.*, p.title as programTitle, u.name as hackerName FROM reports r JOIN programs p ON p.id = r.programId JOIN users u ON u.id = r.hackerId WHERE p.companyUserId = ?`;
    baseParams = [user.id];
  } else {
    baseSql = `SELECT r.* FROM reports r WHERE 1=1`;
    baseParams = [];
  }

  const interpreted: string[] = [];
  for (const f of filters) {
    if (f.field === "severity") {
      // Match either the hacker-declared severity or the suggested one, since
      // many reports are searched before a human has set the official severity.
      baseSql += ` AND (r.severity = ? OR r.suggestedSeverity = ?)`;
      baseParams.push(f.value, f.value);
    } else {
      baseSql += ` AND r.${f.field} = ?`;
      baseParams.push(f.value);
    }
    interpreted.push(`${f.field} = ${f.value}`);
  }
  if (unpaid) {
    baseSql += ` AND r.rewardAmount IS NOT NULL AND r.paidAt IS NULL`;
    interpreted.push("unpaid rewards only");
  }
  if (olderThanDays !== null) {
    baseSql += ` AND r.createdAt <= datetime('now', ?)`;
    baseParams.push(`-${olderThanDays} days`);
    interpreted.push(`older than ${olderThanDays} days`);
  }
  if (freeText) {
    baseSql += ` AND (r.title LIKE ? OR r.description LIKE ?)`;
    baseParams.push(`%${freeText}%`, `%${freeText}%`);
    interpreted.push(`text contains "${freeText}"`);
  }
  baseSql += ` ORDER BY r.createdAt DESC`;

  const rows = db.prepare(baseSql).all(...baseParams);
  res.json({ interpreted, results: (rows as any[]).map(serializeReport) });
});

router.get("/:id", requireAuth, (req: AuthedRequest, res) => {
  const { report, allowed } = reportWithAccessCheck(String(req.params.id), req.user!);
  if (!report) return res.status(404).json({ error: "Report not found" });
  if (!allowed) return res.status(403).json({ error: "You do not have access to this report" });

  const comments = db
    .prepare(
      `SELECT c.*, u.name as authorName, u.role as authorRole
       FROM comments c JOIN users u ON u.id = c.authorId
       WHERE c.reportId = ? ORDER BY c.createdAt ASC`
    )
    .all(String(req.params.id));

  const attachments = db
    .prepare(
      `SELECT id, reportId, filename, mimetype, sizeBytes, extractedText, createdAt
       FROM attachments WHERE reportId = ? ORDER BY createdAt ASC`
    )
    .all(String(req.params.id));

  let duplicateOf: { id: string; title: string; status: string } | null = null;
  if (report.duplicateOfId) {
    duplicateOf = db
      .prepare("SELECT id, title, status FROM reports WHERE id = ?")
      .get(report.duplicateOfId) as any;
  }

  let knownAdvisory = null;
  if (report.knownAdvisoryId) {
    knownAdvisory = db.prepare("SELECT * FROM advisories WHERE id = ?").get(report.knownAdvisoryId);
  }

  // USP 5 — Open Triage governance: the reporting hacker only sees 'internal'
  // triage-log entries when the program has opted into open triage mode;
  // the company/admin always sees everything for their own programs.
  const isCompanyOrAdmin = req.user!.role === "ADMIN" || req.user!.id === report.companyUserId;
  const triageLogRows = db
    .prepare(
      `SELECT t.*, u.name as actorName FROM triage_log t LEFT JOIN users u ON u.id = t.actorId
       WHERE t.reportId = ? ORDER BY t.createdAt ASC`
    )
    .all(String(req.params.id)) as any[];
  const triageLog = isCompanyOrAdmin
    ? triageLogRows
    : triageLogRows.filter((t) => t.visibility === "public" || report.openTriageMode);

  res.json({
    ...serializeReport(report),
    comments,
    attachments,
    duplicateOf,
    knownAdvisory,
    openTriageMode: !!report.openTriageMode,
    triageLog,
  });
});

const createSchema = z.object({
  programId: z.string().min(1),
  title: z.string().min(3),
  description: z.string().min(10),
  stepsToReproduce: z.string().min(5),
  severity: z.enum(["NONE", "LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("NONE"),
});

router.post("/", requireAuth, requireRole("HACKER"), (req: AuthedRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid input" });
  }
  const d = parsed.data;
  const program = db.prepare("SELECT * FROM programs WHERE id = ?").get(d.programId) as any;
  if (!program) return res.status(404).json({ error: "Program not found" });
  if (program.status !== "ACTIVE") {
    return res.status(400).json({ error: "This program is not currently accepting reports" });
  }

  const id = newId("rep");
  const combinedText = `${d.title} ${d.description} ${d.stepsToReproduce}`;

  // Run local heuristic analysis and persist the results alongside the report
  // so triagers see them immediately without recomputing on every view.
  const existing = db
    .prepare("SELECT id, title, description FROM reports WHERE programId = ?")
    .all(d.programId) as any[];
  let duplicateOfId: string | null = null;
  let duplicateScore: number | null = null;
  for (const r of existing) {
    const score = textSimilarity(`${d.title} ${d.description}`, `${r.title} ${r.description}`);
    if (score >= DUPLICATE_THRESHOLD && (duplicateScore === null || score > duplicateScore)) {
      duplicateOfId = r.id;
      duplicateScore = score;
    }
  }
  const severitySuggestion = suggestSeverity(combinedText);
  const scopeCheck = checkScope(combinedText, program.scope, program.outOfScope);
  const quality = scoreQuality(d.description, d.stepsToReproduce);

  // USP 1 — Known-Vulnerability Cross-Reference Engine: match this program's
  // declared dependency manifest (and the report text as a fallback) against
  // the seeded advisory feed, and auto-flag the report if something matches.
  const manifest = parseManifest(program.dependencyManifest);
  const advisoryMatch = matchAdvisories(manifest, combinedText);
  const knownAdvisoryId = advisoryMatch?.advisory.id ?? null;
  const knownAdvisoryNote = advisoryMatch
    ? `Matches known advisory ${advisoryMatch.advisory.cveId ?? ""} for ${advisoryMatch.matchedPackage}${
        advisoryMatch.matchedVersion ? ` @ ${advisoryMatch.matchedVersion}` : ""
      } (${advisoryMatch.confidence === "manifest" ? "confirmed via declared dependency manifest" : "inferred from report text"}): ${
        advisoryMatch.advisory.title
      }`
    : null;

  // USP 4 — Roadmap-aware context: surface any seeded upstream roadmap/maintainer
  // posture notes for packages this report touches, alongside the severity suggestion.
  const roadmapNote = getRoadmapNote(manifest, combinedText);

  db.prepare(
    `INSERT INTO reports
      (id, programId, hackerId, title, description, stepsToReproduce, severity,
       suggestedSeverity, qualityScore, qualityFlags, scopeVerdict, scopeReason,
       duplicateOfId, duplicateScore, knownAdvisoryId, knownAdvisoryNote, roadmapNote)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    d.programId,
    req.user!.id,
    d.title,
    d.description,
    d.stepsToReproduce,
    d.severity,
    severitySuggestion.severity,
    quality.score,
    JSON.stringify(quality.flags),
    scopeCheck.verdict,
    scopeCheck.reason,
    duplicateOfId,
    duplicateScore,
    knownAdvisoryId,
    knownAdvisoryNote,
    roadmapNote
  );

  // USP 5 — seed the public triage-log timeline with the submission event.
  logTriage(id, req.user!.id, "HACKER", "SUBMITTED", "Report submitted", "public");
  if (advisoryMatch) {
    logTriage(
      id,
      null,
      null,
      "ADVISORY_MATCH",
      `Auto-flagged against known advisory feed: ${advisoryMatch.advisory.cveId ?? advisoryMatch.advisory.title}`,
      "public"
    );
  }

  // USP 3 — Dependency-wide blast-radius fan-out: if the matched package+version
  // is also declared by other programs on the platform, alert those companies.
  if (advisoryMatch && advisoryMatch.confidence === "manifest" && advisoryMatch.matchedVersion) {
    const affectedPrograms = findAffectedPrograms(
      advisoryMatch.matchedPackage,
      advisoryMatch.advisory.affectedBelow,
      d.programId
    );
    for (const ap of affectedPrograms) {
      db.prepare(
        `INSERT INTO fanout_alerts (id, programId, sourceReportId, packageName, affectedVersion, message)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        newId("fan"),
        ap.id,
        id,
        advisoryMatch.matchedPackage,
        advisoryMatch.matchedVersion,
        `A report on another program flagged ${advisoryMatch.matchedPackage} (${advisoryMatch.advisory.cveId ?? "known issue"}: ${
          advisoryMatch.advisory.title
        }). Your program "${ap.title}" declares the same dependency in an affected range — you may want to check your own exposure.`
      );
    }
  }

  const row = db.prepare("SELECT * FROM reports WHERE id = ?").get(id);
  res.status(201).json(serializeReport(row as any));
});

const updateSchema = z.object({
  status: z
    .enum(["SUBMITTED", "TRIAGING", "ACCEPTED", "DUPLICATE", "INFORMATIVE", "NOT_APPLICABLE", "RESOLVED", "REJECTED"])
    .optional(),
  severity: z.enum(["NONE", "LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  rewardAmount: z.number().int().nonnegative().nullable().optional(),
  markPaid: z.boolean().optional(),
});

// Companies triage: update status/severity/reward. Only the owning company can do this.
router.patch("/:id", requireAuth, requireRole("COMPANY", "ADMIN"), (req: AuthedRequest, res) => {
  const { report, allowed } = reportWithAccessCheck(String(req.params.id), req.user!);
  if (!report) return res.status(404).json({ error: "Report not found" });
  if (!allowed) return res.status(403).json({ error: "You do not own the program for this report" });

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid input" });
  }
  const d = parsed.data;

  const status = d.status ?? report.status;
  const severity = d.severity ?? report.severity;
  const rewardAmount = d.rewardAmount !== undefined ? d.rewardAmount : report.rewardAmount;
  const paidAt = d.markPaid ? new Date().toISOString() : report.paidAt;

  // USP 2 — every company triage action counts as engagement, resetting the
  // report's liveness clock (used by computeEngagement/computeResponsiveness).
  db.prepare(
    `UPDATE reports SET status=?, severity=?, rewardAmount=?, paidAt=?, lastCompanyResponseAt=datetime('now'), updatedAt=datetime('now') WHERE id=?`
  ).run(status, severity, rewardAmount, paidAt, String(req.params.id));

  // USP 5 — append public, hacker-visible entries for anything that actually changed.
  if (d.status && d.status !== report.status) {
    logTriage(String(req.params.id), req.user!.id, req.user!.role, "STATUS_CHANGE", `Status changed to ${d.status}`, "public");
  }
  if (d.severity && d.severity !== report.severity) {
    logTriage(
      String(req.params.id),
      req.user!.id,
      req.user!.role,
      "SEVERITY_CHANGE",
      `Severity changed to ${d.severity}`,
      "public"
    );
  }
  if (d.markPaid) {
    logTriage(String(req.params.id), req.user!.id, req.user!.role, "PAID", `Marked as paid ($${rewardAmount ?? 0})`, "public");
  }

  const row = db.prepare("SELECT * FROM reports WHERE id = ?").get(String(req.params.id));
  res.json(serializeReport(row as any));
});

const triageNoteSchema = z.object({ note: z.string().min(1) });

// USP 5 — Open Triage governance mode. Companies can leave an internal triage
// note (e.g. "downgraded severity because X isn't externally reachable"). It's
// always visible to the company/admin; it only reaches the reporting hacker
// when the program has opted into openTriageMode (checked in GET /reports/:id).
router.post("/:id/triage-notes", requireAuth, requireRole("COMPANY", "ADMIN"), (req: AuthedRequest, res) => {
  const { report, allowed } = reportWithAccessCheck(String(req.params.id), req.user!);
  if (!report) return res.status(404).json({ error: "Report not found" });
  if (!allowed) return res.status(403).json({ error: "You do not own the program for this report" });

  const parsed = triageNoteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "A note is required" });

  db.prepare(`UPDATE reports SET lastCompanyResponseAt=datetime('now') WHERE id=?`).run(String(req.params.id));
  logTriage(String(req.params.id), req.user!.id, req.user!.role, "NOTE", parsed.data.note, "internal");

  res.status(201).json({ ok: true });
});

const commentSchema = z.object({ body: z.string().min(1) });

router.post("/:id/comments", requireAuth, (req: AuthedRequest, res) => {
  const { report, allowed } = reportWithAccessCheck(String(req.params.id), req.user!);
  if (!report) return res.status(404).json({ error: "Report not found" });
  if (!allowed) return res.status(403).json({ error: "You do not have access to this report" });

  const parsed = commentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Comment body is required" });

  const id = newId("cmt");
  db.prepare(`INSERT INTO comments (id, reportId, authorId, body) VALUES (?, ?, ?, ?)`).run(
    id,
    String(req.params.id),
    req.user!.id,
    parsed.data.body
  );
  // USP 2 — a company comment also counts as engagement for the liveness clock.
  if (req.user!.role === "COMPANY" || req.user!.role === "ADMIN") {
    db.prepare(`UPDATE reports SET lastCompanyResponseAt=datetime('now') WHERE id=?`).run(String(req.params.id));
  }
  const row = db
    .prepare(
      `SELECT c.*, u.name as authorName, u.role as authorRole FROM comments c JOIN users u ON u.id=c.authorId WHERE c.id=?`
    )
    .get(id);
  res.status(201).json(row);
});

export default router;

import { Router } from "express";
import { z } from "zod";
import { db, newId } from "../db";
import { requireAuth, requireRole, optionalAuth, AuthedRequest } from "../middleware/auth";
import { computeResponsiveness } from "../analysis/engagement";

const router = Router();

function serializeProgram<T extends { openTriageMode?: number | boolean }>(row: T): T {
  if (!row) return row;
  return { ...row, openTriageMode: !!row.openTriageMode };
}

// The dependency manifest is used server-side for the known-vulnerability engine
// (USP 1) and blast-radius fan-out (USP 3) — it's not meant to be public, since it
// can reveal a company's exact internal stack/versions. Strip it from any response
// the owning company (or an admin) didn't ask for themselves.
function stripManifestForPublic<T extends { dependencyManifest?: string | null }>(row: T): T {
  const { dependencyManifest, ...rest } = row;
  return rest as T;
}

function isOwnerOrAdmin(program: { companyUserId: string }, user?: { id: string; role: string }) {
  return !!user && (user.role === "ADMIN" || user.id === program.companyUserId);
}

// Public: list active programs (or, if a company is authed, their own programs of any status)
router.get("/", optionalAuth, (req: AuthedRequest, res) => {
  const mine = req.query.mine === "true";
  if (mine) {
    if (!req.user || req.user.role !== "COMPANY") {
      return res.status(403).json({ error: "Only companies can list their own programs" });
    }
    const rows = db
      .prepare(
        `SELECT p.*, u.companyName, u.name as companyContactName,
                (SELECT COUNT(*) FROM reports r WHERE r.programId = p.id) as reportCount
         FROM programs p JOIN users u ON u.id = p.companyUserId
         WHERE p.companyUserId = ? ORDER BY p.createdAt DESC`
      )
      .all(req.user.id);
    return res.json((rows as any[]).map(serializeProgram));
  }

  const rows = db
    .prepare(
      `SELECT p.*, u.companyName, u.name as companyContactName
       FROM programs p JOIN users u ON u.id = p.companyUserId
       WHERE p.status = 'ACTIVE' ORDER BY p.createdAt DESC`
    )
    .all();
  res.json((rows as any[]).map((r) => stripManifestForPublic(serializeProgram(r))));
});

router.get("/:id", optionalAuth, (req: AuthedRequest, res) => {
  const row = db
    .prepare(
      `SELECT p.*, u.companyName, u.name as companyContactName
       FROM programs p JOIN users u ON u.id = p.companyUserId
       WHERE p.id = ?`
    )
    .get(String(req.params.id)) as any;
  if (!row) return res.status(404).json({ error: "Program not found" });

  const owner = isOwnerOrAdmin(row, req.user);
  // A draft/paused/closed program (and its dependency manifest) is only visible
  // to its owning company or an admin — everyone else gets the same 404 a
  // nonexistent id would, so program ids can't be used to probe unpublished or
  // retired programs, and the manifest never leaks to a non-owner at all.
  if (row.status !== "ACTIVE" && !owner) {
    return res.status(404).json({ error: "Program not found" });
  }
  const serialized = serializeProgram(row);
  res.json(owner ? serialized : stripManifestForPublic(serialized));
});

// USP 2 — public responsiveness/trust score for a program, aggregated from the
// liveness of its reports (how fast and how consistently the company engages).
router.get("/:id/responsiveness", (req, res) => {
  const program = db.prepare("SELECT id FROM programs WHERE id = ?").get(String(req.params.id));
  if (!program) return res.status(404).json({ error: "Program not found" });
  const reports = db
    .prepare("SELECT createdAt, lastCompanyResponseAt, status FROM reports WHERE programId = ?")
    .all(String(req.params.id)) as any[];
  res.json(computeResponsiveness(reports));
});

const createSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  scope: z.string().min(3),
  outOfScope: z.string().optional(),
  minReward: z.number().int().nonnegative().default(0),
  maxReward: z.number().int().nonnegative().default(0),
  status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "CLOSED"]).default("ACTIVE"),
  // USP 1 / USP 3: a pasted package.json (or simple name@version lines) describing
  // this program's stack, used for known-vulnerability matching and blast-radius fan-out.
  dependencyManifest: z.string().optional(),
  // USP 5: when true, internal triage notes become visible to the reporting hacker too.
  openTriageMode: z.boolean().default(false),
});

router.post("/", requireAuth, requireRole("COMPANY"), (req: AuthedRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid input" });
  }
  const d = parsed.data;
  const id = newId("prog");
  db.prepare(
    `INSERT INTO programs (id, companyUserId, title, description, scope, outOfScope, minReward, maxReward, status, dependencyManifest, openTriageMode)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    d.title,
    d.description,
    d.scope,
    d.outOfScope ?? null,
    d.minReward,
    d.maxReward,
    d.status,
    d.dependencyManifest ?? null,
    d.openTriageMode ? 1 : 0
  );

  const row = db.prepare("SELECT * FROM programs WHERE id = ?").get(id);
  res.status(201).json(serializeProgram(row as any));
});

const updateSchema = createSchema.partial();

router.patch("/:id", requireAuth, requireRole("COMPANY"), (req: AuthedRequest, res) => {
  const program = db.prepare("SELECT * FROM programs WHERE id = ?").get(String(req.params.id)) as any;
  if (!program) return res.status(404).json({ error: "Program not found" });
  if (program.companyUserId !== req.user!.id) {
    return res.status(403).json({ error: "You do not own this program" });
  }
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid input" });
  }
  const d = parsed.data;
  const merged = { ...program, ...d };
  db.prepare(
    `UPDATE programs SET title=?, description=?, scope=?, outOfScope=?, minReward=?, maxReward=?, status=?, dependencyManifest=?, openTriageMode=? WHERE id=?`
  ).run(
    merged.title,
    merged.description,
    merged.scope,
    merged.outOfScope ?? null,
    merged.minReward,
    merged.maxReward,
    merged.status,
    merged.dependencyManifest ?? null,
    merged.openTriageMode ? 1 : 0,
    String(req.params.id)
  );
  const row = db.prepare("SELECT * FROM programs WHERE id = ?").get(String(req.params.id));
  res.json(serializeProgram(row as any));
});

export default router;

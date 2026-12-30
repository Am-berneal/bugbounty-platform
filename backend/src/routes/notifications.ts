import { Router } from "express";
import { db } from "../db";
import { requireAuth, requireRole, AuthedRequest } from "../middleware/auth";

const router = Router();

// USP 3 — Dependency-wide blast-radius fan-out notifications for the signed-in
// company, across every program they own.
router.get("/", requireAuth, requireRole("COMPANY", "ADMIN"), (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT f.*, p.title as programTitle
       FROM fanout_alerts f JOIN programs p ON p.id = f.programId
       WHERE p.companyUserId = ?
       ORDER BY f.createdAt DESC`
    )
    .all(req.user!.id);
  res.json(rows);
});

router.patch("/:id/read", requireAuth, requireRole("COMPANY", "ADMIN"), (req: AuthedRequest, res) => {
  const row = db
    .prepare(
      `SELECT f.*, p.companyUserId FROM fanout_alerts f JOIN programs p ON p.id = f.programId WHERE f.id = ?`
    )
    .get(String(req.params.id)) as any;
  if (!row) return res.status(404).json({ error: "Notification not found" });
  if (row.companyUserId !== req.user!.id && req.user!.role !== "ADMIN") {
    return res.status(403).json({ error: "You do not have access to this notification" });
  }
  db.prepare(`UPDATE fanout_alerts SET readAt = datetime('now') WHERE id = ?`).run(String(req.params.id));
  res.json({ ok: true });
});

export default router;

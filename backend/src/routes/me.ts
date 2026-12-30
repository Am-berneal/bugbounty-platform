import { Router } from "express";
import { db } from "../db";
import { requireAuth, AuthedRequest } from "../middleware/auth";

const router = Router();

router.get("/", requireAuth, (req: AuthedRequest, res) => {
  const row = db
    .prepare("SELECT id, email, name, role, bio, companyName, website, createdAt FROM users WHERE id = ?")
    .get(req.user!.id);
  res.json(row);
});

export default router;

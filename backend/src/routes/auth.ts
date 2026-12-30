import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, newId } from "../db";
import { signToken } from "../middleware/auth";
import { UserRow } from "../types";

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  role: z.enum(["COMPANY", "HACKER"]),
  companyName: z.string().optional(),
  website: z.string().optional(),
  bio: z.string().optional(),
});

router.post("/register", (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid input" });
  }
  const { email, password, name, role, companyName, website, bio } = parsed.data;

  if (role === "COMPANY" && !companyName) {
    return res.status(400).json({ error: "companyName is required for COMPANY role" });
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  const id = newId("user");
  const passwordHash = bcrypt.hashSync(password, 10);

  db.prepare(
    `INSERT INTO users (id, email, passwordHash, name, role, bio, companyName, website)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, email, passwordHash, name, role, bio ?? null, companyName ?? null, website ?? null);

  const authUser = { id, email, name, role };
  const token = signToken(authUser);
  res.status(201).json({ token, user: authUser });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post("/login", (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const { email, password } = parsed.data;

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const authUser = { id: user.id, email: user.email, name: user.name, role: user.role };
  const token = signToken(authUser);
  res.json({ token, user: authUser });
});

export default router;

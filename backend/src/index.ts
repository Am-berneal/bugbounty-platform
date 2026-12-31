import "./db"; // ensure schema is created on boot
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { randomBytes } from "node:crypto";

dotenv.config();

// If there's no real JWT secret configured yet (fresh clone, first run), generate
// a strong one and persist it to backend/.env — rather than silently signing
// every token with a hardcoded fallback that's the same on every install and
// sitting in plain sight in this repo's history.
const secretLooksWeak =
  !process.env.JWT_SECRET ||
  process.env.JWT_SECRET.length < 32 ||
  /change.?me|secret|password|changeme/i.test(process.env.JWT_SECRET);
if (secretLooksWeak) {
  const envPath = path.join(__dirname, "..", ".env");
  const generated = randomBytes(48).toString("hex");
  const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf-8") : "";
  const withoutOldSecret = existing
    .split("\n")
    .filter((line) => !/^JWT_SECRET=/.test(line))
    .join("\n");
  fs.writeFileSync(
    envPath,
    `${withoutOldSecret}${withoutOldSecret && !withoutOldSecret.endsWith("\n") ? "\n" : ""}JWT_SECRET="${generated}"\n`
  );
  process.env.JWT_SECRET = generated;
  console.log("Generated a new JWT_SECRET and saved it to backend/.env");
}

import authRouter from "./routes/auth";
import programsRouter from "./routes/programs";
import reportsRouter from "./routes/reports";
import meRouter from "./routes/me";
import analyzeRouter from "./routes/analyze";
import attachmentsRouter from "./routes/attachments";
import notificationsRouter from "./routes/notifications";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/programs", programsRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/me", meRouter);
app.use("/api/analyze", analyzeRouter);
app.use("/api/reports", attachmentsRouter);
app.use("/api/notifications", notificationsRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = Number(process.env.PORT) || 4000;
app.listen(PORT, () => {
  console.log(`Bug bounty API listening on http://localhost:${PORT}`);
});

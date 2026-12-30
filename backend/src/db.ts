import { DatabaseSync } from "node:sqlite";
import path from "path";
import { randomUUID } from "node:crypto";

const dbPath = path.join(__dirname, "..", "dev.db");
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    passwordHash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('COMPANY','HACKER','ADMIN')),
    bio TEXT,
    companyName TEXT,
    website TEXT,
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS programs (
    id TEXT PRIMARY KEY,
    companyUserId TEXT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    scope TEXT NOT NULL,
    outOfScope TEXT,
    minReward INTEGER NOT NULL DEFAULT 0,
    maxReward INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT','ACTIVE','PAUSED','CLOSED')),
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    programId TEXT NOT NULL REFERENCES programs(id),
    hackerId TEXT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    stepsToReproduce TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'NONE' CHECK (severity IN ('NONE','LOW','MEDIUM','HIGH','CRITICAL')),
    status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','TRIAGING','ACCEPTED','DUPLICATE','INFORMATIVE','NOT_APPLICABLE','RESOLVED','REJECTED')),
    rewardAmount INTEGER,
    paidAt TEXT,
    suggestedSeverity TEXT,
    qualityScore INTEGER,
    qualityFlags TEXT,
    scopeVerdict TEXT,
    scopeReason TEXT,
    duplicateOfId TEXT REFERENCES reports(id),
    duplicateScore REAL,
    createdAt TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    reportId TEXT NOT NULL REFERENCES reports(id),
    authorId TEXT NOT NULL REFERENCES users(id),
    body TEXT NOT NULL,
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    reportId TEXT NOT NULL REFERENCES reports(id),
    uploadedById TEXT NOT NULL REFERENCES users(id),
    filename TEXT NOT NULL,
    mimetype TEXT NOT NULL,
    sizeBytes INTEGER NOT NULL,
    storagePath TEXT NOT NULL,
    extractedText TEXT,
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- USP 1: known-vulnerability cross-reference feed (seeded; normally synced from an advisory DB)
  CREATE TABLE IF NOT EXISTS advisories (
    id TEXT PRIMARY KEY,
    packageName TEXT NOT NULL,
    affectedBelow TEXT,
    cveId TEXT,
    severity TEXT NOT NULL CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    title TEXT NOT NULL,
    description TEXT,
    patchedVersion TEXT,
    sourceUrl TEXT
  );

  -- USP 4: upstream roadmap / maintainer-posture signals (seeded from our own research)
  CREATE TABLE IF NOT EXISTS roadmap_signals (
    id TEXT PRIMARY KEY,
    packageName TEXT NOT NULL,
    note TEXT NOT NULL,
    sourceUrl TEXT
  );

  -- USP 2 + USP 5: visible/internal triage timeline per report
  CREATE TABLE IF NOT EXISTS triage_log (
    id TEXT PRIMARY KEY,
    reportId TEXT NOT NULL REFERENCES reports(id),
    actorId TEXT REFERENCES users(id),
    actorRole TEXT,
    action TEXT NOT NULL,
    note TEXT,
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','internal')),
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- USP 3: dependency-wide blast-radius notifications
  CREATE TABLE IF NOT EXISTS fanout_alerts (
    id TEXT PRIMARY KEY,
    programId TEXT NOT NULL REFERENCES programs(id),
    sourceReportId TEXT NOT NULL REFERENCES reports(id),
    packageName TEXT NOT NULL,
    affectedVersion TEXT,
    message TEXT NOT NULL,
    createdAt TEXT NOT NULL DEFAULT (datetime('now')),
    readAt TEXT
  );
`);

// --- Lightweight migrations for columns added after initial table creation ---
// node:sqlite's CREATE TABLE IF NOT EXISTS won't retroactively add columns to an
// existing dev.db, so we add them defensively and ignore "duplicate column" errors.
function addColumnIfMissing(table: string, columnDef: string) {
  const columnName = columnDef.trim().split(/\s+/)[0];
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === columnName)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${columnDef}`);
  }
}

addColumnIfMissing("programs", "dependencyManifest TEXT");
addColumnIfMissing("programs", "openTriageMode INTEGER NOT NULL DEFAULT 0");

addColumnIfMissing("reports", "knownAdvisoryId TEXT REFERENCES advisories(id)");
addColumnIfMissing("reports", "knownAdvisoryNote TEXT");
addColumnIfMissing("reports", "roadmapNote TEXT");
addColumnIfMissing("reports", "lastCompanyResponseAt TEXT");

export function newId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, "")}`;
}

// --- Seed data for USP 1 (advisories) and USP 4 (roadmap signals), drawn from
// the dependency research we did earlier in this project. Idempotent: only
// seeds if the tables are empty, so re-running the server doesn't duplicate rows.
const advisoryCount = (db.prepare("SELECT COUNT(*) as c FROM advisories").get() as any).c;
if (advisoryCount === 0) {
  const insertAdvisory = db.prepare(
    `INSERT INTO advisories (id, packageName, affectedBelow, cveId, severity, title, description, patchedVersion, sourceUrl)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const advisories: [string, string, string, string, string, string, string, string][] = [
    [
      "multer",
      "2.2.0",
      "CVE-2026-5079",
      "HIGH",
      "DoS via deeply nested field names",
      "The append-field dependency parses bracket notation in field names with no nesting limit, allowing CPU/memory exhaustion via a crafted multipart request.",
      "2.2.0",
      "https://expressjs.com/en/blog/2026-06-30-security-releases",
    ],
    [
      "multer",
      "2.1.0",
      "CVE-2026-2359",
      "HIGH",
      "DoS via resource exhaustion on aborted uploads",
      "The cleanup path does not run on every error condition; repeatedly opening and dropping connections mid-upload exhausts disk space.",
      "2.1.0",
      "https://expressjs.com/en/blog/2026-02-27-security-releases",
    ],
    [
      "multer",
      "2.1.0",
      "CVE-2026-3304",
      "HIGH",
      "DoS via malformed multipart requests",
      "Crafted multipart field names can trigger unhandled exceptions, crashing the process handling the upload.",
      "2.1.0",
      "https://expressjs.com/en/blog/2026-02-27-security-releases",
    ],
    [
      "multer",
      "2.3.0",
      "CVE-2026-82333",
      "HIGH",
      "DoS via oversized array index in field names",
      "An oversized array index in a multipart field name causes uncontrolled resource consumption.",
      "2.3.0",
      "https://www.sentinelone.com/vulnerability-database/cve-2026-82333/",
    ],
  ];
  for (const a of advisories) insertAdvisory.run(newId("adv"), ...a);
}

const roadmapCount = (db.prepare("SELECT COUNT(*) as c FROM roadmap_signals").get() as any).c;
if (roadmapCount === 0) {
  const insertSignal = db.prepare(
    `INSERT INTO roadmap_signals (id, packageName, note, sourceUrl) VALUES (?, ?, ?, ?)`
  );
  const signals: [string, string, string][] = [
    [
      "express",
      "Upstream's stated priorities are governance, release cadence, and documentation — not fast turnaround on granular runtime bugs. A matching open issue (request-cancellation detection with express.json()) has sat without maintainer comment.",
      "https://expressjs.com/en/blog/2026-05-18-a-new-look-for-express",
    ],
    [
      "vite",
      "Vite 8's move to the Rolldown bundler is the dominant source of current breakage (plugin incompatibility, install size, dependency resolution errors). The team's roadmap is focused on the next-generation Vite+ toolchain, not polishing this transition's rough edges.",
      "https://vite.dev/blog/announcing-vite8",
    ],
    [
      "tailwindcss",
      "Tailwind Labs cut a large share of its engineering team in a recent restructuring; packaging/config issues (e.g. @tailwindcss/vite package.json quirks) may see slower turnaround than historically.",
      "https://tailwindcss.com/blog/tailwindcss-v4",
    ],
    [
      "react-router",
      "React Router moved to an open-governance, RFC-driven model aiming for deliberately 'boring' releases. Routing edge-case bugs (path encoding, useBlocker) can sit for months without a dedicated fix while governance process plays out.",
      "https://remix.run/blog/rr-governance",
    ],
    [
      "react-router-dom",
      "This package was removed outright in React Router v8 in favor of `react-router` + `react-router/dom`. Any report referencing react-router-dom on a v8 target may be describing already-obsolete behavior.",
      "https://remix.run/blog/react-router-v8",
    ],
    [
      "sqlite",
      "node:sqlite (and better-sqlite3) are synchronous by design — a slow query blocks the whole event loop. This is an accepted tradeoff upstream, not a bug that is expected to be fixed.",
      "https://dev.to/fullstackschool/is-nodesqlite-ready-for-production-on-node-26-42mj",
    ],
  ];
  for (const s of signals) insertSignal.run(newId("rmap"), ...s);
}

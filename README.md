# Bug Bounty Platform (MVP)

A minimal bug bounty marketplace: companies post programs, hackers submit reports,
companies triage and track payouts.

## Stack
- **Backend**: Node.js + TypeScript + Express, SQLite via Node's built-in `node:sqlite`
  (no native dependencies to compile/download), JWT auth, Zod validation.
- **Frontend**: React + TypeScript + Vite + Tailwind CSS v4, React Router.

## Features
- Register/login as a **Company** or **Hacker** (JWT-based auth).
- Companies create & manage bounty **programs** (scope, reward range, status: draft/active/paused/closed).
- Public program listing + detail page (no login required to browse).
- Hackers submit **reports** (title, description, steps to reproduce, severity) against active programs.
- Companies **triage** reports: status (submitted → triaging → accepted/rejected/etc.), severity, reward amount.
- Mock payouts: companies can mark a report's reward as paid.
- Threaded **comments** on each report, visible to the reporting hacker and the owning company.
- Role-aware dashboards: hacker "My Reports", company "My Programs" + "Triage" inbox.
- **Automated triage assist** (all local heuristics, no external AI API calls):
  - **Duplicate detection** — TF-IDF/cosine text similarity flags likely-duplicate reports within the same
    program, both live as the hacker types and permanently on the saved report.
  - **Severity suggestion** — keyword-based classifier (SQLi/RCE → critical, XSS/IDOR → high, etc.) suggests
    a severity from the report text; pre-fills the submit form and stays visible to triagers if the hacker's
    own choice differs.
  - **Scope check** — extracts domains/URLs mentioned in the report and matches them against the program's
    scope / out-of-scope lists, flagging `IN_SCOPE`, `OUT_OF_SCOPE`, or `UNCLEAR`.
  - **Quality score** — flags short descriptions, missing reproduction steps, missing URLs, and vague language,
    with a 0–100 score surfaced to both the hacker (before submit) and the triager.
  - **Natural-language-ish search** — a search bar on "My Reports" / "Triage" parses simple filter tokens out
    of free text (`severity:critical`, `status:submitted`, `unpaid`, `older than 7 days`) plus a free-text match,
    and shows how the query was interpreted.
- **File attachments** on reports (PDF/PNG/JPEG/GIF/WEBP/TXT, up to 15MB) — PDFs and text files have their
  text automatically extracted (via `pdf-parse`, fully offline) and shown alongside the file.

## USPs — platform-specific differentiators

These five features grew out of research into real pain points, complaint patterns, issue-liveness, and
roadmap-vs-tracker gaps across this project's own dependency stack (Express, Vite, React Router, Tailwind,
multer, node:sqlite). Rather than just reporting on upstream projects, we turned those same ideas into
first-class product features:

1. **Known-Vulnerability Cross-Reference Engine.** Companies can paste a dependency manifest
   (`package.json` or simple `name@version` lines) into their program. Every incoming report is matched,
   both via the declared manifest and as a text-mention fallback, against a seeded advisory feed
   (`backend/src/db.ts` seeds real CVEs we found during research, e.g. multer's 2026 DoS advisories) and
   auto-flagged with the matching CVE, severity, and patched version — both live in the submit-form preview
   and permanently on the saved report (`backend/src/analysis/advisoryMatch.ts`).
2. **Issue-liveness / engagement scoring applied to triage.** Every report gets a computed engagement status
   (`AWAITING_FIRST_RESPONSE` / `ALIVE` / `STALE` / `ABANDONED` / `CLOSED`) based on days since the company
   last responded — the same heuristic we used by hand to check whether upstream GitHub issues were still
   alive, now applied to our own reports (`backend/src/analysis/engagement.ts`). It's aggregated per program
   into a public **responsiveness score** (0–100) shown on the program page, so hackers can see which
   programs actually engage before they invest time.
3. **Dependency-wide blast-radius fan-out.** When a report's known-advisory match is confirmed against a
   program's manifest, every *other* program on the platform that declares the same package in an affected
   version range gets an automatic alert ("another program just got hit by CVE-X in a dependency you also
   use") via a notifications bell on the company dashboard.
4. **Roadmap-aware severity/context notes.** A small seeded dataset of upstream maintainer-posture notes
   (e.g. "Tailwind Labs cut engineering staff," "React Router's open-governance RFC model means edge-case
   routing bugs can sit for months") is matched against a report's text/manifest and shown alongside the
   severity suggestion — giving triagers context on *why* a dependency bug might be slow to get fixed
   upstream, separate from the bug itself.
5. **Open Triage governance mode.** Programs can opt into Open Triage: internal triage notes that companies
   leave while working a report (normally private) become visible to the reporting hacker too, as an
   append-only timeline on the report. Inspired by React Router's open-governance model — it's a trust
   signal a program can turn on, not a default.

## Running it

### 1. Backend
```bash
cd backend
npm install
npm run dev
```
Runs on `http://localhost:4000`. Uses a local SQLite file (`backend/dev.db`), created automatically on first run.
Edit `backend/.env` to change the JWT secret or port.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Runs on `http://localhost:5173` and proxies `/api/*` to the backend (see `vite.config.ts`).

Open `http://localhost:5173` in your browser. Register a **Company** account to create a program,
then register a **Hacker** account (or use another browser/incognito tab) to browse programs and submit a report.

### Production build
```bash
cd backend && npm run build && npm start   # compiles to dist/ and runs with Node
cd frontend && npm run build               # outputs static assets to dist/
```

## Project layout
```
backend/
  src/
    db.ts              # SQLite schema + connection (node:sqlite), incl. advisories/roadmap_signals/
                       # triage_log/fanout_alerts tables + seed data for the 5 USPs
    analysis/textUtils.ts      # local heuristics: similarity, severity, scope, quality, summary
    analysis/advisoryMatch.ts  # USP 1/3/4: manifest parsing, advisory matching, roadmap notes, blast-radius
    analysis/engagement.ts     # USP 2: per-report engagement status + per-program responsiveness score
    middleware/auth.ts
    routes/{auth,programs,reports,me,analyze,attachments,notifications}.ts
    index.ts           # Express app
  uploads/             # uploaded attachment files (gitignored)
frontend/
  src/
    api/client.ts      # fetch wrapper with JWT header + file upload/download helpers
    context/AuthContext.tsx
    pages/             # Home, Login, Register, Programs, ProgramDetail,
                       # MyReports, ReportDetail, CompanyDashboard, CompanyReports
    components/        # Navbar, badges (incl. Engagement/Advisory/Responsiveness), ProtectedRoute,
                       # ReportSearchBar, NotificationsBell (USP 3)
```

## What's intentionally left out of this MVP (next steps)
- Real payment processing (payouts are just marked "paid" in the DB, no money moves).
- Real AI/LLM-backed triage (this sandbox had no model API configured, so "AI assist" is local
  keyword/similarity heuristics — swap in a real LLM call in `analysis/textUtils.ts` /
  `routes/analyze.ts` for sharper results).
- OCR on image attachments (PDFs/text files get text extraction; images are stored but not OCR'd).
- Email notifications.
- Admin role UI (the data model supports an ADMIN role but there's no admin dashboard yet).
- Rate limiting / abuse protection, 2FA.
- Production-grade deployment config (process manager, HTTPS, real Postgres instead of SQLite, etc).

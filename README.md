<p align="center">
  <img src="frontend/public/logo.webp" alt="BugBounty logo" height="90" />
</p>

<h1 align="center">BugBounty</h1>
<p align="center">A transparent bug bounty marketplace — companies run programs, hackers submit findings,
and triage happens in the open.</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
  <img alt="Node" src="https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" />
  <img alt="Tailwind" src="https://img.shields.io/badge/Tailwind-v4-38BDF8?logo=tailwindcss&logoColor=white" />
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=white" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-lightgrey" />
</p>

---

## Contents

- [Overview](#overview)
- [Stack](#stack)
- [Core features](#core-features)
- [USPs — what makes this different](#usps--what-makes-this-different)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Project layout](#project-layout)
- [API at a glance](#api-at-a-glance)
- [Roadmap / intentionally out of scope](#roadmap--intentionally-out-of-scope)
- [License](#license)

## Overview

BugBounty is a self-contained MVP of a bug bounty / vulnerability-disclosure platform. Companies publish
programs with a reward range and scope; hackers browse them and submit findings with reproduction steps;
companies triage, set a severity and reward, and mark payouts — all backed by a handful of local, fully
offline heuristics that stand in for "AI-assisted" triage (no external API keys required to run it).

## Stack

| Layer    | Tech |
|----------|------|
| Backend  | Node.js + TypeScript, Express 5, JWT auth, Zod validation, SQLite via the built-in `node:sqlite` (zero native deps) |
| Frontend | React 19 + TypeScript, Vite, Tailwind CSS v4, React Router 7 |
| Uploads  | Multer + `pdf-parse` (offline text extraction from PDFs) |

## Core features

- Register/login as a **Company** or **Hacker** (JWT-based auth).
- Companies create & manage **programs** (scope, out-of-scope, reward range, status, dependency manifest).
- Public program listing + detail page — no login required to browse.
- Hackers submit **reports** (title, description, steps to reproduce, severity) against active programs.
- Companies **triage** reports end-to-end: status, severity, reward, internal notes, mark-as-paid.
- Threaded **comments** on each report.
- Role-aware dashboards — hacker **My Reports**, company **My Programs** + **Triage Queue**.
- **File attachments** (PDF/PNG/JPEG/GIF/WEBP/TXT, up to 15MB) with automatic text extraction from PDFs/text files.
- **Automated triage assist**, all local heuristics — no external AI calls:
  - *Duplicate detection* — TF-IDF/cosine similarity flags likely-duplicate reports, live as the hacker types.
  - *Severity suggestion* — keyword classifier (SQLi/RCE → critical, XSS/IDOR → high, …).
  - *Scope check* — extracts domains/URLs from the report text and matches them against program scope.
  - *Quality score* — flags thin descriptions, missing repro steps, missing URLs, vague language (0–100).
  - *Natural-language search* — parses tokens like `severity:critical`, `status:submitted`, `unpaid`,
    `older than 7 days` out of free text.

## USPs — what makes this different

These grew out of research into real complaint patterns, issue-liveness, and roadmap-vs-tracker gaps across
this project's own dependency stack (Express, Vite, React Router, Tailwind, multer, `node:sqlite`) — turned
into first-class product features instead of just notes:

| # | USP | What it does |
|---|-----|--------------|
| 1 | **Known-Vulnerability Cross-Reference Engine** | Companies paste a dependency manifest; every report is matched against a seeded CVE advisory feed (manifest + text-mention fallback) and auto-flagged with CVE, severity, and patched version. |
| 2 | **Issue-liveness / engagement scoring** | Each report gets a computed status (`AWAITING_FIRST_RESPONSE` / `ALIVE` / `STALE` / `ABANDONED` / `CLOSED`), aggregated per program into a public **responsiveness score** hackers can check before investing time. |
| 3 | **Dependency-wide blast-radius fan-out** | A confirmed advisory match on one program's manifest auto-alerts every *other* program sharing that vulnerable dependency, via a notifications bell. |
| 4 | **Roadmap-aware context notes** | Seeded upstream maintainer-posture notes are matched against report text/manifest and shown next to the severity suggestion, so triagers know *why* a dependency bug might be slow to land upstream. |
| 5 | **Open Triage governance mode** | Programs can opt in to make normally-private internal triage notes visible to the reporting hacker as an append-only timeline — a trust signal, not a default. |

## Quick start

**Prerequisites:** Node.js 20+ and npm.

```bash
# 1. Backend
cd backend
npm install
npm run dev        # http://localhost:4000 — creates backend/dev.db automatically on first run

# 2. Frontend (in a second terminal)
cd frontend
npm install
npm run dev         # http://localhost:5173 — proxies /api/* to the backend
```

Open `http://localhost:5173`, register a **Company** account to create a program, then register a
**Hacker** account (or use an incognito tab) to browse programs and submit a report.

### Production build

```bash
cd backend && npm run build && npm start   # compiles to dist/ and runs with Node
cd frontend && npm run build                # outputs static assets to frontend/dist/
```

## Environment variables

Set these in `backend/.env` (created automatically with defaults on first run):

| Variable     | Default               | Purpose                        |
|--------------|------------------------|---------------------------------|
| `PORT`       | `4000`                 | Backend listen port             |
| `JWT_SECRET` | auto-generated         | Signing secret for auth tokens  |

The frontend needs no `.env` in dev — Vite proxies `/api` to the backend (see `frontend/vite.config.ts`).

## Scripts

| Location  | Command         | Does |
|-----------|-----------------|------|
| `backend` | `npm run dev`   | Start the API with hot reload |
| `backend` | `npm run build` | Compile TypeScript to `dist/` |
| `backend` | `npm start`     | Run the compiled server |
| `frontend`| `npm run dev`   | Start the Vite dev server |
| `frontend`| `npm run build` | Type-check (`tsc -b`) + production build |

## Project layout

```
backend/
  src/
    db.ts                      # SQLite schema + connection, incl. advisories/roadmap_signals/
                                # triage_log/fanout_alerts tables + seed data for the 5 USPs
    analysis/textUtils.ts       # local heuristics: similarity, severity, scope, quality, summary
    analysis/advisoryMatch.ts   # USP 1/3/4: manifest parsing, advisory matching, roadmap notes, blast-radius
    analysis/engagement.ts      # USP 2: per-report engagement status + per-program responsiveness score
    middleware/auth.ts
    routes/{auth,programs,reports,me,analyze,attachments,notifications}.ts
    index.ts                    # Express app
  uploads/                      # uploaded attachment files (gitignored)
frontend/
  src/
    api/client.ts                # fetch wrapper with JWT header + file upload/download helpers
    context/AuthContext.tsx
    utils/time.ts                 # shared shortId()/timeAgo() formatting helpers
    pages/                        # Home, Login, Register, Programs, ProgramDetail,
                                   # MyReports, ReportDetail, CompanyDashboard, CompanyReports
    components/                   # Navbar, Badges (Severity/Status/Engagement/Advisory/Responsiveness),
                                   # ProtectedRoute, ReportSearchBar, NotificationsBell (USP 3)
```

## API at a glance

All routes are under `/api`. Authenticated routes expect `Authorization: Bearer <token>`.

| Method & path | Notes |
|---|---|
| `POST /auth/register`, `POST /auth/login` | Returns a JWT |
| `GET /programs`, `GET /programs/:id` | Public, no auth required |
| `POST /programs`, `PATCH /programs/:id` | Company only |
| `GET /programs/:id/responsiveness` | Public engagement/responsiveness score (USP 2) |
| `POST /analyze/report-preview` | Live duplicate/scope/severity/quality/advisory preview as a hacker types |
| `GET /reports`, `GET /reports/:id`, `POST /reports` | Scoped to the current user's role |
| `PATCH /reports/:id` | Triage: status, severity, reward, mark-paid |
| `POST /reports/:id/comments`, `POST /reports/:id/triage-notes` | Comment thread + USP 5 internal notes |
| `POST /reports/:id/attachments`, `GET /reports/:id/attachments/:attachmentId` | Upload/download |
| `GET /notifications`, `PATCH /notifications/:id/read` | USP 3 blast-radius alerts |

## Roadmap / intentionally out of scope

- Real payment processing (payouts are just marked "paid" in the DB, no money moves).
- Real AI/LLM-backed triage — this sandbox had no model API configured, so "AI assist" is local
  keyword/similarity heuristics; swap in a real LLM call in `analysis/textUtils.ts` / `routes/analyze.ts`
  for sharper results.
- OCR on image attachments (PDFs/text files get text extraction; images are stored but not OCR'd).
- Email notifications.
- Admin role UI (the data model supports an `ADMIN` role but there's no admin dashboard yet).
- Rate limiting / abuse protection, 2FA.
- Production-grade deployment config (process manager, HTTPS, Postgres instead of SQLite, etc).

## License

MIT — do whatever you like with it.

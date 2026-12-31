<div align="center">

<img src="frontend/public/logo.webp" alt="BugBounty logo" height="110" />

# BugBounty

**A transparent bug bounty marketplace** — companies run programs, hackers submit findings,
and triage happens in the open.

<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
<img alt="Node" src="https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white" />
<img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
<img alt="Express" src="https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white" />
<img alt="Tailwind" src="https://img.shields.io/badge/Tailwind-v4-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white" />
<img alt="SQLite" src="https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" />

<a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-red?style=flat-square" /></a>
<a href="CONTRIBUTING.md"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-red?style=flat-square" /></a>
<img alt="Made with" src="https://img.shields.io/badge/made%20with-%E2%9D%A4-black?style=flat-square" />

</div>

<br />

> **BugBounty** pairs companies and ethical hackers on one platform, then backs the whole triage
> workflow with local, fully-offline heuristics — duplicate detection, severity suggestion, scope
> checking, quality scoring, known-CVE cross-referencing, and more — so reports don't just sit in a
> queue, they arrive pre-analyzed. This README is a hub — every section below is a short summary
> that links out to a full, elaborated doc.

<br />

## 📖 Table of contents

| Doc | What's in it |
|---|---|
| 📄 **This README** | Overview, quick links, 60-second quick start |
| **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** | System diagram, request lifecycle, why `node:sqlite`, the analysis-layer design |
| **[docs/FEATURES.md](docs/FEATURES.md)** | Every feature in detail — accounts, programs, reports, triage, search, attachments, automated heuristics |
| **[docs/USPS.md](docs/USPS.md)** | Deep dive into the 5 platform differentiators, with exact file/function references |
| **[docs/API.md](docs/API.md)** | Full endpoint reference with real request/response JSON |
| **[docs/SETUP.md](docs/SETUP.md)** | Prerequisites, step-by-step run instructions, env vars, troubleshooting |
| **[docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md)** | Annotated folder tree + "where do I change X" table |
| **[docs/DESIGN.md](docs/DESIGN.md)** | Color system, typography, the motion/animation utility classes |
| **[docs/ROADMAP.md](docs/ROADMAP.md)** | What's intentionally left out, and what it'd take to add it |
| **[docs/SECURITY.md](docs/SECURITY.md)** | Real security gaps found & fixed during development, and what's still open |
| **[CONTRIBUTING.md](CONTRIBUTING.md)** | How to propose changes, dev conventions, bug report template |
| **[LICENSE](LICENSE)** | MIT |

<br />

## ✨ Why BugBounty

| | |
|---|---|
| 🔍 **Transparent by default** | Public program pages with real scope and reward ranges — no sign-up wall to browse. [→ Features](docs/FEATURES.md#public-browsing) |
| 🤖 **Pre-analyzed reports** | Every submission is checked for duplicates, scope fit, quality, and known CVEs *before* a human ever looks at it. [→ Features](docs/FEATURES.md#-automated-triage-assist) |
| 📡 **Cross-program intelligence** | A vulnerability found once alerts every other program sharing that dependency. [→ USP 3](docs/USPS.md#3--dependency-wide-blast-radius-fan-out) |
| 🪟 **Open Triage, opt-in** | Companies can choose to share internal triage notes with the hacker, building trust instead of a black-box queue. [→ USP 5](docs/USPS.md#5--open-triage-governance-mode) |
| 🧩 **Zero external dependencies to run** | SQLite via `node:sqlite`, local heuristics instead of a paid AI API — clone it and it just runs. [→ Architecture](docs/ARCHITECTURE.md#why-sqlite-via-nodesqlite) |

<br />

## 🧱 Stack

| Layer      | Tech | Details |
|------------|------|---------|
| Backend    | Node.js + TypeScript, Express 5, JWT auth, Zod, `node:sqlite` | [Architecture →](docs/ARCHITECTURE.md) |
| Frontend   | React 19 + TypeScript, Vite, Tailwind CSS v4, React Router 7 | [Design system →](docs/DESIGN.md) |
| Uploads    | Multer + `pdf-parse` (offline PDF text extraction) | [Features →](docs/FEATURES.md#attachments) |
| Analysis   | Local heuristics — similarity, keyword classifiers, manifest parsing | [USPs →](docs/USPS.md) |

<br />

## 🗺️ Architecture, at a glance

```mermaid
flowchart LR
    UI["React frontend"] -->|"JWT fetch"| ROUTES["Express routes"]
    ROUTES --> ANALYSIS["Local analysis engine"]
    ROUTES --> DB[("SQLite")]
    ANALYSIS --> DB
```
**→ [Full architecture doc](docs/ARCHITECTURE.md)**, including the complete request lifecycle for
submitting a report, start to finish.

<br />

## 🚀 Features

Accounts & roles · Programs · Public browsing · Reports · Triage · Comments · Attachments ·
Natural-language search · Automated triage assist (duplicate detection, severity suggestion, scope
check, quality score, extractive summary).

**→ [Full features doc](docs/FEATURES.md)** for how each one works.

<br />

## 💎 USPs — what makes this different

| # | USP |
|---|-----|
| 1 | [🛡️ Known-Vulnerability Cross-Reference Engine](docs/USPS.md#1--known-vulnerability-cross-reference-engine) |
| 2 | [📈 Issue-liveness / engagement scoring applied to triage](docs/USPS.md#2--issue-liveness--engagement-scoring-applied-to-triage) |
| 3 | [💥 Dependency-wide blast-radius fan-out](docs/USPS.md#3--dependency-wide-blast-radius-fan-out) |
| 4 | [🧭 Roadmap-aware severity/context notes](docs/USPS.md#4--roadmap-aware-severitycontext-notes) |
| 5 | [🪟 Open Triage governance mode](docs/USPS.md#5--open-triage-governance-mode) |

These grew out of research into real complaint patterns, issue-liveness, and roadmap-vs-tracker gaps
across this project's own dependency stack — turned into first-class product features. **→ [Full
write-up for each](docs/USPS.md)**.

<br />

## 🖼️ Screenshots

| Home | Triage Queue | Program Detail |
|---|---|---|
| [![Home](docs/screenshots/home.png)](docs/screenshots/home.png) | [![Triage Queue](docs/screenshots/triage-queue.png)](docs/screenshots/triage-queue.png) | [![Program Detail](docs/screenshots/program-detail.png)](docs/screenshots/program-detail.png) |

| Your Programs | My Reports | Report Detail |
|---|---|---|
| [![Your Programs](docs/screenshots/company-dashboard.png)](docs/screenshots/company-dashboard.png) | [![My Reports](docs/screenshots/my-reports.png)](docs/screenshots/my-reports.png) | [![Report Detail](docs/screenshots/report-detail-hacker.png)](docs/screenshots/report-detail-hacker.png) |

<sub>More in [`docs/screenshots/`](docs/screenshots/) — login, register, programs list, and the company-side report/triage view.</sub>

<br />

## ⚡ Quick start

**Prerequisites:** Node.js 20+ and npm — no database server or API keys needed.

```bash
# 1. Backend
cd backend && npm install && npm run dev     # → http://localhost:4000

# 2. Frontend — in a second terminal
cd frontend && npm install && npm run dev    # → http://localhost:5173
```

Open `http://localhost:5173`, register a **Company** to create a program, then register a
**Hacker** (or use an incognito tab) to browse and submit a report.

**→ [Full setup doc](docs/SETUP.md)** — environment variables, production build, scripts reference,
and a troubleshooting table.

<br />

## 📂 Project layout

```
backend/src/   routes · analysis · middleware · db.ts
frontend/src/  pages · components · api · context · utils
docs/          every doc linked from this README
```
**→ [Full annotated project structure](docs/PROJECT_STRUCTURE.md)**, including a "where do I change
X" lookup table.

<br />

## 🔌 API

All routes under `/api`; authenticated routes expect `Authorization: Bearer <jwt>`.

**→ [Full API reference](docs/API.md)** with real request/response JSON for every endpoint —
auth, programs, reports, live analysis, attachments, notifications.

<br />

## 🧭 Roadmap

Payments, real LLM-backed triage, image OCR, email notifications, an admin UI, rate limiting/2FA,
and production deployment config are all intentionally out of scope for this MVP.

**→ [Full roadmap](docs/ROADMAP.md)** for what each would take to add.

<br />

## 🔒 Security

Parameterized SQL everywhere, hashed passwords, Zod validation on every write route, and ownership
checks on every mutating endpoint. A few real gaps were also found and fixed during development —
a path-traversal hole in attachment uploads, draft/closed programs (and their dependency manifest)
being publicly readable by id, a live-preview endpoint missing the same active-program check as the
real submit route, and a weak/hardcoded JWT fallback secret — each verified with an actual exploit
attempt before and after the fix.

**→ [Full security notes](docs/SECURITY.md)** — what was found, how it was fixed, how it was
verified, and what's still intentionally open for this MVP.

<br />

## 🎨 Design

Dark red/black/white theme with semantic status colors kept distinct from the brand accent, plus a
small reusable motion system (page-enter, badge-pop, skeleton loaders, toasts).

**→ [Full design system doc](docs/DESIGN.md)**.

<br />

## 🤝 Contributing

Issues and pull requests are welcome — this is a small enough project that the process stays simple,
but a few conventions keep it consistent:

- **Open an issue first** for anything non-trivial (a new feature, a behavior change, a new
  dependency) so the approach can be discussed before code is written. A straightforward bug fix or
  small improvement can go straight to a PR.
- **Check [docs/ROADMAP.md](docs/ROADMAP.md) before starting** — your idea might already be scoped
  out there with notes on what it would take, which can save you from duplicating that thinking.
- **Both `tsc` builds must pass clean** before a PR is opened: `cd backend && npm run build` and
  `cd frontend && npm run build` (the latter runs `tsc -b` then `vite build`). No new TypeScript
  errors, no `any` where a real type is available.
- **The analysis layer stays local/offline** — `backend/src/analysis/*` deliberately makes zero
  external API calls (see [Architecture](docs/ARCHITECTURE.md)), so PRs shouldn't introduce a
  required third-party service there without a prior discussion.
- **Badge colors live in exactly one place** — `frontend/src/components/Badges.tsx` — following the
  semantic-color rules in [docs/DESIGN.md](docs/DESIGN.md) (green = good/active, amber = caution,
  red = brand accent + critical/negative, never ad-hoc colors on a page).
- **Heuristics should explain themselves** — a duplicate check, severity suggestion, or quality
  score should return *why* it reached its conclusion (a similarity score, matched keywords, a list
  of flags), not just a bare verdict, so the UI can show its work.
- A typical workflow:
  ```bash
  git checkout -b feature/your-feature
  # make your changes, then verify both builds:
  cd backend && npm run build
  cd frontend && npm run build
  git add -A && git commit -m "Add: your feature"
  git push origin feature/your-feature
  # then open a PR against main
  ```
- **Filing a bug?** Include what you did, what you expected, what happened instead, your Node
  version (`node -v`) and OS, and whether it reproduces on a fresh clone with a fresh
  `backend/dev.db` or only after a specific sequence of actions.

**→ [Full contributing guide](CONTRIBUTING.md)** for the complete walkthrough.

<br />

## 📄 License

This project is licensed under the **MIT License** — one of the most permissive open-source
licenses available. In plain terms, that means you're free to:

- ✅ **Use it** commercially or privately, for any purpose.
- ✅ **Copy, modify, and merge** it into your own projects.
- ✅ **Distribute** your own copies or modified versions.
- ✅ **Sublicense** it as part of a larger work.

The only real condition is that the original copyright notice and the license text must be kept
with any substantial copy of the source. There's no warranty of any kind — the software is provided
"as is," and the authors aren't liable for anything that goes wrong from using it (standard language
for MIT, present in the [full license text](LICENSE)).

In short: this is as close to "do whatever you want with it" as an open-source license gets, with no
copyleft requirement to open-source *your* derivative work in return (unlike, say, GPL).

**→ [Full license text](LICENSE)**.

<br />

<div align="center">
  <sub>Built as a demonstration project — see <a href="docs/ROADMAP.md">Roadmap</a> before using this in production.</sub>
</div>

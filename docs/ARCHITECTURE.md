# 🗺️ Architecture

[&larr; Back to README](../README.md)

BugBounty is a classic two-process app — a React SPA talking to an Express JSON API — with one
twist: a small, self-contained **analysis layer** that every report passes through before it's
ever seen by a human.

## High-level diagram

```mermaid
flowchart LR
    subgraph Client["Frontend — React 19 + Vite"]
        PAGES["Pages\n(Home, Programs, ProgramDetail,\nMyReports, ReportDetail,\nCompanyDashboard, CompanyReports)"]
        COMPONENTS["Components\n(Navbar, Badges, NotificationsBell,\nReportSearchBar)"]
        APICLIENT["api/client.ts\nJWT fetch wrapper"]
    end

    subgraph Server["Backend — Express 5"]
        MW["middleware/auth.ts\nJWT verify + role guards"]
        ROUTES["routes/*\nauth · programs · reports\nme · analyze · attachments\nnotifications"]
        ANALYSIS["analysis/*\ntextUtils · advisoryMatch\nengagement"]
        DB[("SQLite\nnode:sqlite\nbackend/dev.db")]
    end

    PAGES --> COMPONENTS
    PAGES --> APICLIENT
    APICLIENT -- "fetch + Bearer token" --> MW
    MW --> ROUTES
    ROUTES --> ANALYSIS
    ROUTES --> DB
    ANALYSIS --> DB
```

## Request lifecycle — submitting a report

This is the path that touches the most of the system at once, so it's worth walking through end to end:

1. **Live preview, as the hacker types.** The `ProgramDetail` page debounces keystrokes (600ms) and
   calls `POST /api/analyze/report-preview`. The backend runs duplicate detection, severity
   suggestion, scope checking, quality scoring, and the USP 1/4 advisory + roadmap lookups —
   **without writing anything to the database** — and returns them all in one response for the
   "Automated checks" panel.
2. **Submit.** On submit, `POST /api/reports` re-runs the same checks (this time against the final
   text) and persists the results *alongside* the report row, so nothing needs to be recomputed on
   every future view.
3. **Side effects, same request:**
   - A `triage_log` entry is written for the submission itself, and another if a known-advisory
     match was found (USP 5's public timeline).
   - If the match was confirmed against the program's *declared manifest* (not just inferred from
     text), every other program on the platform declaring the same package in an affected version
     range gets a row in `fanout_alerts` (USP 3).
4. **Response.** The newly created report — including its computed `engagement` status — is
   returned and the hacker is redirected to "My Reports".
5. **Triage.** When a company calls `PATCH /api/reports/:id`, the update also stamps
   `lastCompanyResponseAt`, which feeds straight back into the USP 2 engagement/responsiveness
   calculation the next time anyone reads that report or program.

## Why SQLite via `node:sqlite`

The backend uses Node's built-in `node:sqlite` module rather than `better-sqlite3` or Prisma —
there's no native addon to compile or download, so `npm install && npm run dev` works offline and
on a fresh machine with zero native toolchain requirements. `backend/src/db.ts` owns the schema:
tables are created with guarded `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE ... ADD COLUMN`
statements, so the schema can evolve without a migration runner, and seed data for the 5 USPs
(advisories, roadmap signals) is inserted once on first boot.

## The analysis layer, in one place

Everything "smart" about the platform lives under `backend/src/analysis/`, deliberately separated
from the Express routes so it can be unit-tested or swapped out independently:

| File | Responsibility |
|---|---|
| `textUtils.ts` | TF‑IDF/cosine similarity, keyword-based severity classifier, scope/domain extraction, quality scoring, extractive summarization |
| `advisoryMatch.ts` | Dependency-manifest parsing, advisory matching (manifest-confirmed vs. text-inferred), roadmap-note lookup, cross-program blast-radius search |
| `engagement.ts` | Per-report liveness status, per-program responsiveness score |

None of it calls an external API — see [Features → Automated triage assist](FEATURES.md#-automated-triage-assist) for what each heuristic actually does, and [USPs](USPS.md) for how they're combined into the platform's 5 differentiators.

## Frontend data flow

There's no global state manager — each page owns its own `useState`/`useEffect` data fetching via
`api/client.ts`, a thin `fetch` wrapper that attaches the JWT from `AuthContext` and throws a typed
`ApiError` on non-2xx responses. Shared formatting (`shortId()`, `timeAgo()`) lives in
`utils/time.ts`; shared visual badges (severity, status, engagement, advisory, responsiveness) live
in `components/Badges.tsx` so color semantics stay consistent across every page — see
[Design system notes](DESIGN.md) for the color conventions.

---
[&larr; Back to README](../README.md) · [Features &rarr;](FEATURES.md)

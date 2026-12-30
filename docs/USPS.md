# 💎 USPs — what makes this different

[&larr; Back to README](../README.md)

These five features grew out of research into real pain points, complaint patterns, issue-liveness,
and roadmap-vs-tracker gaps across this project's own dependency stack (Express, Vite, React
Router, Tailwind, multer, `node:sqlite`). Rather than just reporting on upstream projects, those same
ideas were turned into first-class product features.

## 1 · 🛡️ Known-Vulnerability Cross-Reference Engine

**Problem it solves:** triagers manually cross-referencing a report against known CVEs is slow and
easy to miss.

**How it works:**
- Companies paste a dependency manifest into their program — a raw `package.json` or simple
  `name@version` lines.
- `parseManifest()` in `backend/src/analysis/advisoryMatch.ts` normalizes this into a
  `{ name, version }[]` list.
- `matchAdvisories(manifest, reportText)` checks every manifest entry against a seeded `advisories`
  table (real CVEs found during research, e.g. multer's 2026 DoS advisories — see `backend/src/db.ts`
  for the seed data) **and** requires the report text to actually mention the package name before
  counting a manifest-based match (this was a real bug found and fixed during development — a
  report was being flagged purely because *any* vulnerable package existed in the manifest,
  regardless of relevance).
- If no manifest match is found, a weaker **text-mention fallback** still checks whether the report
  text names a known-vulnerable package by itself.
- A match is auto-flagged with the CVE ID, severity, and patched version — shown live in the
  submit-form preview (`POST /api/analyze/report-preview`) and permanently on the saved report.

**Where in the code:** `backend/src/analysis/advisoryMatch.ts` (`parseManifest`, `matchAdvisories`),
surfaced via `AdvisoryBadge` in `frontend/src/components/Badges.tsx`.

## 2 · 📈 Issue-liveness / engagement scoring applied to triage

**Problem it solves:** a report sitting silently for weeks is just as bad as a rejected one, but
most trackers only show a status, not *how alive* a conversation still is.

**How it works:**
- Every report computes an **engagement status** from `createdAt` and `lastCompanyResponseAt`:
  `AWAITING_FIRST_RESPONSE` → `ALIVE` → `STALE` → `ABANDONED` → `CLOSED` (terminal statuses like
  `RESOLVED`/`REJECTED` map straight to `CLOSED`).
- Any company action that counts as engagement — a status/severity/reward change, an internal
  triage note, or a comment — stamps `lastCompanyResponseAt`, resetting the liveness clock.
- `computeResponsiveness()` aggregates every report on a program into a public **0–100
  responsiveness score**, exposed at `GET /api/programs/:id/responsiveness` with no auth required,
  so a hacker can check a program's track record *before* submitting.

**Where in the code:** `backend/src/analysis/engagement.ts`, surfaced via `EngagementBadge` and
`ResponsivenessBadge`.

## 3 · 💥 Dependency-wide blast-radius fan-out

**Problem it solves:** the same vulnerable dependency often exists across multiple programs on a
platform, but a fix or disclosure on one program never reaches the others.

**How it works:**
- When a new report's advisory match is **manifest-confirmed** (not just text-inferred) and carries
  a known affected-version range, `findAffectedPrograms()` searches every *other* program on the
  platform that declares the same package in an affected version.
- Each affected program gets a row in `fanout_alerts` — "another program just got hit by CVE-X in a
  dependency you also use" — surfaced through a **notifications bell** on the company dashboard
  (`GET /api/notifications`, `PATCH /api/notifications/:id/read`).
- This happens automatically inside the same request that creates the original report — no cron job
  or background worker required for this MVP's scale.

**Where in the code:** `findAffectedPrograms()` in `advisoryMatch.ts`, wired into
`POST /api/reports` in `routes/reports.ts`; UI in `components/NotificationsBell.tsx`.

## 4 · 🧭 Roadmap-aware severity/context notes

**Problem it solves:** a severity score alone doesn't tell a triager *why* a dependency bug might
sit unresolved for months upstream — that context changes how urgently a company should work around
it themselves.

**How it works:**
- A small seeded dataset of upstream maintainer-posture notes (e.g. *"Tailwind Labs cut engineering
  staff"*, *"React Router's open-governance RFC model means edge-case routing bugs can sit for
  months"*) lives alongside the advisory data in `backend/src/db.ts`.
- `getRoadmapNote(manifest, reportText)` matches a report's manifest/text against this dataset and
  returns a short contextual note, shown directly next to the severity suggestion — both in the live
  preview and on the saved report.
- This is deliberately separate from the advisory match itself: a report can have roadmap context
  with *no* known CVE, just general insight into how responsive that dependency's maintainers tend
  to be.

**Where in the code:** `getRoadmapNote()` in `advisoryMatch.ts`.

## 5 · 🪟 Open Triage governance mode

**Problem it solves:** triage is normally a black box — the hacker submits a report and waits,
with no visibility into why a severity was downgraded or a status changed.

**How it works:**
- Programs can opt in to `openTriageMode` at creation or via edit.
- Every triage action (status change, severity change, mark-paid, and **internal notes**) is
  appended to a `triage_log` table with a `visibility` of `'public'` or `'internal'`.
- When fetching a report (`GET /api/reports/:id`), the API checks `isCompanyOrAdmin` —
  the company/admin always sees the full log, but a **hacker only sees `'internal'` entries if the
  owning program has `openTriageMode` turned on**. Otherwise they only ever see `'public'` entries
  (status/severity changes, payments, the original submission).
- This is an explicit **opt-in trust signal** a program can offer, not a platform default — inspired
  by React Router's own open-governance model, where decision-making is visible even when the
  decision itself might be unwelcome.

**Where in the code:** `logTriage()` + the `isCompanyOrAdmin` visibility filter in
`routes/reports.ts`; UI in the "Triage timeline" card on `ReportDetail.tsx`.

---
[&larr; Back to README](../README.md) · [Features &larr;](FEATURES.md) · [API reference &rarr;](API.md)

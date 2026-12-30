# 🚀 Features

[&larr; Back to README](../README.md)

## Accounts & roles

- Two self-serve roles at registration: **Company** and **Hacker** (a third, `ADMIN`, exists in the
  data model but has no dedicated UI yet — see [Roadmap](ROADMAP.md)).
- JWT-based auth (`POST /api/auth/register`, `POST /api/auth/login`) — see [API reference](API.md#auth)
  for exact request/response shapes.
- Passwords are hashed with `bcryptjs` before being stored; the JWT carries only `id`, `email`,
  `name`, and `role` — never the password hash.

## Programs (companies)

- Create and edit **programs**: title, description, scope, out-of-scope, min/max reward, status
  (`DRAFT` / `ACTIVE` / `PAUSED` / `CLOSED`), an optional **dependency manifest**, and an **Open
  Triage** toggle (see [USP 5](USPS.md#5--open-triage-governance-mode)).
- The dependency manifest accepts a raw `package.json` or simple `name@version` lines — it's parsed
  by `analysis/advisoryMatch.ts::parseManifest()` and powers both the known-vulnerability engine
  (USP 1) and the blast-radius fan-out (USP 3).
- Programs can be paused/reactivated with one click from the company dashboard; a paused or closed
  program stops accepting new reports but existing reports stay fully triageable.

## Public browsing

- `GET /api/programs` with no auth header returns only `ACTIVE` programs — anyone can browse scope
  and reward ranges before creating an account.
- The program detail page shows a public **responsiveness score** (USP 2) once the program has at
  least one report, so hackers can gauge how actively a company engages before investing time.

## Reports (hackers)

- Submit a report against any active program: title, description, steps to reproduce, and a
  self-assessed severity (pre-filled by the live severity suggestion, but always hacker-editable).
- Every report is run through the full analysis pipeline **before** it's even submitted — see
  [Automated triage assist](#-automated-triage-assist) below — and the results are shown live in an
  "Automated checks" panel next to the submission form.
- Attach files (see [Attachments](#attachments)) and track status, reward, and payout from **My
  Reports**.

## Triage (companies)

- A dedicated **Triage Queue** page: filter pills (All / Needs Triage / Known Advisory), 3
  at-a-glance stat cards (average quality signal, average time to first response, open
  critical+high count), and a master–detail view — click any row to see the full report without
  leaving the queue.
- One-click actions from the detail panel: **Accept finding**, **Request info** (posts a comment and
  moves the report to `TRIAGING` if it was still `SUBMITTED`), **Mark duplicate**.
- Full control from the report detail page: status, severity, reward amount, and mark-as-paid, plus
  an internal triage-note field (optionally shared with the hacker — see
  [USP 5](USPS.md#5--open-triage-governance-mode)).
- Every status/severity/reward/paid change is appended to a public **triage timeline** on the report
  (`triage_log` table) so both sides can see exactly what happened and when.

## Comments

- A simple threaded comment list on every report, open to the reporting hacker and the owning
  company (and `ADMIN`). A company (or admin) comment also counts as "engagement" for the USP 2
  liveness clock — it's not just a cosmetic log, it resets the responsiveness calculation.

## Attachments

- Upload PDF, PNG, JPEG, GIF, WEBP, or TXT files up to 15MB per report (via Multer).
- PDFs and text files have their text content **automatically extracted** on upload using
  `pdf-parse` — fully offline, no cloud OCR/AI service — and the first ~160 characters are shown
  inline next to the file so triagers get a preview without downloading.
- Images are stored and downloadable but not OCR'd yet (tracked in [Roadmap](ROADMAP.md)).

## Natural-language-ish search

- A single search box on both **My Reports** and the **Triage Queue** (`GET /api/reports/search?q=`)
  parses structured tokens out of free text before falling back to a `LIKE` match on title/description:

  | Token | Effect |
  |---|---|
  | `severity:critical` | Matches the hacker-declared *or* AI-suggested severity |
  | `status:submitted` | Exact status match |
  | `unpaid` / `no reward` / `not paid` | Reports with a reward set but not yet paid |
  | `older than 7 days` | `createdAt` older than N days |
  | anything left over | Matched against `title`/`description` with `LIKE %text%` |

  The response includes an `interpreted` array describing how the query was parsed, shown back to
  the user so the search never feels like a black box.

## 🤖 Automated triage assist

All of the following run **entirely locally** (no external AI/LLM API calls, no API keys needed) in
`backend/src/analysis/textUtils.ts`, and are wired into both the live preview endpoint
(`POST /api/analyze/report-preview`) and permanently into the saved report on `POST /api/reports`:

| Heuristic | How it works |
|---|---|
| **Duplicate detection** | TF‑IDF-weighted cosine similarity between the new report's title+description and every existing report in the same program; a score ≥ `0.35` flags the closest match, shown with its similarity percentage and current status. |
| **Severity suggestion** | A keyword/pattern classifier scans the combined report text for signal words (e.g. "SQL injection", "RCE" → `CRITICAL`; "XSS", "IDOR" → `HIGH`) and returns a suggested severity plus which keywords matched, so the hacker sees *why* it suggested that. |
| **Scope check** | Extracts domains/URLs mentioned in the report text with a regex and checks them against the program's `scope` / `outOfScope` strings, returning `IN_SCOPE`, `OUT_OF_SCOPE`, or `UNCLEAR` with a human-readable reason. |
| **Quality score** | A 0–100 score that penalizes short descriptions, missing reproduction steps, missing URLs/code blocks, and vague language ("probably", "I think", "not sure") — surfaced to the hacker *before* submit so they can improve the report, and to the triager afterward as a signal. |
| **Extractive summary** | For long descriptions (240+ characters), a lightweight extractive summarizer pulls the most representative sentence(s) so triagers can scan faster. |

These five are the general-purpose "AI assist" layer. The platform's actual differentiators build
on top of them — see **[USPs](USPS.md)** for the five features unique to BugBounty.

---
[&larr; Back to README](../README.md) · [Architecture &larr;](ARCHITECTURE.md) · [USPs &rarr;](USPS.md)

# 🔌 API reference

[&larr; Back to README](../README.md)

All routes are mounted under `/api` (proxied from the frontend dev server — see
`frontend/vite.config.ts`). Authenticated routes expect:

```
Authorization: Bearer <jwt>
```

The token is returned from `/auth/register` or `/auth/login` and stored client-side by
`frontend/src/context/AuthContext.tsx`. Validation is done with [Zod](https://zod.dev); a failing
request returns `400` with `{ "error": "<message>" }`.

<a id="auth"></a>
## Auth — `routes/auth.ts`

### `POST /api/auth/register`

```jsonc
// Request
{
  "email": "alex@domain.io",
  "password": "at-least-8-chars",
  "name": "Alex Rivera",
  "role": "HACKER",          // or "COMPANY"
  "companyName": "Acme Inc", // required if role === "COMPANY"
  "website": "https://acme.example", // optional, COMPANY only
  "bio": "..."                // optional
}
```
```jsonc
// 201 Response
{
  "token": "<jwt>",
  "user": { "id": "user_...", "email": "...", "name": "...", "role": "HACKER" }
}
```
`409` if the email is already registered.

### `POST /api/auth/login`
```jsonc
// Request
{ "email": "alex@domain.io", "password": "..." }
```
Returns the same `{ token, user }` shape as register. `401` on bad credentials.

<a id="programs"></a>
## Programs — `routes/programs.ts`

### `GET /api/programs`
Public. Returns all `ACTIVE` programs, joined with the owning company's name.

### `GET /api/programs?mine=true`
Requires a **Company** JWT. Returns *all* of that company's programs regardless of status, each
annotated with a live `reportCount`.

### `GET /api/programs/:id`
Public, but scoped: returns `404` if the program doesn't exist **or** if it exists but isn't
`ACTIVE` and the requester isn't the owning company/admin (same response either way, so program ids
can't be used to probe for unpublished or retired programs). The response never includes
`dependencyManifest` unless the requester is the owning company or an admin — see
[Security notes](SECURITY.md#2-draftpausedclosed-programs-and-their-dependency-manifest-were-publicly-readable-by-id).

### `GET /api/programs/:id/responsiveness`
Public. USP 2 — returns the aggregated engagement/responsiveness score for the program:
```jsonc
{ "score": 82, "totalReports": 14 /* plus whatever computeResponsiveness() adds */ }
```

### `POST /api/programs`
Requires **Company**.
```jsonc
{
  "title": "Acme Web App",
  "description": "...",
  "scope": "*.acme.example, api.acme.example",
  "outOfScope": "staging.acme.example",       // optional
  "minReward": 100,
  "maxReward": 2000,
  "status": "ACTIVE",                          // DRAFT | ACTIVE | PAUSED | CLOSED
  "dependencyManifest": "{\"dependencies\":{\"multer\":\"2.0.0\"}}", // optional — USP 1/3
  "openTriageMode": false                       // optional — USP 5
}
```
Returns the created program, `201`.

### `PATCH /api/programs/:id`
Requires **Company**, and you must own the program (`403` otherwise). Accepts a partial version of
the create body — e.g. `{ "status": "PAUSED" }` to pause a program.

<a id="reports"></a>
## Reports — `routes/reports.ts`

### `GET /api/reports`
Requires auth. Scoped automatically by role:
- **Hacker** → only their own submitted reports.
- **Company** → every report across all of their programs.
- **Admin** → everything.

Every report in the response includes a computed `engagement` object (USP 2).

### `GET /api/reports/search?q=...`
Requires auth. See [Features → Natural-language-ish search](FEATURES.md#natural-language-ish-search)
for the supported tokens. Response:
```jsonc
{
  "interpreted": ["severity = CRITICAL", "unpaid rewards only"],
  "results": [ /* same shape as GET /api/reports */ ]
}
```

### `GET /api/reports/:id`
Requires auth + access (owning hacker, owning company, or admin — `403` otherwise). Returns the
report plus `comments`, `attachments`, `duplicateOf`, `knownAdvisory`, and `triageLog` — the latter
filtered to `public`-only entries unless you're the owning company/admin or the program has
`openTriageMode` on (USP 5).

### `POST /api/reports`
Requires **Hacker**.
```jsonc
{
  "programId": "prog_...",
  "title": "Stored XSS in profile bio",
  "description": "...",
  "stepsToReproduce": "1. ...\n2. ...",
  "severity": "HIGH" // NONE | LOW | MEDIUM | HIGH | CRITICAL — pre-filled by the live suggestion
}
```
Runs the full analysis pipeline synchronously (duplicate detection, severity suggestion, scope
check, quality score, USP 1/3/4 advisory+roadmap+fan-out) and persists the results on the new report
row before responding `201` with the created report.

### `PATCH /api/reports/:id`
Requires **Company** or **Admin**, and ownership of the report's program.
```jsonc
{
  "status": "ACCEPTED",     // SUBMITTED | TRIAGING | ACCEPTED | DUPLICATE | INFORMATIVE
                            // | NOT_APPLICABLE | RESOLVED | REJECTED
  "severity": "HIGH",
  "rewardAmount": 500,       // or null to clear
  "markPaid": true           // stamps paidAt = now
}
```
Every field is optional — send only what changed. Each change appends a public entry to the
report's triage timeline, and always stamps `lastCompanyResponseAt` (feeding USP 2).

### `POST /api/reports/:id/triage-notes`
Requires **Company**/**Admin** + ownership. `{ "note": "..." }` — appended as an **internal**
timeline entry (USP 5), always visible to the company, visible to the hacker only if the program has
Open Triage mode on.

### `POST /api/reports/:id/comments`
Requires auth + access. `{ "body": "..." }`. A company/admin comment also counts as engagement.

<a id="analyze"></a>
## Live analysis — `routes/analyze.ts`

### `POST /api/analyze/report-preview`
Requires **Hacker**. Same inputs as creating a report (`programId`, `title`, `description`,
`stepsToReproduce`), but **nothing is persisted** — this is what powers the "Automated checks" panel
while typing. `400` if the program isn't `ACTIVE` (same gate as `POST /reports` — see
[Security notes](SECURITY.md#3-the-live-automated-checks-preview-endpoint-had-no-active-program-gate)).
```jsonc
// Response
{
  "duplicate": { "id": "rep_...", "title": "...", "status": "SUBMITTED", "score": 0.47 } /* or null */,
  "suggestedSeverity": "HIGH",
  "matchedSeverityKeywords": ["xss", "stored"],
  "scope": { "verdict": "IN_SCOPE", "reason": "...", "mentionedDomains": ["app.acme.example"] },
  "quality": { "score": 72, "flags": ["Add a URL or endpoint path"] } /* or null if nothing typed yet */,
  "summary": "..." /* or null, only for long descriptions */,
  "knownAdvisory": { "cveId": "CVE-2026-...", "title": "...", "severity": "HIGH",
                     "packageName": "multer", "confidence": "manifest" } /* or null */,
  "roadmapNote": "..." /* or null */
}
```

<a id="attachments"></a>
## Attachments — `routes/attachments.ts`

### `POST /api/reports/:id/attachments`
`multipart/form-data`, field name for the file as configured in the frontend's upload call.
Accepts PDF/PNG/JPEG/GIF/WEBP/TXT up to 15MB. PDFs/text files get `extractedText` populated via
`pdf-parse` synchronously in the same request.

### `GET /api/reports/:id/attachments/:attachmentId`
Streams the file back with its original `mimetype` and filename for download.

<a id="notifications"></a>
## Notifications — `routes/notifications.ts`

### `GET /api/notifications`
Requires **Company**/**Admin**. USP 3 — returns every blast-radius alert across all programs you
own, newest first.

### `PATCH /api/notifications/:id/read`
Requires **Company**/**Admin** + ownership of the alert's program. Marks `readAt = now`.

---
[&larr; Back to README](../README.md) · [USPs &larr;](USPS.md) · [Setup &rarr;](SETUP.md)

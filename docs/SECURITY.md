# 🔒 Security notes

[&larr; Back to README](../README.md)

This is a demo MVP, not a hardened production system (see [Roadmap](ROADMAP.md) for what's
intentionally missing — rate limiting, 2FA, etc.). But a few real gaps were found and fixed during
development that are worth documenting, both so they don't regress and so they're visible instead
of silently sitting in the diff history.

## Fixed

### 1. Path traversal in attachment uploads

**Where:** `backend/src/routes/attachments.ts`

The on-disk filename for an uploaded attachment used to be built from
`path.extname(file.originalname)` — the *client-supplied* original filename. A crafted filename
like `a.png/../../../../tmp/pwned` (with a `Content-Type: image/png` part header, which still
passes the mimetype allowlist) produces an "extension" that itself contains `../` segments, which
multer's disk storage would then join onto the upload directory — letting an attacker write a file
outside `backend/uploads/`.

**Fix:** the stored extension is now derived from a fixed `mimetype → extension` map
(`EXT_BY_MIME`), never from the client-supplied filename at all. Verified with a curl request using
exactly that crafted filename — the file is now stored safely as `att_<id>.png` inside
`uploads/`, and nothing is written to the traversal target.

### 2. Draft/paused/closed programs (and their dependency manifest) were publicly readable by ID

**Where:** `backend/src/routes/programs.ts`

`GET /api/programs` (the list) correctly only returns `ACTIVE` programs to the public. But
`GET /api/programs/:id` (the detail route) had no such check — anyone who knew or guessed a
program's id could fetch full details of a `DRAFT`, `PAUSED`, or `CLOSED` program, **including its
full `dependencyManifest`** (the company's internal package.json/dependency list, used by the
known-vulnerability engine — see [USP 1](USPS.md#1--known-vulnerability-cross-reference-engine)).
That manifest was also included in every *active* program's public response, even though no page in
the UI ever displays it — it's meant to be server-side-only data.

**Fix:** `GET /api/programs/:id` now returns `404` for a non-active program unless the requester is
the owning company or an admin, and `dependencyManifest` is stripped from every response that isn't
to the owner/admin (both the list and detail routes). Verified: an unauthenticated request to a
freshly created `DRAFT` program's id now returns `404`; the owning company still sees the full
record including the manifest.

### 3. The live "Automated checks" preview endpoint had no active-program gate

**Where:** `backend/src/routes/analyze.ts`

`POST /api/analyze/report-preview` (which powers the live duplicate/scope/severity/advisory preview
while a hacker types a report) looked up a program by id with no status check at all — unlike the
real submission endpoint (`POST /api/reports`), which correctly rejects non-`ACTIVE` programs. That
meant a hacker could point the preview endpoint at a draft or closed program's id and get back
**other hackers' report titles and statuses** (via the duplicate-detection check) plus
manifest-derived advisory/roadmap data, even though submitting to that program is blocked.

**Fix:** the same `program.status !== "ACTIVE"` check used in `POST /api/reports` was added to the
preview endpoint. Verified: a preview request against a `DRAFT` program now returns `400` instead of
analysis data.

### 4. Hardcoded/weak JWT signing secret

**Where:** `backend/src/middleware/auth.ts`, `backend/src/index.ts`

The backend previously fell back to a fixed, public string (`"dev-secret-change-me"`) as the JWT
signing secret whenever `JWT_SECRET` wasn't set, and the checked-in `.env` template shipped another
guessable placeholder (`"dev-secret-change-me-in-production"`). Anyone who found either string could
forge a valid auth token for any user/role.

**Fix:** on boot, `index.ts` checks whether `JWT_SECRET` is missing, short, or matches a
known-weak pattern (`change.?me`, `secret`, `password`, etc.) and, if so, generates a cryptographically
random 48-byte secret and persists it into `backend/.env` — so a fresh clone gets a real, unique
secret on first run instead of a public default. `middleware/auth.ts`'s own fallback (used only if
this module were imported standalone, e.g. in a test) was changed from a fixed string to a
randomly-generated one, so there is no longer any code path that signs tokens with a known value.

## Already in place

- **Parameterized SQL everywhere.** Every query against user input uses `?` placeholders via
  `node:sqlite`'s prepared statements (`db.prepare(...).run()/.get()/.all()`) — there is no string
  interpolation of request data into SQL anywhere in the codebase.
- **Passwords are hashed** with `bcryptjs` (`hashSync(password, 10)`); only the hash is stored, and
  `GET /api/me` explicitly selects columns rather than `SELECT *`, so a password hash is never
  returned in an API response.
- **Input validation** on every write route via [Zod](https://zod.dev) schemas — malformed bodies
  are rejected with `400` before touching the database.
- **Ownership checks** on every mutating route (`PATCH /programs/:id`, `PATCH /reports/:id`,
  attachment upload/download, notifications) — a 403 is returned if the authenticated user doesn't
  own the resource (or isn't an admin).
- **File upload limits** — 15MB cap, and a mimetype allowlist checked before the file is accepted.

## Still open (by design, for this MVP — see [Roadmap](ROADMAP.md))

- No rate limiting on `/auth/login` or `/auth/register` — brute-force/credential-stuffing
  protection is not implemented.
- No 2FA.
- CORS is currently wide open (`cors()` with no options) — acceptable for a bearer-token API with no
  cookie-based auth, but worth restricting to a real origin allowlist before any production
  deployment.
- No automated dependency/CVE scanning of this project's *own* `package.json` (ironic, given
  [USP 1](USPS.md#1--known-vulnerability-cross-reference-engine) — consider running `npm audit` or
  wiring up Dependabot/`govulncheck`-equivalent tooling in CI).

Found something else? Please open an issue rather than a public PR with exploit details — see
[Contributing](../CONTRIBUTING.md).

---
[&larr; Back to README](../README.md) · [Roadmap &rarr;](ROADMAP.md)

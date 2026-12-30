# ⚡ Setup & running locally

[&larr; Back to README](../README.md)

## Prerequisites

- **Node.js 20+** (for the built-in `node:sqlite` module) and npm.
- No database server, Docker, or API keys required — everything runs locally and offline.

## 1. Backend

```bash
cd backend
npm install
npm run dev
```

- Runs on **http://localhost:4000**.
- A local SQLite file at `backend/dev.db` is created automatically on first run, along with a
  `backend/.env` containing a generated `JWT_SECRET` if one doesn't already exist — see
  [Environment variables](#environment-variables).
- Seed data for the 5 USPs (advisories, roadmap signals) is inserted on first boot — see
  [Architecture → Why SQLite](ARCHITECTURE.md#why-sqlite-via-nodesqlite).

## 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

- Runs on **http://localhost:5173**.
- `frontend/vite.config.ts` proxies any `/api/*` request to the backend on port 4000, so the
  frontend needs no `.env` of its own in development.

## 3. Try it out

1. Open `http://localhost:5173`.
2. Register a **Company** account → you land on **My Programs** → create a program (give it a
   scope and a reward range; optionally paste a dependency manifest to try
   [USP 1](USPS.md#1--known-vulnerability-cross-reference-engine)).
3. Open an incognito window (or log out) and register a **Hacker** account.
4. Browse to the program you just created and submit a report — watch the "Automated checks" panel
   update live as you type.
5. Back in the company account, open the **Triage Queue** to accept, request info on, or mark the
   report duplicate; try toggling **Open Triage mode** on the program and leaving an internal note
   to see [USP 5](USPS.md#5--open-triage-governance-mode) in action.

<a id="environment-variables"></a>
## Environment variables

Set these in `backend/.env` (auto-created with sane defaults on first run):

| Variable     | Default         | Purpose                        |
|--------------|-----------------|---------------------------------|
| `PORT`       | `4000`          | Backend listen port             |
| `JWT_SECRET` | auto-generated  | Signing secret for auth tokens — rotating it invalidates all existing sessions |

## Production build

```bash
# Backend — compiles TypeScript to dist/ and runs the compiled server with Node
cd backend
npm run build
npm start

# Frontend — type-checks (tsc -b) then produces a static build in frontend/dist/
cd frontend
npm run build
```

The frontend build is a static site — serve `frontend/dist/` with any static file host or reverse
proxy, pointed at wherever you deploy the backend (update the API base URL / proxy config
accordingly — there's no deployment config checked in, see [Roadmap](ROADMAP.md)).

## Scripts reference

| Location   | Command         | Does |
|------------|-----------------|------|
| `backend`  | `npm run dev`   | Start the API with hot reload (tsx/nodemon-style watch) |
| `backend`  | `npm run build` | Compile TypeScript to `dist/` |
| `backend`  | `npm start`     | Run the compiled server from `dist/` |
| `frontend` | `npm run dev`   | Start the Vite dev server |
| `frontend` | `npm run build` | Type-check (`tsc -b`) then production build |

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `Cannot find module 'node:sqlite'` | Node version is below 20 — upgrade Node. |
| Frontend loads but all API calls 404/fail | Backend isn't running on port 4000, or you changed `PORT` without updating `vite.config.ts`'s proxy target. |
| "An account with this email already exists" on a fresh clone | `backend/dev.db` is a leftover from a previous run — delete it and restart the backend to get a clean database (you'll lose existing data). |
| Changes to `backend/src/db.ts` schema don't seem to apply | The guarded `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE` statements only add new columns/tables — they don't drop or rename existing ones. Delete `backend/dev.db` for a truly clean schema during development. |

---
[&larr; Back to README](../README.md) · [API reference &larr;](API.md) · [Project structure &rarr;](PROJECT_STRUCTURE.md)

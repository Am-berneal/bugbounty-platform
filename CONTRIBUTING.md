# 🤝 Contributing

[&larr; Back to README](README.md)

Issues and pull requests are welcome. This is a small enough project that the process is simple:

## Before you start

- For anything non-trivial (new feature, behavior change, dependency bump), please **open an issue
  first** to discuss the approach — it saves rework on both sides.
- For a bug fix or small improvement, feel free to go straight to a PR.
- Check [docs/ROADMAP.md](docs/ROADMAP.md) first — your idea might already be scoped out there with
  notes on what it would take.

## Development setup

Follow [docs/SETUP.md](docs/SETUP.md) to get the backend and frontend running locally. In short:

```bash
cd backend && npm install && npm run dev    # http://localhost:4000
cd frontend && npm install && npm run dev   # http://localhost:5173
```

## Making a change

```bash
git checkout -b feature/your-feature
# make your changes
cd backend && npm run build   # tsc must pass with no errors
cd frontend && npm run build  # tsc -b + vite build must pass with no errors
git add -A
git commit -m "Add: your feature"
git push origin feature/your-feature
```

Then open a pull request against `main`.

## Code conventions

- **TypeScript everywhere**, strict mode — don't add `any` where a real type is available.
- **No new runtime dependencies for the analysis layer** (`backend/src/analysis/*`) — it's meant to
  stay fully local/offline (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)). If you want to
  experiment with a real LLM integration, see [docs/ROADMAP.md](docs/ROADMAP.md) first.
- **Badge colors live in one place** — `frontend/src/components/Badges.tsx`. If you're adding a new
  status or score type, add it there following the existing semantic-color conventions in
  [docs/DESIGN.md](docs/DESIGN.md) rather than hardcoding a color on a page.
- **Keep heuristics explainable.** Every local heuristic (duplicate score, severity suggestion,
  quality flags) should return *why* it reached its conclusion (matched keywords, a similarity
  score, a list of flags) — not just a verdict — so the UI can show its work.

## Reporting bugs

Please include:
- What you did, what you expected, what happened instead.
- Node version (`node -v`) and OS.
- Whether it's reproducible on a fresh clone with a fresh `backend/dev.db`, or only after some
  specific sequence of actions.

---
[&larr; Back to README](README.md)

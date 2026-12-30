# 📂 Project structure

[&larr; Back to README](../README.md)

```
bugbounty/
├── backend/
│   ├── dev.db                     # SQLite database file (gitignored, auto-created)
│   ├── .env                       # PORT / JWT_SECRET (gitignored, auto-created)
│   ├── uploads/                   # uploaded attachment files (gitignored)
│   └── src/
│       ├── db.ts                  # schema + connection (node:sqlite), incl. advisories/
│       │                          #   roadmap_signals/triage_log/fanout_alerts + USP seed data
│       ├── types.ts                # shared TS row/DTO types
│       ├── middleware/
│       │   └── auth.ts             # JWT sign/verify, requireAuth / requireRole / optionalAuth
│       ├── analysis/
│       │   ├── textUtils.ts        # similarity, severity, scope, quality, summarize
│       │   ├── advisoryMatch.ts     # USP 1/3/4 — manifest parsing, advisory matching,
│       │   │                       #   roadmap notes, cross-program blast-radius search
│       │   └── engagement.ts        # USP 2 — per-report engagement, per-program responsiveness
│       ├── routes/
│       │   ├── auth.ts              # register / login
│       │   ├── programs.ts           # CRUD + responsiveness
│       │   ├── reports.ts            # CRUD + search + comments + triage-notes
│       │   ├── analyze.ts            # live report-preview analysis (no persistence)
│       │   ├── attachments.ts        # upload / download
│       │   ├── notifications.ts       # USP 3 blast-radius alerts
│       │   └── me.ts                  # current-user profile
│       └── index.ts                   # Express app wiring
│
├── frontend/
│   ├── public/
│   │   └── logo.webp               # brand logo (navbar, favicon, auth pages)
│   └── src/
│       ├── api/
│       │   └── client.ts            # fetch wrapper — JWT header, ApiError, upload/download helpers
│       ├── context/
│       │   └── AuthContext.tsx       # current user, login/register/logout
│       ├── utils/
│       │   └── time.ts                # shortId(), timeAgo() — shared formatting
│       ├── components/
│       │   ├── Navbar.tsx             # logo, role-aware nav links, active-route underline
│       │   ├── Badges.tsx             # Severity/Status/Program/Scope/Engagement/Advisory/
│       │   │                         #   Quality/Responsiveness badges — single source of color truth
│       │   ├── NotificationsBell.tsx   # USP 3 — unread blast-radius alerts dropdown
│       │   ├── ReportSearchBar.tsx     # natural-language-ish search box
│       │   └── ProtectedRoute.tsx      # route guard by auth/role
│       ├── pages/
│       │   ├── Home.tsx
│       │   ├── Login.tsx / Register.tsx
│       │   ├── Programs.tsx            # public program list
│       │   ├── ProgramDetail.tsx        # scope, submit form + live "Automated checks" panel
│       │   ├── MyReports.tsx            # hacker's own reports
│       │   ├── ReportDetail.tsx          # full report + comments + triage panel (company)
│       │   ├── CompanyDashboard.tsx       # "Your programs" — create/pause/activate
│       │   └── CompanyReports.tsx          # Triage Queue — master-detail inbox
│       ├── index.css                   # Tailwind entry + custom motion/skeleton utilities
│       └── App.tsx                      # router + navbar visibility rules
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── FEATURES.md
│   ├── USPS.md
│   ├── API.md
│   ├── SETUP.md
│   ├── PROJECT_STRUCTURE.md            # you are here
│   ├── DESIGN.md
│   ├── ROADMAP.md
│   └── screenshots/                     # drop app screenshots here for the README
│
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

## Where things live, by concern

| If you want to change... | Look in... |
|---|---|
| What counts as "critical" vs "high" severity | `backend/src/analysis/textUtils.ts` (`suggestSeverity`) |
| The seeded CVE/advisory data | `backend/src/db.ts` |
| How duplicate detection scores similarity | `backend/src/analysis/textUtils.ts` (`textSimilarity`) |
| Engagement/responsiveness thresholds | `backend/src/analysis/engagement.ts` |
| A badge's color for a given status | `frontend/src/components/Badges.tsx` |
| Page-load / hover animation styles | `frontend/src/index.css` (`.animate-*`, `.card-interactive`, `.btn-press`, `.skeleton`) |
| Auth/JWT behavior | `backend/src/middleware/auth.ts` |
| Route protection in the frontend | `frontend/src/components/ProtectedRoute.tsx` + `App.tsx` |

---
[&larr; Back to README](../README.md) · [Setup &larr;](SETUP.md) · [Design &rarr;](DESIGN.md)

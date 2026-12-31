# Screenshots

Real captures of the running app, used in the main [README](../../README.md). All taken against
seeded demo data (a company with two programs, a hacker-submitted XSS report that was triaged,
accepted, and paid out, plus a few others at different statuses) so the Triage Queue and badges show
realistic variety rather than an empty state.

| File | Page |
|---|---|
| `home.png` | Landing page, logged out |
| `login.png` | Login |
| `register.png` | Register (role toggle) |
| `programs.png` | Public programs list |
| `program-detail.png` | Public program detail (scope, reward range, Open Triage note) |
| `company-dashboard.png` | "Your programs" — company dashboard |
| `triage-queue.png` | Triage Queue — master/detail inbox |
| `my-reports.png` | Hacker's "My Reports" |
| `report-detail-hacker.png` | Report detail, hacker view |
| `report-detail-company.png` | Report detail, company/triage view |

To refresh these after a UI change, seed a company + hacker + a program with a few reports in
different statuses, then capture each route at `1440×900` (the current set was captured headlessly
with Puppeteer against a local dev build).

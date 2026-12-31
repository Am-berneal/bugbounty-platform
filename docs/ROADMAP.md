# 🧭 Roadmap

[&larr; Back to README](../README.md)

This project is an MVP built to demonstrate a full product loop end-to-end — it deliberately leaves
some things out rather than half-implementing them. Here's what's missing and what it would take to
add each one.

- [ ] **Real payment processing.** Today, "mark as paid" just stamps `paidAt` in the database — no
      money actually moves. Adding this means integrating a payout provider (Stripe Connect, PayPal
      Payouts, etc.), handling KYC for hackers, and reconciling payout status asynchronously via
      webhooks rather than a synchronous `PATCH`.
- [ ] **Real AI/LLM-backed triage.** All "AI assist" today ([Features](FEATURES.md#-automated-triage-assist))
      is local keyword/similarity heuristics with zero external calls — by design, so the project
      runs offline with no API key. Swapping in a real model means replacing the functions in
      `backend/src/analysis/textUtils.ts` (duplicate detection, severity suggestion, quality
      scoring, summarization) with calls to an LLM API, ideally keeping the same function
      signatures so `routes/reports.ts` and `routes/analyze.ts` don't need to change.
- [ ] **OCR on image attachments.** PDFs and text files already get their text extracted via
      `pdf-parse` ([Features → Attachments](FEATURES.md#attachments)); images are stored and
      downloadable but never OCR'd. Would need an OCR library/service and extending
      `backend/src/routes/attachments.ts`'s upload handler.
- [ ] **Email notifications.** The blast-radius fan-out ([USP 3](USPS.md#3--dependency-wide-blast-radius-fan-out))
      and general triage activity only surface in-app today (notifications bell, triage timeline).
      Would need an email provider (Resend, SES, etc.) and a notification-preferences model.
- [ ] **Admin role UI.** The data model already supports an `ADMIN` role (it can see every report
      and bypasses ownership checks in several routes), but there's no dedicated admin dashboard —
      today an admin account has no UI of its own to act on that access.
- [ ] **Rate limiting / abuse protection, 2FA.** No request throttling, no brute-force protection
      on login, no two-factor auth. Fine for a demo; not fine for production.
- [ ] **Production-grade deployment config.** No process manager config (PM2/systemd), no HTTPS
      termination, and SQLite rather than a server database like Postgres — appropriate for a
      single-instance MVP, not for horizontal scaling or high write concurrency.

## Ideas beyond the above

These aren't committed to, just natural next steps if the project grew:

- Webhooks for companies to pipe triage events into Slack/Jira.
- A public "hall of fame" leaderboard per program, ranking hackers by accepted reports.
- Program-level custom fields (e.g. requiring a CVSS vector string on submission).
- CSV/JSON export of a program's report history.

Have an idea or found a gap not listed here? Open an issue — see [Contributing](../CONTRIBUTING.md).

---
[&larr; Back to README](../README.md) · [Security &larr;](SECURITY.md) · [Contributing &rarr;](../CONTRIBUTING.md)

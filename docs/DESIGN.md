# 🎨 Design system

[&larr; Back to README](../README.md)

The UI uses a **red / black / white** theme — dark background, white text, a single red brand
accent — with color reserved for *meaning*, not decoration, plus a small motion system so the app
feels alive without being distracting.

## Color conventions

The biggest design lesson from building this: **don't let your brand color eat your semantic
colors.** Red is BugBounty's brand accent (buttons, links, the logo, critical severity), but it is
**not** used for every "important" thing — status colors stay semantically meaningful so a glance at
a badge tells you something true, not just "this is red because red is the theme."

| Meaning | Color | Used for |
|---|---|---|
| 🟢 Good / active / resolved | emerald | `ACTIVE` programs, `ACCEPTED`/`RESOLVED` reports, `ALIVE` engagement, high quality/responsiveness scores (≥70) |
| 🟡 Caution / in progress | amber | `PAUSED` programs, `STALE` engagement, mid-range quality/responsiveness scores (40–69), medium severity |
| 🔴 Brand accent / critical / negative | red | Buttons, links, the logo, `CRITICAL` severity, `CLOSED`/`REJECTED` statuses, `ABANDONED` engagement, low scores (<40) |
| ⚪ Neutral / informational | slate / indigo | `SUBMITTED`/`DRAFT` statuses, `TRIAGING`, `AWAITING_FIRST_RESPONSE` |

All of this lives in one file — `frontend/src/components/Badges.tsx` — so there's a single source
of truth; no page hand-rolls its own badge colors.

## Typography & layout

- Dark background (`#000`), white primary text, slate-400/500 for secondary text, following
  Tailwind's slate scale.
- Cards are `rounded-lg border border-slate-800` — borders do the separating, not shadows, to keep
  the pure-black background intact.
- Monospace (`font-mono`) is used specifically for *data that looks like code or an identifier* —
  short IDs, scope domain lists, dependency manifests — to visually distinguish them from prose.

## Motion system

Defined once in `frontend/src/index.css` as small, composable utility classes, then applied across
pages rather than one-off inline animations:

| Class | Effect | Typical use |
|---|---|---|
| `.animate-enter` | Fade + slide up on mount | Page-level root containers |
| `.animate-scale-in` | Scale + fade pop-in | Forms/panels that toggle open, live-preview alert boxes |
| `.animate-fade-in` | Simple fade | Empty-state messages |
| `.stagger-item` | Fade-in-up with incrementing delay per sibling (via `:nth-child`) | List items (program cards, report rows) entering together |
| `.animate-badge-pop` | Scale bounce on mount | Every badge in `Badges.tsx` |
| `.animate-pulse-ring` | Expanding, fading box-shadow ring, looping | "Live" indicators, unread notification counts |
| `.animate-bell-wiggle` | Rotate wiggle, one-shot | Notification bell when the unread count increases |
| `.animate-toast` | Slide in from the right + fade | Action/status/error messages |
| `.skeleton` | Shimmering gradient sweep | Loading placeholders instead of "Loading..." text |
| `.card-interactive` | Lift + red-tinted glow on hover | Clickable cards (programs, reports) |
| `.btn-press` | Lift on hover, scale down on press | Buttons |
| `.link-underline` | Underline grows in from the left on hover | Inline text links |

The guiding rule: **motion should confirm something, not just decorate it** — a badge pops because
it's new information, a panel scales in because it just became interactive, a toast slides in
because it's telling you what just happened. Nothing animates continuously except the two "this is
live / unread" indicators (`pulse-ring`, `bell-wiggle`), and even those are brief or tied to a state
change rather than running forever.

## Active navigation state

`Navbar.tsx` uses React Router's `NavLink` (not plain `Link`) for the main nav items, so the current
route gets a red underline automatically — no manual "is this the active page" logic duplicated
across pages.

---
[&larr; Back to README](../README.md) · [Project structure &larr;](PROJECT_STRUCTURE.md) · [Security &rarr;](SECURITY.md)

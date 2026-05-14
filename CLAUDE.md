# Casanext — Claude Code project context

This file is loaded automatically by Claude Code on every session in this repo. It tells the assistant what the project is, where things are, what's done vs. unfinished, and the design / communication preferences agreed with the team.

## What this project is
Casanext is a real-estate CRM for Swiss brokers — a redevelopment of **CASAONE by Casasoft** with elements of **Nestermind**'s AI-first feature set. Aimed at agents who use the tool 6+ hours a day.

## Stack

- **Backend** — Django 5 + Django Ninja (typed REST API), PostgreSQL 17, uv for dependency management, session auth + CSRF
- **Frontend** — Vite + React 19 + TypeScript, Tailwind v4, shadcn/ui (new-york style, neutral base), TanStack Router (code-based routes) + TanStack Query, zustand for UI stores, dnd-kit for kanban
- **Local Postgres** runs as `postgresql@17` from Homebrew. Database name `casanext_dev`.

## Repo layout

```
casanext/
├── CLAUDE.md            # this file
├── README.md            # quickstart for humans
├── docs/                # canonical project knowledge (read these)
│   ├── build-status.md          # ✅ SOURCE OF TRUTH for what's done / partial / stale / missing
│   ├── feature-spec.md          # original Casanext spec
│   ├── casaone-features.md      # full CASAONE feature matrix
│   ├── nestermind-research.md   # competitive notes
│   ├── integrations-evaluation.md  # what's wirable vs. partner-only
│   └── iteration-plan.md
├── backend/             # Django project
│   ├── pyproject.toml
│   ├── manage.py
│   ├── casanext/        # settings, urls, top-level api
│   └── apps/
│       ├── accounts/    # User model + auth API
│       ├── agencies/    # Agency, Branch, dashboard stats, CSV exports
│       ├── properties/  # Property, PropertyMedia, PortalPublication
│       ├── contacts/    # Contact, SearchProfile, ContactActivity
│       ├── leads/       # Lead (pipeline)
│       ├── viewings/    # Viewing
│       ├── communications/  # MessageTemplate, Message, Campaign
│       ├── documents/   # Document
│       └── tasks/       # Task
└── frontend/
    ├── src/
    │   ├── routeTree.tsx              # code-based TanStack routes
    │   ├── routes/                    # one file per page
    │   ├── components/
    │   │   ├── layout/                # AppLayout, Sidebar, TopBar, MobileNav
    │   │   ├── CommandPalette.tsx     # ⌘K palette (cmdk)
    │   │   ├── QuickCreate.tsx        # right-side Sheet to create any entity
    │   │   ├── PageHeader.tsx
    │   │   └── ui/                    # shadcn primitives — do not over-customize
    │   └── lib/
    │       ├── api.ts                 # axios client, CSRF cookie + X-CSRFToken
    │       ├── auth.tsx               # AuthProvider (session-based)
    │       ├── theme.tsx              # dark / light / system
    │       ├── mutations.ts           # TanStack Query mutations w/ toast + invalidate
    │       ├── types.ts
    │       ├── labels.ts              # PROPERTY_STATUS_LABEL etc. + tone classes
    │       └── utils.ts               # cn, formatCurrency, formatDate, initials
    ├── components.json                # shadcn config
    └── vite.config.ts                 # has /api → :8000 proxy
```

## Setup for a new dev

```bash
# 1. Postgres 17 running locally (any Homebrew install is fine)
brew services start postgresql@17
createdb casanext_dev

# 2. Backend
cd backend
uv sync                                  # installs Python deps
cp .env.example .env                     # adjust DATABASE_URL if your user differs
uv run python manage.py migrate
uv run python manage.py seed_data --reset
uv run python manage.py runserver 8000   # http://localhost:8000

# 3. Frontend (in a second terminal)
cd frontend
npm install
npm run dev                              # http://localhost:5173
```

### Deterministic seed (every dev gets identical data)
`apps/accounts/management/commands/seed_data.py` pins `Faker.seed(42)` and `random.seed(42)`. Running `seed_data --reset` produces the same 60 properties, 120 contacts, 80 leads, 45 viewings, 50 tasks, etc. — every time, on every machine. Use this for shared screenshots, bug reports, demos. Don't commit one-off records you create through the UI; if you want them shared, add them to the seed.

### Demo accounts (all created by the seed)
- `admin@casanext.dev` / `admin123` — superuser
- `agent@casanext.dev` / `agent123` — broker role, Sophie Müller
- `liam@casanext.dev` / `liam123`, `noemi@casanext.dev` / `noemi123`, `luca@casanext.dev` / `luca123`, `anna@casanext.dev` / `anna123`

## Where to start any new session

1. **Read `docs/build-status.md` first** — it's the live tracker with ✅ Done / 🟢 Real-data display / 🟡 Partial / 🟠 Stale / ⚪️ Missing status per module. **Update it as you ship things.**
2. Check `docs/iteration-plan.md` for the prioritized next-up list.
3. The two competitor research docs (`nestermind-research.md`, `casaone-features.md`) are immutable reference material — don't rewrite them.

## Design system — non-negotiable rules

These are the user's explicit preferences. Don't relitigate them.

### Typography
- **Single sans-serif: Geist** (loaded via Google Fonts) for everything except actual technical IDs
- **No serif fonts anywhere.** Earlier iterations used Instrument Serif — the user rejected it. The logo / wordmark is Geist 600. Page titles use `font-semibold tracking-tight`, not italic display.
- **Sparing mono.** Geist Mono only for: property reference numbers (`AI-2026014`), file URLs, API keys, demo credentials, raw IDs. **Not** for small-caps section labels — those should be plain Geist with `text-xs font-medium text-muted-foreground`.
- Tracking-wide all-caps `font-mono` labels feel AI-generated and should be removed on sight.

### Color
- Primary accent is **light blue** `oklch(0.65 0.16 235)` — exposed as `--clay` and `--clay-hover` (plus `--clay-soft` / `--clay-soft-strong` for tinted backgrounds). Use these tokens, never hard-coded hex/oklch.
- Surfaces: `--paper` = pure white sidebar/cards, `--canvas` = near-white app background with imperceptible cool tint. No cream / warm off-white — user rejected that.
- Charts: `--chart-1` is the accent; `--chart-2..5` are green/yellow/red/violet for categorical series.
- Dark mode: deep neutral with subtle cool tint. Same `--clay` token, lighter so it stays visible.

### Components
- Use shadcn primitives from `src/components/ui/` — do not reinvent inputs/buttons/cards.
- Primary action buttons should use the accent at rest: `bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]`. Don't make them black-with-purple-hover; that pattern was abandoned.
- Tables: prefer multi-select with checkbox column + bulk action toolbar that appears when rows are selected (see `PropertiesList.tsx`, `ContactsList.tsx` for the pattern).

## Communication preferences (the user)

- **Ship fast in small commits.** Don't ask permission for obvious next steps. If unsure between two options, pick one with a one-line rationale and proceed — interrupt only for branching decisions.
- **Don't over-explain.** Show the diff, push, summarize in 3–4 lines. No verbose recap of every file you touched.
- **Verify before claiming done.** Run `npm run build` (frontend) and exercise the actual API endpoint via curl when wiring a mutation. The phrase "looks good" without a smoke test is unacceptable.
- **Be honest about what's mocked vs. real.** When integrations require partner contracts (ImmoScout24, IAZI, Backbone, etc.), say so plainly — never claim a partner integration is "connected" when it's a UI mock.
- **Iteration plan + build status doc must stay current.** Every shipped feature moves from "Next up" to "Done" in `docs/build-status.md` in the same commit.

## What's real vs. mocked

See `docs/build-status.md` for the per-module breakdown. High-level:

**Real (form → API → DB persistence, verified end-to-end)**
- Auth (session, PATCH /auth/me, password — though SMTP reset is mocked)
- Property CRUD + duplicate + bulk status/delete
- Contact CRUD + bulk tag/delete + merge + duplicate-check
- Lead CRUD + drag-and-drop stage update on kanban
- Viewing + Task + Search profile + Contact activity create
- Settings → Profile + Agency PATCH
- Dashboard `/dashboard/stats` real aggregates (counts, alerts, birthdays, duplicate groups)
- CSV export of contacts + properties
- Address autocomplete via OpenStreetMap Nominatim
- Command palette ⌘K (live record search via API)

**Honestly mocked (well-designed UI, no third-party calls)**
- 12 listing portals (ImmoScout24, Homegate, …) — require partner agreements
- IAZI valuation, Backbone photo orders, Matterport — partner only
- AI Atelier (PDF capture, smart-reply, voice notes, translate) — needs Anthropic / OpenAI API key
- Email IMAP/SMTP + Gmail/M365 OAuth — implementable but not wired
- E-signature (Skribble) — implementable but not wired
- Bexio accounting — implementable but not wired

**Stale / hardcoded display**
- Reports charts (mock series)
- Settings tabs other than Profile + Agency (UI renders, no PATCH)

## Common workflows for Claude

**Adding a backend endpoint:** add to the relevant `apps/<app>/api.py`, wire into `casanext/api.py` if it's a new router, run `uv run python manage.py runserver`, hit it with curl using cookies from `/tmp/cookies.txt`.

**Adding a frontend mutation:** add a hook to `src/lib/mutations.ts` using the `useMutation` + invalidate pattern. Call it from a form via `mutate.mutate(payload, { onSuccess: () => onDone() })`. Toast is automatic from the hook.

**Adding a new page:** create `src/routes/MyPage.tsx`, import in `routeTree.tsx`, add route definition with `createRoute({ getParentRoute: () => appLayoutRoute, path: '/mypath', component: MyPage })`, add to `appLayoutRoute.addChildren([...])`, and add a sidebar entry in `src/components/layout/Sidebar.tsx → NAV_SECTIONS`.

**Adding shadcn components:** `npx shadcn@latest add <name>` — they install into `src/components/ui/`.

## Backend run command

```bash
cd backend
export PATH="$HOME/.local/bin:$PATH"   # uv lives here
uv run python manage.py runserver 8000
```

## Repo & branch policy

- `main` is the working branch. No protected-branch rules yet.
- Commit messages: imperative, scope-prefixed when useful (e.g. "Frontend: wire bulk-tag mutation"). Multi-line bodies for non-trivial work.
- Don't commit `.env`, `.claude/` (already in `.gitignore`), or anything in `staticfiles/` / `mediafiles/`.

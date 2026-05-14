# Casanext

A real-estate CRM for Swiss brokers — redevelopment of **CASAONE** by Casasoft with elements of **Nestermind**'s AI-first feature set. Built with Django + React.

> **New here?** Read [`CLAUDE.md`](CLAUDE.md) first — it has the full project context, design system rules, and what's real vs. mocked. The live status of every module lives in [`docs/build-status.md`](docs/build-status.md).

## Stack
- **Backend** — Django 5 + Django Ninja + PostgreSQL 17, dependency management via [`uv`](https://docs.astral.sh/uv/)
- **Frontend** — Vite + React 19 + TypeScript, Tailwind v4, shadcn/ui, TanStack Router / Query, zustand, dnd-kit
- **Auth** — session cookies + CSRF (no JWT)

## Quick start

### 1. Prerequisites

| Tool | Install |
|---|---|
| PostgreSQL 17 | `brew install postgresql@17 && brew services start postgresql@17` |
| `uv` (Python deps) | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| Node 22+ + npm | `brew install node` |

### 2. Database

```bash
createdb casanext_dev
```

If your local Postgres user differs from `felixdu`, edit `backend/.env` after the next step.

### 3. Backend

```bash
cd backend
uv sync                                  # installs Python deps into .venv
cp .env.example .env                     # check DATABASE_URL inside
uv run python manage.py migrate
uv run python manage.py seed_data --reset
uv run python manage.py runserver 8000
```

The Django server is now on `http://localhost:8000`. The API is at `http://localhost:8000/api/`. Admin is at `/admin/` (use the superuser credentials below).

### 4. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` to the Django server.

### 5. Sign in

The seed creates these accounts (the password is the username before `@`):

| Email | Password | Role |
|---|---|---|
| `admin@casanext.dev` | `admin123` | Superuser |
| `agent@casanext.dev` | `agent123` | Broker (Sophie Müller) |
| `liam@casanext.dev`, `noemi@casanext.dev`, `luca@casanext.dev`, `anna@casanext.dev` | `<username>123` | Agents / assistant |

## Deterministic mock data

The seed command pins random + Faker to seed `42`. Running `seed_data --reset` always produces **the same 60 properties, 120 contacts, 80 leads, 45 viewings, 50 tasks**. Every dev on every machine sees identical data — great for screenshots, bug reports, and shared demos.

If you create records through the UI for testing and want everyone to have them, add them to `backend/apps/accounts/management/commands/seed_data.py`.

## Daily commands

```bash
# Reset DB to the canonical seed
cd backend && uv run python manage.py seed_data --reset

# Add a new Django app
uv run python manage.py startapp myapp apps/myapp

# Generate + run migrations
uv run python manage.py makemigrations
uv run python manage.py migrate

# Frontend type-check + build
cd frontend && npm run build

# Add a shadcn component
npx shadcn@latest add <component>
```

## What's where

```
casanext/
├── CLAUDE.md            # Claude Code project context (read this if you're new)
├── docs/                # Canonical project knowledge
│   ├── build-status.md      # Live status of every module
│   ├── feature-spec.md
│   ├── casaone-features.md
│   ├── nestermind-research.md
│   ├── integrations-evaluation.md
│   └── iteration-plan.md
├── backend/             # Django + Ninja
└── frontend/            # Vite + React
```

## Design rules (short version)

- **No serif fonts.** Geist only. Mono only for technical IDs (property references, API keys, file URLs).
- **No cream / warm off-white.** Pure white sidebar (`--paper`), near-white canvas (`--canvas`).
- **Accent is light blue.** Token: `--clay`. Use `--clay-soft` / `--clay-soft-strong` for tinted backgrounds.
- **Primary buttons:** `bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]` (accent at rest, not just hover).
- **Tables:** add a checkbox column + bulk action toolbar that appears on selection. See `PropertiesList.tsx` for the pattern.

The full design system lives in `CLAUDE.md`.

## Honest disclosure: what's real, what's mocked

Casanext implements a lot of CASAONE feature parity, but many third-party integrations (12 Swiss listing portals, IAZI valuation, Backbone photography, Matterport, etc.) require **commercial partner agreements** and aren't publicly documented APIs. Those are shown as well-designed mocks with a "Partner only — request access" panel.

Real, end-to-end working features include all entity CRUD, drag-and-drop pipeline, bulk actions, CSV export, address autocomplete (OpenStreetMap), and dashboard analytics.

See [`docs/integrations-evaluation.md`](docs/integrations-evaluation.md) for which integrations are wirable today vs. require contracts.

## Tooling notes

- **Don't commit** `.env`, `.claude/`, `staticfiles/`, `mediafiles/` (all in `.gitignore`)
- The frontend dev server proxies `/api/*` to `:8000` so cookies and CSRF work
- The Django admin at `/admin/` uses the same user model — log in with `admin@casanext.dev` if you need to poke data directly

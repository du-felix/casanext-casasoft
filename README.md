# Casanext

A real-estate CRM for Swiss brokers — redevelopment of **CASAONE** by Casasoft with elements of **Nestermind**'s AI-first feature set. Built with Django + React.

> **New here?** Read [`CLAUDE.md`](CLAUDE.md) first — it has the full project context, design system rules, and what's real vs. mocked. The live status of every module lives in [`docs/build-status.md`](docs/build-status.md).

## Stack
- **Backend** — Django 5.2 + Django Ninja 1.4 + PostgreSQL 17, Python 3.13, dependency management via [`uv`](https://docs.astral.sh/uv/)
- **Frontend** — Vite 8 + React 19 + TypeScript, Tailwind v4, shadcn/ui (new-york), TanStack Router / Query, zustand, dnd-kit
- **Auth** — session cookies + CSRF (no JWT)

---

## Full setup — replicate the exact environment

Follow these steps in order. Each one assumes the previous succeeded. Estimated total: ~10 minutes on a clean macOS machine.

### 1. Required versions

| Tool | Version | Why exact |
|---|---|---|
| **macOS** | 13+ (works on Linux too — adjust Homebrew commands to `apt` / `dnf`) | — |
| **PostgreSQL** | **17** | The dev DB was created on Postgres 17. Older versions may work but aren't tested. |
| **Python** | **3.13.x** | Pinned in `backend/.python-version` and `pyproject.toml`. `uv` will auto-download this if missing. |
| **Node** | **22+** (Node 24 verified) | Vite 8 needs ≥ 20.19 / 22.12. |
| **uv** | **0.11+** | Used to manage the Python venv and lock file. |

### 2. Install prerequisites

```bash
# macOS (Homebrew)
brew install postgresql@17 node
brew services start postgresql@17

# Verify
brew services list | grep postgresql@17       # should show "started"
node --version                                 # v22.x or v24.x
psql --version                                 # PostgreSQL 17.x

# uv (one-line installer, separate from Homebrew)
curl -LsSf https://astral.sh/uv/install.sh | sh
exec $SHELL                                    # so `uv` is on $PATH
uv --version                                   # uv 0.11.x or newer
```

> ⚠ If both Postgres 14 and 17 are installed (Homebrew supports parallel versions), the default `psql` in `/opt/homebrew/bin` may point at 14. The **service** is what matters — make sure `postgresql@17` is the one running, and that whatever `psql` you use connects to that running instance.

### 3. Clone the repo

```bash
git clone https://github.com/du-felix/casanext.git
cd casanext
```

### 4. Create the database

The Postgres install creates a role matching your macOS username by default. Use that as the DB owner — no password needed for local trust auth.

```bash
createdb casanext_dev
psql -l | grep casanext_dev                    # confirm it appears
```

If `createdb` says "role does not exist", create one matching your username first:
```bash
/opt/homebrew/opt/postgresql@17/bin/createuser -s $(whoami)
```

### 5. Backend — install Python deps, migrate, seed

```bash
cd backend
uv sync                                        # creates .venv, installs locked deps
```

`uv` reads `pyproject.toml` + `uv.lock` and produces a Python 3.13 environment identical to the one this repo was built in.

Then create your local environment file:

```bash
cp .env.example .env
```

**Open `backend/.env` and edit `DATABASE_URL`** — replace `felixdu` with your local Postgres username (your macOS username):

```dotenv
DATABASE_URL=postgres://YOUR_USERNAME@localhost:5432/casanext_dev
```

Now apply schema and load the canonical seed:

```bash
uv run python manage.py migrate
uv run python manage.py seed_data --reset
```

Expected output of the seed:
```
✓ Agency + 6 users ready
✓ 120 contacts
✓ 60 properties with media + publications
✓ 80 leads across pipeline
✓ Templates, messages, campaigns, documents
```

These counts are deterministic. Run the seed twice — the DB resets to **the same 60/120/80** records every time. If your counts differ, something is off; reach out.

Start the API server:

```bash
uv run python manage.py runserver 8000
```

Smoke-test it from a second terminal:

```bash
curl http://localhost:8000/api/auth/csrf
# → {"csrfToken": "..."}
```

### 6. Frontend — install Node deps, start Vite

In a **second terminal** (leave Django running):

```bash
cd casanext/frontend
npm install
npm run dev
```

Vite serves on `http://localhost:5173` and proxies `/api/*` to `:8000`.

### 7. Verify in the browser

1. Open `http://localhost:5173`
2. You should see the Casanext login (pure-white left panel, violet accent button)
3. Sign in: `admin@casanext.dev` / `admin123`
4. Dashboard appears with: `60` properties total, `30` active, pipeline value around CHF 97M, `12` viewings this week, `120` contacts. If these numbers match, your environment is identical.

### 8. (Optional) Claude Code setup

The repo includes a [`CLAUDE.md`](CLAUDE.md) at the root that Claude Code auto-loads in every session. Just open the project folder in Claude Code — no extra config. The agent will know:
- The full repo layout and conventions
- The design system rules (no serif, violet accent, sparing mono)
- What's done vs. mocked (live tracker at [`docs/build-status.md`](docs/build-status.md))
- The communication preferences agreed with the team

---

## Demo accounts (created by the seed)

| Email | Password | Role |
|---|---|---|
| `admin@casanext.dev` | `admin123` | Superuser |
| `agent@casanext.dev` | `agent123` | Broker (Sophie Müller) |
| `liam@casanext.dev` | `liam123` | Agent (Liam Bernasconi) |
| `noemi@casanext.dev` | `noemi123` | Agent (Noémi Schmid) |
| `luca@casanext.dev` | `luca123` | Agent (Luca Rossi) |
| `anna@casanext.dev` | `anna123` | Assistant (Anna Weber) |

---

## Deterministic mock data

`seed_data` pins both `Faker.seed(42)` and `random.seed(42)`. Running `seed_data --reset` always produces the same 60 properties, 120 contacts, 80 leads, 45 viewings, 50 tasks, 120 messages, 7 templates, 4 campaigns, 60 documents. Every dev on every machine sees identical data — great for screenshots, bug reports, and shared demos.

**If you create records via the UI and want everyone to have them**, add them to `backend/apps/accounts/management/commands/seed_data.py` and commit the change. Reseeding will then include them.

To get back to a clean state after experimenting:

```bash
cd backend && uv run python manage.py seed_data --reset
```

---

## Daily commands

```bash
# Reset DB to the canonical seed
cd backend && uv run python manage.py seed_data --reset

# Generate + run migrations after editing models
uv run python manage.py makemigrations
uv run python manage.py migrate

# Start a new Django app
uv run python manage.py startapp myapp apps/myapp

# Frontend type-check + build (CI-equivalent)
cd frontend && npm run build

# Add a shadcn component
npx shadcn@latest add <component>
```

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `psql: error: connection to server failed` | `brew services restart postgresql@17` |
| `createdb: role "xyz" does not exist` | `/opt/homebrew/opt/postgresql@17/bin/createuser -s $(whoami)` then retry |
| `django.db.utils.OperationalError: could not connect` | Your `DATABASE_URL` in `backend/.env` has the wrong username; set it to `$(whoami)` |
| Backend says "Migration not applied" | `uv run python manage.py migrate` |
| Frontend says module not found `@/...` | Restart `npm run dev` after `npm install` |
| Port 5173 / 8000 already in use | `lsof -i :5173` then `kill <pid>` — or change port in `vite.config.ts` / `runserver 8001` |
| `psql -l` shows nothing | Postgres service isn't running — `brew services start postgresql@17` |
| Seed produces different counts than 60/120/80 | You're running against a DB with leftover data — re-run with `--reset` |

---

## What's where

```
casanext/
├── CLAUDE.md            # Claude Code project context (auto-loaded)
├── README.md            # this file
├── docs/                # Canonical project knowledge
│   ├── build-status.md          # Live status of every module ← read this often
│   ├── feature-spec.md          # Original Casanext spec
│   ├── casaone-features.md      # CASAONE feature matrix
│   ├── nestermind-research.md   # Competitive notes
│   ├── integrations-evaluation.md
│   └── iteration-plan.md
├── backend/             # Django + Ninja
│   ├── pyproject.toml
│   ├── .python-version          # 3.13 pinned for uv
│   ├── manage.py
│   ├── casanext/                # settings, urls, top-level api
│   └── apps/                    # accounts, agencies, properties, contacts, leads, viewings, communications, documents, tasks
└── frontend/            # Vite + React
    └── src/
        ├── routeTree.tsx        # code-based TanStack routes
        ├── routes/              # one file per page
        ├── components/
        │   ├── layout/          # AppLayout, Sidebar, TopBar, MobileNav
        │   ├── CommandPalette.tsx
        │   ├── QuickCreate.tsx
        │   └── ui/              # shadcn primitives
        └── lib/
            ├── api.ts           # axios + CSRF
            ├── auth.tsx
            ├── mutations.ts     # TanStack mutations
            ├── theme.tsx
            ├── types.ts
            └── utils.ts
```

---

## Design rules (short version)

- **No serif fonts.** Geist only. Mono only for technical IDs (property references, API keys, file URLs).
- **No cream / warm off-white.** Pure white sidebar (`--paper`), near-white canvas (`--canvas`).
- **Accent is violet.** Token: `--clay`. Use `--clay-soft` / `--clay-soft-strong` for tinted backgrounds.
- **Primary buttons:** `bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]` (accent at rest, not just hover).
- **Tables:** add a checkbox column + bulk action toolbar that appears on selection. See `PropertiesList.tsx` for the pattern.

The full design system + agreed communication preferences live in [`CLAUDE.md`](CLAUDE.md).

---

## Honest disclosure: what's real, what's mocked

Casanext implements a lot of CASAONE feature parity, but many third-party integrations (12 Swiss listing portals, IAZI valuation, Backbone photography, Matterport, etc.) require **commercial partner agreements** and aren't publicly documented APIs. Those are shown as well-designed mocks with a "Partner only — request access" panel.

Real, end-to-end working features include all entity CRUD, drag-and-drop pipeline, bulk actions, CSV export, address autocomplete (OpenStreetMap), and dashboard analytics.

See [`docs/integrations-evaluation.md`](docs/integrations-evaluation.md) for which integrations are wirable today vs. require contracts.

---

## Tooling notes

- **Don't commit** `.env`, `.claude/`, `staticfiles/`, `mediafiles/` (all in `.gitignore`).
- The frontend dev server proxies `/api/*` to `:8000` so session cookies + CSRF work without CORS gymnastics.
- The Django admin at `/admin/` uses the same user model — sign in with `admin@casanext.dev` to poke data directly.
- `backend/.python-version` pins Python 3.13. `uv` will download it automatically if not present.

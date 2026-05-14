# Casanext

Real estate CRM — revamp/redevelopment of CASAONE by Casasoft.

A modern CRM tailored for real estate agents: property listings, client/contact management, lead matching, viewings, communications, and analytics.

## Stack

- **Backend** — Django 5 + Django Ninja (typed REST API), PostgreSQL 17, uv for dependency management
- **Frontend** — Vite + React 19 + TypeScript, shadcn/ui + Tailwind v4, TanStack Query, TanStack Router
- **Auth** — Django session auth with CSRF
- **Tooling** — Ruff + mypy (backend), Biome (frontend)

## Layout

```
casanext/
├── backend/         # Django project + apps
├── frontend/        # Vite + React + shadcn
└── scripts/         # Dev helpers (seed db, etc.)
```

## Quick start

### Backend

```bash
cd backend
uv sync
uv run manage.py migrate
uv run manage.py seed_data        # populate mock data
uv run manage.py runserver        # http://localhost:8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev                        # http://localhost:5173
```

## Default credentials (mock data)

- `admin@casanext.dev` / `admin123` — superuser
- `agent@casanext.dev` / `agent123` — agent

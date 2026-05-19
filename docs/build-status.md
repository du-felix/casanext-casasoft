# Casanext — Build status

Live tracker, updated as work lands. This revision covers the **CASAONE /
Casasoft full-suite parity push** (non-AI track; AI-routed features are owned
by a separate workstream and are not claimed here).

Legend
- ✅ **Done & functional** — real persistence end-to-end (form → API → DB)
- 🟢 **Real-data display** — wired to live API, no mutations on this page
- 🟡 **Partial** — some actions still stubbed
- 🟠 **Stale** — hardcoded mock content
- ⚪️ **Missing** — no route yet
- 🔌 **Honest gate** — backend + DB + UI real; one partner adapter file away
  from going live. Shows "Not configured", never a fake success.

### Verification status of this push
- `python manage.py check` → **0 issues** across every merged app (routers,
  models, URL graph all integrate).
- Full migration graph **applied cleanly on SQLite** (every new migration:
  public/mandates/projects/properties/openapi/integrations/accounts).
- Endpoint/PDF **smoke passed**: public agency/listing JSON, exposé PDF,
  owner-report PDF, signed-token round-trip, bad-token → 404.
- Frontend `npm run build` (tsc + vite) → **green** on the merged tree.
- ⚠️ Not run in this environment: Postgres-backed `migrate` + curl smoke
  (no local Postgres) and `pytest` (the project had **no tests** — now being
  addressed, see Quality). CI provisions Postgres for the full run.

---

## Shipped this push — real

| Area | Status | What's real |
|---|---|---|
| **C0 Public router** (`apps/public`) | ✅ | Unauthenticated, agency-scoped by slug, per-IP cache throttle, signed expiring tokens. Endpoints: `/api/public/health`, `/agency/{slug}`, `/agency/{slug}/listings`, `/listing/{slug}/{id}`, `/owner-report/{token}` (JSON + `?format=pdf`). |
| **A2 Activity auto-logging** (`apps/contacts/activity.py`) | ✅ | One `log()` helper wired into viewing-create, lead-stage-change, inbox-reply, document-upload, exposé-generate → real `ContactActivity` timeline. Subscriber hook for the AI team's B1/F5. |
| **A1 Exposé PDF** (`apps/documents`) | ✅ | WeasyPrint branded A4 `expose.html`; `POST /documents/generate-expose` persists a real `Document(kind=expose)`; real streaming `GET /documents/{id}/download` (replaced the fake "Downloading…" toast). DocumentsList has a real generate dialog. AI copy used when configured, else honest fallback to the listing's own text. |
| **A4 Mandates** (`apps/mandates`) | ✅ | `Mandate` + `OwnerReportToken`; full CRUD; quarterly owner-report PDF (WeasyPrint + live aggregates); owner magic-link minted + resolved on the C0 router. `Mandates.tsx` rebuilt from mock → real API (KPIs, expiring, reports, create dialog). |
| **E2 Projects** (`apps/projects`) | ✅ | `Project` model + nullable `Property.project` FK; CRUD + `/units` aggregate; `/projects` list + detail routes; project selector on PropertyEdit; 2 seeded projects with units. |
| **E3 Object-depth** | ✅ | Swiss Tragbarkeit affordability calculator (PropertyDetail); Swisstopo/OSM POI distances (`poi_json`, graceful degrade); external-link fields (YouTube/3D/Matterport); `PropertyNote` sticky notes; `.xlsx` export (openpyxl) alongside CSV. |
| **E5 Foundation** | ✅ | TOTP 2FA (`/auth/2fa/enroll|verify|disable`, Settings → Security); Swiss PLZ validation + dashboard data-quality alert; tag-manager Settings tab (rename/merge/delete). |
| **D2 Open Integration API** (`apps/openapi`) | ✅ | Versioned `/api/v1` with API-key auth (SHA-256, separate `NinjaAPI`, isolated from session auth); HMAC-signed webhooks emitted from contact/lead/viewing paths; Settings → Developer tab (keys + webhooks + OpenAPI link). |

## Shipped this push — honest gates (real pipeline, partner-credential away)

| Provider/area | Status | Note |
|---|---|---|
| **E1 SwissRETS portals** — ImmoScout24 / Homegate / Newhome | 🔌→ready | Real `swissrets.py` serializer + real `publish/unpublish/refresh` adapters using the agency's own publisher credentials. Reclassified **🔒→⏯** in `integrations-evaluation.md` (buildable now; needs each agency's publisher credentials, not our B2B contract). Honest "not configured" until credentials saved. |
| **C2 Social** — LinkedIn / Instagram / Facebook | 🔌 | Honest stub adapters + real `POST /integrations/social/{id}/post` pipeline + Publication.tsx social section behind `<IntegrationGate>`. OAuth app-review required to go live. |
| **D2 Connectors** — HubSpot / Salesforce / Dynamics / Zapier | 🔌 | Honest stub adapters + real credential UI + sync scaffold. |
| Anibis / Comparis / RealAdvisor / etc. | 🔒 | Documented in adapter docstrings: no public self-serve API — stay honest stubs (not re-researched). |

## In progress (parallel agents, this session)

| Phase | Status |
|---|---|
| A5 — campaigns + open/click tracking | 🛠️ building |
| D1 — server-rendered GEO/LLM agency websites | 🛠️ building |
| E4 — contact-depth (polygon search, vCard, address-sheet, mortgages, DSG self-service) | 🛠️ building |
| G1 — Data Gateway (SwissRETS feeds + REM + channels) | 🛠️ building |
| G5 — property-management vertical (Tenancy) | 🛠️ building |
| G6 — suite integration stubs (Backbone/Beyonity/…) + IAZI adapter | 🛠️ building |

## Pending (sequenced after their dependencies land)

| Phase | Depends on |
|---|---|
| G2 — public project microsites | D1 website engine |
| G3 — themeable agency website builder | D1 |
| G4 — owner lead-gen suite (lead magnets, landing pages, funnels) | A5 + F2 (AI team) |
| G7 — four-audience seed/onboarding | E2 + G5 |
| Quality — pytest smoke suite + ruff + GitHub Actions CI | feature merges |

## Out of scope this push (unchanged from roadmap)
Celery/queue infra; real partner OAuth (social/HubSpot/Salesforce/Dynamics);
custom-domain TLS; generative photo staging; scraping legally-restricted Swiss
registry data; autonomous execution without human approval; AI legal advice.
All AI-routed features (B/F phases, AI exposé/concierge/copilot) are owned by a
separate workstream and intentionally **not** claimed in this document.

## What "go live" still means
Every 🔌 row: provider seeded, credential form works, backend endpoint routes
to `apps/integrations/adapters/<slug>.py`. Shipping the integration = implement
that one adapter file — not build a feature.

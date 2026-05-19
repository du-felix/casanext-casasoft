# Casanext — Build status

Live tracker. This revision = the **CASAONE / Casasoft full-suite parity push**
(non-AI track). AI-routed features are a separate workstream and are *not*
claimed here.

Legend: ✅ real end-to-end · 🟢 real-data display · 🔌 honest gate (real
pipeline, one partner-adapter file from live) · 🟡 partial · ⚪️ missing.

### Verification (whole integrated tree)
- `python manage.py check` → **0 issues** across every app.
- `makemigrations --check` → **no changes** (migration graph complete).
- Full migration graph **applies cleanly on SQLite** — every new app:
  public, mandates, projects, properties×2, communications, contacts,
  integrations 0002–0008, openapi, accounts(2FA), website×2, tenancies, leadgen.
- **7 smoke tests pass** (`manage.py test apps.public`): public surface +
  exposé/owner-report PDF + signed-token round-trip + bad-token→404.
- Frontend `tsc -b` + `vite build` → **green** (2999 modules).
- ⚠️ Not run here (no local Postgres / project had no tests until this push):
  Postgres-backed `migrate` + curl + a broad pytest suite — the new GitHub
  Actions CI provisions Postgres and runs check + migrate + the smoke suite.

---

## Shipped & verified — real (✅)

| Area | What's real |
|---|---|
| **C0** public router (`apps/public`) | Unauth, agency-scoped by slug, per-IP throttle, signed expiring tokens. `/api/public/health`, `/agency/{slug}`, `/agency/{slug}/listings`, `/listing/{slug}/{id}`, `/owner-report/{token}` (JSON + `?format=pdf`). |
| **A2** activity auto-logging | `apps/contacts/activity.log()` wired into viewing-create, lead-stage, inbox-reply, document-upload, exposé-generate. Subscriber hook for the AI team. |
| **A1** exposé PDF | WeasyPrint branded A4 + `POST /documents/generate-expose` → real `Document`; real streaming `GET /documents/{id}/download` (killed the fake toast); generate dialog in DocumentsList. AI copy when configured, else honest fallback. |
| **A4** mandates (`apps/mandates`) | `Mandate`+`OwnerReportToken`, CRUD, quarterly owner-report PDF, owner magic-link (C0). `Mandates.tsx` rebuilt from mock → real. |
| **A5** campaigns (`apps/communications`) | `Campaign`/`Message` extended; create/patch/send; `/api/pt/o/{id}.gif` open-pixel + `/pt/c/{id}` click-redirect (fail-open); CommunicationsHub real builder; email-not-configured honest gate. |
| **E2** projects (`apps/projects`) | `Project` + `Property.project` FK; CRUD + `/units`; `/projects` + detail; seeded. |
| **E3** object-depth | Swiss affordability calc; Swisstopo/OSM POI; external-link fields; `PropertyNote`; `.xlsx` export. |
| **E4** contact-depth | polygon search profiles + point-in-polygon; vCard; address-sheet PDF; `ContactMortgage`; saved filters; `/api/cp/contact-profile/<token>` DSG self-service. |
| **E5** foundation | TOTP 2FA; Swiss PLZ validation + dashboard alert; tag-manager Settings tab. |
| **D1** GEO websites (`apps/website`) | Server-rendered `/a/<slug>/` (landing, listing, sitemap.xml, feed.json, llms.txt, robots.txt), JSON-LD, `WebsitePageCache`, `warm_website_cache`. Settings "Public website" tab. |
| **D2** Open API (`apps/openapi`) | `/api/v1` API-key auth (isolated from session), HMAC webhooks, Developer Settings tab. |
| **G1** Data Gateway | SwissRETS pull feeds `/api/feed/{slug}/properties.swissrets.{json,xml}`; `GatewayChannel`; REM import (honest stub); Gateway admin screen. |
| **G2** project microsites | Public `/a/<slug>/project/<pslug>/` on the D1 engine — live unit grid, JSON-LD, in sitemap/llms. |
| **G3** website theme builder | `WebsiteTheme` (per-agency accent/font/layout/hero); server templates consume it with `--clay` fallback; Settings "Public website" tab. |
| **G4** lead-gen suite (`apps/leadgen`) | `LandingPage`/`LeadMagnet`/`Funnel`/`FunnelRun`; authed CRUD + funnel runner; public `/api/lp/...` + server-rendered `/a/<slug>/lp/<slug>/` capturing real `Lead`s; `/leadgen` admin page. |
| **G5** property-mgmt (`apps/tenancies`) | `Tenancy` + vacancy; CRUD; public `/api/rent` vacancies + application → `Lead`; tenant portal token; `/tenancies` page. |
| **G7** four-audience seed | Idempotent seed adds mandates (owners) + tenancies (PM) so brokers / agencies / developers / property-managers are all demoable. |
| **Quality** | First test suite in the project (`apps/public/tests.py`, 7 tests) + GitHub Actions CI (Postgres + check + migrate + tests + frontend build). |

## Honest gates (🔌 — real pipeline, partner-credential away)

| Provider/area | Note |
|---|---|
| **E1** SwissRETS portals — ImmoScout24 / Homegate / Newhome | Real serializer + publish/unpublish/refresh via the agency's own publisher creds. Reclassified **🔒→⏯** in `integrations-evaluation.md`. |
| **C2** social — LinkedIn / Instagram / Facebook | Honest stub adapters + real post pipeline + Publication.tsx behind `<IntegrationGate>`. OAuth review needed. |
| **D2** connectors — HubSpot / Salesforce / Dynamics / Zapier | Honest stubs + real credential UI + sync scaffold. |
| **G1** REM inbound | Honest stub; real import pipeline + dedupe scaffold. |
| **G6** Backbone / Beyonity / Feelestate / myVivenda / eMonitor / Flatfox + **IAZI** | Honest stub adapters; IAZI promoted to real-shape (gated until a key). |
| Anibis / Comparis / RealAdvisor / … | No public self-serve API — documented honest 🔒 stubs (not re-researched). |

## Notes / honest caveats
- A parallel **AI workstream** ("other team") committed concurrently. Its
  isolated-branch bases polluted several agent worktrees; this parity work was
  reconciled by **surgically extracting each agent's own files onto a clean
  HEAD** (never a blind merge that would clobber the verified C0 router). Three
  real integration breaks were caught & fixed in reconcile (lost A2 hook after
  an overwrite; token/throttle API mismatches in E4/A5/G4 vs canonical C0).
- Everything is real persistence or an `<IntegrationGate>` honest stub — no
  `setTimeout`+`toast.success` fakes were introduced; one pre-existing fake
  ("Downloading…") was replaced with a real streaming download.

## Out of scope (unchanged)
Celery/queue infra; real partner OAuth; custom-domain TLS; generative photo
staging; scraping restricted Swiss registries; autonomous execution without
human approval; AI legal advice; all AI-routed features (separate workstream).

# Plan — close the Nestermind feature gap

> Roadmap doc. Generated from a competitive re-scrape of nestermind.com on
> 2026-05-15, cross-referenced against the post-integration-seam codebase.
> Companion to `nestermind-research.md` (immutable reference) and
> `build-status.md` (live tracker). This file is the executable plan.

## Context

The integration-seam + AI pass shipped (on `origin/main`): Casanext now matches Nestermind's
core AI pitch (smart-reply, translate, PDF capture, fit-score matching, unified inbox,
analytics) with real backends and an honest credential-gate pattern.

A competitive re-scrape of nestermind.com surfaced 13 features they advertise that Casanext
either lacks, stubs, or only mocks. This plan closes all 13. It builds entirely on the
architecture from the last pass — every AI call goes through `apps/ai/services.py`
(`resolve_client()` → `chat()`); every partner integration is an adapter in
`apps/integrations/adapters/` with a `test()/chat()/publish()` contract; every gated UI
surface uses `<IntegrationGate provider="…">`. We reuse those seams rather than inventing
new ones.

Two product decisions are locked:
- **Auto-responder is draft-only by default**, with a per-rule opt-in to true auto-send,
  and auto-send only functions once an email integration is live. Real-estate domain — a
  hallucinated reply to a buyer is expensive, so the safe default is mandatory.
- **Everything is planned at executable depth**, including the two multi-week epics
  (LLM-friendly agency websites, Open Integration API). They get real architecture, not a
  sketch. We decide where to stop during execution.

Outcome: Casanext reaches feature parity with Nestermind's public marketing surface, with
the same honesty contract (real, or skeleton+gate — never a lying button).

---

## Architecture decisions (apply throughout)

1. **All LLM work routes through `apps/ai/services.chat(resolved, messages, …)`.** New AI
   features add a prompt to `apps/ai/prompts.py` and an endpoint to `apps/ai/api.py`. No
   new model clients.
2. **New partner capabilities are adapters.** Whisper, IMAP, HubSpot, Salesforce, Zapier,
   social = files in `apps/integrations/adapters/<slug>.py` exposing the existing contract.
   They self-register via the provider seed migration pattern
   (`apps/integrations/migrations/0002_seed_providers.py`). UI gates with `IntegrationGate`.
3. **The public surface is a NEW unauthenticated Django router**, `apps/public/api.py`,
   registered in `casanext/api.py` WITHOUT `auth=django_auth`. This is the first public
   endpoint pattern in the codebase — it must be read-only, agency-scoped by `slug`, and
   rate-limited.
4. **GEO / LLM-friendly websites are server-rendered Django templates, not SPA routes.**
   The Vite SPA is not crawlable; GEO requires real HTML + JSON-LD at request time. Public
   agency sites live at Django views (`/a/<slug>/…`) returning templated HTML, separate
   from the React app. This is the only architecturally honest choice for "cited by
   ChatGPT/Perplexity."
5. **Auto-logging is centralized**, not sprinkled. One helper
   `apps/contacts/activity.py:log(contact, kind, title, **kw)` called from the viewing,
   message-reply, lead-stage, and document endpoints. Single place to reason about.
6. **Background work uses Django management commands invoked synchronously for the demo**
   (e.g. archive scan, campaign send), with a clear TODO seam for Celery later. No new
   infra in this pass.

---

## Phase A — Structural quick wins (highest leverage, days each)

### A1. AI brochure / sales-asset PDF
`draft-expose` already returns marketing copy. Add real PDF rendering.
- `uv add weasyprint` (only PDF gap; `pypdf` is read-only).
- `apps/documents/templates/expose.html` — branded A4 template; pulls Agency
  `branding_json`/`brand_color`/`logo_url`, property photos, the AI copy.
- `POST /api/documents/generate-expose` (`apps/documents/api.py`) — body
  `{property_id, language, tone}`. Calls `apps/ai/api.draft_expose` logic for copy →
  renders template → WeasyPrint → saves a real `Document` row (`kind=expose`) via the
  `file` FileField added last pass → returns it.
- Frontend: `DocumentsList.tsx` "Generate (later)" button → real; add a "Generate exposé"
  action on `PropertyDetail.tsx`.
- Reuse: `apps/ai/services.chat`, `Document.file`, the prompts in `apps/ai/prompts.py`.

### A2. Activity auto-logging
Today `ContactActivity` is created only at `apps/contacts/api.py:log_activity()`.
- New `apps/contacts/activity.py:log(contact_id, kind, title, body="", related_property=None,
  occurred_at=None, user=None)` — idempotent-ish helper.
- Call it from:
  - `apps/viewings/api.py` create + (new) status/outcome update → `kind=VIEWING`
  - `apps/communications/api.py:reply_to_message` (line ~226) → `kind=EMAIL`
  - `apps/leads/api.py:update stage` (line ~120) → `kind=STATUS_CHANGE`
  - `apps/documents/api.py` upload + generate-expose → `kind=DOCUMENT`
- No new model. `ContactActivity` model unchanged (`apps/contacts/models.py:131`).
- Frontend: nothing — the contact timeline already renders activities.

### A3. Auto-responder (draft-only default + opt-in auto-send)
- New model `apps/communications/models.py:AutoResponderRule(agency, intent, enabled,
  auto_send, template, tone, created_at)`. `intent` matches `EmailMessage.Intent`.
- Engine `apps/communications/autoresponder.py:process(email_message)` — looks up a rule
  for the message's `intent`; if found, calls `apps/ai/services.chat` with `SMART_REPLY`
  prompt grounded in the linked property/contact; writes a `Message` row
  (`status=draft`) + sets `EmailMessage.replied`-style flag `auto_drafted=True` (new
  bool field, migration). If `rule.auto_send AND an email adapter is configured` → also
  enqueue send via the email adapter; otherwise leave as draft and surface in inbox.
- Trigger: call `process()` at the end of the inbox ingest path. Until real IMAP exists
  (A/Phase B), expose `POST /api/communications/inbox/{id}/auto-draft` so the demo can
  fire it on a seeded message, and run it automatically inside the IMAP adapter (B4).
- `GET/PUT /api/communications/autoresponder-rules` CRUD.
- Frontend: new Settings tab "Auto-responder" (mirror the AI tab pattern in
  `Settings.tsx`) — per-intent rule rows, enable + auto-send toggles, template picker.
  Inbox shows an "AI auto-drafted" badge + the draft inline.
- Reuse: `apps/ai/services.chat`, `SMART_REPLY` prompt, `EmailMessage`, `IntegrationGate`
  for the auto-send-requires-email-integration state.

### A4. Owner reports (real — replace Mandates toasts)
`Mandates.tsx` is a hardcoded mock. Build the real thing.
- New app `apps/mandates`: `Mandate(agency, property, owner_contact, signed_at,
  expires_at, commission_rate, exclusive, status)` + `OwnerReportToken(mandate,
  token, expires_at)`.
- `apps/mandates/api.py`: list/detail/create; `POST /{id}/report` generates a quarterly
  PDF (reuse A1 WeasyPrint pipeline + `apps/reports` aggregates for channel performance
  — `apps/reports/api.py` already computes portal/publication stats) and stores a
  `Document`; `POST /{id}/owner-link` mints an `OwnerReportToken`.
- Public read: `GET /api/public/owner-report/{token}` (Phase C public router) — owner
  sees report without a login. This is the "magic link."
- Seed: convert the existing `seed_data.py` mandate-ish data into real `Mandate` rows.
- Frontend: rewire `Mandates.tsx` to the API; the "magic link" + "dispatch report"
  buttons become real mutations.

### A5. Generative campaigns + open/click tracking
`Campaign` model exists (`communications/models.py:91`) with `opened_count` but no
create/send/tracking.
- `POST /api/communications/campaigns` (create) + `POST /campaigns/{id}/draft-content`
  → `apps/ai/services.chat` with a new `CAMPAIGN` prompt (audience + goal → subject +
  body with merge fields). `PATCH /campaigns/{id}`, `POST /campaigns/{id}/send`.
- Tracking: send writes one `Message` per recipient with a unique tracking id; add
  `GET /api/public/t/open/{mid}.gif` (1×1 pixel) and `GET /api/public/t/click/{mid}?u=`
  (redirect) in the public router → bump `Message.opened_at` / a new `clicked_at` and
  roll up `Campaign.opened_count`. Reuses `apps/reports` patterns for the rollup.
- Real send is gated: if no email adapter, campaign goes to `status=draft` and the UI
  shows the IntegrationGate "connect email to send" state (same pattern as inbox reply).
- Frontend: `CommunicationsHub.tsx` campaigns tab → builder (AI draft button, recipient
  filter from Contacts, preview, send), real open/click metrics.

---

## Phase B — AI depth

### B1. Evolving AI buyer profiles
Today: static `SearchProfile` + point-in-time `MatchSuggestion`.
- New `apps/contacts/models.py:BuyerProfile(contact, summary, signals_json,
  budget_estimate, confidence, updated_at)` (one per contact, nullable).
- `apps/contacts/buyer_profile.py:refresh(contact)` — gathers the contact's
  `ContactActivity`, `EmailMessage` history, viewings, `SearchProfile`; calls
  `apps/ai/services.chat` with a new `BUYER_PROFILE` prompt → structured JSON
  (needs/concerns/budget-flex/intent) → upserts `BuyerProfile`.
- Trigger: called from the auto-logging helper (A2) on every new activity (debounced:
  only if last refresh > N hours) so profiles "evolve."
- `GET /api/contacts/{id}/buyer-profile`. Frontend: a card on `ContactDetail.tsx` +
  surface `summary` in the Inbox AI panel (replace the seeded `ai_summary`).
- Reuse: A2 hook, `apps/ai/services`, the matching scorer in `apps/ai/matching.py`
  (feed `BuyerProfile.budget_estimate` back into scoring).

### B2. Contact auto-linking across listings
Nestermind auto-threads one prospect across multiple listing inquiries.
- On inbound `EmailMessage` (IMAP adapter B4 + seed path): match `from_address`/phone to
  an existing `Contact`; if none, create one; set `EmailMessage.contact`. Compute
  `thread_id` by `(contact, normalized-subject)` so replies group.
- Add `apps/contacts/api.py:GET /{id}/conversations` returning all `EmailMessage`
  grouped by `related_property` — "this buyer asked about 3 listings."
- Cross-listing signal feeds B1 (`BuyerProfile.signals_json`).
- Reuse existing duplicate-check util in `apps/contacts` for the match heuristic; no new
  model — `EmailMessage.contact`/`thread_id` already exist.

### B3. Voice commands (Whisper)
- New adapter `apps/integrations/adapters/whisper.py` — `test()` + `transcribe(config,
  audio_bytes) -> text`. Provider row seeded (kind `ai`, requires_api_key). Default
  impl: OpenAI Whisper API (`openai` SDK already a dep) or Infomaniak STT if available.
- `POST /api/ai/voice-transcribe` (replace the current 501 stub at the AIHub voice tab)
  — multipart audio → adapter → transcript → optional `chat()` post-process that
  extracts intents ("schedule viewing Thu 18:00 for AI-2026019") into structured
  actions. Returns transcript + parsed actions; actions are previewed, not auto-applied.
- Frontend: `AIHub.tsx` voice tab — real MediaRecorder capture → upload; show transcript
  + parsed action chips with "apply" buttons (create viewing/task/note).
- Gate: `<IntegrationGate provider="whisper">`.

### B4. Email archive scanning (IMAP) + real inbox ingest
- New adapter `apps/integrations/adapters/imap.py` — `test()`, `fetch(config, since)`
  yielding messages. (Provider `imap` already seeded last pass.)
- `apps/communications/ingest.py:ingest(agency)` — pulls via adapter → creates
  `EmailMessage` rows → runs intent classification (`apps/ai/services.chat`, new
  `INTENT` prompt) → B2 contact-linking → A3 auto-responder `process()`.
- Archive scan: `POST /api/communications/inbox/scan` + management command
  `scan_inbox <agency> --since=10y` — backfills, dedupes by Message-ID, recovers dormant
  contacts/leads (creates `Lead` rows with `source=other`, flagged "recovered").
  Synchronous for the demo with a progress count; Celery TODO noted.
- Frontend: AIHub "Email scan" tab (currently honest-stub) → real: connect IMAP,
  run scan, show recovered counts; reuses the scan UI shell already there.

---

## Phase C — Public surface

### C0. Public router foundation (prerequisite for C1/C2, A4 magic link, A5 tracking)
- New `apps/public/api.py` registered in `casanext/api.py` **without** `auth=django_auth`.
- Strictly read-only, agency-scoped via `Agency.slug` (already unique,
  `agencies/models.py:11`). Per-IP rate limit (simple cache-based throttle).
- Houses: A4 owner-report-by-token, A5 tracking pixel/redirect, C1 listing JSON, C2 feeds.

### C1. Real Smart Listing Pages (public, personalized)
`SmartListing.tsx` is a hardcoded persona mock today.
- `GET /api/public/listing/{agency_slug}/{property_id}?persona=family|investor|couple|pro`
  — returns property data + a persona-tailored AI narrative
  (`apps/ai/services.chat`, new `SMART_LISTING` prompt: families→schools/commute,
  investors→yield/Nebenkosten, etc.). Cache per (property, persona) for 24h on a new
  `SmartListingCache` row to bound LLM spend.
- Public React surface: a NEW root-level route OUTSIDE `appLayoutRoute` in
  `routeTree.tsx` (sibling of `publicLayoutRoute`) — `/l/$agencySlug/$propertyId`, no
  sidebar, no auth, persona switch via query param, OG/meta tags.
- Authoring: `SmartListing.tsx` (in-app) becomes the management view — pick property,
  preview personas, copy public link, see view counts.
- Reuse: `apps/ai/services`, property serializers in `apps/properties/api.py`.

### C2. Social media publishing
- Adapters `apps/integrations/adapters/{linkedin,instagram,facebook}.py` — contract
  `test()` + `publish(config, post)`. Seeded as `kind=social` providers; all start as
  honest stubs (partner OAuth needed) but the pipeline is real.
- `apps/integrations/api.py`: extend the portal-publish pattern (already present from
  last pass) with `POST /integrations/social/{property_id}/post` — AI-drafts a caption
  (`apps/ai/services.chat`) + picks the hero photo → calls adapter (stub → honest
  "connect account" until OAuth wired).
- Frontend: add social channels to `Publication.tsx` alongside portals (it already
  renders portal cards from `/api/integrations` by kind — extend the kind filter).

---

## Phase D — The two epics (full depth)

### D1. LLM-friendly agency websites (GEO)
Goal: a public, crawlable, citation-optimized site per agency that ChatGPT/Perplexity
will quote. SPA is unsuitable — this is **server-rendered Django**.

- New app `apps/website` with Django **template views** (not Ninja/JSON), mounted in
  `casanext/urls.py` at `/a/<slug>/` (public, no auth):
  - `/a/<slug>/` — agency landing: bio, active listings, JSON-LD
    `RealEstateAgent` + `Offer` schema, semantic headings, FAQ block.
  - `/a/<slug>/listing/<id>/` — listing page with `Product`/`Residence` JSON-LD,
    crawlable specs table, neighborhood prose (reuse C1 `SMART_LISTING` generation,
    persona=neutral), photo gallery with descriptive alt text.
  - `/a/<slug>/sitemap.xml`, `/robots.txt`, **`/llms.txt`** (the emerging convention:
    plain-text index of pages + summaries for LLM crawlers), `/a/<slug>/feed.json`.
- Content engineering: every page emits structured data + a concise factual summary
  block (LLMs cite extractable facts). A management command pre-warms the AI prose into
  a `WebsitePageCache` so crawls don't trigger live LLM calls.
- Templates under `apps/website/templates/website/`, styled with the same tokens
  (`--clay`, branding from `Agency`).
- Settings: a "Public website" tab — toggle on, pick which listings are public, preview,
  custom-domain note (DNS instructions; actual custom-domain TLS is out of scope/noted).
- Reuse: `Agency.slug`, `apps/properties` queries, `apps/ai/services` (cached),
  branding fields. Crucially **no React** — pure Django for crawlability.

### D2. Open Integration API + outbound connectors
Goal: third parties (HubSpot/Salesforce/Dynamics/Zapier) read/write Casanext.

- **Inbound public API**: new app `apps/openapi` — versioned `/api/v1/...` Ninja router
  with **API-key auth** (not session). New model `ApiKey(agency, key_hash, scopes,
  last_used, created_at)`; a `KeyAuth` Ninja security class. Endpoints: read/write
  contacts, properties, leads (subset, scoped). OpenAPI schema auto-served by Ninja at
  `/api/v1/openapi.json` — that IS the Zapier/Make integration surface.
- **Webhooks (outbound events)**: `Webhook(agency, url, events, secret)` model +
  `apps/openapi/events.py:emit(agency, event, payload)` called from create/update paths
  (contacts, leads, viewings). HMAC-signed POSTs. Synchronous-with-retry for the demo;
  Celery TODO.
- **Connectors as adapters**: `apps/integrations/adapters/{hubspot,salesforce,
  dynamics,zapier}.py` — `test()` + `sync(config, since)` push/pull. Mirrors the portal
  adapter pattern exactly; all ship as honest stubs (OAuth/contract needed) but the
  credential UI + sync scheduler + field-mapping model
  (`ConnectorMapping`) are real.
- Settings: "Developer" tab — generate/revoke API keys, webhook management, view the
  OpenAPI docs link; connectors appear in `Integrations.tsx` (kind filter already
  generic).
- Reuse: the entire `apps/integrations` adapter + credential + IntegrationGate
  machinery; Ninja's built-in OpenAPI generation.

---

## Critical files (by area)

- AI: `backend/apps/ai/{services,api,prompts,matching}.py`
- Integrations + adapters: `backend/apps/integrations/{api,models}.py`,
  `backend/apps/integrations/adapters/*.py`, seed migration
  `…/migrations/0002_seed_providers.py`
- Comms: `backend/apps/communications/{models,api}.py` (+ new `autoresponder.py`,
  `ingest.py`)
- Contacts: `backend/apps/contacts/{models,api}.py` (+ new `activity.py`,
  `buyer_profile.py`)
- New apps: `backend/apps/{mandates,public,website,openapi}/`
- Routing: `backend/casanext/{api,urls}.py`; `frontend/src/routeTree.tsx`
- Frontend rewires: `Mandates.tsx`, `SmartListing.tsx`, `AIHub.tsx`,
  `CommunicationsHub.tsx`, `DocumentsList.tsx`, `Settings.tsx`, `Publication.tsx`,
  `ContactDetail.tsx`; new public route component
- Deps: `backend/pyproject.toml` (+ `weasyprint`)

## Execution order (small commits, leverage-first)

1. A1 brochure PDF · 2. A2 auto-logging · 3. A3 auto-responder · 4. A4 mandates+owner
reports · 5. A5 campaigns+tracking · 6. C0 public router foundation · 7. B1 buyer
profiles · 8. B2 contact auto-linking · 9. B4 IMAP ingest + archive scan · 10. B3 voice
· 11. C1 smart listing public · 12. C2 social · 13. D1 GEO websites · 14. D2 open API.
Each commit ships green (`npm run build`, `uv run pytest`, curl the new endpoint) and
updates `docs/build-status.md` in the same commit (the honesty contract).

## Out of scope (explicit)

- Celery/queue infra — synchronous + documented TODO seam.
- Real partner OAuth (social, HubSpot, Salesforce, Dynamics, Zapier paid app review,
  custom-domain TLS) — adapters + credential UI ship; live calls need contracts.
- Whisper/STT model hosting choice beyond "OpenAI or Infomaniak adapter".
- Mobile-native app (Nestermind's voice is in-app web; we match with web MediaRecorder).

## Verification (end-to-end, after each phase)

- Backend: `cd backend && uv run python manage.py migrate && uv run python manage.py
  seed_data --reset && uv run pytest`; curl every new endpoint with the cookie jar.
- Frontend: `cd frontend && npm run build && npm run dev`; click every new surface.
- Honesty sweep (same as last pass): `grep -rn "setTimeout" frontend/src/routes` returns
  no success-toast fakes; every gated feature shows `<IntegrationGate>` not a lie.
- GEO check (D1): `curl /a/<slug>/` returns HTML with JSON-LD; `curl /a/<slug>/llms.txt`
  returns the index; validate schema with a structured-data linter.
- Open API check (D2): create an `ApiKey`, hit `/api/v1/contacts` with it, confirm
  session routes still reject the key and vice-versa; trigger a webhook and verify HMAC.
- Per-phase: `docs/build-status.md` reflects new ✅ real / 🔌 gated / ⚪ deferred states.

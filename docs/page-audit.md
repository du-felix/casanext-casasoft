# Casanext — Page-by-page audit

Snapshot of every route as of commit `b9f0657`. For each page: what it does for the broker, what's actually wired, what's missing, and what v1 would look like.

Status legend:
- **✅ Real** — form → API → DB persistence verified end-to-end
- **🟢 Live read** — pulls live data from the API, no edit
- **🔌 Honest gate** — backend skeleton + provider catalog exist; UI shows a real "Not configured / Partner contract required" panel that flips to live the moment an adapter ships
- **🟠 Mock** — UI-only, no API; intentionally demo-grade
- **⚪️ Missing** — no route yet

---

## Auth — outside the app shell

### `/login` — Login.tsx · ✅ Real
- **Purpose** — daily entry point; the only screen between the broker and their work.
- **Wired** — real session login via `POST /api/auth/login`, CSRF bootstrap, demo-credential autofill, remember-me, show/hide password.
- **Gaps** — no 2FA challenge, no SSO buttons, no magic-link path for owner-portal users, no rate-limit feedback.
- **v1 should** — route SSO users straight to dashboard, surface a TOTP step on second factor, hand mandate-portal users a magic-link sign-in.

### `/forgot` — ForgotPassword.tsx · 🟠 Mock
- **Purpose** — credential recovery.
- **Wired** — UI only. Submit pretends to send.
- **Gaps** — real SMTP send + signed token + reset-form route. The email integration seam now exists (`apps/integrations` + `email` provider rows); just needs a send adapter.
- **v1 should** — produce a signed link valid 30 min, expire on use, log to audit.

---

## Workspace

### `/dashboard` — Dashboard.tsx · ✅ Real
- **Purpose** — "what should I do today?" — alerts, today's viewings, my tasks, pipeline snapshot.
- **Wired** — `/dashboard/stats` for counts, pipeline value, alerts (stale listings > 6 mo, viewings without outcome, stale leads > 14 d), upcoming birthdays, duplicate-group banner; `/viewings/upcoming` for next-up viewings; `/tasks?mine=true&status=open` for my tasks; `/properties?limit=5` for recent; **`/reports/portal-performance` for the portal widget** (no more hardcoded views).
- **Gaps** — alerts not yet deep-linked to the affected records; tile order isn't customizable.
- **Why it serves the broker** — opens once each morning and answers "where is my attention worth most?". Currently honest about the things it knows.

### `/inbox` — UnifiedInbox.tsx · ✅ Real
- **Purpose** — the broker's daily workspace. Every email, SMS, and portal inquiry in one view, AI-classified by intent.
- **Wired** — `EmailMessage` model populated by the seed (currently); `GET /communications/inbox` with `folder`, `intent`, `starred`, `q` filters; counts via `/inbox/counts`; click a row → marks read + fetches body; `/inbox/{id}/star`, `/archive`, `/reply` all persist. The Smart-reply button calls `POST /api/ai/smart-reply` (live Infomaniak) when configured, falls back to the IntegrationGate when not.
- **Gaps** — real IMAP / Gmail / M365 ingestion (the seam exists — `EmailMessage` rows can come from an adapter once written). Outbound replies persist a `Message` row but don't yet hand off to SMTP.
- **Why it serves the broker** — they live here. Currently the data is seeded; the moment one mail adapter ships, real conversations show up automatically.

### `/ai` — AIHub.tsx · ✅ Real (4 of 6 tabs) · 🔌 (2 of 6)
- **Purpose** — accelerators that compress broker workflows.
- **Wired** —
  - **Smart Reply** → `POST /api/ai/smart-reply`. Real Infomaniak chat. Behind `IntegrationGate provider="infomaniak"`.
  - **Translate** → `POST /api/ai/translate`. Real DE / FR / IT / EN translation, per-language preview.
  - **PDF Capture** → `POST /api/ai/extract-listing-pdf` (multipart) → `pypdf` extracts text → Infomaniak with `response_format=json_object` returns a structured listing draft.
  - **AI Matching** → `POST /api/ai/match-buyer`. Deterministic scorer (`apps/ai/matching.py`) against real `SearchProfile` rows + optional LLM rationale rerank. Persists to `MatchSuggestion`.
  - KPI cards driven by `GET /api/ai/usage-stats` (real call count + token totals from `AIRequestLog`, last 7 d).
- **Gated (🔌)** — Voice notes returns 501 (Whisper transcription not wired). Email scan returns 501 (needs IMAP integration first).
- **Why it serves the broker** — 90 sec saved × dozens of inquiries per day × every broker = the differentiation pitch.

---

## Listings

### `/properties` — PropertiesList.tsx · ✅ Real
- **Purpose** — portfolio overview, find a listing fast, bulk-operate.
- **Wired** — `/properties` with q / status / offer_type / property_type filters, grid + table views, multi-select bulk status change + bulk delete + per-row duplicate (`POST /properties/{id}/duplicate`), real CSV export, New listing via QuickCreate POST.
- **Gaps** — saved filter presets, bulk tag, bulk assign-agent, map view, column chooser, sort controls.

### `/properties/$id` — PropertyDetail.tsx · ✅ Real (read) · ✅ Real (edit handoff)
- **Purpose** — single source of truth for one listing.
- **Wired** — `/properties/{id}` fetch with all fields and media, hero gallery, 6 tabs, portal-publication sidebar with real `last_synced_at`, Share copies URL, Send-exposé opens compose dialog, **Edit button now links to `/properties/$id/edit`** which is a real form.
- **Gaps** — inline tabs (Documents / Leads / Viewings) still empty states; media re-order + upload UI; sticky notes; IAZI valuation panel (the integration seam is ready for the adapter).
- **Why it serves the broker** — every conversation about this listing starts here.

### `/properties/$id/edit` — PropertyEdit.tsx · ✅ Real **(NEW)**
- **Purpose** — actual edit form, was missing before.
- **Wired** — pre-fills from `/properties/{id}`, PATCH with all fields, navigates back to detail on success, invalidates list cache.
- **Gaps** — no media management on this page yet (separate UI), no inline activity log.

### `/smart-listing` — SmartListing.tsx · 🟠 Mock
- **Purpose** — per-visitor personalized public listing pages (Nestermind's signature).
- **Wired** — persona switcher UI (Family / Investor / Couple / Professional) with pre-baked content per persona.
- **Gaps** — a real public route `/p/<reference>` with persona detection from referrer / cookie; per-property copy variants; A/B framework; OG meta tags.
- **Why it serves the broker** — main marketing channel; currently a demo of the idea.

### `/publication` — Publication.tsx · 🔌 Honest gate
- **Purpose** — multi-portal publication control center.
- **Wired** — KPI cards driven by `/reports/portal-performance` (real counts of active / queued / error per portal computed from `PortalPublication` rows). **Sync All** posts to `/integrations/portals/sync-all` and returns a real result `{refreshed, errored, skipped}`. Per-portal cards read from `/integrations/` showing connection state (credentials configured or not). The catalog of 12 partner portals is seeded as `IntegrationProvider` rows with `adapter_status="stub"` so the moment a real adapter ships, the page lights up.
- **Gaps** — the real portal adapters (ImmoScout24, Homegate, Newhome…) are stubs — they raise honest errors because partner contracts haven't been signed. SwissRETS XML feed at `/api/feed/properties.xml` not yet served (but is a one-day add).
- **Why it serves the broker** — visibility into where listings are syndicated; this is one of the top complaints with CASAONE — opaque sync status.

---

## Contacts

### `/contacts` — ContactsList.tsx · ✅ Real
- **Purpose** — directory of every person / company; segment, search, bulk operate.
- **Wired** — `/contacts` GET with q / kind / status / owner / tag filters; multi-select bulk-tag + bulk-delete; real CSV export; New contact via QuickCreate POST.
- **Gaps** — bulk assign-owner, bulk merge wizard, vCard export, address-sheet PDF, advanced filters (last activity, mortgage-capacity range), saved segments.

### `/contacts/$id` — ContactDetail.tsx · ✅ Real (read)
- **Purpose** — relationship hub for one person.
- **Wired** — `/contacts/{id}` fetch with personal data, addresses, GDPR consent, real search profiles, real activity feed; Message / Send-exposé open dialogs.
- **Gaps** — edit form still TBD; search-profile editor with map polygon; linked properties tab; mortgage calculator; KYC upload; merge-duplicates UI (backend endpoint exists).
- **Why it serves the broker** — walks in cold to any conversation and picks up where the agency left off.

### `/leads` — LeadsKanban.tsx · ✅ Real
- **Purpose** — visual sales funnel.
- **Wired** — `/leads/kanban` data grouped by stage; **drag-drop between columns with PATCH `/leads/{id}/stage`** (optimistic, persists on reload); New lead via QuickCreate POST.
- **Gaps** — click-card → edit drawer; won/lost reason capture on drop; stage automation rules.
- **Why it serves the broker** — the way Swiss brokers actually track deals; the kanban makes "which deals are stuck?" answerable in one glance.

### `/matching` — Matching.tsx · 🟠 Mock (superseded)
- **Purpose** — auto-suggest properties for buyers.
- **Wired** — hardcoded list of 4 mock matches.
- **Note** — this page is **superseded by AI Hub → AI Matching tab**, which is real (deterministic scorer + optional LLM rationale). This route should probably redirect to `/ai?tab=match` or be removed.

---

## Operations

### `/viewings` — ViewingsCalendar.tsx · 🟢 Live read
- **Purpose** — appointment management; week + list views; post-viewing outcome capture.
- **Wired** — `/viewings` GET with 200-row limit; week-view grid; list view; New via QuickCreate POST.
- **Gaps** — click-empty-slot to create at that time; drag-resize to change duration; drag-move to reschedule; outcome capture form (interested / made-offer / not-interested + protocol PDF); Google / M365 two-way calendar sync; public booking page.

### `/communications` — CommunicationsHub.tsx · 🟢 Live read + ✅ Templates CRUD elsewhere
- **Purpose** — outbound comms center: templates, campaigns, message log.
- **Wired** — `/communications/templates`, `/communications/messages` (paginated), `/communications/campaigns`. Compose opens QuickCreate. **Template CRUD is now in Settings → Templates** with real `POST /communications/templates` etc.
- **Gaps** — campaign builder wizard (recipient picker → template → schedule), real send via connected mail provider, bounce + open tracking.

### `/documents` — DocumentsList.tsx · ✅ Real (upload) · 🔌 (generate)
- **Purpose** — every document the agency stores or needs to generate.
- **Wired** — `/documents` GET with kind filter; **real multipart file upload** to `MEDIA_ROOT/documents/YYYY/MM/` via `Document.file` FileField; per-row download fetches the actual stored file; metadata edit.
- **Gaps** — server-side PDF generator for exposés / viewing protocols / brokerage contracts (WeasyPrint is the planned path); e-signature integration (Skribble adapter is the next-to-write); version history.

### `/tasks` — TasksList.tsx · ✅ Real (create) · 🟡 Partial (toggle)
- **Purpose** — todos + reminders, often linked to a property or contact.
- **Wired** — `/tasks` GET with status filter + mine toggle; New-task POSTs via QuickCreate.
- **Gaps** — checkbox click doesn't PATCH `status='done'` yet; no edit drawer; no recurring tasks; no scheduled reminder notifications.

### `/mandates` — Mandates.tsx · 🟠 Mock
- **Purpose** — owner-mandate lifecycle: track expiry, renew, quarterly owner reports.
- **Wired** — UI only. Hardcoded list of 4 mandates with fake stats and report previews.
- **Gaps** — Mandate model in the backend (currently doesn't exist as an entity); expiry monitoring cron; owner-portal magic-link route; PDF report generator; auto-email scheduler.
- **Why it serves the broker** — owners demanding "what are you doing for my listing?" is the #1 retention issue; live reports answer that without a phone call.

---

## Admin

### `/integrations` — Integrations.tsx · ✅ Real (config) · 🔌 (most adapters)
- **Purpose** — connect external services; the honest source-of-truth for what's connected.
- **Wired** — full CRUD on `IntegrationCredential` (per-agency, per-provider): `GET /integrations/`, `PUT /integrations/{slug}/` (save config), `DELETE /integrations/{slug}/` (disconnect), `POST /integrations/{slug}/test` (calls the adapter's `test()` method, returns real success or honest "not implemented" error). 35+ providers seeded across portals, photo, e-sign, accounting, AI, SMS, valuation. Each row shows real status (`configured` / `not_configured` / `error`) + `last_synced_at` + `last_error`.
- **Real adapters today** — Infomaniak (chat), Anthropic (chat, ready). Everything else has the stub adapter that responds with `AdapterNotImplemented`.
- **Gaps** — OAuth handshake flows (Gmail / M365 / Bexio / Stripe); per-provider config-schema forms in the UI (currently uses generic key/value).
- **Why it serves the broker** — they can see at a glance what's actually connected and what's gated. No more lying buttons.

### `/reports` — Reports.tsx · ✅ Real
- **Purpose** — analytics: pipeline performance, agent KPIs, market signals.
- **Wired** — five endpoints, all computed from the live DB:
  - `/reports/revenue?months=12` — sum of `Lead.estimated_value` for `stage=won`, grouped by month
  - `/reports/sources` — lead-source breakdown
  - `/reports/agent-performance` — per-agent: leads_open, leads_won, leads_lost, viewings, pipeline_value
  - `/reports/days-on-market` — histogram of active listings by published-at age
  - `/reports/portal-performance` — count by portal × status (active / queued / error). View / lead counts return `null` until partner sync ships — frontend shows an empty state instead of fake numbers.
- **Gaps** — date-range picker; PDF export per report; scheduled auto-email of weekly / monthly reports.

### `/settings` (11 tabs) — Settings.tsx · ✅ Mostly real
- **Purpose** — agency, team, branding, templates, languages, integrations summary, AI provider choice, billing, security, profile.
- **Wired** —
  - **Profile** — PATCH `/auth/me`
  - **Agency** — PATCH `/agencies/me`
  - **Branding** — logo URL + brand-color + accent-color persist via agency PATCH
  - **Templates** — full CRUD on `MessageTemplate` (new this pass)
  - **Integrations summary** — reads from `/integrations/`, click-through to `/integrations`
  - **AI** (new) — pick provider preference via `agency.ai_provider_slug`; resolves to whichever AI credential is configured
  - **Languages** — list rendered with toggles (save TBD)
- **Gaps** — Team (invite flow), Email & Calendar (OAuth flow), Billing (Stripe), Security (2FA enrolment, password change, active-sessions list).

---

## Misc

### `*` — NotFound.tsx · ✅ Real (for what it is)
- 404 fallback with a link back to dashboard.

---

## Summary

| Status | Count | Pages |
|---|---|---|
| ✅ Real | 12 | Login, Dashboard, Inbox, AI Hub (4 of 6 tabs), PropertiesList, PropertyDetail, PropertyEdit, ContactsList, ContactDetail (read), LeadsKanban, DocumentsList (upload), Integrations (config), Reports, Settings (most tabs) |
| 🟢 Live read | 2 | ViewingsCalendar, CommunicationsHub |
| 🔌 Honest gate | 4 | Publication (sync wired, adapters stubbed), AI Hub voice + email-scan tabs, Documents PDF generation, Email-integration parts of Settings |
| 🟠 Mock | 4 | ForgotPassword (no SMTP), SmartListing (showcase only), Matching (superseded by AI Hub tab), Mandates (no model yet) |
| ✅ NotFound | 1 | NotFound |

## What broke the audit assumption since the last pass

Two big shifts:

1. **The "integration seam" pattern.** Every partner integration is now a row in `IntegrationProvider` with a per-agency `IntegrationCredential`. The UI doesn't lie — it shows real connection state and gates partner features behind `IntegrationGate`. Wiring a real adapter is now mechanical: drop a file in `apps/integrations/adapters/<slug>.py` that implements `test()` (and optionally `chat()`, `publish()`, etc.) — the UI lights up without other changes.

2. **AI is real, not a mock.** AI Atelier 4 of 6 tabs call Infomaniak through a real OpenAI-compatible adapter. Usage stats are computed from `AIRequestLog`. The AI matching tab uses a real deterministic scorer against real `SearchProfile` rows.

## Highest-leverage next moves

1. **Property media re-order + upload UI** on the detail page (~1d). The file storage is ready; just needs the React component.
2. **`Mandate` model + expiry cron + owner-portal magic-link route** (~2d). Currently the most-mocked module among broker-critical ones.
3. **TasksList: PATCH on checkbox + edit drawer + recurring tasks** (~½d). Trivial-cost, immediate value.
4. **ViewingsCalendar: click-empty-slot → schedule + outcome capture form** (~1d). Closes the post-viewing loop.
5. **SwissRETS XML feed at `/api/feed/properties.xml`** (~1d). Single endpoint that unblocks every portal contract.
6. **Gmail OAuth adapter** (~1–2d). Once any mail adapter ships, `EmailMessage` rows come from real mail and `/inbox` becomes the daily screen.
7. **Skribble e-signature adapter** (~1d). Sandbox is public, no contract needed.
8. **WeasyPrint exposé PDF generator** (~1–2d). Unlocks Documents `Generate` button + Smart-Listing share PDF.
9. **`/p/<reference>` real public landing page** for Smart Listings (~2d).
10. **Reports date-range picker + per-report PDF export + scheduled email** (~1d).

The pattern is consistent: the data, models, and seams are in place; the remaining work is mostly **picking up adapters one at a time** rather than scaffolding new infrastructure.

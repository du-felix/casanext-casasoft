# Casanext — Build status

Live tracker, updated as work lands.

Legend
- ✅ **Done & functional** — real persistence end-to-end (form → API → DB)
- 🟢 **Real-data display** — wired to live API but no mutations on this page
- 🟡 **Partial** — actions clickable but some still stubbed with toast only
- 🟠 **Stale** — hardcoded mock content
- ⚪️ **Missing** — no route yet
- 🔌 **Honest gate** — backend skeleton + DB tables exist; UI shows "Not configured" until a partner adapter ships. Wiring = drop one adapter file in `apps/integrations/adapters/`.

---

## Roadmap delivery (`docs/audit/nestermind-gap-plan.md`)

Branch `feature/calm-spark` owns **Phases A–D** (Phase E and G skipped; **Phase F is a separate branch / different owner**).

| Item | Status | Notes |
|---|---|---|
| A1 — AI exposé/brochure PDF | ✅ | WeasyPrint; `POST /api/documents/generate-expose` → real `Document(kind=expose)`; Generate buttons live on Documents + PropertyDetail. Honest fallback to listing copy when no AI credential. |
| A2 — Activity auto-logging | ✅ | `apps/contacts/activity.py:log()`; auto-logs viewing create + new `PATCH /viewings/{id}`, lead stage change, message reply. |
| C0 — Public unauthenticated router | ✅ | `apps/public/api.py` mounted at `/api/public/` **without** `django_auth`; rate-limit util + `resolve_agency`; seams for A4/A5/C1/C2. `GET /api/public/ping` live. |
| D2 — Open Integration API | ✅ | `/api/v1/*` API-key auth (rejects unauth/session keys, verified 401); webhooks (HMAC, sync+retry); HubSpot/Salesforce/Dynamics/Zapier honest stubs; Settings → Developer tab. ⚠️ new provider rows added to applied seed migration `0002` — present on fresh/test/CI DBs; existing shared dev DB needs a `seed_data --reset` (deferred to avoid clobbering sibling worktrees). |
| A4 — Mandates + owner reports | ✅ | `apps/mandates` (Mandate + OwnerReportToken); list/create/patch, `POST /{id}/report` (WeasyPrint via A1, falls back to a valid plain PDF), `POST /{id}/owner-link` mints opaque token; public no-login `GET /api/public/owner-report/{token}` (token = the only credential, rate-limited 30/min, 404 on expiry); `Mandates.tsx` rewired to real API + mutations; 18 seeded mandates. |
| B1 — Evolving AI buyer profiles | ✅ | `BuyerProfile` (one per contact); `buyer_profile.refresh()` distils SearchProfile + activity + email + viewings via `BUYER_PROFILE` prompt; `maybe_refresh()` debounced (`BUYER_PROFILE_REFRESH_HOURS`, default 12) and triggered from the A2 `activity.log()` helper; `GET /contacts/{id}/buyer-profile`; ContactDetail card + Inbox AI panel; `budget_estimate` feeds `apps/ai/matching.py`. Honest empty/"connect AI" state with no provider. |
| B2 — Contact auto-linking | ✅ | `contacts/linking.py:link_inbound()` (email→phone→name match, reuses duplicate-check; creates prospect if none; sets `EmailMessage.contact` + `thread_id` from normalized subject); `GET /contacts/{id}/conversations` grouped by listing; feeds B1 signals. Seam ready for B4 IMAP. |
| A3 — Auto-responder | ✅ | `AutoResponderRule` + `communications/autoresponder.py:process()` → SMART_REPLY-grounded draft `Message`, sets `EmailMessage.auto_drafted`; `POST /communications/inbox/{id}/auto-draft`; rules CRUD; Settings → Auto-responder tab; inbox "AI auto-drafted" badge. **Draft-only by default**; auto-send is per-rule opt-in AND `<IntegrationGate>`-gated on a live email adapter (none ships → stays draft, honest). |
| A5 — Generative campaigns + tracking | ✅ | Campaign create/patch/`draft-content` (`CAMPAIGN` prompt) /`send`; one tracked `Message` per recipient; public `GET /api/public/t/open/{mid}.gif` + `/t/click/{mid}` (rate-limited 600/min, idempotent, fail-soft) roll up `opened_count`/`clicked_count`; `CommunicationsHub` campaigns builder. Send gated on email adapter → otherwise `status=draft` with the honest gate. |
| C1 — Real Smart Listing public pages | ✅ | `SmartListingCache` (per `(property, persona)`, 24h TTL, `view_count`) in `apps/public`; public no-auth `GET /api/public/listing/{agency_slug}/{property_id}?persona=` (resolve_agency + `@rate_limit("listing",120)`, active-property-scoped, serves cache on fresh hit else generates via `SMART_LISTING` prompt + `apps.ai.services.chat`, honest non-AI fallback, `view_count` bump = only write); root-level React route `/l/$agencySlug/$propertyId` (no auth/sidebar, runtime OG/meta) in `PublicListing.tsx`; `SmartListing.tsx` rebuilt as in-app management view (pick property, persona preview, copy link, real view counts). |
| B3 — Voice commands (Whisper) | ✅ | `apps/integrations/adapters/whisper.py`; `POST /ai/voice-transcribe` (MediaRecorder upload → transcript → LLM-extracted **previewed** action chips) + `POST /ai/voice-actions/apply`; AIHub voice tab real, `<IntegrationGate provider="whisper">`. |
| B4 — IMAP ingest + archive scan | ✅ | `apps/integrations/adapters/imap.py`; `communications/ingest.py:ingest()` → EmailMessage → `INTENT` classify → real B2 `link_inbound()` → real A3 `process()`; `POST /communications/inbox/scan` + `scan_inbox` mgmt command (dedupe by Message-ID, dormant-lead recovery, `EmailMessage.is_recovered`); AIHub Email-scan tab real, `<IntegrationGate provider="imap">`. |
| C2 — Social media publishing | ✅ | `adapters/{linkedin,instagram,facebook}.py` honest stubs (test/publish); `POST /integrations/social/{property_id}/post` AI-drafts caption (`SOCIAL_CAPTION`) + picks hero photo → adapter; `Publication.tsx` Social section, IntegrationGate-gated; providers seeded. |
| D1 — LLM-friendly (GEO) websites | ✅ | New `apps/website` — **server-rendered Django** (not the SPA) at `/a/<slug>/`, `/a/<slug>/listing/<id>/`, `/a/<slug>/sitemap.xml`, `/a/<slug>/feed.json`, site-wide `/robots.txt` + `/llms.txt`. Emits JSON-LD (RealEstateAgent/Offer/PostalAddress + listing QuantitativeValue), crawlable specs table, descriptive alt text, concise factual summary blocks. Neighborhood prose reuses the C1 `SMART_LISTING` generation (persona=neutral) via `WebsitePageCache`; `prewarm_website <slug>` mgmt command pre-warms so crawls never trigger live LLM calls. **Opt-in** (disabled by default → 404, honest) via Settings → Public website tab; custom-domain TLS explicitly out of scope (DNS instructions only). |

---

## Auth surfaces

| Page | Status | Notes |
|---|---|---|
| `/login` | ✅ | Real session login |
| `/forgot` | ✅ | Link generation gated (SMTP integration not wired) |
| 2FA setup | ⚪️ | Out of scope this pass |
| SSO (Google / Microsoft) | 🔌 | Provider rows + credential storage exist; OAuth adapter not implemented |

## App shell

| Element | Status | Notes |
|---|---|---|
| Sidebar / TopBar / CommandPalette ⌘K / Quick-create | ✅ | Unchanged |

## Modules — real CRUD persistence

| Module | Status | Functional pieces |
|---|---|---|
| Properties — list / create / duplicate / bulk delete / bulk status / CSV export | ✅ | Unchanged from prior pass |
| Properties — detail | ✅ | Edit button now opens real `/properties/$id/edit` |
| **Properties — edit** | ✅ | **New** — real PATCH to `/properties/{id}` |
| Contacts — list / detail / create / bulk tag / bulk delete / duplicate check / merge | ✅ | Unchanged |
| Pipeline (kanban) drag-drop | ✅ | Unchanged |
| Leads / Viewings / Tasks | ✅ | Unchanged |
| Communications — messages / templates / campaigns | 🟢 | **Templates now have full CRUD** in Settings → Templates tab |
| Documents | ✅ | **Real multipart upload** to `MEDIA_ROOT/documents/YYYY/MM/`. WeasyPrint generate left for later. |
| Settings — Profile / Agency | ✅ | Unchanged |
| Settings — Branding | ✅ | **Wired** — logo URL + brand/accent color now PATCH the Agency model |
| Settings — Email & Calendar | 🔌 | Drives off `/api/integrations/` — IMAP / Gmail / M365 rows show real credential status |
| Settings — Templates | ✅ | **New** — full CRUD on `MessageTemplate` |
| Settings — Languages | 🟡 | List rendered; per-language toggle save TBD |
| Settings — Integrations summary | 🟢 | Reads from `/api/integrations/`; click-through to `/integrations` for configure |
| Settings — other tabs (Team / Billing / Security) | 🟡 | Render only |
| Dashboard | ✅ | KPIs from `/dashboard/stats`. **Portal-performance widget now reads `/api/reports/portal-performance` (no more hardcoded 4800/3950 numbers).** |

## Modules — AI / Automation

| Page | Status | Notes |
|---|---|---|
| `/ai` AI Atelier — overview & KPIs | ✅ | **`/api/ai/usage-stats` drives the cards** (real per-agency call count + token totals) |
| AI · Smart-reply tab | ✅ | **Real Infomaniak chat completion** via OpenAI-compat SDK |
| AI · Translate tab | ✅ | **Real Infomaniak** — DE / FR / IT / EN |
| AI · PDF Capture tab | ✅ | **Real** — multipart PDF upload → pypdf → structured JSON via `response_format` |
| AI · Matching tab | ✅ | **Deterministic scoring against DB search-profiles** + optional LLM rationale rerank. Persists to `MatchSuggestion`. |
| AI · Voice notes | ✅ | **Real (B3)** — Whisper adapter; MediaRecorder → transcript → previewed action chips. Gated `<IntegrationGate provider="whisper">` until a key is set. |
| AI · Email scan | ✅ | **Real (B4)** — IMAP adapter + archive scan; intent-classify, contact-link, dormant-lead recovery. Gated on a configured IMAP credential. |
| `/inbox` Unified Inbox | ✅ | **Real** — reads `EmailMessage` rows (seeded), folder/intent/search filters, star, archive, **AI smart-reply**, save reply. SMTP send is gated until email integration is connected. |
| `/smart-listing` Smart Listing Pages | ✅ | In-app management view (C1): property picker, live persona preview off the public endpoint, copy public link, real per-persona view counts. Public visitor page at `/l/$agencySlug/$propertyId`. |
| Public GEO website (D1) | ✅ | Server-rendered Django at `/a/<slug>/…` + `/llms.txt` + `/robots.txt`; opt-in via Settings → Public website. |
| `/mandates` Mandates | 🟡 | Active list, expiring cards, quarterly reports. Renewal / dispatch actions are demo-only toasts (will use the new template + email-integration plumbing once wired). |

## Reports — all real

| Endpoint | Status | Source |
|---|---|---|
| `/reports/revenue?months=12` | ✅ | Sum of `Lead.estimated_value` for stage=won, grouped by month |
| `/reports/sources` | ✅ | `Lead.source` counts |
| `/reports/agent-performance` | ✅ | Per-assigned-to: open / won / lost / viewings / pipeline value |
| `/reports/days-on-market` | ✅ | Histogram from `Property.published_at` |
| `/reports/portal-performance` | ✅ | `PortalPublication` counts by status. **Views / leads return `null`** (no source until portal sync) — UI shows `—`, never fake numbers. |

Frontend `/reports` page is fully rewired. No hardcoded series anywhere.

## Integrations (`/integrations`)

Provider catalog seeded via migration `apps.integrations/0002_seed_providers`: 19 providers across AI, portals, email, valuation, photography, e-sign, accounting, tour.

| Provider | Adapter | Credentials UI | Sync UI |
|---|---|---|---|
| **Infomaniak AI Tools** | ✅ **ready** (real `test()` + `chat()`) | ✅ | n/a — AI endpoints |
| Anthropic, OpenAI | 🔌 stub | ✅ | n/a |
| ImmoScout24, Homegate, Newhome, Comparis, ImmoMig, Anibis, Tutti | 🔌 stub | ✅ | Publish / unpublish / sync-all endpoints exist; adapter stub returns honest error |
| Gmail, M365, IMAP / SMTP | 🔌 stub | ✅ | Inbox model & endpoints ready; fetch/send call adapter |
| IAZI (valuation), Backbone (photo), Matterport, Beyonity (tours), Skribble (e-sign), Bexio (accounting) | 🔌 stub | ✅ | `test` returns honest "Adapter not implemented — partner contract required" |

Every gated surface in the UI uses `<IntegrationGate provider="<slug>">` — a single component that either renders the feature (when credentials are saved) or a "Configure" CTA pointing to `/integrations?slug=<slug>`. Replaces every previous `setTimeout`+`toast.success` lie.

## Cross-cutting

- ✅ `apps/integrations` — provider catalog + per-agency credential storage + test endpoint + adapter loader
- ✅ `apps/ai` — Infomaniak client resolver, prompts, request log, match suggestions
- ✅ `apps/reports` — five analytics endpoints
- ✅ `<IntegrationGate>` component — single source of truth for "Not configured" UX
- ✅ AI usage log + per-agency stats
- ✅ Honest seeded Unified Inbox (25 threads, intent-labeled)
- ✅ Real Document upload (`MEDIA_ROOT/documents/YYYY/MM/`)
- ✅ Real Property edit route
- ⚪ WeasyPrint document generation (PDF exposé builder) — left for a follow-up
- ⚪ Real OAuth flows for Gmail / M365 / Bexio — left for partner-wiring pass
- ⚪ Whisper transcription (route returns 501 with honest message)

## What it means to "go live"

For every partner integration above marked 🔌:
1. The provider row already exists in the catalog (Settings → Integrations shows it).
2. The agency's credential form already works — saving fills `IntegrationCredential.config_json`.
3. The backend endpoint (publish, sync, send, test, etc.) already exists and routes to `apps/integrations/adapters/<slug>.py`.
4. **The only thing missing is the adapter file itself** — typically 30-80 lines that calls the partner API with the saved credentials.

That's the contract: shipping a new partner integration is "implement one Python file", not "build a new feature."

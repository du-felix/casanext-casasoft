# Casanext — Page-by-page audit

Snapshot of every route as of commit `cea7eed`. For each page: what it does for the broker, what's actually wired, what's missing, and what v1 would look like.

Status legend: **✅ Real** (form → API → DB) · **🟢 Live read** (real data, no edit) · **🟡 Mixed** (some real, some mock) · **🟠 Mock** (UI only, no API)

---

## Auth — outside the app shell

### `/login` — Login.tsx · ✅ Real
- **Purpose** — daily entry point; the only screen between the broker and their work.
- **Wired** — real session login via `POST /api/auth/login`, CSRF bootstrap, demo-credential quick-fill, remember-me checkbox state, show/hide password.
- **Missing** — 2FA challenge step, SSO (Google / Microsoft) buttons, "Sign in with magic link" for owner-portal users, rate-limit/lockout feedback.
- **v1 should** — support SSO so most brokers never type a password, surface a 2FA TOTP prompt on second factor, and route mandate-portal users (sellers) through a separate magic-link sign-in.

### `/forgot` — ForgotPassword.tsx · 🟠 Mock
- **Purpose** — credential recovery; rarely used but high-stakes when needed.
- **Wired** — UI only. Form pretends to send.
- **Missing** — actual SMTP send of a signed reset token, token-validation route, password-reset form behind the link.
- **v1 should** — send a real signed link valid 30 minutes, expire on use, log the attempt to the audit trail.

---

## Workspace

### `/dashboard` — Dashboard.tsx · ✅ Real
- **Purpose** — "what should I do today?" — broker's home screen. Should answer: what alerts need me, what viewings are upcoming, what tasks are due, how's pipeline?
- **Wired** — real `/dashboard/stats` aggregate (counts by status, pipeline value, viewings-this-week, open + urgent tasks, duplicate-group count), upcoming birthdays from real contact data, dynamic alerts (stale listings > 6 mo, completed viewings without outcome, stale leads > 14 days), upcoming viewings (real `/viewings/upcoming`), open tasks (real `/tasks?mine=true&status=open`), recent properties (real `/properties?limit=5`).
- **Mocked** — the lead-activity area chart (6 months of leads vs. deals) and portal-performance bar chart use hardcoded series.
- **Missing** — clickable alerts that deep-link to the affected records, "snooze alert", customizable dashboard tiles per role, real time-series for the charts (need historical aggregation in backend).
- **v1 should** — every alert is actionable in 1 click; charts pull from a real `/dashboard/timeseries` endpoint; tiles re-orderable so an agent who lives in the pipeline sees pipeline first.

### `/inbox` — UnifiedInbox.tsx · 🟠 Mock
- **Purpose** — the screen brokers live in. Every email, SMS, and portal inquiry in one view, AI-classified by intent.
- **Wired** — nothing. Three-column inbox UI with hardcoded `THREADS` array. Smart-reply autofill, archive/trash toasts, reply composer.
- **Missing** — IMAP/SMTP or Gmail/M365 OAuth to actually fetch + send mail; portal inquiry webhook ingestion; real AI intent classification; contact unification across threads.
- **v1 should** — sync IMAP every 60s, classify intent on receive (viewing-request / price-question / urgent / general / spam), auto-attach inquiries to the matching property and contact, AI-draft reply grounded in property + contact history.

### `/ai` — AIHub.tsx · 🟠 Mock
- **Purpose** — accelerators that save brokers 8–14 h/week (Nestermind's pitch). Six tools: PDF capture, smart-reply, voice memos, AI matching, translator, email archive scan.
- **Wired** — nothing. PDF dropzone fakes extraction with a setTimeout; voice button has an animation but no recorder; matching shows hardcoded fit-scores; translator displays pre-baked French / Italian / English copy; email-scan shows a progress bar that doesn't move.
- **Missing** — Anthropic / OpenAI API key in settings; a backend job runner; real OCR + extraction for PDFs; browser MediaRecorder + transcription API; per-property-and-buyer prompt assembly for smart-reply; real matching engine (rule-based + embedding similarity).
- **v1 should** — every tool calls a real `/api/ai/*` endpoint that proxies Anthropic with structured-output schemas; the user provides their own API key in Settings → Integrations.

---

## Listings

### `/properties` — PropertiesList.tsx · ✅ Real
- **Purpose** — portfolio overview, find a listing fast, do bulk operations.
- **Wired** — real `/properties` GET with q / status / offer_type / property_type filters, grid + table views, multi-select with bulk status change + bulk delete + per-row duplicate, real CSV export (`window.open('/api/exports/properties.csv')`), New listing opens QuickCreate which POSTs.
- **Missing** — saved filter presets ("My active sales > 1M"), bulk tag, bulk assign-agent, map view, "sort by" controls, sticky toolbar on scroll.
- **v1 should** — saved views per agent, bulk assign to colleague, switchable map / grid / list, column chooser.

### `/properties/$id` — PropertyDetail.tsx · 🟡 Mixed
- **Purpose** — single source of truth for one listing; everything touches this page.
- **Wired** — real `/properties/{id}` fetch with all fields, hero gallery from media, 6 tabs (Overview / Features / Floor plans / Documents / Leads / Viewings — the latter three are placeholders), portal-publication sidebar with real `last_synced_at` per portal, Share button copies the URL, Send-exposé opens QuickCreate compose dialog.
- **Mocked** — Edit button (toasts), the Documents / Leads / Viewings inline tabs (empty states), the "Assigned agent" mini-card (hardcoded to Sophie Müller regardless of real agent), Activity timeline (only shows created/updated).
- **Missing** — actual edit form (the QuickCreate property form is for new only; needs an Edit mode that prefills + PATCHes), media upload with image cropping + reorder, sticky-note feature, IAZI valuation panel, related leads + viewings inline.
- **v1 should** — every field editable inline, media manager with drag-reorder + set-primary, inline leads and viewings linked to this property, sticky notes per property (broker shorthand), one-click "Generate exposé PDF".

### `/smart-listing` — SmartListing.tsx · 🟠 Mock
- **Purpose** — Nestermind's signature: per-visitor personalized public listing pages. Family-mode shows schools first, investor-mode shows yield, etc.
- **Wired** — nothing. UI shows a persona switcher (Family / Investor / Couple / Professional) with prebaked content for each.
- **Missing** — real public route `/p/<reference>` that serves a personalized SSR page based on visitor signals (UTM / referrer / cookie); copy variants stored per property; A/B test framework; OG meta tags for portal sharing.
- **v1 should** — produce a real, indexable, public landing page per property with persona detection from referrer + cookie; analytics on which variant converts.

### `/publication` — Publication.tsx · 🟠 Mock
- **Purpose** — multi-portal publication control center. The broker needs to know: which listings are live where, sync errors, top-listing spend.
- **Wired** — nothing real. Hardcoded list of 7 portals with fake live/queued/error counts, switches that toast, "Sync all" button that toasts.
- **Missing** — real per-portal feed sync (requires partner contracts — see `integrations-evaluation.md`); per-portal field-level publication control (some portals don't accept all fields); top-listing booking UI; portal-inquiry routing back to listing + contact.
- **v1 should** — SwissRETS feed at `/api/feed/properties.xml` so any contracted portal can pull; sync state computed from each portal's confirmation webhooks; cost dashboard for top-listing spend.

---

## Contacts

### `/contacts` — ContactsList.tsx · ✅ Real
- **Purpose** — directory of every person/company the agency interacts with; segment, search, bulk operate.
- **Wired** — real `/contacts` GET with q / kind / status / owner / tag filters, multi-select with bulk-tag + bulk-delete, real CSV export, New contact via QuickCreate POSTs.
- **Missing** — bulk assign-owner, bulk merge-duplicates, vCard export, address-sheet PDF, advanced filters (last activity, mortgage-capacity range, GDPR-consent-given), saved segments.
- **v1 should** — saved segments ("buyers in Zürich, budget > 2M"), bulk message from selection, "merge duplicates" wizard triggered from dashboard alert.

### `/contacts/$id` — ContactDetail.tsx · 🟡 Mixed
- **Purpose** — relationship hub for one person. Should let a broker walk in cold and pick up where the agency left off.
- **Wired** — real `/contacts/{id}` fetch with personal data, addresses, GDPR consent, newsletter opt-in, notes, real search-profiles list, real recent-activities feed; Message / Send-exposé open dialogs.
- **Mocked** — Edit button toasts; "Add search profile" toasts (backend endpoint EXISTS at `/contacts/{id}/search-profiles` but not wired to a form); "Properties" and "Documents" inline tabs are placeholders; owner-agent card hardcoded.
- **Missing** — full edit form, search-profile create form with map polygon, linked properties (currently owns / previously rented / inquired about), mortgage-capacity form, KYC document upload, contact-merge UI.
- **v1 should** — single timeline of every email, SMS, viewing, document — every interaction; search-profile editor with polygon-drawn area on map; mortgage calculator inline.

### `/leads` — LeadsKanban.tsx · ✅ Real
- **Purpose** — visual sales funnel; move deals across stages, spot stuck ones, see pipeline value.
- **Wired** — real `/leads/kanban` (data grouped by stage), **drag-and-drop between columns with PATCH `/leads/{id}/stage`** (optimistic update, persists on reload), New lead opens QuickCreate.
- **Missing** — click a card → drawer with lead detail; in-column reorder (priority within a stage); won/lost reasons captured on drop into those columns; stage automation rules (drop into "Viewing scheduled" → auto-create a Task).
- **v1 should** — clicking a card slides in an edit drawer; dropping into Won prompts "won at price?" and "commission?"; dropping into Lost prompts a structured reason picker; per-stage automation rules in Settings.

### `/matching` — Matching.tsx · 🟠 Mock
- **Purpose** — auto-suggest properties to buyers based on their search profiles; the "97% fit-score" experience from Nestermind.
- **Wired** — nothing. Four hardcoded matches with fake scores. "Notify" button toasts.
- **Missing** — real backend matching engine (intersect SearchProfile filters with active Property attributes, score on soft criteria); "Match" model (precomputed Property×SearchProfile, dedup on notify); auto-trigger on new Property publish.
- **v1 should** — overnight job + on-publish trigger produces ranked matches; UI groups by contact (show me the buyers for THIS new listing) and by property (show me the listings for THIS buyer); one-click "Notify all" with smart-reply-style copy.

---

## Operations

### `/viewings` — ViewingsCalendar.tsx · 🟢 Live read
- **Purpose** — appointment management; week view + list view; post-viewing outcome capture.
- **Wired** — real `/viewings` GET (200 limit), week-view calendar grid with viewings placed in time slots, list view, Schedule-viewing opens QuickCreate (which POSTs to API).
- **Missing** — clicking a slot to create at that time, drag-resize to change duration, drag-move to reschedule, outcome capture form (interested / made-offer / not-interested + signature), Google/M365 calendar sync (two-way), public booking page for prospects to self-serve viewings.
- **v1 should** — click empty slot → quick-schedule with property pre-filled from context; drag to reschedule + auto-notify attendees; outcome form generates a viewing-protocol PDF.

### `/communications` — CommunicationsHub.tsx · 🟢 Live read
- **Purpose** — outbound comms center: templates, campaign builder, message log.
- **Wired** — real `/communications/templates`, `/communications/messages` (paginated), `/communications/campaigns`. Compose opens QuickCreate.
- **Missing** — template editor (today only the list shows, no create/edit), campaign builder (recipient picker → template → schedule), inbox tab (forwards to /inbox), real send mechanism (SMTP).
- **v1 should** — Canva-style template editor with merge tags (`{{contact.first_name}}`, `{{property.title}}`), campaign builder w/ A-B test, real send via connected mail provider with bounce + open tracking.

### `/documents` — DocumentsList.tsx · 🟢 Live read
- **Purpose** — every document the agency stores (exposés, contracts, protocols, certificates, invoices).
- **Wired** — real `/documents` GET with kind filter, table renders all 60 seeded docs, Upload / Generate / Download buttons toast.
- **Missing** — real file upload to media storage; PDF generator (server-side) for exposés, viewing protocols, brokerage contracts; e-signature integration (Skribble sandbox is wirable); document templates with merge fields; version history.
- **v1 should** — drag-drop upload to S3 or local mediafiles; "Generate exposé" produces a real PDF using the property's data and the agency branding; Skribble round-trip e-signature with status badge.

### `/tasks` — TasksList.tsx · 🟡 Mixed
- **Purpose** — todos and reminders, often linked to a property or contact.
- **Wired** — real `/tasks` GET with status filter + mine toggle, status tabs, New-task via QuickCreate POSTs to API, checkbox shows done state.
- **Missing** — checkbox doesn't actually PATCH done; no edit drawer; no recurring tasks; no reminder notifications.
- **v1 should** — checkbox toggles `status='done'` via PATCH; click row → edit drawer; reminders fire push/email at `due_at - notify_offset`.

### `/mandates` — Mandates.tsx · 🟠 Mock
- **Purpose** — owner-mandate lifecycle: track expiry, renew, send quarterly reports to owners.
- **Wired** — nothing real. Hardcoded list of 4 mandates with fake stats and report previews.
- **Missing** — Mandate model in the backend (currently doesn't exist as an entity); expiry monitoring (cron); owner-portal magic-link route; PDF report generator; auto-email scheduler.
- **v1 should** — Mandate is a real entity linking Property + Contact (owner) + commission terms + expiry; weekly cron emails owners a real PDF activity report; magic-link route at `/owner/<token>` shows the owner-only view.

---

## Admin

### `/integrations` — Integrations.tsx · 🟡 Mixed (1 of 36 actually connected)
- **Purpose** — connect external services (portals, email, valuation, signing); the honesty page about what's real.
- **Wired** — OpenStreetMap (genuinely active on the property address autocomplete); the page itself renders 36 integrations across 8 categories with status badges; per-service Sheet routes to the correct flow (OAuth simulation / IMAP credentials form / API-key form / feed-URL copy / partner-request form). All flows toast — none actually call third-party APIs.
- **Missing** — real OAuth handshakes for Gmail / M365 / Bexio / Stripe; real IMAP/SMTP credential storage + connection test; real Anthropic API-key encryption + storage; production XML feed at `/api/feed/properties.xml`; partner-request emails actually getting sent.
- **v1 should** — at least the ⏯ "Available" integrations are actually wirable (the user clicks Connect and gets a real result), and the 🔒 "Partner" ones send a real email to a sales address.

### `/reports` — Reports.tsx · 🟠 Mock
- **Purpose** — analytics across pipeline, agent performance, portal ROI, days-on-market.
- **Wired** — nothing real. Four tabs of charts with hardcoded data series.
- **Missing** — backend aggregation endpoints (mandate-period activity, agent leaderboard by closed value, portal CTR + cost ROI, days-on-market by type/region); date-range picker; PDF export per report; scheduled auto-email of weekly/monthly reports.
- **v1 should** — every chart pulls from a real `/reports/<name>` endpoint with `?from=&to=` params; export to PDF; "Schedule this report to <email> weekly" toggle.

### `/settings` (10 tabs) — Settings.tsx · 🟡 Mixed
- **Purpose** — agency, team, branding, templates, languages, integrations, billing, security, profile.
- **Wired** — Profile tab (real PATCH `/auth/me`), Agency tab (real PATCH `/agencies/me`), Languages tab (toggles), Team tab (shows mock list).
- **Missing** — Branding (logo upload + color picker no persistence), Email/Calendar (no OAuth flows), Templates (placeholder linking to /communications), Integrations (placeholder linking to /integrations), Billing (no Stripe), Security (2FA toggle does nothing, no password change form, no active-sessions list, "Sign out everywhere" is a stub).
- **v1 should** — every tab persists its values; Branding actually uploads logos and applies brand colour to exposés; Security has a real 2FA enrolment flow + recovery codes + session list with revoke.

---

## Misc

### `*` — NotFound.tsx · ✅ Real (for what it is)
- **Purpose** — 404 fallback.
- **Wired** — renders, link back to dashboard.
- **Should** — log the 404 path so we can audit broken links.

---

## Summary by status

| Status | Count | Pages |
|---|---|---|
| ✅ Real | 5 | Login, Dashboard, PropertiesList, ContactsList, LeadsKanban |
| 🟢 Live read | 3 | ViewingsCalendar, CommunicationsHub, DocumentsList |
| 🟡 Mixed | 5 | PropertyDetail, ContactDetail, TasksList, Settings, Integrations |
| 🟠 Mock | 8 | ForgotPassword, Inbox, AI, SmartListing, Publication, Matching, Mandates, Reports |
| ✅ NotFound | 1 | NotFound |

## Highest-leverage next moves

If we prioritize **broker value per hour of work**, the order is roughly:

1. **PropertyDetail edit form + media upload** — every broker edits listings daily. Currently you can only create, never edit. (~2 days)
2. **TasksList: wire checkbox to PATCH `done`** + edit drawer + recurring tasks. (~half day)
3. **ViewingsCalendar: click-empty-slot to create + outcome capture form**. Closes the post-viewing loop. (~1 day)
4. **Mandates: real entity + expiry alerts on dashboard**. Currently we already detect stale listings; mandate expiry is the next obvious alert. (~1 day)
5. **Real PDF generator for exposés** — server-side, uses property + agency branding. Unlocks Documents tab + Smart Listing share. (~1–2 days)
6. **Anthropic API key in Settings + wire AI Atelier** — turns 6 mock tools into real ones. (~2 days)
7. **Gmail / M365 OAuth + IMAP credentials** for the Inbox. Once one of these works, the Inbox becomes the broker's daily screen. (~2 days)
8. **Reports — real aggregation endpoints + PDF export**. (~2 days)
9. **Real publication feed (SwissRETS XML) at `/api/feed/properties.xml`** — unblocks any partner portal contract. (~1 day)

The 🟠 mock pages (Inbox, AI, Smart Listing, Publication, Matching, Mandates, Reports) all look polished — they don't *need* to be functional to demo the product vision. But they're also where the moat is. The pages broker will pay for.

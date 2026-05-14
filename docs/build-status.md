# Casanext — Build status

Live tracker, updated as work lands.

Legend
- ✅ **Done & functional** — real persistence end-to-end (form → API → DB)
- 🟢 **Real-data display** — wired to live API but no mutations on this page
- 🟡 **Partial** — actions clickable but some still stubbed with toast only
- 🟠 **Stale** — hardcoded mock content
- ⚪️ **Missing** — no route yet

---

## Auth surfaces

| Page | Status | Notes |
|---|---|---|
| `/login` | ✅ | Real session login; editorial paper design |
| `/forgot` | ✅ | Editorial design (link generation not wired since no SMTP) |
| 2FA setup | ⚪️ | Referenced in Settings → Security |
| SSO (Google / Microsoft) | ⚪️ | Listed under integrations |

## App shell

| Element | Status | Notes |
|---|---|---|
| Sidebar | ✅ | Editorial cream sidebar, 5 grouped sections, terracotta active indicator, collapsible, mobile Sheet |
| TopBar | ✅ | Cmd-K trigger, +Create, notifications, theme toggle, avatar menu, logout works |
| CommandPalette ⌘K | ✅ | Keyboard binding, jump-to, live property + contact search via API |
| Quick-create dialog | ✅ | All 6 forms (property/contact/lead/viewing/task/message) **POST to API**, queries invalidate, optimistic UX |

## Modules — real CRUD persistence

| Module | Status | Functional pieces |
|---|---|---|
| Properties — list | ✅ | Live data, filters, **multi-select with bulk status change + bulk delete + duplicate**, CSV export real, address autocomplete via OSM Nominatim in create form |
| Properties — detail | 🟡 | Live data, gallery, 6 tabs. Share copies URL, Send exposé opens compose. Full edit form ⚪️ |
| Properties — create | ✅ | Quick-create POSTs and invalidates list. Address autocomplete works. |
| Properties — duplicate | ✅ | Per-row + per-card button POSTs `/properties/{id}/duplicate` and creates a real copy with cloned media |
| Properties — bulk delete | ✅ | Real POST `/properties/bulk/delete` |
| Properties — bulk status | ✅ | Real POST `/properties/bulk/status` |
| Contacts — list | ✅ | Live data, search/filter, **multi-select with bulk tag + bulk delete**, CSV export real |
| Contacts — detail | 🟡 | 5 tabs, compliance card. Message → compose. Full edit form ⚪️ |
| Contacts — create | ✅ | Quick-create POSTs |
| Contacts — bulk tag | ✅ | Real POST `/contacts/bulk/tag` |
| Contacts — bulk delete | ✅ | Real POST `/contacts/bulk/delete` |
| Contacts — duplicate check | ✅ | Backend `/contacts/duplicates/check` returns groups; shown on Dashboard |
| Contacts — merge | ✅ | Backend `/contacts/merge` moves all relations to primary. UI for triggering ⚪️ |
| Pipeline (kanban) | ✅ | **Drag-and-drop** between stages → PATCH `/leads/{id}/stage` persists |
| Leads — create | ✅ | Quick-create POSTs |
| Viewings | ✅ | Calendar + list. Schedule → quick-create POSTs |
| Tasks | ✅ | List, status tabs. New → quick-create POSTs |
| Communications — messages | 🟢 | Live data |
| Communications — templates | 🟢 | Live data; editor ⚪️ |
| Communications — campaigns | 🟢 | Live data; builder ⚪️ |
| Documents | 🟢 | Live data, kind filter; upload/generate stubbed |
| Portal publication | 🟡 | UI renders; sync action toasts (no real ImmoScout24 / Homegate credentials) |
| Reports | 🟠 | Charts hardcoded |
| Settings — Profile | ✅ | PATCH `/auth/me` saves on click |
| Settings — Agency | ✅ | PATCH `/agencies/me` saves on click |
| Settings — Team | 🟡 | Read-only mock list |
| Settings — Branding | 🟡 | Renders; persistence ⚪️ |
| Settings — other tabs | 🟡 | Render; persistence ⚪️ |
| Dashboard | ✅ | **All KPIs from real /dashboard/stats**: counts by status, pipeline value, viewings this week, open tasks, duplicate groups, upcoming birthdays, dynamic alerts |

## Modules — Nestermind-inspired

| Page | Status | Notes |
|---|---|---|
| `/ai` AI Atelier | 🟡 | 6 tabs visual (PDF capture sim, smart-reply, voice, AI matching, translate, email scan). All toasts; no real AI calls |
| `/inbox` Unified Inbox | 🟡 | 3-column inbox, AI intent badges, AI buyer summary, smart-reply. Threads mock |
| `/smart-listing` Smart Listing Pages | 🟡 | Persona switcher with personalized landing previews |
| `/mandates` Mandates | 🟡 | Active list, expiring cards, quarterly reports, owner-portal magic link (toasts) |

## CASAONE features — coverage

✅ implemented (real or display)  ◇ external integration not connected  ⚪ missing

### Foundation
✅ unlimited users · ✅ portal interface list · ✅ user management (read + profile update) · ⚪ 2FA enrolment flow · ⚪ tag manager UI (bulk tag works) · ✅ multi-branch model · ✅ DE/FR/IT/EN system languages

### Dashboard
✅ alerts (stale listings, viewings without outcome, stale leads) · ⚪ postal-code validation · ✅ birthday reminders · ✅ duplicate checker · ✅ tasks list · ✅ reminders (tasks with due_at)

### Objects
✅ unlimited objects · ✅ CSV export · ⚪ Excel export · ✅ advanced filtering · ✅ tags · ✅ multilingual texts (model + display) · ◇ IAZI macro-location text · ✅ auto address completion (OSM) · ⚪ auto distance tool · ✅ image gallery · ⚪ document upload to file storage · ⚪ external links field UI (model has it) · ⚪ digital sticky notes · ✅ duplicate objects · ◇ IAZI · ◇ Backbone · ✅ batch actions (status change + delete)

### Brochures (Exposés)
⚪ portrait/landscape generator · ⚪ affordability calculator · ⚪ text editor · ⚪ AI text generation

### Projects
⚪ project entity not yet modelled · ⚪ project websites

### Publications (Portals)
🟡 multi-publication UI · 🟡 per-portal customisation UI · 🟡 portal overview · ◇ sync to real ImmoScout24/Homegate/Newhome

### Contacts / CRM
✅ DSG-compliant data (consent fields) · ✅ CRM solution · ✅ multiple search profiles per contact (CRUD endpoint) · ⚪ polygon-based profiles · 🟡 matching display · ✅ CSV export · ✅ advanced filtering · ✅ tags · ✅ merge duplicates (API) · ⚪ link contacts pairwise · ✅ link contact ↔ property (FK + UI) · ⚪ address sheet PDF · ⚪ store mortgages · ⚪ contact document upload · ⚪ vCard export · ⚪ letter templates UI · 🟡 list by phase · 🟡 list by activity · ✅ batch actions

### Mail
🟡 portal inquiry inbox (Unified Inbox UI) · ⚪ real SMTP sending · ⚪ auto-responder · 🟡 templates · ⚪ dynamic merge tags resolver · ⚪ contact self-service portal · ⚪ real IMAP/SMTP

### Logbook
✅ phase system (model) · ✅ record actions (API) · ⚪ advanced filter UI · ⚪ tag activities · ⚪ automatic entries on system events

### Reporting
🟠 dashboard charts hardcoded · 🟡 mandate quarterly report preview · ⚪ PDF generation · ⚪ auto-distribution · ⚪ mandate-login portal

## Cross-cutting

- ✅ Tailwind v4 + shadcn editorial theme (paper/ink/clay + Instrument Serif/Sans + Geist Mono)
- ✅ Toast on every mutation success/failure (sonner)
- ✅ TanStack Query invalidation across all mutations
- ✅ Cmd-K palette globally bound
- ✅ Drag-and-drop on kanban with optimistic updates
- ✅ Multi-select bulk actions on Properties + Contacts
- ✅ Address autocomplete via OSM Nominatim
- ✅ CSV export endpoints
- ⚪ Skeleton loaders on remaining pages
- ⚪ Error boundary
- ⚪ Empty states on filtered lists with zero results
- ⚪ Real file upload (media storage)
- ⚪ Real SMTP, IMAP, e-signature, portal sync, IAZI, AI text gen — all require external API credentials

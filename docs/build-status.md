# Casanext — Build status

Live tracker. Updated as work lands.

Legend
- ✅ **Done** — visually polished, clickable, primary actions wired (toast or dialog)
- 🟡 **Partial** — renders correctly, some actions stubbed
- 🟠 **Stale** — hardcoded mock content
- ⚪️ **Missing** — no route yet

---

## Auth surfaces

| Page | Status | Notes |
|---|---|---|
| `/login` | ✅ | Editorial paper system, demo-credential autofill, focus underline, stagger entry |
| `/forgot` | ✅ | Same system, success state |
| 2FA setup | ⚪️ | Referenced in Settings → Security |
| SSO (Google / Microsoft) | ⚪️ | Listed under integrations |

## App shell

| Element | Status | Notes |
|---|---|---|
| Sidebar | ✅ | Editorial cream sidebar with 5 grouped sections, serif logotype, terracotta active indicator, collapse + mobile Sheet |
| TopBar | ✅ | Cmd-K search trigger, Create button, notifications popover with mock items, theme toggle, avatar menu |
| AppLayout | ✅ | Paper-backed shell with command palette + quick-create mounted at root |
| CommandPalette (⌘K) | ✅ | Cmd-K binding, jump-to, create, live property + contact search via API |
| Quick-create dialog (+ button) | ✅ | Sheet with kind picker → forms for property/contact/lead/viewing/task/message, all with toast on submit |

## Modules — existing

| Module | Status | Notes |
|---|---|---|
| Dashboard | 🟡 | KPI cards, 2 charts, upcoming viewings, my tasks, recent listings. Charts use mock series. |
| Properties — list | ✅ | Grid + table, filters, search. New listing → quick-create dialog. |
| Properties — detail | ✅ | Hero gallery, 6 tabs, portal status sidebar. Share → copy link, Send exposé → compose dialog, Edit → toast. |
| Properties — create/edit | 🟡 | Create flow via Quick-create sheet. Full multi-step edit form ⚪️ |
| Contacts — list | ✅ | Table, filters, search. Import/Export/New all toast or dialog. |
| Contacts — detail | ✅ | 5 tabs, compliance card. Message → compose, Send exposé → toast, Edit → toast. |
| Contacts — create/edit | 🟡 | Create via Quick-create. Full edit form ⚪️ |
| Pipeline (leads kanban) | ✅ | Live data by stage. New lead → dialog. (Drag-drop ⚪️.) |
| Viewings — calendar + list | ✅ | Week + list, live data. Schedule → dialog. |
| Communications — messages | ✅ | Wired table. Compose → dialog with smart-reply. |
| Communications — templates | 🟡 | Wired card grid. Editor ⚪️. |
| Communications — campaigns | 🟡 | Wired list with stats. Builder ⚪️. |
| Communications — inbox | ✅ | Replaced by `/inbox` (Unified Inbox) |
| Documents | ✅ | Wired table. Upload/Generate/Download all toast. |
| Tasks | ✅ | Wired list, status tabs. New → dialog. |
| Matching | 🟠 | Original page kept; better experience now in `/ai` → AI Matching tab |
| Portal publication | ✅ | 7 portals, sync action toasts, per-portal Open toasts, enable switches |
| Reports | 🟠 | 4 chart tabs, all series hardcoded but renders polished |
| Settings (10 tabs) | 🟡 | Forms render. Profile + Agency save buttons wired with toasts. Others ⚪️ |
| NotFound | ✅ | Simple 404 |

## Modules — Nestermind-inspired additions

| Page | Status | Notes |
|---|---|---|
| `/ai` AI Atelier | ✅ | 6 tabs: PDF Capture (mock dropzone with extraction simulation), Smart-reply composer, Voice notes, AI Matching (fit-scores), Translate, Email scan onboarding |
| `/inbox` Unified Inbox | ✅ | Three-column inbox (folders + thread list + detail). Channel icons (email/sms/portal), AI intent badges, AI buyer summary panel, smart-reply composer |
| `/smart-listing` Smart Listing Pages | ✅ | Persona switcher (Family/Investor/Couple/Professional), preview of personalized listing landing page, performance KPIs |
| `/mandates` Mandates | ✅ | Active mandates table, expiring soon cards with renew/email actions, quarterly owner reports, owner-portal magic link |

## Missing / future

| Module | Status | Notes |
|---|---|---|
| Property edit form (full) | ⚪️ | Multi-step form with media library |
| Contact edit form (full) | ⚪️ | |
| Lead kanban drag-and-drop | ⚪️ | dnd-kit hookup |
| Template editor (Canva-style) | ⚪️ | |
| Campaign builder wizard | ⚪️ | |
| Owner portal (sellers) | ⚪️ | Magic-link route |
| Tenant portal | ⚪️ | |
| Public viewing booking page | ⚪️ | |
| Audit log | ⚪️ | |
| Embeddable widget snippet generator | ⚪️ | |
| Storefront touchscreen mode | ⚪️ | |

## Cross-cutting

- ✅ Tailwind v4 + shadcn theme emitting (100 KB CSS, 1.18 MB JS)
- ✅ Editorial typography (Instrument Serif/Sans + Geist Mono + paper/ink/clay palette)
- ✅ Toast on every primary action (sonner + Toaster mounted)
- ✅ Cmd-K palette mounted globally with keyboard binding
- ✅ Quick-create sheet accessible from TopBar + per-page New buttons
- ⚪️ Optimistic mutations (no real mutations yet)
- ⚪️ Empty states on zero-result filters
- ⚪️ Error boundary
- ⚪️ Skeleton loaders on a few detail pages

# Casanext — Iteration plan

Tracking what's done and what's next. Updated by each iteration loop.

## Done (v0.1 — initial scaffold)
- Backend: Django 5 + Ninja + Postgres + uv, all CRM models, seed data, demo accounts
- Frontend: Vite + React 19 + TS + shadcn/ui + Tailwind v4 + TanStack Router/Query
- All 11 module views built as mockups
- Auth flow (login/forgot, session cookies, CSRF)
- Dashboard wired (KPIs, lead activity, portal perf, upcoming viewings, tasks, recent properties)
- Properties list (grid + table, filters, search)
- Property detail (gallery, all data, portal publications, activity)
- Contacts list + detail (search profiles, activity, compliance)
- Pipeline kanban (live data, grouped by stage)
- Viewings (week calendar + list)
- Communications hub (messages, templates, campaigns)
- Documents, Tasks, Matching, Publication, Reports, Settings (10 tabs)

## Next up (prioritized)
1. **Polish — visual diff pass**: review each page in browser, fix layout gaps and inconsistencies
2. **Sidebar collapse + mobile nav**: shrink to icons; add Sheet-based mobile menu
3. **Global search (Cmd-K)**: command palette searching properties + contacts + leads
4. **Property create/edit form**: full multi-step form using react-hook-form + zod
5. **Contact create/edit form + inline tag editor**
6. **Map view for properties list** (Leaflet or MapLibre, OpenStreetMap tiles)
7. **Lead kanban drag-and-drop** (dnd-kit) — wire stage update API
8. **Viewing scheduler dialog** (date+time picker, link contact + property)
9. **Task drawer + quick-create** (right-side Sheet)
10. **Notification center** (in-app messages, mock data)
11. **Activity stream component** (reusable, used on dashboard + contact detail)
12. **Property comparison tool** (select 2-3 properties, side-by-side)
13. **Exposé PDF preview** (client-side react-pdf, brand-aware)
14. **Mass mailing wizard** (recipient picker → template → schedule)
15. **Two-factor auth setup flow** (TOTP QR, recovery codes)
16. **Audit log view** (filterable list of actions)
17. **Owner mandate portal** (separate route, magic-link login mock)
18. **i18n**: load translations from JSON, language switcher in TopBar
19. **Dark mode polish**: review every screen
20. **Accessibility pass**: keyboard nav, focus rings, ARIA on custom components
21. **Loading skeletons** everywhere (currently inconsistent)
22. **Empty states** for every list (currently inconsistent)
23. **Error states** for failed fetches
24. **Custom fields editor** (settings → custom fields per entity type)
25. **Phases / pipeline customization** in settings

## Backend gaps to fill
- Match table + matching engine (precompute Property↔SearchProfile)
- Phase / Pipeline model (configurable per agency)
- Building & Project models
- PortalInquiry model (with parser stub)
- AuditLog model + middleware
- CustomField model
- Mandate portal access (magic links)
- Commission + Invoice models
- Search endpoint (global cross-entity)

## Quality
- Tests: pytest for API endpoints, vitest for components
- Lint: ruff + biome configs running clean
- CI: GitHub Actions
- Storybook for shadcn components (optional)

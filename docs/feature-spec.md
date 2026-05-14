# Casanext — Feature Spec

Source-of-truth spec derived from a research pass on CASAONE by Casasoft. Used to plan the build.

## Top-level modules
1. Dashboard — KPI tiles, today's tasks, alerts, recent activity, pipeline snapshot
2. Properties — listings, projects, buildings, media, multi-language texts
3. Contacts — people & companies, owners/prospects/tenants/suppliers
4. Leads & Pipeline — Kanban funnel: New → Qualified → Viewing → Offer → Negotiation → Won/Lost
5. Matching — search profiles, auto-match buyers to properties
6. Communications — email/SMS, templates, mass mailings
7. Documents — exposé generator, contracts, viewing protocols, e-signature stub
8. Calendar & Viewings — appointments, viewing protocols, public booking link
9. Tasks — todos with related entities
10. Publication — multi-portal sync status (ImmoScout24, Homegate, Newhome…)
11. Reports & Analytics — pipeline, portal performance, agent KPIs
12. Settings — agency, branches, users, branding, templates, integrations

## Property data model highlights
- Object types: apartment / house / villa / loft / studio / office / retail / land / parking / commercial / industrial
- Offer: sale / rent
- States: draft → active → reserved → sold/rented → withdrawn → archived
- Multi-language: title, description, location text, equipment text (de/fr/it/en)
- Address, geo, hidden-street flag
- Pricing: sale or rent (net/gross/ancillary/deposit), currency, on-request flag
- Area: living/floor/plot/volume, rooms, bedrooms, bathrooms, floors
- Features flags + equipment list
- Energy certificate (A–G), heating type
- Owner contact, assigned agent, agency
- Media: photos, floor plans, documents, videos, 360° tours
- Publication: per-portal status

## Contact data model highlights
- Kinds: buyer / seller / tenant / landlord / prospect / supplier
- Multi-language preference, GDPR consent log, newsletter opt-in
- Source (where they found us), tags, owner agent
- Multiple search profiles per contact
- Activity log (calls/emails/meetings/notes/viewings/status changes)

## Search profile / matching
- Filters: types, regions, cities, zip codes, price/rooms/area ranges, required features
- Notification preferences per profile
- Engine: hard filters must match; score on soft preferences
- Auto-notify on new matching properties (instant/daily/weekly)

## Auth flows
- Email + password, mandatory 2FA optional per agency
- Password reset via email link
- SSO (Google, Microsoft) — placeholder
- Session timeout, device list, audit log

## Integrations (placeholders for mockup phase)
- Portals: ImmoScout24, Homegate, Newhome, Comparis, RealAdvisor
- Email: IMAP/SMTP (Office 365, Gmail, Infomaniak)
- Calendar: Google, Microsoft 365
- Valuation: IAZI
- E-signature: Skribble, Swisscom Sign
- Accounting: Bexio, Abacus

## MVP for this mockup
- Backend: all models above, seeded with realistic Swiss data
- Frontend: every view exists (auth, dashboard, all 11 modules, settings)
- Wired flows: login/logout, list+detail for properties and contacts, pipeline kanban (read-only), basic create
- Other views: shadcn UI with mock data tables and forms (not wired)

## Build priorities
- v0 (this build): MVP listed above
- v1: viewing booking, calendar sync, autoresponder, mandate portal
- v2: bulk email, e-signature, IAZI Digital Twin, accounting export
- v3: AI listing text, public API, custom fields, project microsites

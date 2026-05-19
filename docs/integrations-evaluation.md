# Casanext — Integration feasibility evaluation

Source: https://casasoft.ch/integrationen/

For each integration CASAONE advertises, what would it take to actually implement, and what's the realistic status for Casanext.

Legend
- ✅ **Wirable now** — public API, no paywall (or generous free tier), no contract
- ⏯ **User-credential** — user signs in / pastes API key; the user pays / has the account
- 🔒 **Commercial partner agreement** — needs B2B contract, paid integration tier, no public docs
- 🧩 **We provide a feed** — third-party consumes our XML/JSON; we host the endpoint

---

## Property portals (12)

All Swiss listing portals offer feed-based ingestion to professional agencies — **not** to individual SaaS vendors. To send listings, you must register as a publisher with each portal, sign a contract, and produce their custom XML/JSON feed format. Most also have inbound webhook contracts for inquiries.

| Portal | Status | Notes |
|---|---|---|
| ImmoScout24 | ⏯ | SwissRETS public spec (scout24ch/swissrets-api-definition). Agency signs own publisher deal with IS24; supplies publisher_id + api_key + gateway_url. Real adapter shipped (E1). |
| ImmoScout24 Neubau | ⏯ | Same SwissRETS gateway as above — new-construction feed flavour; same adapter handles it. |
| Homegate | ⏯ | SwissRETS public spec; same gateway standard (Scout24 CH). Agency signs own publisher deal; real adapter shipped (E1). |
| Newhome.ch | ⏯ | SwissRETS public spec; agency signs own publisher deal with Newhome. Real adapter shipped (E1). |
| Comparis | 🔒 | XML feed contract (broker partners only) |
| RealAdvisor | 🔒 | Partner feed, lead webhook |
| Acheter-Louer | 🔒 | Swiss-Romand XML feed |
| iCasa.ch | 🔒 | Casasoft's own portal, free for their customers |
| Immocando | 🔒 | Investment property platform, B2B |
| maison.work | 🔒 | Commercial properties feed |
| Neubau Portal (neubauprojekte.ch) | 🔒 | New-construction feed |
| TopListing UrbanHome | 🔒 | Free portal with paid top-listing slots |

**What Casanext can do realistically**
- 🧩 Produce a **SwissRETS-compliant XML feed** that any contracted portal can ingest. SwissRETS is a documented spec; we can host `/api/feed/properties.xml` and let the customer hand the URL to their portal partner.
- Track per-portal publication state in our DB (already modelled).
- Mock the per-portal "publish / unpublish / top-listing" toggle until a real customer signs with each portal.

---

## Images, 360°, marketing media (4)

| Service | Status | Notes |
|---|---|---|
| Backbone | 🔒 | Order API for photography + Matterport; B2B partner deal |
| Beyonity | 🔒 | Navigator 360° platform, B2B |
| Feelestate | 🔒 | 360° virtual tour platform |
| MY VIVENDA | 🔒 | Auto-generates marketing PDFs from listing data |

**What Casanext can do realistically**
- Store the URL of a Matterport / 360° tour on the property (already modelled as `PropertyMedia.kind = "tour"`).
- Build our own exposé / brochure PDF generator (planned).

---

## Email (5)

| Service | Status | Notes |
|---|---|---|
| Gmail | ⏯ | Google OAuth + Gmail API (`gmail.modify` scope). User signs in with Google. |
| Microsoft Office Mail | ⏯ | Microsoft Identity OAuth + Graph API (`Mail.ReadWrite`). |
| Cyon | ⏯ | Generic IMAP / SMTP — user provides host + credentials |
| Hostpoint | ⏯ | Same — generic IMAP / SMTP |
| Infomaniak | ⏯ | Same — generic IMAP / SMTP (kSuite) |

**Implementable today.** Add the OAuth handshake (Google + Microsoft) and a generic IMAP/SMTP credentials form. Backend reads/sends via standard protocols; no contracts needed.

Outbound SMTP works immediately for any provider that accepts username/password or app passwords.

---

## Maps & address (1)

| Service | Status | Notes |
|---|---|---|
| Google Maps | ⏯ | Google Cloud Console API key. Free up to $200/mo of usage. |
| OpenStreetMap Nominatim | ✅ | Already wired for address autocomplete on Property create form |

**Already partially implemented.** OSM gives us free geocoding + display tiles. For Swiss-specific POI distances (school, station, supermarket), Swisstopo's APIs are also free.

---

## Digital rental (2)

| Service | Status | Notes |
|---|---|---|
| Emonitor | 🔒 | Tenant-application workflow platform; B2B |
| Flatfox | 🔒 | Rental management; B2B |

**Realistic alternative**: build our own application-form for prospective tenants (planned as "public viewing booking").

---

## Property valuation (1)

| Service | Status | Notes |
|---|---|---|
| IAZI | 🔒 | Paid B2B API for hedonic valuation, location reports |

**Mock realistically.** Show a "Request valuation" button on each property; render a believable IAZI-style result with score, comparable listings, micro/macro location summary.

---

## Digital displays (1)

| Service | Status | Notes |
|---|---|---|
| revolutionSCREEN | 🧩 | Consumes our property feed for display in agency shop windows |

**Wirable now**: same XML/JSON feed as for portals; revolutionSCREEN pulls from a public URL. No partner agreement needed on our side beyond producing the feed.

---

## Bonus integrations not on CASAONE's page

These weren't on the integrations page but are obvious additions:

| Service | Status | Notes |
|---|---|---|
| Anthropic / OpenAI for AI features | ⏯ | API key in settings; usage billed to customer |
| Skribble e-signature | ⏯ | Public API + sandbox |
| Swisscom Sign | 🔒 | Partner program |
| Bexio (accounting) | ⏯ | OAuth + REST API, sandbox available |
| Abacus | 🔒 | Partner integration |
| aspsms (SMS Switzerland) | ⏯ | Simple HTTP-POST, prepaid balance |
| eCall SMS | ⏯ | Simple HTTP API |
| Stripe (subscription billing) | ⏯ | OAuth + REST; for billing Casanext customers |
| Sentry (error tracking) | ⏯ | Free tier |

---

## Implementation strategy

**Phase 1 (now): Build the Integrations page** with all integrations listed, honest status badges, and a "Connect" button per integration that:
- For ✅: shows current connected state
- For ⏯: opens a configuration sheet with the real OAuth start URL or credential form
- For 🔒: opens a "Request access" panel explaining the partner program

**Phase 2 (post-MVP): Wire the easy wins** in order of impact:
1. Google Maps key (for the property detail map)
2. Microsoft 365 + Gmail OAuth (for inbox + calendar)
3. Generic IMAP/SMTP credentials form
4. Anthropic API key (for AI Atelier — real smart-reply, real PDF capture, real translations)
5. Skribble sandbox (e-signature)
6. Bexio sandbox (invoicing)
7. SwissRETS feed endpoint at `/api/feed/properties.xml` (so a customer can contract any portal themselves)

**Phase 3 (commercial): Negotiate the partner integrations** with the 12 portals + IAZI + Backbone if Casanext acquires real customers who need them.

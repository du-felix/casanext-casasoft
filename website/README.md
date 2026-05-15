# Casanext — public marketing website

Astro static site. Multi-page, multilingual (EN / DE / FR / IT), real per-locale
URLs. **Not** the app, **not** the planned Django GEO site (`apps/website`, D1).

- Zero client JS framework — static HTML/CSS at build time. One vanilla script
  (sticky nav, reveal, contact form, in-chat demo booking, optional Cal embed).
- Static output → any static host, no server.

## Pages (× 4 locales = 36 routes)

```
/                         home (full narrative funnel)
/platform/                the 6 suite pillars
/solutions/brokers/       independent brokers
/solutions/agencies/      multi-branch agencies
/solutions/developers/    new-construction developers
/solutions/property-managers/  property managers
/pricing/                 pricing principles (no invented tiers — honest)
/about/                   team + CampOne proof
/legal/                   Impressum / privacy (clearly-marked pre-launch stub)
```

Locale prefixes: EN unprefixed (`/platform/`), others `/de/…  /fr/…  /it/…`.
Every page emits canonical + page-specific `hreflang` for all locales +
`x-default`. The nav language switcher preserves the current page on switch.

## Structure

```
src/
├── layouts/Base.astro        # shared shell: head, nav, footer, chatbot, all JS
├── components/
│   ├── Home.astro            # the long landing page
│   ├── Platform.astro Solution.astro Pricing.astro About.astro Legal.astro
├── i18n/
│   ├── strings.js            # home + shared copy (T), EN/DE/FR/IT
│   └── pages.js              # sub-page + nav/footer copy (P), EN/DE/FR/IT
├── pages/[...lang]/…         # one route file per page, emits all 4 locales
└── styles/global.css         # design tokens (Geist, blue accent) — unchanged
```

Adding a page = one component + one `[...lang]/<name>.astro` route +
copy keys in `pages.js`. Adding a locale = one entry in `getStaticPaths`
arrays + a block in `strings.js`/`pages.js`.

## Configure before going live

- `astro.config.mjs` → `site`: real domain (canonical + hreflang).
- `src/layouts/Base.astro` → `CAL_LINK` (Cal.com handle → inline + popup
  booking), `CHAT_ENDPOINT` (POST URL → free-form LLM Q&A in the assistant).
  Both empty by default = honest fallbacks, never a fake success.

## Run / build

```bash
cd website
npm install
npm run dev      # http://localhost:4321  (all routes + locales, hot reload)
npm run build    # → website/dist/  (static)
npm run preview
```

`node_modules/`, `dist/`, `.astro/` are gitignored — only source is committed.

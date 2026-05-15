# Casanext — public marketing website

Standalone, dependency-free landing page. **Not** the app, **not** the planned
Django GEO site (`apps/website`, D1) — this is the top-of-funnel marketing page.

- `index.html` — all markup, one page
- `styles.css` — design tokens mirror the app (Geist, violet `--clay`, white/near-white)
- `app.js` — sticky-nav, scroll-reveal, contact form, optional Cal.com embed. No framework, no build.

## Positioning

Calm and credible, not buzzwordy. The argument is *why choose us*: a team that
ships and runs production software (CampOne, live and in daily use), Swiss data
residency, honest engineering ("what you see is what works"), flat pricing with
no per-deal commission.

## Configure before going live

Two constants at the top of `app.js` — both default to an honest fallback:

| Constant | Empty (default) | Set it to… |
|---|---|---|
| `CAL_LINK` | Shows "calendar not configured" note | Your Cal.com handle, e.g. `casanext/demo` → renders an inline booking calendar |
| `FORM_ENDPOINT` | Form opens the visitor's mail client pre-filled (works anywhere, stores nothing) | A POST URL (Formspree / your API) → form submits via `fetch` |

Also set `CONTACT_EMAIL` (defaults to `hello@casanext.ch`).

Nothing on the page fakes a "success" — same honesty rule as the product.

## Run

```bash
cd website && python3 -m http.server 4173   # → http://localhost:4173
```

Or open `index.html` directly.

## Deploy

Drop the folder on any static host (Netlify, Vercel static, Cloudflare Pages,
GitHub Pages, S3). No build step.

# Production deployment — Railway + Vercel

Operational reference. The code on `main` is prod-ready; this doc covers env
config, secrets rotation, and the partner-integration matrix you light up later.

## Railway environment variables

### Required
| Var | Example | Notes |
|---|---|---|
| `DATABASE_URL` | `postgres://user:pw@host:5432/db` | Railway-provisioned Postgres |
| `SECRET_KEY` | (random 50 char) | Django session signing — **never commit** |
| `ALLOWED_HOSTS` | `casanext-production.up.railway.app,app.casanext.ch` | comma-separated |
| `CSRF_TRUSTED_ORIGINS` | `https://app.casanext.ch,https://casanext.ch` | the SPA's origin(s) |
| `CORS_ALLOWED_ORIGINS` | `https://app.casanext.ch` | same as above |
| `DEBUG` | `False` | **must be False in prod** |

### Cookies — set both in prod for cross-origin SPA ↔ API
| Var | Prod value | Why |
|---|---|---|
| `COOKIE_SAMESITE` | `None` | browser drops cross-site cookies otherwise |
| `COOKIE_SECURE` | `True` | required by browser when SameSite=None |

(Both have sensible defaults derived from `DEBUG` — setting them is belt-and-suspenders.)

### AI provider (Infomaniak — current default)
| Var | Notes |
|---|---|
| `INFOMANIAK_API_KEY` | **set in Railway, do not rely on the hardcoded `settings.py` default** |
| `INFOMANIAK_PRODUCT_ID` | currently `108584` |
| `INFOMANIAK_MODEL` | currently `google/gemma-4-31B-it` (non-reasoning) — *don't* use Kimi/Qwen3 reasoning models, they return empty `content` at the app's `max_tokens` |

### Email — required for password reset, owner-report magic links, campaigns
If unset → console backend (emails not delivered).
| Var | Example |
|---|---|
| `SMTP_HOST` | `smtp.sendgrid.net` (or Postmark / Mailgun / raw SMTP) |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | `apikey` (SendGrid convention) |
| `SMTP_PASSWORD` | (the API key) |
| `SMTP_USE_TLS` | `True` |
| `DEFAULT_FROM_EMAIL` | `Casanext <no-reply@casanext.ch>` |

### Error tracking (optional but recommended)
| Var | Notes |
|---|---|
| `SENTRY_DSN` | from sentry.io project setup — `sentry-sdk` is already installed; just set the DSN and Django+gunicorn errors stream in automatically |
| `SENTRY_ENVIRONMENT` | `production` |
| `SENTRY_TRACES_SAMPLE_RATE` | `0.1` for 10% perf traces; default 0.0 = off |

## Procfile (what Railway runs on every deploy)

```
web: python manage.py migrate --noinput && python manage.py collectstatic --noinput && gunicorn casanext.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 60 --access-logfile -
```

Optional: prepend `python manage.py prod_sanity_check &&` if you want a hard
fail-fast on env misconfiguration (currently it warns but Procfile doesn't run it).

## Health check

`GET /api/public/health` does a Postgres `SELECT 1` round-trip:
- **200** `{"ok":true,"service":"casanext-public","db":"ok"}` — app + DB healthy
- **503** — DB unreachable (Railway should restart the container)

Point Railway / your uptime monitor at this URL.

## Sanity check management command

```
python manage.py prod_sanity_check
```

Audits DEBUG, ALLOWED_HOSTS, cookies, CSRF origins, Infomaniak key origin
(env vs hardcoded default), email backend, Sentry DSN, DB connectivity,
pending migrations. PASS / WARN / FAIL per check. Exits non-zero on any FAIL.

## Infomaniak prod key rotation playbook

The current `settings.py` ships with a hardcoded prod key as a default
(committed for the demo). To rotate:

1. **Infomaniak console** → generate a new API key for product 108584; copy it.
2. **Railway dashboard** → casanext-production → Variables → set
   `INFOMANIAK_API_KEY=<new key>` (this *overrides* the hardcoded default; no
   redeploy needed if Railway hot-reloads vars; otherwise trigger a restart).
3. Verify: `curl https://casanext-production.up.railway.app/api/openapi.json`
   still 200; the public concierge endpoint returns real narrative.
4. **Infomaniak console** → revoke the old key.
5. **Code cleanup** (this repo) — once the env override is verified working:
   - Edit `backend/casanext/settings.py` → change the `INFOMANIAK_API_KEY`
     default from the hardcoded string back to `""`.
   - Commit + push. After that deploy, `prod_sanity_check` should report
     "INFOMANIAK_API_KEY: set via env" instead of the hardcoded warning.

The earlier hardcoded key remains in git history; treat it as compromised
even after revocation.

## Partner integrations — Tier 2 (currently honest-gated)

These ship as adapters with `IntegrationGate` UI components — they show
"Not configured" in the SPA until you wire them. Each requires either an
API key from the partner or an OAuth contract.

| Feature | Provider(s) | What's needed |
|---|---|---|
| Email inbox + autoresponder auto-send | IMAP + SMTP (or Gmail/M365 OAuth) | OAuth flow per provider; adapter shells exist |
| Listing portals (ImmoScout24, Homegate, Newhome, Flatfox, SwissRETS) | partner contracts | per-partner contract + adapter implementation |
| Whisper (voice notes, listing-from-video) | Whisper API or OpenAI | a `whisper` credential **and** `ffmpeg` on the container (currently not in the image) |
| Vision (PDF/photo→listing) | OpenAI / Anthropic | Apertus/Kimi are text-only; needs a multimodal provider |
| KYC sanctions screening | SECO / EU consolidated list | replace the honest `sanctions.py` stub with a real feed |
| F2 seller prediction (permits, registry) | open building-permit data | Grundbuch is legally gated and stays a stub |
| CRM connectors (HubSpot, Salesforce, Zapier, Dynamics) | per-vendor OAuth | per-vendor OAuth flows + partner app review |
| Social publishing (LinkedIn, IG, Facebook) | per-platform OAuth | per-platform OAuth + app approval |
| E-signature (Skribble), accounting (Bexio), valuation (IAZI), Matterport, Backbone | partner contracts | adapter shells exist |

## Tier 3 — scale items (later)

- Celery + Redis for background work (campaign sends, IMAP polling, agent
  ticks, video processing) — currently sync-for-demo with `TODO: Celery`
  markers.
- CDN/S3 for `MEDIA_ROOT` — currently local container FS, won't survive deploys.
- DB indexes review against real query patterns.
- F5 outcomes → match-weight feedback loop (data captured, loop not yet closed).

## What lives where

- Backend: Railway, this repo's `backend/`. Procfile + `requirements`-equivalent (`uv.lock`).
- Frontend SPA: Vercel, this repo's `frontend/`. `app.casanext.ch`.
- Public marketing site: `website/` (Astro). `casanext.ch`.
- DB: Railway Postgres 17.
- Static (Django admin / DRF docs): served by **WhiteNoise** in the Django
  container via `collectstatic` step in Procfile.

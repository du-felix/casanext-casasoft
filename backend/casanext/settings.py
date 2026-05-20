"""Django settings for casanext."""

from pathlib import Path

import environ

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(
    DEBUG=(bool, False),
)
environ.Env.read_env(BASE_DIR / ".env")

SECRET_KEY = env("SECRET_KEY", default="dev-insecure-change-in-prod")
DEBUG = env("DEBUG", default=True)
ALLOWED_HOSTS = env.list(
    "ALLOWED_HOSTS",
    default=[
        "localhost",
        "127.0.0.1",
        "testserver",
        ".railway.app",  # Railway prod (dynamic subdomains incl. casanext-production)
        "app.casanext.ch",
        "casanext.ch",
    ],
)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # third-party
    "corsheaders",
    # local
    "apps.accounts",
    "apps.agencies",
    "apps.properties",
    "apps.contacts",
    "apps.leads",
    "apps.viewings",
    "apps.communications",
    "apps.documents",
    "apps.tasks",
    "apps.integrations",
    "apps.ai",
    "apps.reports",
    "apps.public",
    "apps.openapi",
    "apps.mandates",
    "apps.projects",
    "apps.website",
    "apps.tenancies",
    "apps.leadgen",
    # Phase F — AI differentiation / moat
    "apps.intelligence",
    "apps.agent",
    "apps.acquisition",
    "apps.compliance",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # WhiteNoise serves static files in production (Django admin CSS etc.)
    # without needing nginx in front. Must be right after SecurityMiddleware.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

# WhiteNoise — gzip + cache headers for hashed assets
STATICFILES_STORAGE = "whitenoise.storage.CompressedManifestStaticFilesStorage"

ROOT_URLCONF = "casanext.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "casanext.wsgi.application"

DATABASES = {
    "default": env.db("DATABASE_URL", default="postgres://localhost/casanext_dev"),
}

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Europe/Zurich"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "mediafiles"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# CORS / CSRF for SPA frontend.
# In dev the SPA and API share localhost so SameSite=Lax + no Secure is fine.
# In production the SPA lives on Vercel and the API on a different domain;
# the browser requires SameSite=None + Secure=True for the session/CSRF cookies
# to be sent cross-origin.
# Prod SPA (app.casanext.ch) talks cross-origin to the Railway API, so the
# prod frontend origin must be trusted by default — otherwise every logged-in
# mutation 403s on CSRF. Still env-overridable for ops.
_PROD_WEB_ORIGINS = [
    "https://app.casanext.ch",
    "https://casanext.ch",
    "https://www.casanext.ch",
]
_DEV_WEB_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]

CORS_ALLOWED_ORIGINS = env.list(
    "CORS_ALLOWED_ORIGINS", default=_DEV_WEB_ORIGINS + _PROD_WEB_ORIGINS
)
CORS_ALLOW_CREDENTIALS = True
CSRF_TRUSTED_ORIGINS = env.list(
    "CSRF_TRUSTED_ORIGINS",
    default=_DEV_WEB_ORIGINS
    + _PROD_WEB_ORIGINS
    + ["https://casanext-production.up.railway.app"],
)

# Absolute origin the campaign open-pixel / click-redirect URLs are built
# against (A5). In dev the backend serves these directly on :8000.
PUBLIC_BASE_URL = env("PUBLIC_BASE_URL", default="http://localhost:8000")

# Cross-origin cookies. In prod (DEBUG=False) the SPA and API are on different
# domains, so the browser only sends the session/CSRF cookies cross-site when
# SameSite=None AND Secure=True (Railway terminates TLS, so Secure is fine).
# In dev they share localhost, so Lax/insecure keeps things simple. Both are
# still explicitly env-overridable.
_PROD = not DEBUG
COOKIE_SAMESITE = env("COOKIE_SAMESITE", default=("None" if _PROD else "Lax"))
COOKIE_SECURE = env.bool("COOKIE_SECURE", default=_PROD)

SESSION_COOKIE_SAMESITE = COOKIE_SAMESITE
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SECURE = COOKIE_SECURE

CSRF_COOKIE_SAMESITE = COOKIE_SAMESITE
CSRF_COOKIE_HTTPONLY = False  # so the SPA can read it and send X-CSRFToken
CSRF_COOKIE_SECURE = COOKIE_SECURE

LOGIN_URL = "/api/auth/login"

# Platform default for Infomaniak AI Tools — used when an agency has not
# configured its own credential. Env vars override these defaults.
#
# SECURITY / TEMPORARY: the defaults below are a real Infomaniak production
# key, hardcoded so the live demo works on prod without env config. This key
# is now in git history — ROTATE IT in the Infomaniak console after the demo
# and move the value back to an env var / secret manager.
INFOMANIAK_API_KEY = env(
    "INFOMANIAK_API_KEY",
    default="2L4BaqGeCK1VxbDZZB4Erh0sZ_kf5i9MCFIKsvgbtZJRrxRz8x_1iIzNDGtp-esy4CRsHJ6bE7XJahoE",
)
INFOMANIAK_PRODUCT_ID = env("INFOMANIAK_PRODUCT_ID", default="108584")
# NB: reasoning models on Infomaniak (Kimi-K2.6, Qwen3.5-122B) spend the
# token budget on an internal `reasoning` field and return empty `content`
# at the app's typical max_tokens (160–512) → AI features come back blank.
# gemma-4-31B-it is the most capable NON-reasoning instruct model here and
# returns real content reliably. Env-overridable.
INFOMANIAK_MODEL = env("INFOMANIAK_MODEL", default="google/gemma-4-31B-it")

# Tests must be hermetic: the hardcoded platform key above would otherwise
# make AI "configured" during `manage.py test`, causing the suite to hit the
# live Infomaniak API (flaky, slow, non-deterministic) instead of exercising
# the honest no-provider fallback paths. Blank the platform default under the
# test runner only — prod (gunicorn/migrate) is unaffected.
import sys as _sys  # noqa: E402

if "test" in _sys.argv:
    INFOMANIAK_API_KEY = ""
    INFOMANIAK_PRODUCT_ID = ""

# Evolving AI buyer profiles (B1). A profile is re-derived from the contact's
# behaviour at most once per this many hours — the auto-logging helper calls
# refresh() on every new activity but it no-ops if a fresh-enough profile
# exists. Set to 0 to refresh on every activity (useful in demos).
BUYER_PROFILE_REFRESH_HOURS = env.int("BUYER_PROFILE_REFRESH_HOURS", default=12)

# Email — env-driven SMTP (SendGrid / Postmark / Mailgun / raw SMTP all work
# with the same env vars). If SMTP_HOST is unset, fall back to the console
# backend so dev/demo doesn't silently 5xx on Django's default localhost:25.
SMTP_HOST = env("SMTP_HOST", default="")
if SMTP_HOST:
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
    EMAIL_HOST = SMTP_HOST
    EMAIL_PORT = env.int("SMTP_PORT", default=587)
    EMAIL_HOST_USER = env("SMTP_USER", default="")
    EMAIL_HOST_PASSWORD = env("SMTP_PASSWORD", default="")
    EMAIL_USE_TLS = env.bool("SMTP_USE_TLS", default=True)
    EMAIL_USE_SSL = env.bool("SMTP_USE_SSL", default=False)
    EMAIL_TIMEOUT = env.int("SMTP_TIMEOUT", default=15)
else:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

DEFAULT_FROM_EMAIL = env(
    "DEFAULT_FROM_EMAIL", default="Casanext <no-reply@casanext.ch>"
)
SERVER_EMAIL = env("SERVER_EMAIL", default=DEFAULT_FROM_EMAIL)

# Optional Sentry — no-op if SENTRY_DSN is unset; zero impact in dev.
SENTRY_DSN = env("SENTRY_DSN", default="")
if SENTRY_DSN and not DEBUG:
    try:
        import sentry_sdk
        from sentry_sdk.integrations.django import DjangoIntegration

        sentry_sdk.init(
            dsn=SENTRY_DSN,
            integrations=[DjangoIntegration()],
            send_default_pii=False,
            traces_sample_rate=env.float("SENTRY_TRACES_SAMPLE_RATE", default=0.0),
            environment=env("SENTRY_ENVIRONMENT", default="production"),
            release=env("SENTRY_RELEASE", default=""),
        )
    except ImportError:
        # sentry-sdk is optional; if it's not installed we silently skip.
        pass

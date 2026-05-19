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
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=["localhost", "127.0.0.1"])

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
    "apps.website",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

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

# CORS / CSRF for SPA frontend
CORS_ALLOWED_ORIGINS = env.list(
    "CORS_ALLOWED_ORIGINS",
    default=["http://localhost:5173", "http://127.0.0.1:5173"],
)
CORS_ALLOW_CREDENTIALS = True
CSRF_TRUSTED_ORIGINS = env.list(
    "CSRF_TRUSTED_ORIGINS",
    default=["http://localhost:5173", "http://127.0.0.1:5173"],
)

# Absolute origin the campaign open-pixel / click-redirect URLs are built
# against (A5). In dev the backend serves these directly on :8000.
PUBLIC_BASE_URL = env("PUBLIC_BASE_URL", default="http://localhost:8000")

# Session auth
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_HTTPONLY = False  # so the SPA can read it and send X-CSRFToken

LOGIN_URL = "/api/auth/login"

# Optional platform default for Infomaniak AI Tools — used when an agency has
# not configured their own credential. All AI endpoints are gated; they degrade
# to a 503 "Not configured" response if neither this nor a credential row exists.
INFOMANIAK_API_KEY = env("INFOMANIAK_API_KEY", default="")
INFOMANIAK_PRODUCT_ID = env("INFOMANIAK_PRODUCT_ID", default="")
INFOMANIAK_MODEL = env("INFOMANIAK_MODEL", default="mixtral")

# Evolving AI buyer profiles (B1). A profile is re-derived from the contact's
# behaviour at most once per this many hours — the auto-logging helper calls
# refresh() on every new activity but it no-ops if a fresh-enough profile
# exists. Set to 0 to refresh on every activity (useful in demos).
BUYER_PROFILE_REFRESH_HOURS = env.int("BUYER_PROFILE_REFRESH_HOURS", default=12)

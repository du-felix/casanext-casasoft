"""Models for the public (unauthenticated) surface.

C0 itself introduces NO database tables — the foundation is pure routing,
agency-scoping, and rate-limiting. This module exists as the documented home
for the small public-only models later phases will add, so they land in one
app with one migration history rather than scattered across the codebase:

- A4  ``OwnerReportToken`` actually lives in the new ``apps.mandates`` app
      (it is mandate-owned); the *public read* endpoint that consumes it lives
      in ``apps.public.api``. Nothing to add here for A4.
- A5  open/click tracking bumps existing ``communications.Message`` fields
      (``opened_at`` + a new ``clicked_at``). No model belongs here.
- C1  ``SmartListingCache`` (per ``(property, persona)``, 24h TTL) — bound LLM
      spend for the public listing JSON. Add it HERE in C1.
- C2/E1  feed responses are computed from existing ``Property`` rows; no model.

Keeping this file present (even empty of models) means ``makemigrations
public`` has a stable app to attach future migrations to.
"""

# Intentionally no models for C0. See module docstring for the per-phase plan.

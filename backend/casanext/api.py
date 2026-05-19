"""Top-level Ninja API."""

from ninja import NinjaAPI
from ninja.security import django_auth

from apps.accounts.api import router as auth_router
from apps.projects.api import router as projects_router
from apps.agencies.api import router as agencies_router
from apps.agencies.dashboard import router as dashboard_router
from apps.agencies.exports import router as exports_router
from apps.communications.api import router as communications_router
from apps.contacts.api import router as contacts_router
from apps.ai.api import router as ai_router
from apps.acquisition.api import router as acquisition_router
from apps.agent.api import router as agent_router
from apps.compliance.api import router as compliance_router
from apps.documents.api import router as documents_router
from apps.integrations.api import router as integrations_router
from apps.intelligence.api import router as intelligence_router
from apps.leads.api import router as leads_router
from apps.mandates.api import router as mandates_router
from apps.public.api import router as public_router
from apps.reports.api import router as reports_router
from apps.properties.api import router as properties_router
from apps.tasks.api import router as tasks_router
from apps.viewings.api import router as viewings_router
from apps.openapi.management_api import router as developer_router
from apps.integrations.feeds import feed_router
from apps.communications.tracking import router as tracking_router
from apps.contacts.selfservice import router as contact_portal_router
from apps.tenancies.api import router as tenancies_router
from apps.tenancies.public_api import rent_public_router
from apps.website.api import router as website_router
from apps.leadgen.api import router as leadgen_router
from apps.leadgen.public_api import leadgen_public_router

api = NinjaAPI(
    title="Casanext API",
    version="0.1.0",
    description="Real estate CRM — clone of CASAONE",
)

# Auth doesn't require auth itself (it's the entry point)
api.add_router("/auth", auth_router)

# Public surface — intentionally UNAUTHENTICATED, read-only, agency-scoped by
# slug, per-IP rate-limited (apps.public). Do not add django_auth here.
api.add_router("/public", public_router)

# SwissRETS pull feeds — UNAUTHENTICATED, agency-scoped by slug, rate-limited.
# Any portal or screen-system that uses pull-feed ingest can poll these URLs.
# Do not add django_auth here.
api.add_router("/feed", feed_router)

# More UNAUTHENTICATED public sub-surfaces (each rate-limited via
# apps.public.throttle). Do not add django_auth to these.
api.add_router("/pt", tracking_router)  # A5 campaign open-pixel / click-redirect
api.add_router("/cp", contact_portal_router)  # E4 DSG contact self-service
api.add_router("/rent", rent_public_router)  # G5 public vacancies / rental application
api.add_router("/lp", leadgen_public_router)  # G4 public landing-page render + submit

# All other routers require session auth
api.add_router("/agencies", agencies_router, auth=django_auth)
api.add_router("/properties", properties_router, auth=django_auth)
api.add_router("/contacts", contacts_router, auth=django_auth)
api.add_router("/leads", leads_router, auth=django_auth)
api.add_router("/viewings", viewings_router, auth=django_auth)
api.add_router("/communications", communications_router, auth=django_auth)
api.add_router("/documents", documents_router, auth=django_auth)
api.add_router("/tasks", tasks_router, auth=django_auth)
api.add_router("/dashboard", dashboard_router, auth=django_auth)
api.add_router("/exports", exports_router, auth=django_auth)
api.add_router("/integrations", integrations_router, auth=django_auth)
api.add_router("/ai", ai_router, auth=django_auth)
api.add_router("/reports", reports_router, auth=django_auth)
api.add_router("/mandates", mandates_router, auth=django_auth)
api.add_router("/projects", projects_router, auth=django_auth)
api.add_router("/tenancies", tenancies_router, auth=django_auth)
# Developer settings (API key + webhook management) — session auth,
# used by Settings → Developer tab in the SPA.
api.add_router("/developer", developer_router, auth=django_auth)
# G3 — agency website builder theme (colour, font, layout, hero copy).
api.add_router("/website", website_router, auth=django_auth)
# G4 — owner lead-gen suite (landing pages, magnets, funnels).
api.add_router("/leadgen", leadgen_router, auth=django_auth)
# Phase F — AI differentiation / moat
api.add_router("/intelligence", intelligence_router, auth=django_auth)
api.add_router("/agent", agent_router, auth=django_auth)
api.add_router("/acquisition", acquisition_router, auth=django_auth)
api.add_router("/compliance", compliance_router, auth=django_auth)

# NOTE: the buyer-side concierge (Phase F F3) lives in apps.public.api and is
# served by the single unauthenticated /public router mounted near the top.

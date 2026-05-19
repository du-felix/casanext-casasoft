"""Top-level Ninja API."""

from ninja import NinjaAPI
from ninja.security import django_auth

from apps.accounts.api import router as auth_router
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
from apps.reports.api import router as reports_router
from apps.properties.api import router as properties_router
from apps.public.api import router as public_router
from apps.tenancies.api import router as tenancies_router
from apps.tenancies.public_api import rent_public_router
from apps.tasks.api import router as tasks_router
from apps.viewings.api import router as viewings_router

api = NinjaAPI(
    title="Casanext API",
    version="0.1.0",
    description="Real estate CRM — clone of CASAONE",
)

# Auth doesn't require auth itself (it's the entry point)
api.add_router("/auth", auth_router)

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
# Phase F — AI differentiation / moat
api.add_router("/intelligence", intelligence_router, auth=django_auth)
api.add_router("/agent", agent_router, auth=django_auth)
api.add_router("/acquisition", acquisition_router, auth=django_auth)
api.add_router("/compliance", compliance_router, auth=django_auth)

api.add_router("/tenancies", tenancies_router, auth=django_auth)

# PUBLIC — buyer-side concierge on listing pages. Mounted WITHOUT django_auth
# on purpose: anonymous website visitors must reach it. Endpoint is throttled
# per-IP and only ever reads one property + its agency (server-built context).
api.add_router("/public", public_router)

# PUBLIC — rental vacancy board + online application + tenant/owner portal.
# Mounted WITHOUT django_auth: anonymous applicants and token holders must
# reach it. Rate-limited per-IP. Does NOT share a prefix with /public to keep
# the two surfaces independently extensible.
api.add_router("/rent", rent_public_router)

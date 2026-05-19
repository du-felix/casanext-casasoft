import {
  createRootRoute,
  createRoute,
  Navigate,
  Outlet,
} from '@tanstack/react-router'
import { useAuth } from '@/lib/auth'
import { AppLayout } from '@/components/layout/AppLayout'
import { LoginPage } from '@/routes/Login'
import { ForgotPasswordPage } from '@/routes/ForgotPassword'
import { Dashboard } from '@/routes/Dashboard'
import { PropertiesList } from '@/routes/PropertiesList'
import { PropertyDetail } from '@/routes/PropertyDetail'
import { PropertyEdit } from '@/routes/PropertyEdit'
import { ContactsList } from '@/routes/ContactsList'
import { ContactDetail } from '@/routes/ContactDetail'
import { LeadsKanban } from '@/routes/LeadsKanban'
import { ViewingsCalendar } from '@/routes/ViewingsCalendar'
import { CommunicationsHub } from '@/routes/CommunicationsHub'
import { DocumentsList } from '@/routes/DocumentsList'
import { TasksList } from '@/routes/TasksList'
import { Matching } from '@/routes/Matching'
import { Publication } from '@/routes/Publication'
import { Reports } from '@/routes/Reports'
import { Settings } from '@/routes/Settings'
import { AIHub } from '@/routes/AIHub'
import { UnifiedInbox } from '@/routes/UnifiedInbox'
import { SmartListing } from '@/routes/SmartListing'
import { PublicListing } from '@/routes/PublicListing'
import { Mandates } from '@/routes/Mandates'
import { Integrations } from '@/routes/Integrations'
import { Projects } from '@/routes/Projects'
import { ProjectDetail } from '@/routes/ProjectDetail'
import { Gateway } from '@/routes/Gateway'
import { Tenancies } from '@/routes/Tenancies'
import { Leadgen } from '@/routes/Leadgen'
import { Copilot } from '@/routes/Copilot'
import { Acquisition } from '@/routes/Acquisition'
import { Compliance } from '@/routes/Compliance'
import { Insights } from '@/routes/Insights'
import { Concierge } from '@/routes/Concierge'
import { NotFound } from '@/routes/NotFound'

const rootRoute = createRootRoute({ component: () => <Outlet /> })

function RequireAuth() {
  const { user, isLoading } = useAuth()
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
        Loading…
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  )
}

function RedirectIfAuthed() {
  const { user, isLoading } = useAuth()
  if (isLoading) return null
  if (user) return <Navigate to="/dashboard" replace />
  return <Outlet />
}

const publicLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'public',
  component: RedirectIfAuthed,
})

const loginRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: '/login',
  component: LoginPage,
})

const forgotRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: '/forgot',
  component: ForgotPasswordPage,
})

const appLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'app',
  component: RequireAuth,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: () => <Navigate to="/dashboard" replace />,
})

const dashboardRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/dashboard',
  component: Dashboard,
})

const propertiesRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/properties',
  component: PropertiesList,
})

const propertyDetailRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/properties/$id',
  component: PropertyDetail,
})

const propertyEditRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/properties/$id/edit',
  component: PropertyEdit,
})

const contactsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/contacts',
  component: ContactsList,
})

const contactDetailRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/contacts/$id',
  component: ContactDetail,
})

const leadsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/leads',
  component: LeadsKanban,
})

const viewingsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/viewings',
  component: ViewingsCalendar,
})

const communicationsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/communications',
  component: CommunicationsHub,
})

const documentsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/documents',
  component: DocumentsList,
})

const tasksRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/tasks',
  component: TasksList,
})

const matchingRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/matching',
  component: Matching,
})

const publicationRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/publication',
  component: Publication,
})

const reportsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/reports',
  component: Reports,
})

const settingsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/settings',
  component: Settings,
})

const settingsTabRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/settings/$tab',
  component: Settings,
})

// Nestermind-inspired additions
const aiHubRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/ai',
  component: AIHub,
})

const inboxRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/inbox',
  component: UnifiedInbox,
})

const smartListingRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/smart-listing',
  component: SmartListing,
})

const mandatesRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/mandates',
  component: Mandates,
})

const integrationsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/integrations',
  component: Integrations,
})

const projectsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/projects',
  component: Projects,
})

const projectDetailRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/projects/$id',
  component: ProjectDetail,
})

const gatewayRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/gateway',
  component: Gateway,
})

const tenanciesRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/tenancies',
  component: Tenancies,
})

const leadgenRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/leadgen',
  component: Leadgen,
})

// Phase F — AI differentiation / moat
const copilotRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/copilot',
  component: Copilot,
})

const acquisitionRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/acquisition',
  component: Acquisition,
})

const complianceRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/compliance',
  component: Compliance,
})

const insightsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/insights',
  component: Insights,
})

const conciergeRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/concierge',
  component: Concierge,
})

// Public, unauthenticated Smart Listing page (C1). Root-level, OUTSIDE
// appLayoutRoute AND publicLayoutRoute — no sidebar, no auth, no
// redirect-if-authed wrapper. The visitor surface for /l/<slug>/<id>.
const publicListingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/l/$agencySlug/$propertyId',
  component: PublicListing,
})

const notFoundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '*',
  component: NotFound,
})

export const routeTree = rootRoute.addChildren([
  publicLayoutRoute.addChildren([loginRoute, forgotRoute]),
  appLayoutRoute.addChildren([
    dashboardRoute,
    inboxRoute,
    aiHubRoute,
    propertiesRoute,
    propertyDetailRoute,
    propertyEditRoute,
    projectsRoute,
    projectDetailRoute,
    smartListingRoute,
    contactsRoute,
    contactDetailRoute,
    leadsRoute,
    matchingRoute,
    viewingsRoute,
    communicationsRoute,
    documentsRoute,
    tasksRoute,
    mandatesRoute,
    tenanciesRoute,
    leadgenRoute,
    integrationsRoute,
    gatewayRoute,
    publicationRoute,
    reportsRoute,
    settingsRoute,
    settingsTabRoute,
    copilotRoute,
    acquisitionRoute,
    complianceRoute,
    insightsRoute,
    conciergeRoute,
  ]),
  publicListingRoute,
  indexRoute,
  notFoundRoute,
])

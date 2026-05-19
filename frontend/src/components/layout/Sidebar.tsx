import { Link, useLocation } from '@tanstack/react-router'
import {
  LayoutDashboard,
  Building2,
  Users,
  Target,
  CalendarDays,
  Send,
  FileText,
  ListTodo,
  Search,
  Globe,
  BarChart3,
  Settings as SettingsIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Mailbox,
  Wand2,
  FileSignature,
  Home,
  Plug,
  FolderOpen,
  Share2,
  KeyRound,
  Megaphone,
  Bot,
  MessageSquare,
  TrendingUp,
  ShieldCheck,
  LineChart,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSidebarCollapsed } from '@/lib/sidebar-state'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'

export const NAV_SECTIONS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/inbox', label: 'Inbox', icon: Mailbox },
      { to: '/ai', label: 'AI tools', icon: Sparkles },
      { to: '/copilot', label: 'Copilot', icon: Bot },
      { to: '/concierge', label: 'Concierge', icon: MessageSquare },
    ],
  },
  {
    label: 'Listings',
    items: [
      { to: '/properties', label: 'Properties', icon: Building2 },
      { to: '/projects', label: 'Projects', icon: FolderOpen },
      { to: '/smart-listing', label: 'Smart pages', icon: Wand2 },
      { to: '/publication', label: 'Portals', icon: Globe },
      { to: '/gateway', label: 'Gateway', icon: Share2 },
    ],
  },
  {
    label: 'Contacts',
    items: [
      { to: '/contacts', label: 'People', icon: Users },
      { to: '/leads', label: 'Pipeline', icon: Target },
      { to: '/matching', label: 'Matching', icon: Search },
      { to: '/acquisition', label: 'Acquisition', icon: TrendingUp },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/viewings', label: 'Viewings', icon: CalendarDays },
      { to: '/communications', label: 'Comms', icon: Send },
      { to: '/documents', label: 'Documents', icon: FileText },
      { to: '/tasks', label: 'Tasks', icon: ListTodo },
      { to: '/mandates', label: 'Mandates', icon: FileSignature },
      { to: '/tenancies', label: 'Tenancies', icon: KeyRound },
    ],
  },
  {
    label: 'Admin',
    items: [
      { to: '/leadgen', label: 'Lead-gen', icon: Megaphone },
      { to: '/integrations', label: 'Integrations', icon: Plug },
      { to: '/compliance', label: 'Compliance', icon: ShieldCheck },
      { to: '/insights', label: 'Insights', icon: LineChart },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
      { to: '/settings', label: 'Settings', icon: SettingsIcon },
    ],
  },
] as const

export function Sidebar({
  forceExpanded = false,
  onNavigate,
}: {
  forceExpanded?: boolean
  onNavigate?: () => void
}) {
  const [collapsed, setCollapsed] = useSidebarCollapsed()
  const location = useLocation()
  const isCollapsed = !forceExpanded && collapsed

  return (
    <TooltipProvider delayDuration={200}>
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink)] transition-[width] md:flex',
          isCollapsed ? 'w-[68px]' : 'w-64',
          forceExpanded && 'flex w-64 md:flex',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-[var(--hairline)]',
            isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-5',
          )}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--ink)] text-[var(--paper)]">
            <Home className="h-4 w-4" />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col leading-none">
              <span className="text-base font-semibold tracking-[-0.02em]">Casanext</span>
              <span className="mt-1 text-[10px] text-[var(--ink)]/55">Alpine Immobilien AG</span>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              {!isCollapsed && (
                <div className="mb-1 px-2 text-[10px] font-medium uppercase tracking-wider text-[var(--ink)]/45">
                  {section.label}
                </div>
              )}
              {isCollapsed && <div className="mx-3 mb-1 h-px bg-[var(--hairline)]" />}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active =
                    location.pathname === item.to ||
                    (item.to !== '/dashboard' && location.pathname.startsWith(item.to))
                  const Icon = item.icon
                  const link = (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={onNavigate}
                      className={cn(
                        'relative flex items-center rounded-md text-sm transition-colors',
                        isCollapsed ? 'justify-center px-2 py-2' : 'gap-2.5 px-2 py-1.5',
                        active
                          ? 'bg-[var(--clay-soft-strong)] font-medium text-[var(--clay)]'
                          : 'text-[var(--ink)]/75 hover:bg-[var(--ink)]/[0.04] hover:text-[var(--ink)]',
                      )}
                    >
                      {active && !isCollapsed && (
                        <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r-full bg-[var(--clay)]" />
                      )}
                      <Icon className="h-[15px] w-[15px] shrink-0" strokeWidth={1.75} />
                      {!isCollapsed && <span>{item.label}</span>}
                    </Link>
                  )
                  if (isCollapsed) {
                    return (
                      <Tooltip key={item.to}>
                        <TooltipTrigger asChild>{link}</TooltipTrigger>
                        <TooltipContent side="right">{item.label}</TooltipContent>
                      </Tooltip>
                    )
                  }
                  return link
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[var(--hairline)] p-3">
          {!forceExpanded && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCollapsed((c) => !c)}
              className={cn(
                'w-full text-sm text-[var(--ink)]/70 hover:bg-[var(--ink)]/[0.04] hover:text-[var(--ink)]',
                isCollapsed ? 'justify-center px-0' : 'justify-start',
              )}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <>
                  <PanelLeftClose className="mr-2 h-4 w-4" />
                  Collapse
                </>
              )}
            </Button>
          )}
        </div>
      </aside>
    </TooltipProvider>
  )
}

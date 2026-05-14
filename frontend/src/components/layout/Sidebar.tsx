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
      { to: '/ai', label: 'AI Atelier', icon: Sparkles },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { to: '/properties', label: 'Properties', icon: Building2 },
      { to: '/smart-listing', label: 'Smart Pages', icon: Wand2 },
      { to: '/publication', label: 'Portals', icon: Globe },
    ],
  },
  {
    label: 'Relations',
    items: [
      { to: '/contacts', label: 'Contacts', icon: Users },
      { to: '/leads', label: 'Pipeline', icon: Target },
      { to: '/matching', label: 'Matching', icon: Search },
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
    ],
  },
  {
    label: 'Atelier',
    items: [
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
        {/* Mast */}
        <div
          className={cn(
            'flex h-16 items-center border-b border-[var(--hairline)]',
            isCollapsed ? 'justify-center px-2' : 'px-6',
          )}
        >
          {isCollapsed ? (
            <span
              style={{ fontFamily: 'var(--font-display)' }}
              className="text-2xl italic leading-none text-[var(--ink)]"
            >
              C.
            </span>
          ) : (
            <div className="flex flex-col leading-none">
              <span
                style={{ fontFamily: 'var(--font-display)' }}
                className="text-2xl italic text-[var(--ink)]"
              >
                Casanext.
              </span>
              <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.22em] text-[var(--ink)]/55">
                CRM · Atelier
              </span>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              {!isCollapsed && (
                <div className="mb-1.5 px-2 font-mono text-[9px] uppercase tracking-[0.22em] text-[var(--ink)]/45">
                  {section.label}
                </div>
              )}
              {isCollapsed && (
                <div className="mx-3 mb-1.5 h-px bg-[var(--hairline)]" />
              )}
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
                        isCollapsed ? 'justify-center px-2 py-2' : 'gap-3 px-2 py-1.5',
                        active
                          ? 'bg-[oklch(0.55_0.13_40/0.08)] font-medium text-[var(--clay)]'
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
                'w-full text-[var(--ink)]/70 hover:bg-[var(--ink)]/[0.04] hover:text-[var(--ink)]',
                isCollapsed ? 'justify-center px-0' : 'justify-start',
              )}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <>
                  <PanelLeftClose className="mr-2 h-4 w-4" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em]">Collapse</span>
                </>
              )}
            </Button>
          )}
          {!isCollapsed && (
            <div className="mt-3 px-2 font-mono text-[9px] uppercase leading-relaxed tracking-[0.22em] text-[var(--ink)]/40">
              <div>Alpine Immobilien AG</div>
              <div>Zürich · Genève · Lugano</div>
            </div>
          )}
        </div>
      </aside>
    </TooltipProvider>
  )
}

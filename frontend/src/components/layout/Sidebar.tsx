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
  Home,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSidebarCollapsed } from '@/lib/sidebar-state'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'

export const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/properties', label: 'Properties', icon: Building2 },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/leads', label: 'Pipeline', icon: Target },
  { to: '/matching', label: 'Matching', icon: Search },
  { to: '/viewings', label: 'Viewings', icon: CalendarDays },
  { to: '/communications', label: 'Comms', icon: Send },
  { to: '/documents', label: 'Documents', icon: FileText },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
  { to: '/publication', label: 'Portals', icon: Globe },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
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
          'hidden shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground transition-[width] md:flex',
          isCollapsed ? 'w-16' : 'w-60',
          forceExpanded && 'flex w-60 md:flex',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b',
            isCollapsed ? 'justify-center px-2' : 'gap-2 px-6',
          )}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Home className="h-4 w-4" />
          </div>
          {!isCollapsed && (
            <div className="overflow-hidden">
              <div className="text-sm font-semibold tracking-tight">Casanext</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">CRM</div>
            </div>
          )}
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {NAV.map((item) => {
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
                  'flex items-center rounded-md text-sm transition-colors',
                  isCollapsed ? 'justify-center px-2 py-2' : 'gap-3 px-3 py-2',
                  active
                    ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                    : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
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
        </nav>
        <div className="border-t p-3">
          {!forceExpanded && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCollapsed((c) => !c)}
              className={cn('w-full', isCollapsed ? 'justify-center px-0' : 'justify-start')}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <>
                  <PanelLeftClose className="mr-2 h-4 w-4" /> Collapse
                </>
              )}
            </Button>
          )}
          {!isCollapsed && (
            <div className="mt-2 px-2 text-xs text-muted-foreground">
              <div className="font-medium">Alpine Immobilien AG</div>
              <div>Zürich · Genève · Lugano</div>
            </div>
          )}
        </div>
      </aside>
    </TooltipProvider>
  )
}

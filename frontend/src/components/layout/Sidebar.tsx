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
} from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV = [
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

export function Sidebar() {
  const location = useLocation()

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex h-16 items-center gap-2 border-b px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Home className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-semibold tracking-tight">Casanext</div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">CRM</div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
        {NAV.map((item) => {
          const active =
            location.pathname === item.to ||
            (item.to !== '/dashboard' && location.pathname.startsWith(item.to))
          const Icon = item.icon
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                active
                  ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                  : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          )
        })}
      </nav>
      <div className="border-t p-4 text-xs text-muted-foreground">
        <div className="font-medium">Alpine Immobilien AG</div>
        <div>Zürich · Genève · Lugano</div>
      </div>
    </aside>
  )
}

import { useNavigate } from '@tanstack/react-router'
import { Bell, Moon, Search, Sun, LogOut, User, Settings, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/lib/auth'
import { useTheme } from '@/lib/theme'
import { initials } from '@/lib/utils'
import { MobileNav } from './MobileNav'
import { useCommandPalette } from '@/components/CommandPalette'
import { useQuickCreate } from '@/components/QuickCreate'

export function TopBar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { resolvedTheme, setTheme } = useTheme()
  const openPalette = useCommandPalette((s) => s.open)
  const openQuickCreate = useQuickCreate((s) => s.open)

  async function handleLogout() {
    await logout()
    navigate({ to: '/login' })
  }

  return (
    <header className="flex h-16 items-center gap-2 border-b border-[var(--hairline)] bg-[var(--paper)] px-3 sm:px-6">
      <MobileNav />
      <button
        onClick={openPalette}
        className="group flex h-9 max-w-xl flex-1 items-center gap-3 rounded-md border border-[var(--hairline)] bg-transparent px-3 text-left text-sm text-[var(--ink)]/55 transition-colors hover:border-[var(--ink)]/30 hover:text-[var(--ink)]"
      >
        <Search className="h-4 w-4" strokeWidth={1.75} />
        <span className="flex-1">Search properties, contacts, leads…</span>
        <kbd className="hidden font-mono text-[10px] tracking-wider text-[var(--ink)]/40 sm:inline">
          ⌘K
        </kbd>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => openQuickCreate()}
          className="gap-2 text-[var(--ink)]/75 hover:bg-[var(--ink)]/[0.04] hover:text-[var(--ink)]"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.18em] sm:inline">
            Create
          </span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          aria-label="Toggle theme"
          className="text-[var(--ink)]/75 hover:bg-[var(--ink)]/[0.04] hover:text-[var(--ink)]"
        >
          {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
        <NotificationsBell />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="gap-2 px-2 text-[var(--ink)]/85 hover:bg-[var(--ink)]/[0.04]"
            >
              <Avatar className="h-8 w-8 ring-1 ring-[var(--hairline)]">
                <AvatarImage src={user?.avatar_url} alt={user?.display_name} />
                <AvatarFallback className="bg-[var(--ink)]/[0.06] text-[10px] uppercase">
                  {initials(user?.display_name)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden text-left sm:block">
                <div className="text-sm font-medium">{user?.display_name}</div>
                <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[var(--ink)]/55">
                  {user?.role}
                </div>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="text-sm font-medium">{user?.display_name}</div>
              <div className="text-xs text-muted-foreground">{user?.email}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate({ to: '/settings/$tab', params: { tab: 'profile' } })}>
              <User className="mr-2 h-4 w-4" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate({ to: '/settings' })}>
              <Settings className="mr-2 h-4 w-4" /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
              <LogOut className="mr-2 h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

function NotificationsBell() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          className="relative text-[var(--ink)]/75 hover:bg-[var(--ink)]/[0.04] hover:text-[var(--ink)]"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--clay)]" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Inbox
            </div>
            <div className="text-sm font-medium">Notifications</div>
          </div>
          <Badge variant="outline" className="text-[10px]">3 new</Badge>
        </div>
        <div className="divide-y">
          {[
            {
              title: 'New portal inquiry',
              body: '4-zimmer apartment in Zürich — from ImmoScout24',
              time: '12 min ago',
            },
            {
              title: 'Viewing confirmed',
              body: 'Tomorrow 14:00 · Familie Brunner',
              time: '1 h ago',
            },
            {
              title: 'Property reserved',
              body: 'Villa with lake view, Lugano — by Luca Rossi',
              time: '3 h ago',
            },
            {
              title: 'Mandate expires soon',
              body: 'Owner mandate for AI-2026014 expires in 18 days',
              time: 'Yesterday',
            },
          ].map((n, i) => (
            <div key={i} className="flex gap-3 px-4 py-3 hover:bg-accent/50">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--clay)]" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{n.title}</div>
                <div className="line-clamp-1 text-xs text-muted-foreground">{n.body}</div>
                <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {n.time}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="border-t p-3 text-center">
          <Button variant="ghost" size="sm" className="text-xs">
            Mark all as read
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

import { useEffect } from 'react'
import { create } from 'zustand'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  Building2,
  Users,
  Target,
  CalendarDays,
  Send,
  FileText,
  ListTodo,
  Settings as SettingsIcon,
  LayoutDashboard,
  Sparkles,
  Search,
  Globe,
  BarChart3,
  Plus,
  Mailbox,
} from 'lucide-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { api } from '@/lib/api'
import type { ContactListItem, PropertyListItem } from '@/lib/types'
import { useQuickCreate } from './QuickCreate'

interface PaletteState {
  isOpen: boolean
  open: () => void
  close: () => void
  toggle: () => void
}

export const useCommandPalette = create<PaletteState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),
}))

export function CommandPalette() {
  const { isOpen, close, toggle } = useCommandPalette()
  const navigate = useNavigate()
  const openQuickCreate = useQuickCreate((s) => s.open)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [toggle])

  const propsQ = useQuery({
    queryKey: ['palette', 'properties'],
    enabled: isOpen,
    queryFn: async () => {
      const res = await api.get<{ items: PropertyListItem[] }>('/properties/', { params: { limit: 8 } })
      return res.data.items
    },
  })

  const contactsQ = useQuery({
    queryKey: ['palette', 'contacts'],
    enabled: isOpen,
    queryFn: async () => {
      const res = await api.get<{ items: ContactListItem[] }>('/contacts/', { params: { limit: 8 } })
      return res.data.items
    },
  })

  function go(to: string) {
    close()
    setTimeout(() => navigate({ to }), 0)
  }

  return (
    <CommandDialog open={isOpen} onOpenChange={(o) => (o ? null : close())}>
      <CommandInput placeholder="Type a command, jump to a record, or search…" />
      <CommandList>
        <CommandEmpty>Nothing matches that.</CommandEmpty>

        <CommandGroup heading="Create">
          <CommandItem onSelect={() => { close(); openQuickCreate('property') }}>
            <Plus className="mr-2 h-4 w-4" />
            New property
            <span className="ml-auto font-mono text-[10px] tracking-wider text-muted-foreground">P</span>
          </CommandItem>
          <CommandItem onSelect={() => { close(); openQuickCreate('contact') }}>
            <Plus className="mr-2 h-4 w-4" />
            New contact
            <span className="ml-auto font-mono text-[10px] tracking-wider text-muted-foreground">C</span>
          </CommandItem>
          <CommandItem onSelect={() => { close(); openQuickCreate('lead') }}>
            <Plus className="mr-2 h-4 w-4" />
            New lead
          </CommandItem>
          <CommandItem onSelect={() => { close(); openQuickCreate('viewing') }}>
            <Plus className="mr-2 h-4 w-4" />
            Schedule viewing
          </CommandItem>
          <CommandItem onSelect={() => { close(); openQuickCreate('task') }}>
            <Plus className="mr-2 h-4 w-4" />
            New task
          </CommandItem>
          <CommandItem onSelect={() => { close(); openQuickCreate('message') }}>
            <Send className="mr-2 h-4 w-4" />
            Compose message
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Jump to">
          <CommandItem onSelect={() => go('/dashboard')}>
            <LayoutDashboard className="mr-2 h-4 w-4" /> Dashboard
          </CommandItem>
          <CommandItem onSelect={() => go('/properties')}>
            <Building2 className="mr-2 h-4 w-4" /> Properties
          </CommandItem>
          <CommandItem onSelect={() => go('/contacts')}>
            <Users className="mr-2 h-4 w-4" /> Contacts
          </CommandItem>
          <CommandItem onSelect={() => go('/leads')}>
            <Target className="mr-2 h-4 w-4" /> Pipeline
          </CommandItem>
          <CommandItem onSelect={() => go('/matching')}>
            <Sparkles className="mr-2 h-4 w-4" /> AI Matching
          </CommandItem>
          <CommandItem onSelect={() => go('/inbox')}>
            <Mailbox className="mr-2 h-4 w-4" /> Unified Inbox
          </CommandItem>
          <CommandItem onSelect={() => go('/ai')}>
            <Sparkles className="mr-2 h-4 w-4" /> AI Hub
          </CommandItem>
          <CommandItem onSelect={() => go('/viewings')}>
            <CalendarDays className="mr-2 h-4 w-4" /> Viewings
          </CommandItem>
          <CommandItem onSelect={() => go('/communications')}>
            <Send className="mr-2 h-4 w-4" /> Communications
          </CommandItem>
          <CommandItem onSelect={() => go('/documents')}>
            <FileText className="mr-2 h-4 w-4" /> Documents
          </CommandItem>
          <CommandItem onSelect={() => go('/tasks')}>
            <ListTodo className="mr-2 h-4 w-4" /> Tasks
          </CommandItem>
          <CommandItem onSelect={() => go('/publication')}>
            <Globe className="mr-2 h-4 w-4" /> Portals
          </CommandItem>
          <CommandItem onSelect={() => go('/reports')}>
            <BarChart3 className="mr-2 h-4 w-4" /> Reports
          </CommandItem>
          <CommandItem onSelect={() => go('/settings')}>
            <SettingsIcon className="mr-2 h-4 w-4" /> Settings
          </CommandItem>
        </CommandGroup>

        {propsQ.data && propsQ.data.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Properties">
              {propsQ.data.map((p) => (
                <CommandItem
                  key={p.id}
                  value={`${p.title} ${p.reference} ${p.city}`}
                  onSelect={() => go(`/properties/${p.id}`)}
                >
                  <Building2 className="mr-2 h-4 w-4 text-muted-foreground" />
                  <div className="flex flex-col">
                    <span className="text-sm">{p.title}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {p.reference} · {p.city}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {contactsQ.data && contactsQ.data.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Contacts">
              {contactsQ.data.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`${c.display_name} ${c.email}`}
                  onSelect={() => go(`/contacts/${c.id}`)}
                >
                  <Users className="mr-2 h-4 w-4 text-muted-foreground" />
                  <div className="flex flex-col">
                    <span className="text-sm">{c.display_name}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">{c.email}</span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Tips">
          <CommandItem disabled>
            <Search className="mr-2 h-4 w-4" />
            Press <kbd className="mx-1 rounded bg-muted px-1 font-mono text-[10px]">⌘K</kbd> anywhere
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}

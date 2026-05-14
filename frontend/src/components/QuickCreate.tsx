import { useState } from 'react'
import { create } from 'zustand'
import { toast } from 'sonner'
import { Building2, Users, Target, CalendarDays, ListTodo, Send, Sparkles, X, MapPin } from 'lucide-react'
import {
  useCreateProperty,
  useCreateContact,
  useCreateLead,
  useCreateViewing,
  useCreateTask,
} from '@/lib/mutations'
import { api } from '@/lib/api'
import type { ContactListItem, PropertyListItem } from '@/lib/types'
import { useQuery } from '@tanstack/react-query'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'

export type QuickCreateKind =
  | 'property'
  | 'contact'
  | 'lead'
  | 'viewing'
  | 'task'
  | 'message'

interface QuickCreateState {
  kind: QuickCreateKind | null
  open: (kind?: QuickCreateKind) => void
  close: () => void
}

export const useQuickCreate = create<QuickCreateState>((set) => ({
  kind: null,
  open: (kind) => set({ kind: kind ?? 'property' }),
  close: () => set({ kind: null }),
}))

const KINDS: { id: QuickCreateKind; label: string; icon: typeof Building2; desc: string }[] = [
  { id: 'property', label: 'Property', icon: Building2, desc: 'New listing or reference object' },
  { id: 'contact', label: 'Contact', icon: Users, desc: 'Person or company' },
  { id: 'lead', label: 'Lead', icon: Target, desc: 'Opportunity in the pipeline' },
  { id: 'viewing', label: 'Viewing', icon: CalendarDays, desc: 'Schedule an appointment' },
  { id: 'task', label: 'Task', icon: ListTodo, desc: 'Follow-up or reminder' },
  { id: 'message', label: 'Message', icon: Send, desc: 'Email, SMS, or letter' },
]

export function QuickCreate() {
  const { kind, close } = useQuickCreate()
  return (
    <Sheet open={kind !== null} onOpenChange={(o) => (o ? null : close())}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader className="border-b">
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Create
          </div>
          <SheetTitle
            className="text-3xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            New <span className="italic">{kind ?? 'record'}</span>
          </SheetTitle>
          <SheetDescription>
            {KINDS.find((k) => k.id === kind)?.desc ?? 'Choose what to create'}
          </SheetDescription>
        </SheetHeader>

        <div className="px-6 py-5">
          {!kind && <KindPicker />}
          {kind === 'property' && <PropertyForm onDone={close} />}
          {kind === 'contact' && <ContactForm onDone={close} />}
          {kind === 'lead' && <LeadForm onDone={close} />}
          {kind === 'viewing' && <ViewingForm onDone={close} />}
          {kind === 'task' && <TaskForm onDone={close} />}
          {kind === 'message' && <MessageForm onDone={close} />}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function KindPicker() {
  const open = useQuickCreate((s) => s.open)
  return (
    <div className="grid grid-cols-2 gap-3">
      {KINDS.map(({ id, label, icon: Icon, desc }) => (
        <button
          key={id}
          onClick={() => open(id)}
          className="group flex flex-col items-start gap-2 rounded-lg border border-border bg-background p-4 text-left transition-colors hover:border-[var(--clay)] hover:bg-[oklch(0.55_0.13_40/0.04)]"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted group-hover:bg-[oklch(0.55_0.13_40/0.1)] group-hover:text-[var(--clay)]">
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <div className="font-medium">{label}</div>
            <div className="text-xs text-muted-foreground">{desc}</div>
          </div>
        </button>
      ))}
    </div>
  )
}

function FormActions({
  onCancel,
  label = 'Create',
  loading = false,
}: {
  onCancel: () => void
  label?: string
  loading?: boolean
}) {
  return (
    <div className="flex justify-end gap-2 border-t pt-5">
      <Button variant="ghost" type="button" onClick={onCancel} disabled={loading}>
        Cancel
      </Button>
      <Button
        type="submit"
        disabled={loading}
        className="bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]"
      >
        {loading ? 'Saving…' : label}
      </Button>
    </div>
  )
}

function PropertyForm({ onDone }: { onDone: () => void }) {
  const mutate = useCreateProperty()
  const [form, setForm] = useState({
    title: '',
    property_type: 'apartment',
    offer_type: 'sale',
    status: 'draft',
    street: '',
    zip_code: '',
    city: '',
    region: '',
    rooms: '',
    living_surface: '',
    price: '',
    description: '',
  })

  function set<K extends keyof typeof form>(k: K, v: any) {
    setForm((s) => ({ ...s, [k]: v }))
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const payload: any = {
          title: form.title,
          property_type: form.property_type,
          offer_type: form.offer_type,
          status: form.status,
          street: form.street,
          zip_code: form.zip_code,
          city: form.city,
          region: form.region,
          description: form.description,
        }
        if (form.rooms) payload.rooms = Number(form.rooms)
        if (form.living_surface) payload.living_surface = Number(form.living_surface)
        if (form.price) payload.price = Number(form.price)
        mutate.mutate(payload, { onSuccess: () => onDone() })
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="ptitle">Title</Label>
        <Input
          id="ptitle"
          placeholder="e.g. Sunny 4.5-room apartment with balcony"
          required
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Type</Label>
          <Select value={form.property_type} onValueChange={(v) => set('property_type', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="apartment">Apartment</SelectItem>
              <SelectItem value="house">House</SelectItem>
              <SelectItem value="villa">Villa</SelectItem>
              <SelectItem value="loft">Loft</SelectItem>
              <SelectItem value="studio">Studio</SelectItem>
              <SelectItem value="office">Office</SelectItem>
              <SelectItem value="retail">Retail</SelectItem>
              <SelectItem value="land">Land</SelectItem>
              <SelectItem value="parking">Parking</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Offer</Label>
          <Select value={form.offer_type} onValueChange={(v) => set('offer_type', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="sale">For sale</SelectItem>
              <SelectItem value="rent">For rent</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <AddressAutocomplete
        value={form}
        onPick={(addr) => setForm((s) => ({ ...s, ...addr }))}
      />
      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Rooms</Label>
          <Input type="number" step="0.5" placeholder="4.5" value={form.rooms} onChange={(e) => set('rooms', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Surface (m²)</Label>
          <Input type="number" placeholder="120" value={form.living_surface} onChange={(e) => set('living_surface', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Price (CHF)</Label>
          <Input type="number" placeholder="1250000" value={form.price} onChange={(e) => set('price', e.target.value)} />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Description</Label>
        <Textarea
          rows={3}
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder="Short marketing description…"
        />
      </div>
      <div className="rounded-md border bg-[oklch(0.55_0.13_40/0.05)] p-3">
        <div className="flex items-center gap-2 text-sm">
          <Sparkles className="h-4 w-4 text-[var(--clay)]" />
          <span className="font-medium">AI shortcut</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Drop a PDF brochure in <a href="/ai" className="underline">AI Atelier → PDF Capture</a> to auto-populate listings.
        </p>
      </div>
      <FormActions onCancel={onDone} label="Create draft" loading={mutate.isPending} />
    </form>
  )
}

interface AddressHit {
  display_name: string
  address?: {
    road?: string
    house_number?: string
    postcode?: string
    city?: string
    town?: string
    village?: string
    state?: string
    country_code?: string
  }
}

function AddressAutocomplete({
  value,
  onPick,
}: {
  value: { street: string; zip_code: string; city: string; region: string }
  onPick: (addr: { street: string; zip_code: string; city: string; region: string }) => void
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)

  const hits = useQuery({
    queryKey: ['osm', q],
    enabled: q.length >= 3,
    queryFn: async () => {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=ch,de,at,fr,it&limit=6&q=${encodeURIComponent(q)}`,
      )
      return (await res.json()) as AddressHit[]
    },
    staleTime: 60_000,
  })

  return (
    <div className="grid grid-cols-3 gap-4">
      <div className="col-span-3 space-y-2">
        <Label className="flex items-center gap-1.5">
          <MapPin className="h-3 w-3" /> Address autocomplete
        </Label>
        <div className="relative">
          <Input
            placeholder="Start typing an address…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
          />
          {open && hits.data && hits.data.length > 0 && (
            <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border bg-popover shadow-md">
              {hits.data.map((h, i) => (
                <button
                  key={i}
                  type="button"
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    const a = h.address || {}
                    const street = [a.road, a.house_number].filter(Boolean).join(' ')
                    const city = a.city || a.town || a.village || ''
                    onPick({
                      street,
                      zip_code: a.postcode || '',
                      city,
                      region: a.state || '',
                    })
                    setQ(h.display_name)
                    setOpen(false)
                  }}
                >
                  {h.display_name}
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          via OpenStreetMap
        </p>
      </div>
      <div className="col-span-2 space-y-2">
        <Label>Street</Label>
        <Input value={value.street} onChange={(e) => onPick({ ...value, street: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>ZIP</Label>
        <Input value={value.zip_code} onChange={(e) => onPick({ ...value, zip_code: e.target.value })} />
      </div>
      <div className="col-span-2 space-y-2">
        <Label>City</Label>
        <Input required value={value.city} onChange={(e) => onPick({ ...value, city: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>Region</Label>
        <Input value={value.region} onChange={(e) => onPick({ ...value, region: e.target.value })} />
      </div>
    </div>
  )
}

function ContactForm({ onDone }: { onDone: () => void }) {
  const mutate = useCreateContact()
  const [form, setForm] = useState({
    kind: 'buyer',
    language: 'de',
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    notes: '',
  })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        mutate.mutate(form, { onSuccess: () => onDone() })
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Kind</Label>
          <Select value={form.kind} onValueChange={(v) => setForm((s) => ({ ...s, kind: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="buyer">Buyer</SelectItem>
              <SelectItem value="seller">Seller / Owner</SelectItem>
              <SelectItem value="tenant">Tenant</SelectItem>
              <SelectItem value="landlord">Landlord</SelectItem>
              <SelectItem value="prospect">Prospect</SelectItem>
              <SelectItem value="supplier">Supplier</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Language</Label>
          <Select value={form.language} onValueChange={(v) => setForm((s) => ({ ...s, language: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="de">Deutsch</SelectItem>
              <SelectItem value="fr">Français</SelectItem>
              <SelectItem value="it">Italiano</SelectItem>
              <SelectItem value="en">English</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>First name</Label>
          <Input value={form.first_name} onChange={(e) => setForm((s) => ({ ...s, first_name: e.target.value }))} placeholder="Sophia" />
        </div>
        <div className="space-y-2">
          <Label>Last name</Label>
          <Input value={form.last_name} onChange={(e) => setForm((s) => ({ ...s, last_name: e.target.value }))} placeholder="Brunner" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Email</Label>
          <Input type="email" value={form.email} onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))} placeholder="sophia@example.ch" />
        </div>
        <div className="space-y-2">
          <Label>Phone</Label>
          <Input value={form.phone} onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))} placeholder="+41 79 …" />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Notes</Label>
        <Textarea
          rows={3}
          value={form.notes}
          onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
          placeholder="How did they hear about us? What are they looking for?"
        />
      </div>
      <FormActions onCancel={onDone} loading={mutate.isPending} />
    </form>
  )
}

function LeadForm({ onDone }: { onDone: () => void }) {
  const mutate = useCreateLead()
  const [form, setForm] = useState({
    title: '',
    contact_id: 0,
    property_id: null as number | null,
    stage: 'new',
    source: 'website',
    estimated_value: '',
    expected_close_date: '',
    notes: '',
  })

  const contacts = useQuery({
    queryKey: ['palette', 'contacts'],
    queryFn: async () => {
      const res = await api.get<{ items: ContactListItem[] }>('/contacts/', { params: { limit: 30 } })
      return res.data.items
    },
  })
  const properties = useQuery({
    queryKey: ['palette', 'properties'],
    queryFn: async () => {
      const res = await api.get<{ items: PropertyListItem[] }>('/properties/', { params: { limit: 30 } })
      return res.data.items
    },
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!form.contact_id) {
          toast.error('Pick a contact first.')
          return
        }
        const payload: any = {
          title: form.title || `Lead for contact #${form.contact_id}`,
          contact_id: form.contact_id,
          stage: form.stage,
          source: form.source,
          notes: form.notes,
        }
        if (form.property_id) payload.property_id = form.property_id
        if (form.estimated_value) payload.estimated_value = Number(form.estimated_value)
        if (form.expected_close_date) payload.expected_close_date = form.expected_close_date
        mutate.mutate(payload, { onSuccess: () => onDone() })
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label>Title</Label>
        <Input
          placeholder="e.g. Brunner family → AI-2026014"
          required
          value={form.title}
          onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Contact</Label>
          <Select
            value={form.contact_id ? String(form.contact_id) : ''}
            onValueChange={(v) => setForm((s) => ({ ...s, contact_id: Number(v) }))}
          >
            <SelectTrigger><SelectValue placeholder="Pick contact" /></SelectTrigger>
            <SelectContent>
              {contacts.data?.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>{c.display_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Property (optional)</Label>
          <Select
            value={form.property_id ? String(form.property_id) : ''}
            onValueChange={(v) => setForm((s) => ({ ...s, property_id: v ? Number(v) : null }))}
          >
            <SelectTrigger><SelectValue placeholder="Pick property" /></SelectTrigger>
            <SelectContent>
              {properties.data?.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>{p.reference} · {p.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Stage</Label>
          <Select value={form.stage} onValueChange={(v) => setForm((s) => ({ ...s, stage: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="qualified">Qualified</SelectItem>
              <SelectItem value="viewing">Viewing</SelectItem>
              <SelectItem value="offer">Offer</SelectItem>
              <SelectItem value="negotiation">Negotiation</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Source</Label>
          <Select value={form.source} onValueChange={(v) => setForm((s) => ({ ...s, source: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="website">Website</SelectItem>
              <SelectItem value="portal">Portal</SelectItem>
              <SelectItem value="referral">Referral</SelectItem>
              <SelectItem value="walk_in">Walk-in</SelectItem>
              <SelectItem value="call">Call</SelectItem>
              <SelectItem value="social">Social</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Estimated value (CHF)</Label>
          <Input type="number" placeholder="1250000" value={form.estimated_value} onChange={(e) => setForm((s) => ({ ...s, estimated_value: e.target.value }))} />
        </div>
        <div className="space-y-2">
          <Label>Expected close</Label>
          <Input type="date" value={form.expected_close_date} onChange={(e) => setForm((s) => ({ ...s, expected_close_date: e.target.value }))} />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Notes</Label>
        <Textarea rows={3} value={form.notes} onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))} />
      </div>
      <FormActions onCancel={onDone} loading={mutate.isPending} />
    </form>
  )
}

function ViewingForm({ onDone }: { onDone: () => void }) {
  const mutate = useCreateViewing()
  const [form, setForm] = useState({
    property_id: 0,
    contact_id: null as number | null,
    date: '',
    time: '14:00',
    duration_minutes: 45,
    is_group_viewing: false,
    internal_notes: '',
  })

  const contacts = useQuery({
    queryKey: ['palette', 'contacts'],
    queryFn: async () => {
      const res = await api.get<{ items: ContactListItem[] }>('/contacts/', { params: { limit: 30 } })
      return res.data.items
    },
  })
  const properties = useQuery({
    queryKey: ['palette', 'properties'],
    queryFn: async () => {
      const res = await api.get<{ items: PropertyListItem[] }>('/properties/', { params: { limit: 30 } })
      return res.data.items
    },
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!form.property_id) {
          toast.error('Pick a property.')
          return
        }
        if (!form.date) {
          toast.error('Date is required.')
          return
        }
        const scheduled_at = `${form.date}T${form.time || '14:00'}:00`
        const payload: any = {
          property_id: form.property_id,
          scheduled_at,
          duration_minutes: form.duration_minutes,
          is_group_viewing: form.is_group_viewing,
          internal_notes: form.internal_notes,
        }
        if (form.contact_id) payload.contact_id = form.contact_id
        mutate.mutate(payload, { onSuccess: () => onDone() })
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label>Property</Label>
        <Select
          value={form.property_id ? String(form.property_id) : ''}
          onValueChange={(v) => setForm((s) => ({ ...s, property_id: Number(v) }))}
        >
          <SelectTrigger><SelectValue placeholder="Pick property" /></SelectTrigger>
          <SelectContent>
            {properties.data?.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>{p.reference} · {p.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Attendee</Label>
        <Select
          value={form.contact_id ? String(form.contact_id) : ''}
          onValueChange={(v) => setForm((s) => ({ ...s, contact_id: v ? Number(v) : null }))}
        >
          <SelectTrigger><SelectValue placeholder="Pick contact" /></SelectTrigger>
          <SelectContent>
            {contacts.data?.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>{c.display_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Date</Label>
          <Input type="date" required value={form.date} onChange={(e) => setForm((s) => ({ ...s, date: e.target.value }))} />
        </div>
        <div className="space-y-2">
          <Label>Time</Label>
          <Input type="time" required value={form.time} onChange={(e) => setForm((s) => ({ ...s, time: e.target.value }))} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Duration (min)</Label>
          <Select value={String(form.duration_minutes)} onValueChange={(v) => setForm((s) => ({ ...s, duration_minutes: Number(v) }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="30">30 minutes</SelectItem>
              <SelectItem value="45">45 minutes</SelectItem>
              <SelectItem value="60">1 hour</SelectItem>
              <SelectItem value="90">1.5 hours</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Type</Label>
          <Select
            value={form.is_group_viewing ? 'group' : 'single'}
            onValueChange={(v) => setForm((s) => ({ ...s, is_group_viewing: v === 'group' }))}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="single">Private viewing</SelectItem>
              <SelectItem value="group">Group viewing</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Internal notes</Label>
        <Textarea
          rows={3}
          value={form.internal_notes}
          onChange={(e) => setForm((s) => ({ ...s, internal_notes: e.target.value }))}
          placeholder="Notes for the showing agent…"
        />
      </div>
      <FormActions onCancel={onDone} label="Schedule" loading={mutate.isPending} />
    </form>
  )
}

function TaskForm({ onDone }: { onDone: () => void }) {
  const mutate = useCreateTask()
  const [form, setForm] = useState({
    title: '',
    priority: 'normal',
    due_at: '',
    description: '',
  })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const payload: any = {
          title: form.title,
          priority: form.priority,
          description: form.description,
        }
        if (form.due_at) payload.due_at = form.due_at
        mutate.mutate(payload, { onSuccess: () => onDone() })
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label>Title</Label>
        <Input
          placeholder="What needs doing?"
          required
          value={form.title}
          onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Priority</Label>
          <Select value={form.priority} onValueChange={(v) => setForm((s) => ({ ...s, priority: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Due</Label>
          <Input type="datetime-local" value={form.due_at} onChange={(e) => setForm((s) => ({ ...s, due_at: e.target.value }))} />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Notes</Label>
        <Textarea rows={3} value={form.description} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} />
      </div>
      <FormActions onCancel={onDone} loading={mutate.isPending} />
    </form>
  )
}

function MessageForm({ onDone }: { onDone: () => void }) {
  const [body, setBody] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        toast.success('Message sent', { description: 'Logged to the contact timeline.' })
        onDone()
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Channel</Label>
          <Select defaultValue="email">
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="email">Email</SelectItem>
              <SelectItem value="sms">SMS</SelectItem>
              <SelectItem value="whatsapp">WhatsApp</SelectItem>
              <SelectItem value="letter">Letter</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Template</Label>
          <Select>
            <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="welcome">Welcome new prospect</SelectItem>
              <SelectItem value="viewing">Viewing confirmation</SelectItem>
              <SelectItem value="followup">Post-viewing follow-up</SelectItem>
              <SelectItem value="newlisting">New matching listing</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>To</Label>
        <Input placeholder="Search contact or type email…" required />
      </div>
      <div className="space-y-2">
        <Label>Subject</Label>
        <Input placeholder="Your viewing on Thursday…" />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Body</Label>
          <button
            type="button"
            onClick={() =>
              setBody(
                `Hello,\n\nThank you for your interest in our listing. I'd be happy to arrange a viewing — would Thursday at 14:00 or Friday at 10:30 work for you?\n\nWarm regards,\nSophie`,
              )
            }
            className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[var(--clay)] hover:text-[var(--clay-hover)]"
          >
            <Sparkles className="h-3 w-3" /> Smart-reply
          </button>
        </div>
        <Textarea
          rows={8}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a message, or generate a draft from a template / AI…"
        />
      </div>
      <FormActions onCancel={onDone} label="Send" />
    </form>
  )
}

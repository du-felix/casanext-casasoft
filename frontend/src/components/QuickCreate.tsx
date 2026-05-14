import { useState } from 'react'
import { create } from 'zustand'
import { toast } from 'sonner'
import { Building2, Users, Target, CalendarDays, ListTodo, Send, Sparkles, X } from 'lucide-react'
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

function FormActions({ onCancel, label = 'Create' }: { onCancel: () => void; label?: string }) {
  return (
    <div className="flex justify-end gap-2 border-t pt-5">
      <Button variant="ghost" type="button" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" className="bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]">
        {label}
      </Button>
    </div>
  )
}

function PropertyForm({ onDone }: { onDone: () => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        toast.success('Property draft created', {
          description: 'You can now fill in details and publish.',
        })
        onDone()
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="ptitle">Title</Label>
        <Input id="ptitle" placeholder="e.g. Sunny 4.5-room apartment with balcony" required />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Type</Label>
          <Select defaultValue="apartment">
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
          <Select defaultValue="sale">
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="sale">For sale</SelectItem>
              <SelectItem value="rent">For rent</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 space-y-2">
          <Label>Street</Label>
          <Input placeholder="Bahnhofstrasse 21" />
        </div>
        <div className="space-y-2">
          <Label>ZIP</Label>
          <Input placeholder="8001" />
        </div>
        <div className="col-span-2 space-y-2">
          <Label>City</Label>
          <Input placeholder="Zürich" required />
        </div>
        <div className="space-y-2">
          <Label>Region</Label>
          <Input placeholder="Zürich" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Rooms</Label>
          <Input type="number" step="0.5" placeholder="4.5" />
        </div>
        <div className="space-y-2">
          <Label>Surface (m²)</Label>
          <Input type="number" placeholder="120" />
        </div>
        <div className="space-y-2">
          <Label>Price (CHF)</Label>
          <Input type="number" placeholder="1,250,000" />
        </div>
      </div>
      <div className="rounded-md border bg-[oklch(0.55_0.13_40/0.05)] p-3">
        <div className="flex items-center gap-2 text-sm">
          <Sparkles className="h-4 w-4 text-[var(--clay)]" />
          <span className="font-medium">AI shortcut</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Drop a PDF brochure here and AI will auto-populate fields. Coming soon.
        </p>
      </div>
      <FormActions onCancel={onDone} label="Create draft" />
    </form>
  )
}

function ContactForm({ onDone }: { onDone: () => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        toast.success('Contact created')
        onDone()
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Kind</Label>
          <Select defaultValue="buyer">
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
          <Select defaultValue="de">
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
          <Input placeholder="Sophia" />
        </div>
        <div className="space-y-2">
          <Label>Last name</Label>
          <Input placeholder="Brunner" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Email</Label>
          <Input type="email" placeholder="sophia@example.ch" />
        </div>
        <div className="space-y-2">
          <Label>Phone</Label>
          <Input placeholder="+41 79 …" />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Notes</Label>
        <Textarea rows={3} placeholder="How did they hear about us? What are they looking for?" />
      </div>
      <FormActions onCancel={onDone} />
    </form>
  )
}

function LeadForm({ onDone }: { onDone: () => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        toast.success('Lead added to pipeline')
        onDone()
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label>Title</Label>
        <Input placeholder="e.g. Brunner family → AI-2026014" required />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Stage</Label>
          <Select defaultValue="new">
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
          <Select defaultValue="website">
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
          <Input type="number" placeholder="1,250,000" />
        </div>
        <div className="space-y-2">
          <Label>Expected close</Label>
          <Input type="date" />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Notes</Label>
        <Textarea rows={3} />
      </div>
      <FormActions onCancel={onDone} />
    </form>
  )
}

function ViewingForm({ onDone }: { onDone: () => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        toast.success('Viewing scheduled', { description: 'Calendar invite sent to all attendees.' })
        onDone()
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label>Property</Label>
        <Input placeholder="Search property by reference or title…" required />
      </div>
      <div className="space-y-2">
        <Label>Attendees</Label>
        <Input placeholder="Search contacts…" />
        <div className="flex flex-wrap gap-1">
          <Badge variant="outline" className="gap-1">
            Familie Brunner
            <X className="h-3 w-3 cursor-pointer" />
          </Badge>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Date</Label>
          <Input type="date" required />
        </div>
        <div className="space-y-2">
          <Label>Time</Label>
          <Input type="time" required />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Duration (min)</Label>
          <Select defaultValue="45">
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
          <Select defaultValue="single">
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
        <Textarea rows={3} placeholder="Notes for the showing agent…" />
      </div>
      <FormActions onCancel={onDone} label="Schedule" />
    </form>
  )
}

function TaskForm({ onDone }: { onDone: () => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        toast.success('Task created')
        onDone()
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label>Title</Label>
        <Input placeholder="What needs doing?" required />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Priority</Label>
          <Select defaultValue="normal">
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
          <Input type="datetime-local" />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Assigned to</Label>
        <Select defaultValue="me">
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="me">Myself</SelectItem>
            <SelectItem value="sophie">Sophie Müller</SelectItem>
            <SelectItem value="liam">Liam Bernasconi</SelectItem>
            <SelectItem value="noemi">Noémi Schmid</SelectItem>
            <SelectItem value="luca">Luca Rossi</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Notes</Label>
        <Textarea rows={3} />
      </div>
      <FormActions onCancel={onDone} />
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

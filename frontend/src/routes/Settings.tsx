import { useEffect, useState } from 'react'
import { useNavigate, useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  User,
  Building,
  Users,
  Palette,
  Mail,
  Plug,
  CreditCard,
  Shield,
  Globe,
  Tag,
  Save,
  Plus,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/lib/auth'
import { initials } from '@/lib/utils'
import { useUpdateProfile, useUpdateAgency } from '@/lib/mutations'
import { api } from '@/lib/api'
import type { Agency, User as UserT } from '@/lib/types'

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'agency', label: 'Agency', icon: Building },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'branding', label: 'Branding', icon: Palette },
  { id: 'email', label: 'Email & Calendar', icon: Mail },
  { id: 'templates', label: 'Templates', icon: Tag },
  { id: 'languages', label: 'Languages', icon: Globe },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'security', label: 'Security', icon: Shield },
]

export function Settings() {
  const params = useParams({ strict: false }) as { tab?: string }
  const navigate = useNavigate()
  const tab = params.tab ?? 'profile'

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage your account, agency, and integrations" />

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-0.5">
          {TABS.map((t) => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                onClick={() => navigate({ to: '/settings/$tab', params: { tab: t.id } })}
                className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                  active
                    ? 'bg-accent font-medium text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            )
          })}
        </aside>
        <div>
          {tab === 'profile' && <ProfileTab />}
          {tab === 'agency' && <AgencyTab />}
          {tab === 'team' && <TeamTab />}
          {tab === 'branding' && <BrandingTab />}
          {tab === 'email' && <EmailTab />}
          {tab === 'templates' && <TemplatesTab />}
          {tab === 'languages' && <LanguagesTab />}
          {tab === 'integrations' && <IntegrationsTab />}
          {tab === 'billing' && <BillingTab />}
          {tab === 'security' && <SecurityTab />}
        </div>
      </div>
    </div>
  )
}

function ProfileTab() {
  const { user, refresh } = useAuth()
  const update = useUpdateProfile()
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    job_title: '',
    locale: 'de',
  })
  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        phone: user.phone,
        job_title: user.job_title,
        locale: user.locale || 'de',
      })
    }
  }, [user])

  function set<K extends keyof typeof form>(k: K, v: any) {
    setForm((s) => ({ ...s, [k]: v }))
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your profile</CardTitle>
        <CardDescription>How you appear to your team and clients</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-4">
          <Avatar className="h-20 w-20">
            <AvatarImage src={user?.avatar_url} />
            <AvatarFallback className="text-lg">{initials(user?.display_name)}</AvatarFallback>
          </Avatar>
          <div className="space-y-1">
            <Button variant="outline" size="sm" onClick={() => toast('Upload UI coming — drag a photo here')}>Upload photo</Button>
            <p className="text-xs text-muted-foreground">JPG or PNG, max 2MB</p>
          </div>
        </div>
        <Separator />
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="first">First name</Label>
            <Input id="first" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="last">Last name</Label>
            <Input id="last" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="title">Job title</Label>
            <Input id="title" value={form.job_title} onChange={(e) => set('job_title', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="locale">Language</Label>
            <Select value={form.locale} onValueChange={(v) => set('locale', v)}>
              <SelectTrigger id="locale"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="de">Deutsch</SelectItem>
                <SelectItem value="fr">Français</SelectItem>
                <SelectItem value="it">Italiano</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            disabled={update.isPending}
            onClick={() => update.mutate(form, { onSuccess: () => refresh() })}
          >
            <Save className="mr-2 h-4 w-4" /> {update.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function AgencyTab() {
  const agencyQ = useQuery({
    queryKey: ['agency'],
    queryFn: async () => (await api.get<Agency>('/agencies/me')).data,
  })
  const update = useUpdateAgency()
  const [form, setForm] = useState<Partial<Agency>>({})
  useEffect(() => {
    if (agencyQ.data) setForm(agencyQ.data)
  }, [agencyQ.data])

  function set<K extends keyof Agency>(k: K, v: any) {
    setForm((s) => ({ ...s, [k]: v }))
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Agency details</CardTitle>
        <CardDescription>Information used on contracts, exposés, and invoices</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Display name</Label>
          <Input value={form.name ?? ''} onChange={(e) => set('name', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Legal name</Label>
          <Input value={form.legal_name ?? ''} onChange={(e) => set('legal_name', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Email</Label>
          <Input value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Phone</Label>
          <Input value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)} />
        </div>
        <div className="col-span-2 space-y-2">
          <Label>Website</Label>
          <Input value={form.website ?? ''} onChange={(e) => set('website', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>VAT</Label>
          <Input value={form.vat_number ?? ''} onChange={(e) => set('vat_number', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>SVIT / USPI reg.</Label>
          <Input value={form.sia_number ?? ''} onChange={(e) => set('sia_number', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Default currency</Label>
          <Select value={form.default_currency ?? 'CHF'} onValueChange={(v) => set('default_currency', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="CHF">CHF</SelectItem>
              <SelectItem value="EUR">EUR</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Default locale</Label>
          <Select value={form.default_locale ?? 'de-CH'} onValueChange={(v) => set('default_locale', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="de-CH">Deutsch (CH)</SelectItem>
              <SelectItem value="fr-CH">Français (CH)</SelectItem>
              <SelectItem value="it-CH">Italiano (CH)</SelectItem>
              <SelectItem value="en">English</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2 flex justify-end">
          <Button disabled={update.isPending} onClick={() => update.mutate(form)}>
            <Save className="mr-2 h-4 w-4" /> {update.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function TeamTab() {
  const members = [
    { name: 'Admin Casanext', email: 'admin@casanext.dev', role: 'Admin', status: 'active' },
    { name: 'Sophie Müller', email: 'agent@casanext.dev', role: 'Broker', status: 'active' },
    { name: 'Liam Bernasconi', email: 'liam@casanext.dev', role: 'Agent', status: 'active' },
    { name: 'Noémi Schmid', email: 'noemi@casanext.dev', role: 'Agent', status: 'active' },
    { name: 'Luca Rossi', email: 'luca@casanext.dev', role: 'Agent', status: 'active' },
    { name: 'Anna Weber', email: 'anna@casanext.dev', role: 'Assistant', status: 'invited' },
  ]
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Team members</CardTitle>
          <CardDescription>{members.length} users in this agency</CardDescription>
        </div>
        <Button><Plus className="mr-2 h-4 w-4" /> Invite user</Button>
      </CardHeader>
      <CardContent className="divide-y p-0">
        {members.map((m) => (
          <div key={m.email} className="flex items-center gap-3 p-4">
            <Avatar><AvatarFallback>{initials(m.name)}</AvatarFallback></Avatar>
            <div className="flex-1">
              <div className="font-medium">{m.name}</div>
              <div className="text-xs text-muted-foreground">{m.email}</div>
            </div>
            <Badge variant="outline">{m.role}</Badge>
            <Badge variant={m.status === 'active' ? 'default' : 'secondary'}>{m.status}</Badge>
            <Button variant="ghost" size="sm">Edit</Button>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function BrandingTab() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Branding</CardTitle>
        <CardDescription>Customize colors, logos, and exposé templates</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label>Logo (light)</Label>
            <div className="flex h-32 items-center justify-center rounded-md border border-dashed bg-muted text-muted-foreground">
              Drag &amp; drop or click
            </div>
          </div>
          <div className="space-y-2">
            <Label>Logo (dark)</Label>
            <div className="flex h-32 items-center justify-center rounded-md border border-dashed bg-zinc-900 text-zinc-400">
              Drag &amp; drop or click
            </div>
          </div>
        </div>
        <Separator />
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Brand color</Label>
            <div className="flex gap-2">
              <Input defaultValue="#0F172A" />
              <div className="h-9 w-9 rounded-md border" style={{ background: '#0F172A' }} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Accent color</Label>
            <div className="flex gap-2">
              <Input defaultValue="#3B82F6" />
              <div className="h-9 w-9 rounded-md border" style={{ background: '#3B82F6' }} />
            </div>
          </div>
        </div>
        <Separator />
        <div className="space-y-2">
          <Label>Exposé template</Label>
          <div className="grid grid-cols-3 gap-3">
            {['Classic', 'Modern', 'Editorial'].map((t, i) => (
              <div key={t} className={`cursor-pointer rounded-md border p-2 text-center text-sm ${i === 1 ? 'ring-2 ring-primary' : ''}`}>
                <div className="aspect-[3/4] rounded bg-muted" />
                <div className="mt-2 font-medium">{t}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={() => toast.success('Settings saved')}>
            <Save className="mr-2 h-4 w-4" /> Save changes
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function EmailTab() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Email &amp; Calendar</CardTitle>
        <CardDescription>Connect your inbox and calendar to sync messages and appointments</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ConnectionRow name="Microsoft 365" desc="Connected as sophie@alpine-immo.ch" connected />
        <ConnectionRow name="Gmail / Google Workspace" desc="Not connected" connected={false} />
        <ConnectionRow name="Generic IMAP / SMTP" desc="Configure custom mail server" connected={false} />
        <Separator />
        <div className="space-y-3">
          <Label>Email signature</Label>
          <Textarea rows={6} defaultValue={`Sophie Müller\nSenior Broker · Alpine Immobilien AG\n+41 44 200 30 41\nsophie@alpine-immo.ch`} />
        </div>
      </CardContent>
    </Card>
  )
}

function TemplatesTab() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Templates</CardTitle>
        <CardDescription>Email, SMS, letter, and exposé templates per language</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Manage templates in <a href="/communications" className="text-primary hover:underline">Communications → Templates</a>.
        </p>
      </CardContent>
    </Card>
  )
}

function LanguagesTab() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Languages</CardTitle>
        <CardDescription>Languages enabled for content (titles, descriptions, templates)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {[
          { code: 'de', name: 'Deutsch', primary: true },
          { code: 'fr', name: 'Français', primary: false },
          { code: 'it', name: 'Italiano', primary: false },
          { code: 'en', name: 'English', primary: false },
        ].map((l) => (
          <div key={l.code} className="flex items-center justify-between rounded-md border p-3">
            <div>
              <div className="font-medium">
                {l.name} {l.primary && <Badge className="ml-2" variant="default">Primary</Badge>}
              </div>
              <div className="text-xs text-muted-foreground">{l.code.toUpperCase()}</div>
            </div>
            <Switch defaultChecked />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function IntegrationsTab() {
  const integrations = [
    { name: 'IAZI', desc: 'Property valuation & Digital Twin', connected: true, category: 'Valuation' },
    { name: 'ImmoScout24', desc: 'Listing portal', connected: true, category: 'Portals' },
    { name: 'Homegate', desc: 'Listing portal', connected: true, category: 'Portals' },
    { name: 'Newhome', desc: 'Listing portal', connected: true, category: 'Portals' },
    { name: 'Skribble', desc: 'Swiss e-signature', connected: false, category: 'E-signature' },
    { name: 'Swisscom Sign', desc: 'Qualified e-signature', connected: false, category: 'E-signature' },
    { name: 'Bexio', desc: 'Accounting', connected: false, category: 'Accounting' },
    { name: 'Abacus', desc: 'ERP / Accounting', connected: false, category: 'Accounting' },
    { name: 'Google Calendar', desc: 'Two-way sync', connected: true, category: 'Calendar' },
    { name: 'aspsms', desc: 'SMS gateway', connected: true, category: 'Messaging' },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>Integrations</CardTitle>
        <CardDescription>Connect external services and data sources</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {integrations.map((i) => (
          <ConnectionRow key={i.name} name={i.name} desc={i.desc} connected={i.connected} category={i.category} compact />
        ))}
      </CardContent>
    </Card>
  )
}

function BillingTab() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Billing &amp; subscription</CardTitle>
        <CardDescription>Plan, usage, and invoices</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-md border bg-primary/5 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs uppercase text-muted-foreground">Current plan</div>
              <div className="text-2xl font-semibold">Professional</div>
              <div className="text-xs text-muted-foreground">Up to 100 listings · 10 users</div>
            </div>
            <Button variant="outline">Change plan</Button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { l: 'Listings', v: '60 / 100' },
            { l: 'Users', v: '6 / 10' },
            { l: 'Storage', v: '4.2 / 50 GB' },
          ].map((s) => (
            <div key={s.l} className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">{s.l}</div>
              <div className="text-lg font-semibold tabular-nums">{s.v}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function SecurityTab() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Security</CardTitle>
        <CardDescription>Password, two-factor authentication, sessions</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-md border p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Two-factor authentication</div>
              <div className="text-xs text-muted-foreground">Use an authenticator app for extra security</div>
            </div>
            <Button variant="outline">Enable 2FA</Button>
          </div>
        </div>
        <div className="rounded-md border p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Active sessions</div>
              <div className="text-xs text-muted-foreground">3 devices</div>
            </div>
            <Button variant="outline">Sign out everywhere</Button>
          </div>
        </div>
        <div className="rounded-md border p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Change password</div>
              <div className="text-xs text-muted-foreground">Last changed 3 months ago</div>
            </div>
            <Button variant="outline">Change password</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ConnectionRow({
  name,
  desc,
  connected,
  category,
  compact = false,
}: {
  name: string
  desc: string
  connected: boolean
  category?: string
  compact?: boolean
}) {
  return (
    <div className={`flex items-center gap-3 rounded-md border p-${compact ? 3 : 4}`}>
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
        {name[0]}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2 font-medium">{name}
          {category && <Badge variant="outline" className="text-[10px]">{category}</Badge>}
        </div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
      <Button variant={connected ? 'outline' : 'default'} size="sm">
        {connected ? 'Manage' : 'Connect'}
      </Button>
    </div>
  )
}

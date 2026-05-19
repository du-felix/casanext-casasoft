import { useEffect, useState } from 'react'
import { useNavigate, useParams } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  User,
  Building,
  Users,
  Palette,
  Mail,
  Plug,
  Sparkles,
  CreditCard,
  Shield,
  Globe,
  Tag,
  Save,
  Plus,
  ExternalLink,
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
import { useUpdateProfile, useUpdateAgency, useUpdateWebsiteConfig } from '@/lib/mutations'
import { useIntegrations } from '@/lib/integrations'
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
  { id: 'ai', label: 'AI', icon: Sparkles },
  { id: 'website', label: 'Public website', icon: Globe },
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
          {tab === 'ai' && <AITab />}
          {tab === 'website' && <WebsiteTab />}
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
  const agencyQ = useQuery({
    queryKey: ['agency'],
    queryFn: async () => (await api.get<Agency>('/agencies/me')).data,
  })
  const update = useUpdateAgency()
  const [form, setForm] = useState<{ logo_url: string; brand_color: string; accent_color: string }>({
    logo_url: '',
    brand_color: '#0F172A',
    accent_color: '#3B82F6',
  })
  useEffect(() => {
    if (agencyQ.data) {
      setForm({
        logo_url: agencyQ.data.logo_url || '',
        brand_color: agencyQ.data.brand_color || '#0F172A',
        accent_color: agencyQ.data.accent_color || '#3B82F6',
      })
    }
  }, [agencyQ.data])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Branding</CardTitle>
        <CardDescription>Logo URL and accent colors used in the app shell + exposé templates</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Logo URL</Label>
          <Input
            value={form.logo_url}
            onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
            placeholder="https://your-cdn.ch/logo.png"
          />
          {form.logo_url && (
            <img src={form.logo_url} alt="logo preview" className="h-12" onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />
          )}
        </div>
        <Separator />
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Brand color</Label>
            <div className="flex gap-2">
              <Input value={form.brand_color} onChange={(e) => setForm({ ...form, brand_color: e.target.value })} />
              <div className="h-9 w-9 rounded-md border" style={{ background: form.brand_color }} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Accent color</Label>
            <div className="flex gap-2">
              <Input value={form.accent_color} onChange={(e) => setForm({ ...form, accent_color: e.target.value })} />
              <div className="h-9 w-9 rounded-md border" style={{ background: form.accent_color }} />
            </div>
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            disabled={update.isPending}
            onClick={() => update.mutate(form)}
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
          >
            <Save className="mr-2 h-4 w-4" />
            {update.isPending ? 'Saving…' : 'Save branding'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function EmailTab() {
  const { data: integrations = [] } = useIntegrations()
  const email = integrations.filter((i) => i.kind === 'email')
  return (
    <Card>
      <CardHeader>
        <CardTitle>Email &amp; Calendar</CardTitle>
        <CardDescription>Connect your inbox to sync messages and reply from Casanext</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {email.length === 0 && (
          <p className="text-sm text-muted-foreground">Loading providers…</p>
        )}
        {email.map((i) => (
          <a
            key={i.slug}
            href={`/integrations?slug=${i.slug}`}
            className="flex items-center justify-between rounded-md border p-3 transition-colors hover:border-[var(--clay)]"
          >
            <div>
              <div className="text-sm font-medium">{i.name}</div>
              <div className="text-xs text-muted-foreground">{i.description}</div>
              {i.status === 'error' && i.last_error && (
                <div className="mt-1 text-xs text-red-600">{i.last_error}</div>
              )}
            </div>
            <Badge
              className={
                i.status === 'configured'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                  : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
              }
            >
              {i.status === 'configured' ? 'Connected' : 'Not configured'}
            </Badge>
          </a>
        ))}
        <Separator />
        <div className="space-y-3">
          <Label>Email signature</Label>
          <Textarea
            rows={6}
            placeholder="Your name&#10;Job title · Agency&#10;Phone&#10;Email"
            defaultValue=""
          />
          <p className="text-xs text-muted-foreground">
            Saved to the agency profile. Appended to messages sent through Casanext (once an email provider is connected).
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

interface TemplateRow {
  id: number
  name: string
  kind: string
  subject: string
  body: string
  language: string
  is_active: boolean
  updated_at: string
}

function TemplatesTab() {
  const qc = useQueryClient()
  const listQ = useQuery({
    queryKey: ['communications', 'templates'],
    queryFn: async () => (await api.get<TemplateRow[]>('/communications/templates')).data,
  })
  const create = useMutation({
    mutationFn: async (payload: Partial<TemplateRow>) =>
      (await api.post<TemplateRow>('/communications/templates', payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['communications', 'templates'] })
      toast.success('Template created')
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Could not create template'),
  })
  const update = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Partial<TemplateRow> }) =>
      (await api.patch<TemplateRow>(`/communications/templates/${id}`, payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['communications', 'templates'] })
      toast.success('Template saved')
    },
  })
  const remove = useMutation({
    mutationFn: async (id: number) => (await api.delete(`/communications/templates/${id}`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['communications', 'templates'] })
      toast.success('Deleted')
    },
  })

  const [editing, setEditing] = useState<number | null>(null)
  const [draft, setDraft] = useState<Partial<TemplateRow>>({})

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between">
        <div>
          <CardTitle>Templates</CardTitle>
          <CardDescription>Email + SMS + letter templates. Real CRUD against /communications/templates.</CardDescription>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing(0)
            setDraft({ name: 'New template', kind: 'email', language: 'de', body: '', subject: '', is_active: true })
          }}
        >
          <Plus className="mr-2 h-4 w-4" /> New
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {listQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {editing === 0 && (
          <TemplateEditor
            value={draft}
            onChange={setDraft}
            onSave={() => {
              create.mutate(draft, { onSuccess: () => setEditing(null) })
            }}
            onCancel={() => setEditing(null)}
            saving={create.isPending}
          />
        )}
        {(listQ.data || []).map((t) => (
          <div key={t.id} className="rounded-md border p-3">
            {editing === t.id ? (
              <TemplateEditor
                value={draft}
                onChange={setDraft}
                onSave={() => update.mutate({ id: t.id, payload: draft }, { onSuccess: () => setEditing(null) })}
                onCancel={() => setEditing(null)}
                saving={update.isPending}
              />
            ) : (
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 font-medium">
                    {t.name}
                    <Badge variant="outline" className="text-[10px] uppercase">{t.kind}</Badge>
                    <Badge variant="outline" className="text-[10px] uppercase">{t.language}</Badge>
                  </div>
                  <div className="mt-1 line-clamp-1 text-xs text-muted-foreground">{t.subject || t.body.slice(0, 100)}</div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(t.id)
                    setDraft(t)
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-600"
                  onClick={() => {
                    if (confirm(`Delete template "${t.name}"?`)) remove.mutate(t.id)
                  }}
                >
                  Delete
                </Button>
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function TemplateEditor({
  value,
  onChange,
  onSave,
  onCancel,
  saving,
}: {
  value: Partial<TemplateRow>
  onChange: (v: Partial<TemplateRow>) => void
  onSave: () => void
  onCancel: () => void
  saving: boolean
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        <Input
          placeholder="Name"
          value={value.name || ''}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
        <Select value={value.kind || 'email'} onValueChange={(v) => onChange({ ...value, kind: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="sms">SMS</SelectItem>
            <SelectItem value="letter">Letter</SelectItem>
            <SelectItem value="expose">Exposé</SelectItem>
          </SelectContent>
        </Select>
        <Select value={value.language || 'de'} onValueChange={(v) => onChange({ ...value, language: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="de">DE</SelectItem>
            <SelectItem value="fr">FR</SelectItem>
            <SelectItem value="it">IT</SelectItem>
            <SelectItem value="en">EN</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Input
        placeholder="Subject (email only)"
        value={value.subject || ''}
        onChange={(e) => onChange({ ...value, subject: e.target.value })}
      />
      <Textarea
        rows={5}
        placeholder="Body — supports {{contact_first_name}}, {{property_title}}, …"
        value={value.body || ''}
        onChange={(e) => onChange({ ...value, body: e.target.value })}
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={onSave} disabled={saving} className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]">
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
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
  const { data: integrations = [], isLoading } = useIntegrations()
  const configured = integrations.filter((i) => i.status === 'configured')
  const errored = integrations.filter((i) => i.status === 'error')
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Integrations</CardTitle>
          <CardDescription>External services and data sources</CardDescription>
        </div>
        <Button asChild variant="outline" size="sm">
          <a href="/integrations">Open Integrations →</a>
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {!isLoading && configured.length === 0 && (
          <div className="rounded-md border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
            No integrations connected yet. Connect a provider on the{' '}
            <a href="/integrations" className="text-[var(--clay)] hover:underline">Integrations</a> page.
          </div>
        )}
        {configured.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Connected ({configured.length})
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {configured.map((i) => (
                <a
                  key={i.slug}
                  href={`/integrations?slug=${i.slug}`}
                  className="flex items-center justify-between rounded-md border p-3 text-sm hover:border-[var(--clay)]"
                >
                  <div>
                    <div className="font-medium">{i.name}</div>
                    <div className="text-xs text-muted-foreground">{i.description}</div>
                  </div>
                  <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                    Connected
                  </Badge>
                </a>
              ))}
            </div>
          </div>
        )}
        {errored.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium uppercase tracking-wide text-red-600">
              Needs attention ({errored.length})
            </div>
            <div className="space-y-2">
              {errored.map((i) => (
                <a
                  key={i.slug}
                  href={`/integrations?slug=${i.slug}`}
                  className="block rounded-md border border-red-200 bg-red-50 p-3 text-sm dark:border-red-900 dark:bg-red-950/30"
                >
                  <div className="font-medium">{i.name}</div>
                  <div className="text-xs text-red-700 dark:text-red-300">{i.last_error}</div>
                </a>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

interface ProviderOption {
  slug: string
  name: string
  configured: boolean
  adapter_ready: boolean
}
interface ProvidersOut {
  active_slug: string
  active_source: 'agency-preference' | 'agency-auto' | 'platform' | 'none'
  options: ProviderOption[]
}

function AITab() {
  const qc = useQueryClient()
  const providersQ = useQuery({
    queryKey: ['ai', 'providers'],
    queryFn: async () => (await api.get<ProvidersOut>('/ai/providers')).data,
  })
  const agencyQ = useQuery({
    queryKey: ['agency'],
    queryFn: async () => (await api.get<Agency & { ai_provider_slug?: string }>('/agencies/me')).data,
  })
  const update = useUpdateAgency()
  const [pref, setPref] = useState<string>('')

  useEffect(() => {
    if (agencyQ.data) setPref(agencyQ.data.ai_provider_slug || '')
  }, [agencyQ.data])

  const save = () =>
    update.mutate(
      { ai_provider_slug: pref } as any,
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ['ai', 'providers'] })
          qc.invalidateQueries({ queryKey: ['ai', 'usage-stats'] })
        },
      },
    )

  const data = providersQ.data

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[var(--clay)]" /> AI provider
        </CardTitle>
        <CardDescription>
          Pick which LLM the AI Atelier uses. Switch any time. Credentials live on the Integrations page.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {providersQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {data && (
          <>
            <div className="rounded-md border bg-muted/30 p-3 text-sm">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Currently active
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="font-semibold">
                  {data.active_slug
                    ? data.options.find((o) => o.slug === data.active_slug)?.name || data.active_slug
                    : 'None'}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {data.active_source === 'platform' && 'platform default'}
                  {data.active_source === 'agency-preference' && 'agency preference'}
                  {data.active_source === 'agency-auto' && 'auto-picked'}
                  {data.active_source === 'none' && 'unconfigured'}
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Preferred provider</Label>
              <div className="space-y-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3 hover:border-[var(--clay)]">
                  <input
                    type="radio"
                    name="ai-provider"
                    value=""
                    checked={pref === ''}
                    onChange={() => setPref('')}
                    className="mt-1"
                  />
                  <div>
                    <div className="text-sm font-medium">Auto</div>
                    <div className="text-xs text-muted-foreground">
                      Use the first AI provider you've configured. Falls back to platform default if none.
                    </div>
                  </div>
                </label>
                {data.options.map((opt) => {
                  const disabled = !opt.adapter_ready
                  return (
                    <label
                      key={opt.slug}
                      className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${
                        disabled
                          ? 'opacity-60'
                          : 'hover:border-[var(--clay)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="ai-provider"
                        value={opt.slug}
                        checked={pref === opt.slug}
                        onChange={() => !disabled && setPref(opt.slug)}
                        disabled={disabled}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 text-sm font-medium">
                          {opt.name}
                          {opt.configured && (
                            <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                              Connected
                            </Badge>
                          )}
                          {!opt.adapter_ready && (
                            <Badge variant="outline" className="text-[10px]">Adapter not implemented</Badge>
                          )}
                          {opt.adapter_ready && !opt.configured && (
                            <Badge variant="outline" className="text-[10px]">Add API key</Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {opt.slug === 'infomaniak' && 'Swiss-hosted Mistral / Llama via OpenAI-compat API.'}
                          {opt.slug === 'anthropic' && 'Claude (Opus / Sonnet / Haiku) — Anthropic API.'}
                          {opt.slug === 'openai' && 'GPT-4 / GPT-4o / Whisper.'}
                        </div>
                        {!opt.configured && opt.adapter_ready && (
                          <a
                            href={`/integrations?slug=${opt.slug}`}
                            className="mt-1 inline-block text-xs text-[var(--clay)] hover:underline"
                          >
                            Configure {opt.name} →
                          </a>
                        )}
                      </div>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                onClick={save}
                disabled={update.isPending || pref === (agencyQ.data?.ai_provider_slug || '')}
                className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              >
                <Save className="mr-2 h-4 w-4" />
                {update.isPending ? 'Saving…' : 'Save preference'}
              </Button>
            </div>
          </>
        )}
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

interface WebsiteConfigData {
  is_public: boolean
  custom_domain: string
  tagline: string
  faq_json: Array<{ question: string; answer: string }>
  agency_slug: string
  public_url: string
}

function WebsiteTab() {
  const qc = useQueryClient()
  const configQ = useQuery({
    queryKey: ['website', 'config'],
    queryFn: async () => (await api.get<WebsiteConfigData>('/website/config')).data,
  })
  const update = useUpdateWebsiteConfig()

  const data = configQ.data
  const [form, setForm] = useState<Partial<WebsiteConfigData>>({})

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  function set<K extends keyof WebsiteConfigData>(k: K, v: any) {
    setForm((s) => ({ ...s, [k]: v }))
  }

  if (configQ.isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-sm text-muted-foreground">Loading…</p>
        </CardContent>
      </Card>
    )
  }

  const publicUrl = data?.public_url || ''

  return (
    <div className="space-y-4">
      {/* Toggle */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-[var(--clay)]" /> Public website
          </CardTitle>
          <CardDescription>
            Enable a crawlable, LLM-friendly public site for your agency at{' '}
            <code className="rounded bg-muted px-1 text-xs">/a/{data?.agency_slug ?? '…'}/</code>.
            Uses server-rendered Django pages — fully indexable by Google, ChatGPT, and Perplexity.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Enable toggle */}
          <div className="flex items-center justify-between rounded-md border p-4">
            <div>
              <div className="font-medium">Site enabled</div>
              <div className="text-xs text-muted-foreground">
                When off, all /a/&lt;slug&gt;/ routes return 404.
              </div>
            </div>
            <Switch
              checked={!!form.is_public}
              onCheckedChange={(v) => {
                set('is_public', v)
                update.mutate({ is_public: v })
              }}
            />
          </div>

          {/* Public URL + preview */}
          {form.is_public && publicUrl && (
            <div className="rounded-md border bg-[var(--clay-soft)] p-4">
              <div className="text-xs font-medium text-muted-foreground">Public URL</div>
              <div className="mt-1 flex items-center gap-2">
                <code className="flex-1 rounded bg-muted px-2 py-1 text-sm">{publicUrl}</code>
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                >
                  <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-1 h-3 w-3" /> Preview
                  </a>
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Listings shown: active + published only (controlled via the{' '}
                <a href="/properties" className="text-[var(--clay)] hover:underline">Properties</a>{' '}
                list — toggle <strong>is_published</strong> per listing).
              </p>
            </div>
          )}

          <Separator />

          {/* Tagline */}
          <div className="space-y-2">
            <Label>Tagline</Label>
            <Input
              placeholder="Your real estate partner in Zurich"
              value={form.tagline ?? ''}
              onChange={(e) => set('tagline', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Short line shown in the hero section and in the /llms.txt index.
            </p>
          </div>

          {/* Custom domain */}
          <div className="space-y-2">
            <Label>Custom domain (optional)</Label>
            <Input
              placeholder="www.meinbuero.ch"
              value={form.custom_domain ?? ''}
              onChange={(e) => set('custom_domain', e.target.value)}
            />
            <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">DNS setup (TLS is out of scope — requires a reverse proxy)</p>
              <p>1. Add a <code>CNAME</code> record: <code>www.meinbuero.ch → your-casanext-host.example.com</code></p>
              <p>2. Configure your reverse proxy (nginx / Caddy) to forward that domain to this app.</p>
              <p>3. Obtain a TLS certificate (Caddy does this automatically; Let's Encrypt for nginx).</p>
              <p>Custom-domain TLS provisioning is <strong>not handled by Casanext</strong> — this field documents the intended domain for your records.</p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              disabled={update.isPending}
              onClick={() =>
                update.mutate({
                  tagline: form.tagline ?? '',
                  custom_domain: form.custom_domain ?? '',
                })
              }
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            >
              <Save className="mr-2 h-4 w-4" />
              {update.isPending ? 'Saving…' : 'Save settings'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Routes info */}
      <Card>
        <CardHeader>
          <CardTitle>Generated routes</CardTitle>
          <CardDescription>All pages produced for your agency site</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            {[
              { path: `/a/${data?.agency_slug ?? '<slug>'}/`, label: 'Agency landing — listings grid, FAQ, JSON-LD' },
              { path: `/a/${data?.agency_slug ?? '<slug>'}/listing/<id>/`, label: 'Listing page — specs table, gallery, structured data' },
              { path: `/a/${data?.agency_slug ?? '<slug>'}/sitemap.xml`, label: 'XML sitemap' },
              { path: `/a/${data?.agency_slug ?? '<slug>'}/feed.json`, label: 'JSON Feed 1.1 for aggregators' },
              { path: `/a/${data?.agency_slug ?? '<slug>'}/llms.txt`, label: 'Plain-text LLM index (llmstxt.org convention)' },
              { path: `/robots.txt`, label: 'Global robots.txt (all public agencies)' },
            ].map((r) => (
              <div key={r.path} className="flex items-start gap-3 rounded-md border p-3">
                <code className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{r.path}</code>
                <span className="text-xs text-muted-foreground">{r.label}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}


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
  Code2,
  Copy,
  Webhook as WebhookIcon,
  KeyRound,
  Trash2,
  ExternalLink,
  Bot,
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
import {
  useUpdateProfile,
  useUpdateAgency,
  useUpsertAutoResponderRule,
  useWebsiteSettings,
  useUpdateWebsiteSettings,
} from '@/lib/mutations'
import { useIntegrations } from '@/lib/integrations'
import {
  useCapabilities,
  useApiKeys,
  useWebhooks,
  useConnectors,
  useCreateApiKey,
  useRevokeApiKey,
  useDeleteApiKey,
  useCreateWebhook,
  useDeleteWebhook,
  useTestWebhook,
  useSyncConnector,
} from '@/lib/developer'
import { IntegrationGate } from '@/components/IntegrationGate'
import { api, API_BASE } from '@/lib/api'
import type {
  Agency,
  User as UserT,
  AutoResponderRule,
  MessageTemplate,
  WebsiteSettings as WebsiteSettingsT,
  WebsiteFaqItem,
  PropertyListItem,
} from '@/lib/types'

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'agency', label: 'Agency', icon: Building },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'branding', label: 'Branding', icon: Palette },
  { id: 'website', label: 'Public website', icon: Globe },
  { id: 'email', label: 'Email & Calendar', icon: Mail },
  { id: 'templates', label: 'Templates', icon: Tag },
  { id: 'languages', label: 'Languages', icon: Globe },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'developer', label: 'Developer', icon: Code2 },
  { id: 'ai', label: 'AI', icon: Sparkles },
  { id: 'autoresponder', label: 'Auto-responder', icon: Bot },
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
          {tab === 'website' && <WebsiteTab />}
          {tab === 'email' && <EmailTab />}
          {tab === 'templates' && <TemplatesTab />}
          {tab === 'languages' && <LanguagesTab />}
          {tab === 'integrations' && <IntegrationsTab />}
          {tab === 'developer' && <DeveloperTab />}
          {tab === 'ai' && <AITab />}
          {tab === 'autoresponder' && <AutoResponderTab />}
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

function copyToClipboard(text: string, label = 'Copied') {
  navigator.clipboard?.writeText(text).then(
    () => toast.success(label),
    () => toast.error('Could not copy — select and copy manually'),
  )
}

function DeveloperTab() {
  const capsQ = useCapabilities()
  const keysQ = useApiKeys()
  const hooksQ = useWebhooks()
  const connectorsQ = useConnectors()

  const createKey = useCreateApiKey()
  const revokeKey = useRevokeApiKey()
  const deleteKey = useDeleteApiKey()
  const createHook = useCreateWebhook()
  const deleteHook = useDeleteWebhook()
  const testHook = useTestWebhook()
  const syncConnector = useSyncConnector()

  const caps = capsQ.data
  const docsUrl = `${API_BASE}/v1/docs`
  const schemaUrl = `${API_BASE}/v1/openapi.json`

  // new-key form
  const [keyName, setKeyName] = useState('')
  const [keyScopes, setKeyScopes] = useState<string[]>([])
  const [newKey, setNewKey] = useState<string | null>(null)

  // new-webhook form
  const [hookUrl, setHookUrl] = useState('')
  const [hookEvents, setHookEvents] = useState<string[]>([])
  const [newSecret, setNewSecret] = useState<string | null>(null)

  function toggle(list: string[], set: (v: string[]) => void, v: string) {
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  }

  return (
    <div className="space-y-6">
      {/* Open API */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-[var(--clay)]" /> Open API
          </CardTitle>
          <CardDescription>
            A versioned, key-authenticated REST API ({API_BASE}/v1) for HubSpot, Salesforce,
            Dynamics, Zapier &amp; custom integrations. The OpenAPI schema is the integration surface.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={docsUrl} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" /> Interactive docs
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={schemaUrl} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" /> OpenAPI schema (JSON)
            </a>
          </Button>
          <Button variant="outline" size="sm" onClick={() => copyToClipboard(schemaUrl, 'Schema URL copied')}>
            <Copy className="mr-2 h-4 w-4" /> Copy schema URL
          </Button>
        </CardContent>
      </Card>

      {/* API keys */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[var(--clay)]" /> API keys
          </CardTitle>
          <CardDescription>
            Bearer tokens for the Open API. The plaintext is shown once — store it securely.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {newKey && (
            <div className="rounded-md border border-[var(--clay)] bg-[var(--clay-soft)] p-3">
              <div className="text-sm font-medium">New key — copy it now, it won't be shown again</div>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 break-all rounded bg-background px-2 py-1 font-mono text-xs">
                  {newKey}
                </code>
                <Button size="sm" variant="outline" onClick={() => copyToClipboard(newKey, 'Key copied')}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => setNewKey(null)}>
                I've stored it
              </Button>
            </div>
          )}

          <div className="space-y-2 rounded-md border p-3">
            <Label>Create a key</Label>
            <Input
              placeholder="Label, e.g. Zapier production"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              {(caps?.scopes ?? []).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggle(keyScopes, setKeyScopes, s)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    keyScopes.includes(s)
                      ? 'border-[var(--clay)] bg-[var(--clay-soft)] text-[var(--clay)]'
                      : 'text-muted-foreground hover:border-[var(--clay)]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <Button
              size="sm"
              disabled={!keyName || keyScopes.length === 0 || createKey.isPending}
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              onClick={() =>
                createKey.mutate(
                  { name: keyName, scopes: keyScopes },
                  {
                    onSuccess: (d) => {
                      setNewKey(d.plaintext)
                      setKeyName('')
                      setKeyScopes([])
                    },
                  },
                )
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              {createKey.isPending ? 'Creating…' : 'Generate key'}
            </Button>
          </div>

          <div className="divide-y rounded-md border">
            {keysQ.isLoading && <p className="p-3 text-sm text-muted-foreground">Loading…</p>}
            {!keysQ.isLoading && (keysQ.data?.length ?? 0) === 0 && (
              <p className="p-3 text-sm text-muted-foreground">No API keys yet.</p>
            )}
            {(keysQ.data ?? []).map((k) => (
              <div key={k.id} className="flex items-center gap-3 p-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {k.name}
                    <code className="font-mono text-xs text-muted-foreground">csk_…{k.key_suffix}</code>
                    {k.revoked && <Badge variant="secondary">revoked</Badge>}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {k.scopes.map((s) => (
                      <Badge key={s} variant="outline" className="text-[10px]">{s}</Badge>
                    ))}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {k.last_used ? `Last used ${new Date(k.last_used).toLocaleString()}` : 'Never used'}
                  </div>
                </div>
                {!k.revoked && (
                  <Button size="sm" variant="ghost" onClick={() => revokeKey.mutate(k.id)}>
                    Revoke
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-600"
                  onClick={() => {
                    if (confirm(`Delete key "${k.name}"? Apps using it will break.`)) deleteKey.mutate(k.id)
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Webhooks */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <WebhookIcon className="h-5 w-5 text-[var(--clay)]" /> Webhooks
          </CardTitle>
          <CardDescription>
            HMAC-SHA256-signed POSTs on contact / lead / viewing changes. Verify with the
            X-Casanext-Signature header.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {newSecret && (
            <div className="rounded-md border border-[var(--clay)] bg-[var(--clay-soft)] p-3">
              <div className="text-sm font-medium">Signing secret — shown once</div>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 break-all rounded bg-background px-2 py-1 font-mono text-xs">
                  {newSecret}
                </code>
                <Button size="sm" variant="outline" onClick={() => copyToClipboard(newSecret, 'Secret copied')}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => setNewSecret(null)}>
                I've stored it
              </Button>
            </div>
          )}

          <div className="space-y-2 rounded-md border p-3">
            <Label>Add a webhook</Label>
            <Input
              placeholder="https://hooks.example.com/casanext"
              value={hookUrl}
              onChange={(e) => setHookUrl(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              {(caps?.events ?? []).map((ev) => (
                <button
                  key={ev}
                  type="button"
                  onClick={() => toggle(hookEvents, setHookEvents, ev)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    hookEvents.includes(ev)
                      ? 'border-[var(--clay)] bg-[var(--clay-soft)] text-[var(--clay)]'
                      : 'text-muted-foreground hover:border-[var(--clay)]'
                  }`}
                >
                  {ev}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              No events selected = subscribe to all.
            </p>
            <Button
              size="sm"
              disabled={!hookUrl || createHook.isPending}
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              onClick={() =>
                createHook.mutate(
                  { url: hookUrl, events: hookEvents, active: true },
                  {
                    onSuccess: (d) => {
                      setNewSecret(d.secret)
                      setHookUrl('')
                      setHookEvents([])
                    },
                  },
                )
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              {createHook.isPending ? 'Adding…' : 'Add webhook'}
            </Button>
          </div>

          <div className="divide-y rounded-md border">
            {hooksQ.isLoading && <p className="p-3 text-sm text-muted-foreground">Loading…</p>}
            {!hooksQ.isLoading && (hooksQ.data?.length ?? 0) === 0 && (
              <p className="p-3 text-sm text-muted-foreground">No webhooks configured.</p>
            )}
            {(hooksQ.data ?? []).map((h) => (
              <div key={h.id} className="flex items-center gap-3 p-3">
                <div className="flex-1">
                  <div className="break-all text-sm font-medium">{h.url}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {h.events.map((e) => (
                      <Badge key={e} variant="outline" className="text-[10px]">{e}</Badge>
                    ))}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {h.last_delivery_at
                      ? `Last: ${h.last_status} · ${new Date(h.last_delivery_at).toLocaleString()}`
                      : 'No deliveries yet'}
                    {h.failure_count > 0 && (
                      <span className="ml-2 text-red-600">{h.failure_count} failures</span>
                    )}
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => testHook.mutate(h.id)}>
                  Test
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-600"
                  onClick={() => {
                    if (confirm('Delete this webhook?')) deleteHook.mutate(h.id)
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Connectors */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-[var(--clay)]" /> CRM connectors
          </CardTitle>
          <CardDescription>
            Outbound sync to external CRMs. Credentials live on the Integrations page.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {connectorsQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {(connectorsQ.data ?? []).map((c) => (
            <div key={c.slug} className="flex items-center gap-3 rounded-md border p-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 text-sm font-medium">
                  {c.name}
                  <Badge
                    className={
                      c.credential_status === 'configured'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                        : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }
                  >
                    {c.credential_status === 'configured' ? 'Connected' : 'Not configured'}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {c.mappings.length} field mapping{c.mappings.length === 1 ? '' : 's'} · honest stub
                  until partner OAuth is wired
                </div>
              </div>
              <Button asChild variant="ghost" size="sm">
                <a href={`/integrations?slug=${c.slug}`}>Credentials</a>
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={c.credential_status !== 'configured' || syncConnector.isPending}
                onClick={() => syncConnector.mutate(c.slug)}
              >
                Sync
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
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

function AutoResponderTab() {
  const rulesQ = useQuery({
    queryKey: ['communications', 'autoresponder-rules'],
    queryFn: async () =>
      (await api.get<AutoResponderRule[]>('/communications/autoresponder-rules')).data,
  })
  const templatesQ = useQuery({
    queryKey: ['communications', 'templates'],
    queryFn: async () =>
      (await api.get<MessageTemplate[]>('/communications/templates')).data,
  })
  const adapterQ = useQuery({
    queryKey: ['communications', 'email-adapter-status'],
    queryFn: async () =>
      (await api.get<{ configured: boolean }>('/communications/email-adapter-status')).data,
  })
  const upsert = useUpsertAutoResponderRule()
  const emailTemplates = (templatesQ.data || []).filter((t) => t.kind === 'email')

  function save(r: AutoResponderRule, patch: Partial<AutoResponderRule>) {
    const next = { ...r, ...patch }
    upsert.mutate({
      intent: next.intent,
      enabled: next.enabled,
      auto_send: next.auto_send,
      template_id: next.template_id,
      tone: next.tone || 'professional',
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-[var(--clay)]" /> Auto-responder
        </CardTitle>
        <CardDescription>
          Per-intent AI reply rules. When enabled, an inbound message of that intent gets
          an AI draft grounded in the linked property/contact. Auto-send actually delivers
          it — that requires a connected email provider.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {rulesQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

        <IntegrationGate provider="imap" mode="inline" label="Email">
          <p className="text-xs text-muted-foreground">
            Email provider connected — auto-send will deliver drafts directly.
          </p>
        </IntegrationGate>

        {(rulesQ.data || []).map((r) => (
          <div key={r.intent} className="rounded-md border p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-medium">{r.intent_label}</div>
                <div className="text-xs text-muted-foreground">
                  Intent <span className="font-mono">{r.intent}</span>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Draft</span>
                  <Switch
                    checked={r.enabled}
                    onCheckedChange={(v) => save(r, { enabled: v })}
                    disabled={upsert.isPending}
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Auto-send</span>
                  <Switch
                    checked={r.auto_send}
                    onCheckedChange={(v) => save(r, { auto_send: v })}
                    disabled={upsert.isPending || !r.enabled || !adapterQ.data?.configured}
                  />
                </label>
              </div>
            </div>
            {r.enabled && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Template (optional)</Label>
                  <Select
                    value={r.template_id ? String(r.template_id) : 'none'}
                    onValueChange={(v) =>
                      save(r, { template_id: v === 'none' ? null : Number(v) })
                    }
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No template — free AI draft</SelectItem>
                      {emailTemplates.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Tone</Label>
                  <Select
                    value={r.tone || 'professional'}
                    onValueChange={(v) => save(r, { tone: v })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="professional">Professional</SelectItem>
                      <SelectItem value="warm">Warm</SelectItem>
                      <SelectItem value="concise">Concise</SelectItem>
                      <SelectItem value="formal">Formal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {!adapterQ.data?.configured && r.auto_send === false && (
                  <p className="col-span-2 text-xs text-muted-foreground">
                    Auto-send is locked until an email provider is connected in{' '}
                    <a href="/integrations" className="text-[var(--clay)] hover:underline">
                      Integrations
                    </a>
                    . Until then drafts wait for your review in the Inbox.
                  </p>
                )}
              </div>
            )}
          </div>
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

/**
 * D1 — Public GEO website. Toggle the server-rendered, crawlable agency site
 * on, pick which listings are public, preview it, and read the honest
 * custom-domain note. The site itself is real server-rendered Django HTML
 * (apps/website) at /a/<slug>/ — this tab only configures it.
 */
function WebsiteTab() {
  const settingsQ = useWebsiteSettings()
  const update = useUpdateWebsiteSettings()
  const propsQ = useQuery({
    queryKey: ['properties', { status: 'active', forWebsite: true }],
    queryFn: async () =>
      (
        await api.get<{ items: PropertyListItem[]; count: number }>('/properties/', {
          params: { status: 'active', limit: '200' },
        })
      ).data,
  })

  const [form, setForm] = useState<Partial<WebsiteSettingsT>>({})
  useEffect(() => {
    if (settingsQ.data) setForm(settingsQ.data)
  }, [settingsQ.data])

  function set<K extends keyof WebsiteSettingsT>(k: K, v: any) {
    setForm((s) => ({ ...s, [k]: v }))
  }

  const faq: WebsiteFaqItem[] = form.faq_json ?? []
  const selectedIds = new Set(form.selected_property_ids ?? [])

  // The site is served by the Django backend at the domain root, NOT under
  // /api. In dev that is :8000; in prod it is the backend origin. Build a
  // best-effort absolute link and always show the raw path too.
  const path = settingsQ.data?.public_url_path ?? ''
  const previewUrl = path
    ? API_BASE.startsWith('http')
      ? API_BASE.replace(/\/api\/?$/, '') + path
      : `${window.location.protocol}//${window.location.hostname}:8000${path}`
    : ''

  if (settingsQ.isLoading) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">Loading…</CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Public website</CardTitle>
          <CardDescription>
            A server-rendered, crawlable site at <code className="font-mono text-xs">{path || '/a/<slug>/'}</code> —
            built for LLM citation (schema.org JSON-LD, a JSON feed and an llms.txt index).
            The CRM SPA stays private; this is a separate public surface.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between rounded-md border p-4">
            <div>
              <div className="font-medium">Publish website</div>
              <div className="text-xs text-muted-foreground">
                When off, every public page returns 404 — nothing is exposed until you opt in.
              </div>
            </div>
            <Switch
              checked={!!form.enabled}
              onCheckedChange={(v) => set('enabled', v)}
            />
          </div>

          {form.enabled && previewUrl && (
            <div className="flex items-center justify-between rounded-md border border-[var(--clay)]/30 bg-[var(--clay-soft)] p-4">
              <div className="min-w-0">
                <div className="font-medium">Live preview</div>
                <div className="truncate text-xs text-muted-foreground">{previewUrl}</div>
              </div>
              <Button asChild variant="outline">
                <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" /> Open
                </a>
              </Button>
            </div>
          )}

          <div className="space-y-2">
            <Label>Headline</Label>
            <Input
              value={form.headline ?? ''}
              onChange={(e) => set('headline', e.target.value)}
              placeholder="e.g. Boutique brokerage for lakeside Zürich"
            />
          </div>
          <div className="space-y-2">
            <Label>About the agency (public bio)</Label>
            <Textarea
              rows={5}
              value={form.bio ?? ''}
              onChange={(e) => set('bio', e.target.value)}
              placeholder="Shown on the landing page and emitted as RealEstateAgent JSON-LD."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Which listings are public</CardTitle>
          <CardDescription>
            Only <strong>active</strong> listings are ever published, regardless of mode.
            {typeof settingsQ.data?.public_listing_count === 'number' && (
              <> Currently <strong>{settingsQ.data.public_listing_count}</strong> would be live.</>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select
            value={form.listing_mode ?? 'all_active'}
            onValueChange={(v) => set('listing_mode', v)}
          >
            <SelectTrigger className="w-full sm:w-72">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all_active">All active listings</SelectItem>
              <SelectItem value="selected">Only selected listings</SelectItem>
            </SelectContent>
          </Select>

          {form.listing_mode === 'selected' && (
            <div className="max-h-72 space-y-1 overflow-auto rounded-md border p-2">
              {(propsQ.data?.items ?? []).map((p) => (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center gap-3 rounded px-2 py-1.5 text-sm hover:bg-accent/50"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--clay)]"
                    checked={selectedIds.has(p.id)}
                    onChange={(e) => {
                      const next = new Set(selectedIds)
                      if (e.target.checked) next.add(p.id)
                      else next.delete(p.id)
                      set('selected_property_ids', Array.from(next))
                    }}
                  />
                  <span className="font-mono text-xs text-muted-foreground">{p.reference}</span>
                  <span className="truncate">{p.title}</span>
                </label>
              ))}
              {propsQ.data && propsQ.data.items.length === 0 && (
                <div className="px-2 py-3 text-sm text-muted-foreground">
                  No active listings yet.
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>FAQ</CardTitle>
          <CardDescription>
            Each Q/A is rendered as a semantic FAQ block and as FAQPage JSON-LD —
            LLMs cite question/answer pairs verbatim.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {faq.map((item, i) => (
            <div key={i} className="space-y-2 rounded-md border p-3">
              <Input
                value={item.q}
                placeholder="Question"
                onChange={(e) => {
                  const next = faq.slice()
                  next[i] = { ...next[i], q: e.target.value }
                  set('faq_json', next)
                }}
              />
              <Textarea
                rows={2}
                value={item.a}
                placeholder="Answer"
                onChange={(e) => {
                  const next = faq.slice()
                  next[i] = { ...next[i], a: e.target.value }
                  set('faq_json', next)
                }}
              />
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    set('faq_json', faq.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Remove
                </Button>
              </div>
            </div>
          ))}
          <Button
            variant="outline"
            onClick={() => set('faq_json', [...faq, { q: '', a: '' }])}
          >
            <Plus className="mr-2 h-4 w-4" /> Add question
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Custom domain</CardTitle>
          <CardDescription>
            Point your own domain at the site. DNS is documented below; automatic
            TLS / certificate provisioning is out of scope for now — set this up
            with your hosting provider.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label>Domain</Label>
            <Input
              value={form.custom_domain ?? ''}
              onChange={(e) => set('custom_domain', e.target.value)}
              placeholder="immobilien.example.ch"
            />
          </div>
          <div className="rounded-md border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
            <div className="mb-1 font-medium text-foreground">DNS record</div>
            Add a <span className="font-mono">CNAME</span> for{' '}
            <span className="font-mono">{form.custom_domain || 'immobilien.example.ch'}</span> →{' '}
            <span className="font-mono">app.casanext.example</span>.
            Honest note: we serve the HTML and resolve the domain to the right agency,
            but TLS termination for a custom hostname is not automated in this build —
            terminate TLS at your CDN/proxy and forward to the app.
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
          disabled={update.isPending}
          onClick={() => update.mutate(form)}
        >
          <Save className="mr-2 h-4 w-4" />
          {update.isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </div>
  )
}


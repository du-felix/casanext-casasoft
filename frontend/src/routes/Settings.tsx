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
  Check,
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
import { useUpdateProfile, useUpdateAgency, use2FAEnroll, use2FAVerify, use2FADisable, useRenameTag, useMergeTags, useDeleteTag, useCreateApiKey, useRevokeApiKey, useCreateWebhook, useDeleteWebhook, useSaveWebsiteTheme, useUpsertAutoResponderRule } from '@/lib/mutations'
import { useIntegrations } from '@/lib/integrations'
import { IntegrationGate } from '@/components/IntegrationGate'
import { api } from '@/lib/api'
import type { Agency, User as UserT, AutoResponderRule, MessageTemplate } from '@/lib/types'

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'agency', label: 'Agency', icon: Building },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'branding', label: 'Branding', icon: Palette },
  { id: 'email', label: 'Email & Calendar', icon: Mail },
  { id: 'templates', label: 'Templates', icon: Tag },
  { id: 'tags', label: 'Tags', icon: Tag },
  { id: 'languages', label: 'Languages', icon: Globe },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'ai', label: 'AI', icon: Sparkles },
  { id: 'autoresponder', label: 'Auto-responder', icon: Bot },
  { id: 'website', label: 'Public website', icon: Globe },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'developer', label: 'Developer', icon: Code2 },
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
          {tab === 'tags' && <TagsTab />}
          {tab === 'languages' && <LanguagesTab />}
          {tab === 'integrations' && <IntegrationsTab />}
          {tab === 'ai' && <AITab />}
          {tab === 'autoresponder' && <AutoResponderTab />}
          {tab === 'website' && <WebsiteThemeTab />}
          {tab === 'billing' && <BillingTab />}
          {tab === 'security' && <SecurityTab />}
          {tab === 'developer' && <DeveloperTab />}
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

interface WebsiteThemeData {
  accent: string
  palette_json: Record<string, unknown>
  font: string
  layout: string
  hero_copy: string
  updated_at: string | null
}

function WebsiteThemeTab() {
  const themeQ = useQuery({
    queryKey: ['website', 'theme'],
    queryFn: async () => (await api.get<WebsiteThemeData>('/website/theme')).data,
  })
  const agencyQ = useQuery({
    queryKey: ['agency'],
    queryFn: async () => (await api.get<Agency>('/agencies/me')).data,
  })
  const save = useSaveWebsiteTheme()

  const [form, setForm] = useState<Omit<WebsiteThemeData, 'updated_at'>>({
    accent: '',
    palette_json: {},
    font: 'geist',
    layout: 'grid',
    hero_copy: '',
  })

  useEffect(() => {
    if (themeQ.data) {
      setForm({
        accent: themeQ.data.accent,
        palette_json: themeQ.data.palette_json,
        font: themeQ.data.font,
        layout: themeQ.data.layout,
        hero_copy: themeQ.data.hero_copy,
      })
    }
  }, [themeQ.data])

  function set<K extends keyof typeof form>(k: K, v: any) {
    setForm((s) => ({ ...s, [k]: v }))
  }

  const agencySlug = agencyQ.data?.slug
  const previewUrl = agencySlug ? `/a/${agencySlug}/` : null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-[var(--clay)]" /> Public website theme
        </CardTitle>
        <CardDescription>
          Customise the look of your agency's public listing site. Changes apply
          immediately to the server-rendered pages at{' '}
          {previewUrl ? (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--clay)] hover:underline"
            >
              /a/{agencySlug}/
            </a>
          ) : (
            '/a/&lt;slug&gt;/'
          )}
          .
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {themeQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

        {/* Accent colour */}
        <div className="space-y-2">
          <Label htmlFor="theme-accent">Accent colour</Label>
          <div className="flex gap-2">
            <Input
              id="theme-accent"
              placeholder="#4F46E5 — leave empty to use the Casanext violet default"
              value={form.accent}
              onChange={(e) => set('accent', e.target.value)}
              className="font-mono text-sm"
            />
            <div
              className="h-9 w-9 rounded-md border"
              style={{ background: form.accent || 'oklch(0.56 0.21 285)' }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Hex colour, e.g. #4F46E5. Leave empty to use the Casanext default violet.
          </p>
        </div>

        <Separator />

        {/* Font */}
        <div className="space-y-2">
          <Label htmlFor="theme-font">Font</Label>
          <Select value={form.font} onValueChange={(v) => set('font', v)}>
            <SelectTrigger id="theme-font">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="geist">Geist (default)</SelectItem>
              <SelectItem value="inter">Inter</SelectItem>
              <SelectItem value="dm_sans">DM Sans</SelectItem>
              <SelectItem value="lato">Lato</SelectItem>
              <SelectItem value="open_sans">Open Sans</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Layout */}
        <div className="space-y-2">
          <Label htmlFor="theme-layout">Listing layout</Label>
          <Select value={form.layout} onValueChange={(v) => set('layout', v)}>
            <SelectTrigger id="theme-layout">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="grid">Listing grid</SelectItem>
              <SelectItem value="masonry">Masonry</SelectItem>
              <SelectItem value="map_split">Map + list split</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Hero copy */}
        <div className="space-y-2">
          <Label htmlFor="theme-hero">Hero headline</Label>
          <Input
            id="theme-hero"
            placeholder="Your trusted real estate partner in Zurich"
            value={form.hero_copy}
            maxLength={300}
            onChange={(e) => set('hero_copy', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Short tagline shown on the public landing page. Max 300 characters.{' '}
            {form.hero_copy.length > 0 && (
              <span className={form.hero_copy.length > 280 ? 'text-amber-600' : ''}>
                {form.hero_copy.length}/300
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center justify-between pt-2">
          {previewUrl ? (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[var(--clay)] hover:underline"
            >
              Preview public site →
            </a>
          ) : (
            <span />
          )}
          <Button
            disabled={save.isPending}
            onClick={() => save.mutate(form)}
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
          >
            <Save className="mr-2 h-4 w-4" />
            {save.isPending ? 'Saving…' : 'Save theme'}
          </Button>
        </div>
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

function TagsTab() {
  const qc = useQueryClient()
  const tagsQ = useQuery({
    queryKey: ['contacts', 'tags'],
    queryFn: async () => (await api.get<{ tag: string; count: number }[]>('/contacts/tags')).data,
  })
  const rename = useRenameTag()
  const merge = useMergeTags()
  const del = useDeleteTag()

  const [renamingTag, setRenamingTag] = useState<string | null>(null)
  const [renameVal, setRenameVal] = useState('')
  const [mergingSources, setMergingSources] = useState<string[]>([])
  const [mergeTarget, setMergeTarget] = useState('')

  const tags = tagsQ.data || []

  function toggleMergeSource(tag: string) {
    setMergingSources((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    )
  }

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Tag manager</CardTitle>
          <CardDescription>
            All tags in use across contacts — rename, merge, or remove them globally.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {tagsQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {tags.length === 0 && !tagsQ.isLoading && (
          <p className="text-sm text-muted-foreground">No tags yet. Tag contacts from the Contacts list.</p>
        )}

        {/* Merge panel — shown when sources selected */}
        {mergingSources.length > 1 && (
          <div className="rounded-md border bg-muted/30 p-3 space-y-2">
            <p className="text-sm font-medium">
              Merge {mergingSources.length} tags into:
            </p>
            <div className="flex gap-2">
              <Input
                placeholder="Target tag name"
                value={mergeTarget}
                onChange={(e) => setMergeTarget(e.target.value)}
                className="max-w-xs"
              />
              <Button
                size="sm"
                disabled={!mergeTarget || merge.isPending}
                className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                onClick={() => {
                  merge.mutate(
                    { sources: mergingSources, target: mergeTarget },
                    {
                      onSuccess: () => {
                        setMergingSources([])
                        setMergeTarget('')
                      },
                    },
                  )
                }}
              >
                {merge.isPending ? 'Merging…' : 'Merge'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setMergingSources([]); setMergeTarget('') }}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        <div className="divide-y rounded-md border">
          {tags.map(({ tag, count }) => (
            <div key={tag} className="flex items-center gap-3 p-3">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border accent-[var(--clay)]"
                checked={mergingSources.includes(tag)}
                onChange={() => toggleMergeSource(tag)}
              />
              {renamingTag === tag ? (
                <div className="flex flex-1 items-center gap-2">
                  <Input
                    value={renameVal}
                    onChange={(e) => setRenameVal(e.target.value)}
                    className="max-w-xs h-7 text-sm"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && renameVal.trim()) {
                        rename.mutate(
                          { old: tag, new: renameVal.trim() },
                          { onSuccess: () => setRenamingTag(null) },
                        )
                      }
                      if (e.key === 'Escape') setRenamingTag(null)
                    }}
                  />
                  <Button
                    size="sm"
                    disabled={!renameVal.trim() || rename.isPending}
                    className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)] h-7 px-2 text-xs"
                    onClick={() => {
                      if (renameVal.trim()) {
                        rename.mutate(
                          { old: tag, new: renameVal.trim() },
                          { onSuccess: () => setRenamingTag(null) },
                        )
                      }
                    }}
                  >
                    Save
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setRenamingTag(null)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <>
                  <span className="flex-1 text-sm font-medium">{tag}</span>
                  <Badge variant="secondary" className="text-xs tabular-nums">{count}</Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => { setRenamingTag(tag); setRenameVal(tag) }}
                  >
                    Rename
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-red-600 hover:text-red-700"
                    onClick={() => {
                      if (confirm(`Remove tag "${tag}" from all contacts?`)) {
                        del.mutate(tag)
                      }
                    }}
                  >
                    Delete
                  </Button>
                </>
              )}
            </div>
          ))}
        </div>
        {mergingSources.length === 1 && (
          <p className="text-xs text-muted-foreground">
            Select one more tag to enable the merge action.
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function SecurityTab() {
  const { user } = useAuth()
  const enroll = use2FAEnroll()
  const verify = use2FAVerify()
  const disable = use2FADisable()

  // Enrolment flow state
  const [step, setStep] = useState<'idle' | 'scan' | 'confirm' | 'disabling'>('idle')
  const [enrollData, setEnrollData] = useState<{ secret: string; otpauth_uri: string } | null>(null)
  const [code, setCode] = useState('')

  const is2FAEnabled = user?.totp_enabled ?? user?.two_factor_enabled ?? false

  function startEnroll() {
    enroll.mutate(undefined, {
      onSuccess: (data) => {
        setEnrollData(data)
        setCode('')
        setStep('scan')
      },
    })
  }

  function submitVerify() {
    verify.mutate(code, {
      onSuccess: () => {
        setStep('idle')
        setEnrollData(null)
        setCode('')
      },
    })
  }

  function submitDisable() {
    disable.mutate(code, {
      onSuccess: () => {
        setStep('idle')
        setCode('')
      },
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Security</CardTitle>
        <CardDescription>Two-factor authentication and account access</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">

        {/* 2FA section */}
        <div className="rounded-md border p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Two-factor authentication (TOTP)</div>
              <div className="text-xs text-muted-foreground">
                {is2FAEnabled
                  ? 'Active — your account requires a code from your authenticator app at login.'
                  : 'Disabled — add a layer of security with any TOTP authenticator app (Google Authenticator, Authy, etc.)'}
              </div>
            </div>
            {is2FAEnabled ? (
              <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                Enabled
              </Badge>
            ) : (
              <Badge variant="secondary">Disabled</Badge>
            )}
          </div>

          {/* Not enrolled — idle */}
          {!is2FAEnabled && step === 'idle' && (
            <Button
              size="sm"
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              disabled={enroll.isPending}
              onClick={startEnroll}
            >
              {enroll.isPending ? 'Generating…' : 'Enable 2FA'}
            </Button>
          )}

          {/* Scan step — show secret + otpauth URI */}
          {step === 'scan' && enrollData && (
            <div className="space-y-3">
              <p className="text-sm">
                Open your authenticator app and add a new account manually using this key, or scan
                the link below.
              </p>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Secret key</Label>
                <code className="block rounded bg-muted px-3 py-2 font-mono text-sm select-all break-all">
                  {enrollData.secret}
                </code>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">OTP Auth URI (copy into app)</Label>
                <code className="block rounded bg-muted px-3 py-2 font-mono text-xs select-all break-all">
                  {enrollData.otpauth_uri}
                </code>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setStep('confirm')}
              >
                I've added the key — enter code
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setStep('idle'); setEnrollData(null) }}>
                Cancel
              </Button>
            </div>
          )}

          {/* Confirm step — enter code */}
          {step === 'confirm' && (
            <div className="flex items-center gap-2">
              <Input
                placeholder="6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="max-w-[140px] font-mono tabular-nums"
                maxLength={6}
                autoFocus
                onKeyDown={(e) => { if (e.key === 'Enter') submitVerify() }}
              />
              <Button
                size="sm"
                className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                disabled={code.length !== 6 || verify.isPending}
                onClick={submitVerify}
              >
                {verify.isPending ? 'Verifying…' : 'Verify & activate'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setStep('idle'); setCode('') }}>
                Cancel
              </Button>
            </div>
          )}

          {/* Disable flow */}
          {is2FAEnabled && step === 'idle' && (
            <Button
              size="sm"
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => { setStep('disabling'); setCode('') }}
            >
              Disable 2FA
            </Button>
          )}
          {step === 'disabling' && (
            <div className="flex items-center gap-2">
              <Input
                placeholder="Confirm with a 6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="max-w-[200px] font-mono tabular-nums"
                maxLength={6}
                autoFocus
                onKeyDown={(e) => { if (e.key === 'Enter') submitDisable() }}
              />
              <Button
                size="sm"
                variant="outline"
                className="text-red-600 border-red-200 hover:bg-red-50"
                disabled={code.length !== 6 || disable.isPending}
                onClick={submitDisable}
              >
                {disable.isPending ? 'Disabling…' : 'Confirm disable'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setStep('idle'); setCode('') }}>
                Cancel
              </Button>
            </div>
          )}
        </div>

        <div className="rounded-md border p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Change password</div>
              <div className="text-xs text-muted-foreground">Update your account password</div>
            </div>
            <Button variant="outline" onClick={() => toast('Use the form on the Profile tab to change your password.')}>
              Change password
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Developer tab — API keys + webhooks + OpenAPI docs link
// ---------------------------------------------------------------------------

const ALL_SCOPES = [
  'contacts:read', 'contacts:write',
  'properties:read', 'properties:write',
  'leads:read', 'leads:write',
]

const EVENT_OPTIONS = [
  'contact.created',
  'contact.updated',
  'lead.created',
  'lead.stage_changed',
  'viewing.created',
]

interface ApiKeyRow {
  id: number
  name: string
  prefix: string
  scopes: string[]
  last_used_at: string | null
  created_at: string
  revoked: boolean
}

interface WebhookRow {
  id: number
  url: string
  events: string[]
  active: boolean
  created_at: string
}

function DeveloperTab() {
  const keysQ = useQuery({
    queryKey: ['developer', 'keys'],
    queryFn: async () => (await api.get<ApiKeyRow[]>('/developer/keys')).data,
  })
  const webhooksQ = useQuery({
    queryKey: ['developer', 'webhooks'],
    queryFn: async () => (await api.get<WebhookRow[]>('/developer/webhooks')).data,
  })

  const createKey = useCreateApiKey()
  const revokeKey = useRevokeApiKey()
  const createWebhook = useCreateWebhook()
  const deleteWebhook = useDeleteWebhook()

  // New key form
  const [keyName, setKeyName] = useState('')
  const [keyScopes, setKeyScopes] = useState<string[]>(['contacts:read'])
  const [newKeySecret, setNewKeySecret] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState(false)

  // New webhook form
  const [whUrl, setWhUrl] = useState('')
  const [whEvents, setWhEvents] = useState<string[]>(['contact.created'])

  function toggleScope(s: string) {
    setKeyScopes((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s])
  }

  function toggleEvent(e: string) {
    setWhEvents((prev) => prev.includes(e) ? prev.filter((x) => x !== e) : [...prev, e])
  }

  async function handleCreateKey() {
    if (!keyName.trim()) return
    const result = await createKey.mutateAsync({ name: keyName.trim(), scopes: keyScopes })
    setNewKeySecret(result.key)
    setKeyName('')
    setKeyScopes(['contacts:read'])
  }

  async function handleCopyKey() {
    if (!newKeySecret) return
    await navigator.clipboard.writeText(newKeySecret)
    setCopiedKey(true)
    setTimeout(() => setCopiedKey(false), 2000)
  }

  async function handleCreateWebhook() {
    if (!whUrl.trim() || whEvents.length === 0) return
    await createWebhook.mutateAsync({ url: whUrl.trim(), events: whEvents })
    setWhUrl('')
    setWhEvents(['contact.created'])
  }

  return (
    <div className="space-y-6">
      {/* OpenAPI docs link */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-[var(--clay)]" /> Open Integration API
          </CardTitle>
          <CardDescription>
            A versioned REST API at <code className="font-mono text-xs">/api/v1/</code> for
            third-party integrations (HubSpot, Salesforce, Zapier, Make, …). Authenticated
            with API keys — no session cookie required.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <a
            href="/api/v1/docs"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--clay)] hover:text-[var(--clay)]"
          >
            <ExternalLink className="h-4 w-4" />
            Open API docs (Swagger UI)
          </a>
          <span className="mx-3 text-muted-foreground text-sm">·</span>
          <a
            href="/api/v1/openapi.json"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm text-[var(--clay)] hover:underline"
          >
            <ExternalLink className="h-4 w-4" />
            openapi.json
          </a>
        </CardContent>
      </Card>

      {/* New key revealed banner */}
      {newKeySecret && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="mb-2 text-sm font-medium text-emerald-800 dark:text-emerald-300">
            API key generated — copy it now. It will not be shown again.
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded bg-white px-3 py-2 font-mono text-xs break-all border dark:bg-zinc-900">
              {newKeySecret}
            </code>
            <Button size="sm" variant="outline" onClick={handleCopyKey}>
              {copiedKey ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="mt-2 text-xs text-muted-foreground"
            onClick={() => setNewKeySecret(null)}
          >
            I've copied it, dismiss
          </Button>
        </div>
      )}

      {/* API keys */}
      <Card>
        <CardHeader>
          <CardTitle>API keys</CardTitle>
          <CardDescription>Keys authenticate requests to <code className="font-mono text-xs">/api/v1/</code> using <code className="font-mono text-xs">Authorization: Bearer &lt;key&gt;</code></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Create form */}
          <div className="rounded-md border bg-muted/20 p-4 space-y-3">
            <div className="text-sm font-medium">Generate new key</div>
            <div className="flex gap-2">
              <Input
                placeholder="Key name (e.g. HubSpot integration)"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreateKey() }}
              />
              <Button
                onClick={handleCreateKey}
                disabled={!keyName.trim() || keyScopes.length === 0 || createKey.isPending}
                className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)] shrink-0"
              >
                <Plus className="mr-2 h-4 w-4" />
                {createKey.isPending ? 'Generating…' : 'Generate'}
              </Button>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">Scopes</div>
              <div className="flex flex-wrap gap-2">
                {ALL_SCOPES.map((s) => (
                  <label key={s} className="flex cursor-pointer items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={keyScopes.includes(s)}
                      onChange={() => toggleScope(s)}
                    />
                    <code className="font-mono">{s}</code>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Key list */}
          {keysQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {(keysQ.data || []).length === 0 && !keysQ.isLoading && (
            <p className="text-sm text-muted-foreground">No API keys yet.</p>
          )}
          {(keysQ.data || []).map((k) => (
            <div key={k.id} className="flex items-center gap-3 rounded-md border p-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{k.name}</span>
                  <code className="font-mono text-xs text-muted-foreground">{k.prefix}…</code>
                </div>
                <div className="flex gap-1 mt-1 flex-wrap">
                  {(k.scopes || []).map((s) => (
                    <Badge key={s} variant="outline" className="text-[10px] font-mono">{s}</Badge>
                  ))}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Created {new Date(k.created_at).toLocaleDateString()}
                  {k.last_used_at && ` · Last used ${new Date(k.last_used_at).toLocaleDateString()}`}
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 shrink-0"
                onClick={() => { if (confirm(`Revoke key "${k.name}"?`)) revokeKey.mutate(k.id) }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Webhooks */}
      <Card>
        <CardHeader>
          <CardTitle>Webhooks</CardTitle>
          <CardDescription>
            Casanext POSTs HMAC-SHA256-signed events to your endpoint when contacts, leads,
            or viewings are created or updated.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Create form */}
          <div className="rounded-md border bg-muted/20 p-4 space-y-3">
            <div className="text-sm font-medium">Add webhook</div>
            <Input
              placeholder="https://your-service.com/webhook"
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
            />
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">Events to subscribe</div>
              <div className="flex flex-wrap gap-2">
                {EVENT_OPTIONS.map((e) => (
                  <label key={e} className="flex cursor-pointer items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={whEvents.includes(e)}
                      onChange={() => toggleEvent(e)}
                    />
                    <code className="font-mono">{e}</code>
                  </label>
                ))}
              </div>
            </div>
            <Button
              onClick={handleCreateWebhook}
              disabled={!whUrl.trim() || whEvents.length === 0 || createWebhook.isPending}
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            >
              <Plus className="mr-2 h-4 w-4" />
              {createWebhook.isPending ? 'Adding…' : 'Add webhook'}
            </Button>
          </div>

          {/* Webhook list */}
          {webhooksQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {(webhooksQ.data || []).length === 0 && !webhooksQ.isLoading && (
            <p className="text-sm text-muted-foreground">No webhooks configured.</p>
          )}
          {(webhooksQ.data || []).map((w) => (
            <div key={w.id} className="flex items-start gap-3 rounded-md border p-3">
              <div className="flex-1 min-w-0">
                <code className="font-mono text-xs break-all">{w.url}</code>
                <div className="flex gap-1 mt-1 flex-wrap">
                  {(w.events || []).map((e) => (
                    <Badge key={e} variant="outline" className="text-[10px] font-mono">{e}</Badge>
                  ))}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Added {new Date(w.created_at).toLocaleDateString()}
                  <Badge
                    className={`ml-2 text-[10px] ${w.active ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400' : 'bg-zinc-100 text-zinc-700'}`}
                  >
                    {w.active ? 'active' : 'paused'}
                  </Badge>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 shrink-0"
                onClick={() => { if (confirm('Delete this webhook?')) deleteWebhook.mutate(w.id) }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}


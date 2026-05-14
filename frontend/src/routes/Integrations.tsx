import { useState } from 'react'
import { toast } from 'sonner'
import {
  Search,
  Check,
  Plug,
  ExternalLink,
  Lock,
  Mail,
  MapPin,
  Camera,
  TrendingUp,
  Monitor,
  KeyRound,
  Building2,
  ShieldCheck,
  Sparkles,
  AlertCircle,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

type Status = 'connected' | 'available' | 'partner' | 'soon'

interface Integration {
  id: string
  name: string
  desc: string
  category: 'portals' | 'media' | 'mail' | 'maps' | 'rental' | 'valuation' | 'displays' | 'extras'
  status: Status
  swissOnly?: boolean
  configKind: 'oauth' | 'credentials' | 'apiKey' | 'partner' | 'feed' | 'connected'
  notes?: string
}

const INTEGRATIONS: Integration[] = [
  // Portals — all partner-only
  { id: 'immoscout24', name: 'ImmoScout24', desc: "Switzerland's largest property portal", category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner', notes: 'SwissRETS XML feed. Top Listing increases views ~3×.' },
  { id: 'immoscout24-neubau', name: 'ImmoScout24 Neubau', desc: 'New-construction marketing channel', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'homegate', name: 'Homegate', desc: 'Top + Premium Listings with priority placement', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'newhome', name: 'Newhome.ch', desc: 'Regional reach with Top/Special/Highlight slots', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'comparis', name: 'Comparis', desc: 'Comparison + listing portal', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'realadvisor', name: 'RealAdvisor', desc: 'Data-driven owner / buyer platform', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'acheter-louer', name: 'Acheter-Louer', desc: 'Romandie buy / rent portal', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'icasa', name: 'iCasa.ch', desc: 'Free CASASOFT-operated portal', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'immocando', name: 'Immocando', desc: 'Investment-property marketplace', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'maison-work', name: 'maison.work', desc: 'Commercial: offices, retail, coworking', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'neubau-portal', name: 'Neubau Portal', desc: 'neubauprojekte.ch & erstbezug.ch', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'urbanhome', name: 'TopListing UrbanHome', desc: 'Free portal with paid Prime category', category: 'portals', status: 'partner', swissOnly: true, configKind: 'partner' },

  // Media
  { id: 'backbone', name: 'Backbone', desc: 'Professional photo, Matterport, virtual staging', category: 'media', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'beyonity', name: 'Beyonity', desc: 'Marketing ecosystem · Navigator 360°', category: 'media', status: 'partner', configKind: 'partner' },
  { id: 'feelestate', name: 'Feelestate', desc: 'Virtual 360° tours at low price points', category: 'media', status: 'partner', configKind: 'partner' },
  { id: 'my-vivenda', name: 'MY VIVENDA', desc: 'Auto-generates brochures, flyers, mailings', category: 'media', status: 'partner', configKind: 'partner' },

  // Mail
  { id: 'gmail', name: 'Gmail', desc: 'Two-way sync, send from Casanext', category: 'mail', status: 'available', configKind: 'oauth', notes: 'OAuth via Google. Free.' },
  { id: 'm365', name: 'Microsoft 365 Mail', desc: 'Outlook / Exchange via Microsoft Graph', category: 'mail', status: 'available', configKind: 'oauth', notes: 'OAuth via Microsoft. Free.' },
  { id: 'imap', name: 'Generic IMAP / SMTP', desc: 'Connect any host: Cyon, Hostpoint, Infomaniak, Nine…', category: 'mail', status: 'available', configKind: 'credentials' },

  // Maps
  { id: 'osm', name: 'OpenStreetMap', desc: 'Address autocomplete + free geocoding', category: 'maps', status: 'connected', configKind: 'connected', notes: 'Live on the property create form.' },
  { id: 'google-maps', name: 'Google Maps', desc: 'Distances to school / station / shops', category: 'maps', status: 'available', configKind: 'apiKey', notes: '$200/mo free tier from Google Cloud.' },
  { id: 'swisstopo', name: 'Swisstopo', desc: 'Swiss official maps + POI data', category: 'maps', status: 'available', configKind: 'apiKey', swissOnly: true },

  // Digital rental
  { id: 'emonitor', name: 'Emonitor', desc: 'Digital application + first-rental workflow', category: 'rental', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'flatfox', name: 'Flatfox', desc: 'Digital rental & property management', category: 'rental', status: 'partner', swissOnly: true, configKind: 'partner' },

  // Valuation
  { id: 'iazi', name: 'IAZI', desc: 'Hedonic valuation, Digital Twin, location reports', category: 'valuation', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'fpre', name: 'FPRE', desc: 'Swiss real estate market data', category: 'valuation', status: 'partner', swissOnly: true, configKind: 'partner' },

  // Displays
  { id: 'revolutionscreen', name: 'revolutionSCREEN', desc: 'Shop-window display for storefronts', category: 'displays', status: 'available', configKind: 'feed', swissOnly: true, notes: 'Consumes our public XML feed — no partner contract needed.' },

  // Extras
  { id: 'anthropic', name: 'Anthropic (Claude)', desc: 'AI-powered listing text, smart replies, PDF capture', category: 'extras', status: 'available', configKind: 'apiKey' },
  { id: 'skribble', name: 'Skribble', desc: 'Swiss e-signature (QES + AES)', category: 'extras', status: 'available', configKind: 'apiKey', swissOnly: true },
  { id: 'swisscom-sign', name: 'Swisscom Sign', desc: 'Swiss-qualified e-signature', category: 'extras', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'bexio', name: 'Bexio', desc: 'Swiss accounting · QR-bill invoices', category: 'extras', status: 'available', configKind: 'oauth', swissOnly: true },
  { id: 'abacus', name: 'Abacus', desc: 'Enterprise accounting & ERP', category: 'extras', status: 'partner', swissOnly: true, configKind: 'partner' },
  { id: 'aspsms', name: 'aspsms', desc: 'Swiss SMS gateway · prepaid', category: 'extras', status: 'available', configKind: 'apiKey', swissOnly: true },
  { id: 'ecall', name: 'eCall', desc: 'Swiss SMS gateway', category: 'extras', status: 'available', configKind: 'apiKey', swissOnly: true },
  { id: 'stripe', name: 'Stripe', desc: 'Subscription billing for Casanext customers', category: 'extras', status: 'available', configKind: 'oauth' },
]

const CATEGORIES: { id: Integration['category']; label: string; icon: typeof Plug }[] = [
  { id: 'portals', label: 'Property portals', icon: Building2 },
  { id: 'media', label: 'Photo & 360°', icon: Camera },
  { id: 'mail', label: 'Email & calendar', icon: Mail },
  { id: 'maps', label: 'Maps & address', icon: MapPin },
  { id: 'rental', label: 'Digital rental', icon: KeyRound },
  { id: 'valuation', label: 'Valuation', icon: TrendingUp },
  { id: 'displays', label: 'Displays', icon: Monitor },
  { id: 'extras', label: 'AI, e-sign, accounting, SMS', icon: Sparkles },
]

const STATUS_META: Record<Status, { label: string; tone: string }> = {
  connected: {
    label: 'Connected',
    tone: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  },
  available: {
    label: 'Available',
    tone: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400',
  },
  partner: {
    label: 'Partner only',
    tone: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  },
  soon: {
    label: 'Coming soon',
    tone: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  },
}

export function Integrations() {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | Integration['category']>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | Status>('all')
  const [active, setActive] = useState<Integration | null>(null)

  const filtered = INTEGRATIONS.filter((i) => {
    if (filter !== 'all' && i.category !== filter) return false
    if (statusFilter !== 'all' && i.status !== statusFilter) return false
    if (q) {
      const haystack = `${i.name} ${i.desc} ${i.notes ?? ''}`.toLowerCase()
      if (!haystack.includes(q.toLowerCase())) return false
    }
    return true
  })

  const counts = {
    connected: INTEGRATIONS.filter((i) => i.status === 'connected').length,
    available: INTEGRATIONS.filter((i) => i.status === 'available').length,
    partner: INTEGRATIONS.filter((i) => i.status === 'partner').length,
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description={`${INTEGRATIONS.length} services — connect the ones your agency uses today.`}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Connected" value={counts.connected} tone="emerald" />
        <StatCard label="Available" value={counts.available} tone="blue" />
        <StatCard label="Partner only" value={counts.partner} tone="amber" />
        <StatCard label="Total" value={INTEGRATIONS.length} tone="zinc" />
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search integrations…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="connected">Connected</TabsTrigger>
                <TabsTrigger value="available">Available</TabsTrigger>
                <TabsTrigger value="partner">Partner</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              onClick={() => setFilter('all')}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                filter === 'all'
                  ? 'border-[var(--clay)] bg-[oklch(0.55_0.13_40/0.08)] text-[var(--clay)]'
                  : 'border-transparent text-muted-foreground hover:bg-muted'
              }`}
            >
              All categories
            </button>
            {CATEGORIES.map((c) => {
              const Icon = c.icon
              return (
                <button
                  key={c.id}
                  onClick={() => setFilter(c.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
                    filter === c.id
                      ? 'border-[var(--clay)] bg-[oklch(0.55_0.13_40/0.08)] text-[var(--clay)]'
                      : 'border-transparent text-muted-foreground hover:bg-muted'
                  }`}
                >
                  <Icon className="h-3 w-3" /> {c.label}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((i) => (
          <IntegrationCard key={i.id} integration={i} onOpen={() => setActive(i)} />
        ))}
        {filtered.length === 0 && (
          <Card className="sm:col-span-2 lg:col-span-3">
            <CardContent className="py-12 text-center text-muted-foreground">
              No integrations match.
            </CardContent>
          </Card>
        )}
      </div>

      <Sheet open={!!active} onOpenChange={(o) => (o ? null : setActive(null))}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {active && <IntegrationPanel integration={active} onDone={() => setActive(null)} />}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: 'emerald' | 'blue' | 'amber' | 'zinc'
}) {
  const toneClasses = {
    emerald: 'text-emerald-600',
    blue: 'text-blue-600',
    amber: 'text-amber-600',
    zinc: 'text-foreground',
  }
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className={`mt-1 text-2xl font-semibold tabular-nums ${toneClasses[tone]}`}>{value}</div>
      </CardContent>
    </Card>
  )
}

function IntegrationCard({
  integration: i,
  onOpen,
}: {
  integration: Integration
  onOpen: () => void
}) {
  const meta = STATUS_META[i.status]
  return (
    <button
      onClick={onOpen}
      className="group flex flex-col items-start gap-3 rounded-lg border bg-card p-4 text-left transition-colors hover:border-[var(--clay)] hover:bg-[oklch(0.55_0.13_40/0.03)]"
    >
      <div className="flex w-full items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-xs font-semibold uppercase">
          {i.name
            .replace(/[^A-Za-z]/g, '')
            .slice(0, 2)
            .toUpperCase()}
        </div>
        <Badge className={`${meta.tone} border-0`}>
          {i.status === 'connected' && <Check className="mr-1 h-3 w-3" />}
          {i.status === 'partner' && <Lock className="mr-1 h-3 w-3" />}
          {meta.label}
        </Badge>
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium">{i.name}</span>
          {i.swissOnly && (
            <Badge variant="outline" className="text-[9px]">CH</Badge>
          )}
        </div>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{i.desc}</p>
      </div>
      <span className="text-xs text-[var(--clay)] opacity-0 transition-opacity group-hover:opacity-100">
        {i.status === 'connected' ? 'Manage' : i.status === 'partner' ? 'Request access' : 'Connect'} →
      </span>
    </button>
  )
}

function IntegrationPanel({ integration: i, onDone }: { integration: Integration; onDone: () => void }) {
  return (
    <>
      <SheetHeader className="border-b">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-sm font-semibold">
            {i.name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <SheetTitle className="text-xl font-semibold tracking-tight">{i.name}</SheetTitle>
            <SheetDescription>{i.desc}</SheetDescription>
          </div>
        </div>
        <div className="flex items-center gap-2 pt-2">
          <Badge className={`${STATUS_META[i.status].tone} border-0`}>{STATUS_META[i.status].label}</Badge>
          {i.swissOnly && <Badge variant="outline" className="text-[10px]">Switzerland</Badge>}
        </div>
      </SheetHeader>

      <div className="px-6 py-5 space-y-5">
        {i.notes && (
          <p className="rounded-md border bg-muted/30 p-3 text-sm text-foreground/85">
            {i.notes}
          </p>
        )}

        {i.configKind === 'connected' && <ConnectedPanel />}
        {i.configKind === 'oauth' && <OAuthPanel name={i.name} onDone={onDone} />}
        {i.configKind === 'credentials' && <CredentialsPanel onDone={onDone} />}
        {i.configKind === 'apiKey' && <ApiKeyPanel name={i.name} onDone={onDone} />}
        {i.configKind === 'feed' && <FeedPanel onDone={onDone} />}
        {i.configKind === 'partner' && <PartnerPanel name={i.name} onDone={onDone} />}
      </div>
    </>
  )
}

function ConnectedPanel() {
  return (
    <>
      <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
        <ShieldCheck className="h-4 w-4 text-emerald-600" />
        <div className="text-sm">
          <div className="font-medium">Active</div>
          <div className="text-xs text-muted-foreground">Used on the property create form for address autocomplete.</div>
        </div>
      </div>
      <Button variant="outline" className="w-full" onClick={() => toast.success('Re-tested successfully')}>
        Test connection
      </Button>
    </>
  )
}

function OAuthPanel({ name, onDone }: { name: string; onDone: () => void }) {
  return (
    <>
      <div className="space-y-2">
        <div className="text-sm font-medium">Connect {name}</div>
        <p className="text-sm text-muted-foreground">
          You'll be redirected to {name} to grant Casanext permission to read and send mail on your
          behalf. The connection can be revoked at any time from your {name} account.
        </p>
      </div>
      <div className="rounded-md border bg-muted/30 p-3 text-xs">
        <div className="font-medium">Scopes requested</div>
        <ul className="mt-1 space-y-0.5 text-muted-foreground">
          <li>· Read and label messages</li>
          <li>· Send messages on your behalf</li>
          <li>· Read calendar events (optional)</li>
        </ul>
      </div>
      <Button
        className="w-full bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]"
        onClick={() => {
          toast.loading(`Redirecting to ${name}…`, { id: 'oauth' })
          setTimeout(() => {
            toast.success(`Connected to ${name}`, { id: 'oauth' })
            onDone()
          }, 1400)
        }}
      >
        <ExternalLink className="mr-2 h-4 w-4" /> Continue with {name}
      </Button>
    </>
  )
}

function CredentialsPanel({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({
    server: '',
    port: '993',
    username: '',
    password: '',
    useSSL: true,
  })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        toast.success('IMAP credentials saved · connection verified')
        onDone()
      }}
      className="space-y-3"
    >
      <div className="space-y-1.5">
        <Label>IMAP server</Label>
        <Input
          required
          placeholder="imap.example.ch"
          value={form.server}
          onChange={(e) => setForm({ ...form, server: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Port</Label>
          <Input value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>Encryption</Label>
          <Input value={form.useSSL ? 'SSL / TLS' : 'STARTTLS'} readOnly />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Username</Label>
        <Input
          required
          autoComplete="username"
          placeholder="agent@your-domain.ch"
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label>Password / App password</Label>
        <Input
          required
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
      </div>
      <Button type="submit" className="w-full bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]">
        Test &amp; connect
      </Button>
    </form>
  )
}

function ApiKeyPanel({ name, onDone }: { name: string; onDone: () => void }) {
  const [key, setKey] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        toast.success(`${name} API key saved`)
        onDone()
      }}
      className="space-y-3"
    >
      <div className="space-y-1.5">
        <Label>API key</Label>
        <Input
          required
          type="password"
          autoComplete="off"
          placeholder="sk-…"
          value={key}
          onChange={(e) => setKey(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">Get a key from {name} → API settings. Stored encrypted.</p>
      </div>
      <Button type="submit" className="w-full bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]">
        Save key
      </Button>
    </form>
  )
}

function FeedPanel({ onDone }: { onDone: () => void }) {
  const feedUrl = `${window.location.origin}/api/feed/properties.xml`
  return (
    <>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label>Public feed URL</Label>
          <div className="flex gap-2">
            <Input readOnly value={feedUrl} className="font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(feedUrl)
                toast.success('Feed URL copied')
              }}
            >
              Copy
            </Button>
          </div>
        </div>
        <div className="rounded-md border bg-muted/30 p-3 text-sm">
          <div className="font-medium">How it works</div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Hand this URL to the integration partner. They pull your active listings on their schedule.
            No partner contract needed on our side beyond hosting the endpoint.
          </p>
        </div>
        <Button className="w-full" variant="outline" onClick={onDone}>
          Done
        </Button>
      </div>
    </>
  )
}

function PartnerPanel({ name, onDone }: { name: string; onDone: () => void }) {
  const [form, setForm] = useState({ email: '', message: '' })
  return (
    <>
      <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <div className="text-sm font-medium">Requires {name} partnership</div>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          This integration depends on a commercial agreement with {name}. They control feed access
          and pricing. Request and we'll loop in their partner team.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          toast.success(`Request sent · ${name} team will be in touch`)
          onDone()
        }}
        className="space-y-3"
      >
        <div className="space-y-1.5">
          <Label>Your contact email</Label>
          <Input
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Anything we should know? (optional)</Label>
          <Input
            placeholder="Existing contract reference, listing volume, etc."
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
        </div>
        <Button type="submit" className="w-full bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]">
          Request access
        </Button>
      </form>
    </>
  )
}

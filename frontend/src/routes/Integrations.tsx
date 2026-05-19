import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  Check,
  Lock,
  Mail,
  Camera,
  TrendingUp,
  KeyRound,
  Building2,
  Sparkles,
  AlertCircle,
  PenLine,
  Wallet,
  ExternalLink,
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
import {
  useIntegrations,
  useUpsertIntegration,
  useDisconnectIntegration,
  useTestIntegration,
  type Integration,
  type IntegrationKind,
} from '@/lib/integrations'

const KIND_META: Record<IntegrationKind, { label: string; icon: typeof Building2 }> = {
  portal: { label: 'Listing portals', icon: Building2 },
  email: { label: 'Email', icon: Mail },
  ai: { label: 'AI', icon: Sparkles },
  valuation: { label: 'Valuation', icon: TrendingUp },
  photography: { label: 'Photography', icon: Camera },
  esign: { label: 'E-signature', icon: PenLine },
  accounting: { label: 'Accounting', icon: Wallet },
  tour: { label: 'Virtual tours', icon: KeyRound },
  social: { label: 'Social media', icon: Sparkles },
  connector: { label: 'Connectors', icon: Sparkles },
  other: { label: 'Other', icon: Sparkles },
}

const STATUS_META = {
  configured: { label: 'Connected', tone: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400' },
  not_configured: { label: 'Not configured', tone: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' },
  error: { label: 'Error', tone: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400' },
} as const

export function Integrations() {
  const { data: integrations = [], isLoading } = useIntegrations()
  const [q, setQ] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | IntegrationKind>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'configured' | 'not_configured'>('all')
  const [active, setActive] = useState<Integration | null>(null)

  // Deep link: ?slug=infomaniak opens the sheet directly.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('slug')
    if (slug && integrations.length) {
      const found = integrations.find((i) => i.slug === slug)
      if (found) setActive(found)
    }
  }, [integrations])

  // Keep `active` synced with the latest server state when integrations refresh.
  useEffect(() => {
    if (!active) return
    const fresh = integrations.find((i) => i.slug === active.slug)
    if (fresh) setActive(fresh)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrations])

  const filtered = useMemo(() => {
    return integrations.filter((i) => {
      if (kindFilter !== 'all' && i.kind !== kindFilter) return false
      if (statusFilter !== 'all' && i.status !== statusFilter) return false
      if (q) {
        const hay = `${i.name} ${i.description}`.toLowerCase()
        if (!hay.includes(q.toLowerCase())) return false
      }
      return true
    })
  }, [integrations, q, kindFilter, statusFilter])

  const counts = useMemo(
    () => ({
      configured: integrations.filter((i) => i.status === 'configured').length,
      ready: integrations.filter((i) => i.adapter_status === 'ready').length,
      stub: integrations.filter((i) => i.adapter_status === 'stub').length,
    }),
    [integrations],
  )

  const kindsInUse = useMemo(() => {
    const set = new Set<IntegrationKind>()
    integrations.forEach((i) => set.add(i.kind))
    return Array.from(set)
  }, [integrations])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description={`${integrations.length} providers. Credentials live in your agency — wiring a partner is one adapter file away.`}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Connected" value={counts.configured} tone="emerald" />
        <StatCard label="Adapter ready" value={counts.ready} tone="blue" />
        <StatCard label="Partner contract needed" value={counts.stub} tone="amber" />
        <StatCard label="Total" value={integrations.length} tone="zinc" />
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
                <TabsTrigger value="configured">Connected</TabsTrigger>
                <TabsTrigger value="not_configured">Not configured</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              onClick={() => setKindFilter('all')}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                kindFilter === 'all'
                  ? 'border-[var(--clay)] bg-[var(--clay-soft-strong)] text-[var(--clay)]'
                  : 'border-transparent text-muted-foreground hover:bg-muted'
              }`}
            >
              All kinds
            </button>
            {kindsInUse.map((k) => {
              const meta = KIND_META[k]
              const Icon = meta.icon
              return (
                <button
                  key={k}
                  onClick={() => setKindFilter(k)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
                    kindFilter === k
                      ? 'border-[var(--clay)] bg-[var(--clay-soft-strong)] text-[var(--clay)]'
                      : 'border-transparent text-muted-foreground hover:bg-muted'
                  }`}
                >
                  <Icon className="h-3 w-3" /> {meta.label}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          <Card className="sm:col-span-2 lg:col-span-3">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">Loading…</CardContent>
          </Card>
        ) : (
          filtered.map((i) => (
            <IntegrationCard key={i.slug} integration={i} onOpen={() => setActive(i)} />
          ))
        )}
        {!isLoading && filtered.length === 0 && (
          <Card className="sm:col-span-2 lg:col-span-3">
            <CardContent className="py-12 text-center text-muted-foreground">No integrations match.</CardContent>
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
  const toneClass =
    tone === 'emerald' ? 'text-emerald-600'
    : tone === 'blue' ? 'text-blue-600'
    : tone === 'amber' ? 'text-amber-600'
    : 'text-foreground'
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className={`mt-1 text-2xl font-semibold tabular-nums ${toneClass}`}>{value}</div>
      </CardContent>
    </Card>
  )
}

function IntegrationCard({ integration: i, onOpen }: { integration: Integration; onOpen: () => void }) {
  const status = STATUS_META[i.status]
  return (
    <button
      onClick={onOpen}
      className="group flex flex-col items-start gap-3 rounded-lg border bg-card p-4 text-left transition-colors hover:border-[var(--clay)] hover:bg-[var(--clay-soft)]"
    >
      <div className="flex w-full items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-xs font-semibold uppercase">
          {i.name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()}
        </div>
        <Badge className={`${status.tone} border-0`}>
          {i.status === 'configured' && <Check className="mr-1 h-3 w-3" />}
          {i.status === 'error' && <AlertCircle className="mr-1 h-3 w-3" />}
          {status.label}
        </Badge>
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium">{i.name}</span>
          {i.adapter_status === 'stub' && (
            <Badge variant="outline" className="text-[9px]">
              <Lock className="mr-1 h-2.5 w-2.5" />
              Partner
            </Badge>
          )}
        </div>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{i.description}</p>
        {i.status === 'error' && i.last_error && (
          <p className="mt-1.5 line-clamp-2 text-[11px] text-red-600">{i.last_error}</p>
        )}
      </div>
      <span className="text-xs text-[var(--clay)] opacity-0 transition-opacity group-hover:opacity-100">
        {i.status === 'configured' ? 'Manage' : 'Connect'} →
      </span>
    </button>
  )
}

function IntegrationPanel({ integration: i, onDone }: { integration: Integration; onDone: () => void }) {
  const upsert = useUpsertIntegration()
  const disconnect = useDisconnectIntegration()
  const test = useTestIntegration()

  const initial = useMemo(() => {
    // We never receive existing config back from the API for security.
    // Initialize all fields blank; saving overwrites.
    const obj: Record<string, string> = {}
    i.config_schema.forEach((f) => (obj[f.key] = ''))
    return obj
  }, [i.slug, i.config_schema])

  const [form, setForm] = useState<Record<string, string>>(initial)
  useEffect(() => setForm(initial), [initial])

  return (
    <>
      <SheetHeader className="border-b">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-sm font-semibold">
            {i.name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <SheetTitle className="text-xl font-semibold tracking-tight">{i.name}</SheetTitle>
            <SheetDescription>{i.description}</SheetDescription>
          </div>
        </div>
        <div className="flex items-center gap-2 pt-2">
          <Badge className={`${STATUS_META[i.status].tone} border-0`}>{STATUS_META[i.status].label}</Badge>
          {i.adapter_status === 'stub' ? (
            <Badge variant="outline" className="text-[10px]">
              <Lock className="mr-1 h-2.5 w-2.5" />
              Partner contract required
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[10px]">Adapter ready</Badge>
          )}
        </div>
      </SheetHeader>

      <div className="space-y-5 px-6 py-5">
        {i.adapter_status === 'stub' && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <span className="font-medium">Partner contract required to go live</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Save credentials now to pre-stage the connection. Live calls light up automatically once the {i.name} adapter is implemented.
            </p>
          </div>
        )}

        {i.status === 'error' && i.last_error && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            <span className="font-medium">Last error:</span> {i.last_error}
          </div>
        )}

        {i.docs_url && (
          <a
            href={i.docs_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--clay)] hover:underline"
          >
            <ExternalLink className="h-3 w-3" />
            Provider documentation
          </a>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            upsert.mutate({ slug: i.slug, config: form })
          }}
          className="space-y-3"
        >
          {i.config_schema.length === 0 && (
            <p className="text-sm text-muted-foreground">
              This provider has no settings to configure. Use the Test button to verify connectivity.
            </p>
          )}
          {i.config_schema.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <Label>{f.label}</Label>
              <Input
                type={f.type === 'password' ? 'password' : f.type === 'number' ? 'number' : 'text'}
                required={f.required}
                placeholder={f.placeholder}
                autoComplete={f.type === 'password' ? 'new-password' : 'off'}
                value={form[f.key] || ''}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              />
            </div>
          ))}

          <div className="flex flex-wrap gap-2 pt-1">
            {i.config_schema.length > 0 && (
              <Button
                type="submit"
                disabled={upsert.isPending}
                className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              >
                {upsert.isPending ? 'Saving…' : i.status === 'configured' ? 'Update credentials' : 'Save credentials'}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={test.isPending || i.status === 'not_configured'}
              onClick={() => test.mutate(i.slug)}
            >
              {test.isPending ? 'Testing…' : 'Test connection'}
            </Button>
            {i.status !== 'not_configured' && (
              <Button
                type="button"
                variant="ghost"
                className="ml-auto text-red-600 hover:text-red-700"
                disabled={disconnect.isPending}
                onClick={() => {
                  disconnect.mutate(i.slug)
                  onDone()
                }}
              >
                Disconnect
              </Button>
            )}
          </div>
        </form>
      </div>
    </>
  )
}

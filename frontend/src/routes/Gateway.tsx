import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Copy, Check, RefreshCw, AlertCircle, Globe, ArrowDownToLine, Network } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { IntegrationGate } from '@/components/IntegrationGate'
import { api, API_BASE } from '@/lib/api'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Agency {
  slug: string
  name: string
}

interface GatewayChannel {
  kind: 'portal' | 'feed' | 'rem'
  slug: string
  label: string
  status: string
  last_sync_at: string | null
}

interface RemImportResult {
  ok: boolean
  message: string
  imported: number
  updated: number
  skipped: number
  errors: string[]
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

function useAgency() {
  return useQuery<Agency>({
    queryKey: ['agency', 'me'],
    queryFn: async () => {
      const res = await api.get<Agency>('/agencies/me')
      return res.data
    },
    staleTime: 60_000,
  })
}

function useGatewayChannels() {
  return useQuery<GatewayChannel[]>({
    queryKey: ['gateway', 'channels'],
    queryFn: async () => {
      const res = await api.get<GatewayChannel[]>('/integrations/gateway/channels')
      return res.data
    },
    staleTime: 30_000,
  })
}

function useRemImport() {
  return useMutation<RemImportResult, Error, void>({
    mutationFn: async () => {
      const res = await api.post<RemImportResult>('/integrations/rem/import', {})
      return res.data
    },
    onSuccess: (data) => {
      if (data.ok) {
        toast.success(`REM import complete — ${data.imported} imported, ${data.updated} updated`)
      } else {
        toast.error(data.message)
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'REM import failed.')
    },
  })
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildFeedUrl(base: string, agencySlug: string, format: 'json' | 'xml'): string {
  // Strip trailing /api if present, build absolute URL to the feed endpoint
  const origin = base.startsWith('http') ? base.replace(/\/api$/, '') : window.location.origin
  return `${origin}/api/feed/${agencySlug}/properties.swissrets.${format}`
}

const KIND_META: Record<string, { label: string; icon: typeof Globe }> = {
  portal: { label: 'Portal push', icon: Globe },
  feed: { label: 'Feed pull', icon: Network },
  rem: { label: 'REM import', icon: ArrowDownToLine },
}

const STATUS_TONE: Record<string, string> = {
  published: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  pending: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  error: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400',
  paused: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  unpublished: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400',
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }
  return (
    <button
      onClick={copy}
      className="ml-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-[var(--clay)] hover:bg-[var(--clay-soft)] transition-colors"
      title="Copy URL"
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function Gateway() {
  const { data: agency } = useAgency()
  const agencySlug = agency?.slug || ''

  const { data: channels = [], isLoading, refetch } = useGatewayChannels()
  const remImport = useRemImport()

  const portalChannels = channels.filter((c) => c.kind === 'portal')
  const feedChannels = channels.filter((c) => c.kind === 'feed')
  const remChannels = channels.filter((c) => c.kind === 'rem')

  const jsonFeedUrl = agencySlug ? buildFeedUrl(API_BASE, agencySlug, 'json') : ''
  const xmlFeedUrl = agencySlug ? buildFeedUrl(API_BASE, agencySlug, 'xml') : ''

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Gateway"
        description="Export listings to every channel. Import vacancies from property-management systems."
      />

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Portal channels" value={portalChannels.length} />
        <StatCard label="Feed URLs" value={feedChannels.length + (agencySlug ? 2 : 0)} />
        <StatCard label="REM channels" value={remChannels.length} />
      </div>

      {/* Portal channels table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold tracking-tight">
              Connected channels
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="px-6 py-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : channels.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-muted-foreground">
              No channels yet. Publish a property to a portal to see it here.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="px-6 py-2.5 text-left font-medium">Channel</th>
                  <th className="px-4 py-2.5 text-left font-medium">Kind</th>
                  <th className="px-4 py-2.5 text-left font-medium">Status</th>
                  <th className="px-4 py-2.5 text-left font-medium">Last sync</th>
                </tr>
              </thead>
              <tbody>
                {channels.map((ch) => {
                  const meta = KIND_META[ch.kind] || KIND_META.portal
                  const Icon = meta.icon
                  const tone = STATUS_TONE[ch.status] || STATUS_TONE.pending
                  return (
                    <tr key={`${ch.kind}:${ch.slug}`} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-6 py-3 font-medium">{ch.label || ch.slug}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Icon className="h-3.5 w-3.5" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={`${tone} border-0 text-xs`}>{ch.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {ch.last_sync_at
                          ? new Date(ch.last_sync_at).toLocaleString()
                          : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* SwissRETS pull feed URLs */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold tracking-tight">
            SwissRETS pull-feed URLs
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Share these URLs with portals or screen-systems that use pull-feed ingest
            (e.g. revolutionSCREEN). The feeds are public, read-only, and rate-limited.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {!agencySlug && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30">
              <span className="text-amber-700 dark:text-amber-400">
                Agency slug not loaded — reload the page or check your agency settings.
              </span>
            </div>
          )}
          {agencySlug && (
            <>
              <FeedUrlRow label="JSON feed" url={jsonFeedUrl} />
              <FeedUrlRow label="XML feed" url={xmlFeedUrl} />
            </>
          )}
        </CardContent>
      </Card>

      {/* REM import panel */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold tracking-tight">
            REM / ERP inbound import
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Import vacancy and listing data from property-management systems
            (REM/ERP). Deduplicates by external ID.
          </p>
        </CardHeader>
        <CardContent>
          <IntegrationGate provider="rem">
            <RemImportPanel remImport={remImport} />
          </IntegrationGate>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  )
}

function FeedUrlRow({ label, url }: { label: string; url: string }) {
  return (
    <div className="flex items-start gap-3 rounded-md border bg-muted/30 p-3">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <code className="mt-0.5 block break-all text-xs">{url}</code>
      </div>
      <CopyButton value={url} />
    </div>
  )
}

function RemImportPanel({
  remImport,
}: {
  remImport: ReturnType<typeof useRemImport>
}) {
  const { isPending, data } = remImport

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <span className="text-sm font-medium text-amber-800 dark:text-amber-300">
            Partner contract required
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          The REM adapter is implemented as a pipeline scaffold — the import endpoint,
          deduplication by external ID, and field-mapping framework are in place. Live
          calls require a REM vendor endpoint and credentials configured above.
        </p>
      </div>

      <Button
        onClick={() => remImport.mutate()}
        disabled={isPending}
        className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
      >
        {isPending ? (
          <>
            <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            Importing…
          </>
        ) : (
          <>
            <ArrowDownToLine className="mr-2 h-4 w-4" />
            Trigger REM import
          </>
        )}
      </Button>

      {data && !data.ok && (
        <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs text-muted-foreground dark:border-zinc-700 dark:bg-zinc-900">
          <span className="font-medium">Result:</span> {data.message}
        </div>
      )}

      {data && data.ok && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm dark:border-emerald-900 dark:bg-emerald-950/30">
          <span className="font-medium text-emerald-700 dark:text-emerald-400">Import complete</span>
          <div className="mt-1 flex gap-4 text-xs text-muted-foreground">
            <span>Imported: <strong>{data.imported}</strong></span>
            <span>Updated: <strong>{data.updated}</strong></span>
            <span>Skipped: <strong>{data.skipped}</strong></span>
          </div>
        </div>
      )}
    </div>
  )
}

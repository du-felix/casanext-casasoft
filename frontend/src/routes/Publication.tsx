import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertCircle, CheckCircle2, Lock, RefreshCw, Share2 } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { api } from '@/lib/api'
import { useIntegrations } from '@/lib/integrations'
import { useReportPortals } from '@/lib/reports'
import { IntegrationGate } from '@/components/IntegrationGate'

export function Publication() {
  const qc = useQueryClient()
  const portalsQ = useReportPortals()
  const { data: integrations = [] } = useIntegrations()

  const portalProviders = integrations.filter((i) => i.kind === 'portal')
  const socialProviders = integrations.filter((i) => i.kind === 'social')

  const syncAll = useMutation({
    mutationFn: async () => (await api.post('/integrations/portals/sync-all')).data,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['reports', 'portals'] })
      qc.invalidateQueries({ queryKey: ['integrations'] })
      toast.success(
        `Sync done — refreshed ${data.refreshed}, skipped ${data.skipped}, errored ${data.errored}.`,
      )
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Sync failed')
    },
  })

  const stats = portalsQ.data || []
  const byPortal = new Map(stats.map((p) => [p.portal, p]))
  const totalActive = stats.reduce((s, p) => s + p.active, 0)
  const totalErrors = stats.reduce((s, p) => s + p.error, 0)
  const totalQueued = stats.reduce((s, p) => s + p.queued, 0)
  const configuredPortals = portalProviders.filter((p) => p.status === 'configured').length

  return (
    <div className="space-y-6">
      <PageHeader
        title="Portal publication"
        description="Sync your listings to property portals — Swiss and international. Sync is real; calls fall through to an adapter that returns an honest error until a partner contract is signed."
        actions={
          <Button onClick={() => syncAll.mutate()} disabled={syncAll.isPending}>
            <RefreshCw className={`mr-2 h-4 w-4 ${syncAll.isPending ? 'animate-spin' : ''}`} />
            Sync all
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard label="Active publications" value={totalActive} note={`across ${stats.length} portals`} />
        <StatCard
          label="Sync errors"
          value={totalErrors}
          tone={totalErrors > 0 ? 'rose' : undefined}
          note="need attention"
        />
        <StatCard label="Queued" value={totalQueued} note="awaiting first sync" />
        <StatCard label="Configured portals" value={configuredPortals} note={`of ${portalProviders.length}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {portalProviders.map((portal) => {
          const stat = byPortal.get(portal.slug)
          const live = stat?.active ?? 0
          const queued = stat?.queued ?? 0
          const errors = stat?.error ?? 0
          const total = live + queued + errors
          const configured = portal.status === 'configured'
          const isStub = portal.adapter_status === 'stub'
          return (
            <Card key={portal.slug}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-sm font-semibold uppercase">
                      {portal.name.replace(/[^A-Za-z]/g, '').slice(0, 2)}
                    </div>
                    <div>
                      <CardTitle className="text-base">{portal.name}</CardTitle>
                      <CardDescription className="flex items-center gap-1.5">
                        {configured ? (
                          <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                            Connected
                          </Badge>
                        ) : (
                          <Badge variant="outline">Not configured</Badge>
                        )}
                        {isStub && (
                          <Badge variant="outline" className="text-[10px]">
                            <Lock className="mr-1 h-2.5 w-2.5" />
                            Partner
                          </Badge>
                        )}
                      </CardDescription>
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/integrations?slug=${portal.slug}`}>Configure</a>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-xl font-semibold tabular-nums">{live}</div>
                    <div className="text-xs text-muted-foreground">Live</div>
                  </div>
                  <div>
                    <div className="text-xl font-semibold tabular-nums">{queued}</div>
                    <div className="text-xs text-muted-foreground">Queued</div>
                  </div>
                  <div>
                    <div className={`text-xl font-semibold tabular-nums ${errors > 0 ? 'text-rose-600' : ''}`}>
                      {errors}
                    </div>
                    <div className="text-xs text-muted-foreground">Errors</div>
                  </div>
                </div>
                <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                  {total > 0 && (
                    <>
                      <div className="bg-emerald-500" style={{ width: `${(live / total) * 100}%` }} />
                      <div className="bg-amber-500" style={{ width: `${(queued / total) * 100}%` }} />
                      <div className="bg-rose-500" style={{ width: `${(errors / total) * 100}%` }} />
                    </>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {errors > 0 ? (
                      <>
                        <AlertCircle className="h-3 w-3 text-rose-500" />
                        Re-sync required
                      </>
                    ) : !configured ? (
                      <>
                        <Lock className="h-3 w-3" />
                        Add credentials to enable sync
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        {isStub ? 'Awaiting partner adapter' : 'Healthy'}
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
        {portalProviders.length === 0 && (
          <Card className="lg:col-span-2">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">Loading providers…</CardContent>
          </Card>
        )}
      </div>

      {/* Social channels — C2 */}
      {socialProviders.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-medium tracking-tight">Social channels</h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {socialProviders.map((channel) => {
              const configured = channel.status === 'configured'
              return (
                <IntegrationGate key={channel.slug} provider={channel.slug} mode="panel">
                  <Card key={channel.slug}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-sm font-semibold uppercase">
                            {channel.name.slice(0, 2)}
                          </div>
                          <div>
                            <CardTitle className="text-base">{channel.name}</CardTitle>
                            <CardDescription className="flex items-center gap-1.5">
                              {configured ? (
                                <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                                  Connected
                                </Badge>
                              ) : (
                                <Badge variant="outline">Not configured</Badge>
                              )}
                              <Badge variant="outline" className="text-[10px]">
                                <Lock className="mr-1 h-2.5 w-2.5" />
                                OAuth
                              </Badge>
                            </CardDescription>
                          </div>
                        </div>
                        <Button asChild variant="outline" size="sm">
                          <a href={`/integrations?slug=${channel.slug}`}>Configure</a>
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-muted-foreground">{channel.description}</p>
                    </CardContent>
                  </Card>
                </IntegrationGate>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  note,
  tone,
}: {
  label: string
  value: number
  note: string
  tone?: 'rose'
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div
          className={`mt-2 text-2xl font-semibold tabular-nums ${
            tone === 'rose' ? 'text-rose-600' : ''
          }`}
        >
          {value}
        </div>
        <div className="text-xs text-muted-foreground">{note}</div>
      </CardContent>
    </Card>
  )
}

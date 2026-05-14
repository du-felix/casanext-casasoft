import { CheckCircle2, AlertCircle, Globe, RefreshCw, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Switch } from '@/components/ui/switch'

const PORTALS = [
  { name: 'ImmoScout24', live: 42, queued: 3, errors: 0, fee: 'CHF 89 / mo', logo: 'IS', enabled: true },
  { name: 'Homegate', live: 38, queued: 2, errors: 1, fee: 'CHF 119 / mo', logo: 'HG', enabled: true },
  { name: 'Newhome', live: 28, queued: 0, errors: 0, fee: 'CHF 49 / mo', logo: 'NH', enabled: true },
  { name: 'Comparis', live: 14, queued: 1, errors: 0, fee: 'CHF 39 / mo', logo: 'CP', enabled: true },
  { name: 'RealAdvisor', live: 8, queued: 0, errors: 0, fee: 'CHF 29 / mo', logo: 'RA', enabled: false },
  { name: 'iCasa.ch', live: 6, queued: 0, errors: 0, fee: 'CHF 19 / mo', logo: 'IC', enabled: false },
  { name: 'Agency website', live: 44, queued: 0, errors: 0, fee: 'Included', logo: 'AW', enabled: true },
]

export function Publication() {
  const totalLive = PORTALS.reduce((s, p) => s + p.live, 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Portal publication"
        description="Sync your listings to property portals — Swiss and international"
        actions={
          <Button
            onClick={() => {
              toast.loading('Syncing across portals…', { id: 'sync' })
              setTimeout(() => toast.success('All portals synced', { id: 'sync' }), 1500)
            }}
          >
            <RefreshCw className="mr-2 h-4 w-4" /> Sync all
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Total publications</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">{totalLive}</div>
            <div className="text-xs text-muted-foreground">across {PORTALS.filter(p => p.enabled).length} portals</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Sync errors</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-rose-600">
              {PORTALS.reduce((s, p) => s + p.errors, 0)}
            </div>
            <div className="text-xs text-muted-foreground">need attention</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Pending</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">{PORTALS.reduce((s, p) => s + p.queued, 0)}</div>
            <div className="text-xs text-muted-foreground">queued for sync</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Monthly cost</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">CHF 325</div>
            <div className="text-xs text-muted-foreground">portal subscriptions</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {PORTALS.map((p) => (
          <Card key={p.name}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
                    {p.logo}
                  </div>
                  <div>
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    <CardDescription>{p.fee}</CardDescription>
                  </div>
                </div>
                <Switch defaultChecked={p.enabled} />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-xl font-semibold tabular-nums">{p.live}</div>
                  <div className="text-xs text-muted-foreground">Live</div>
                </div>
                <div>
                  <div className="text-xl font-semibold tabular-nums">{p.queued}</div>
                  <div className="text-xs text-muted-foreground">Queued</div>
                </div>
                <div>
                  <div className={`text-xl font-semibold tabular-nums ${p.errors > 0 ? 'text-rose-600' : ''}`}>
                    {p.errors}
                  </div>
                  <div className="text-xs text-muted-foreground">Errors</div>
                </div>
              </div>
              <Progress value={(p.live / 50) * 100} className="h-1" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {p.errors > 0 ? (
                    <>
                      <AlertCircle className="h-3 w-3 text-rose-500" />
                      Re-sync required
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                      Healthy
                    </>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toast(`Opening ${p.name} portal admin…`)}
                >
                  <ExternalLink className="mr-2 h-3 w-3" /> Open
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

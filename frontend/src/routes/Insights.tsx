import { RefreshCw, Trophy, TrendingDown, Home, Percent } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/PageHeader'
import { useOutcomesSummary, useRecomputeOutcomes } from '@/lib/intelligence'

const KIND_META: Record<string, { label: string; icon: typeof Trophy }> = {
  lead_won: { label: 'Leads won', icon: Trophy },
  lead_lost: { label: 'Leads lost', icon: TrendingDown },
  property_sold: { label: 'Properties sold / rented', icon: Home },
}

export function Insights() {
  const summary = useOutcomesSummary()
  const recompute = useRecomputeOutcomes()
  const data = summary.data
  const winPct = data ? Math.round(data.win_rate * 100) : 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Insights"
        description="Outcome-learning loop — historical wins, losses and closed deals derived from your pipeline."
        actions={
          <Button
            size="sm"
            disabled={recompute.isPending}
            onClick={() => recompute.mutate()}
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${recompute.isPending ? 'animate-spin' : ''}`} />
            Recompute outcomes
          </Button>
        }
      />

      {summary.isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {summary.isError && !data && (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Could not load outcomes. Try recomputing.
          </CardContent>
        </Card>
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(KIND_META).map(([kind, meta]) => {
              const Icon = meta.icon
              return (
                <Card key={kind}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                      <Icon className="h-4 w-4" /> {meta.label}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-semibold tabular-nums">
                      {data.counts[kind] ?? 0}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Percent className="h-4 w-4" /> Win rate
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-semibold tabular-nums">{winPct}%</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Across {data.total_leads_decided} decided lead
                  {data.total_leads_decided === 1 ? '' : 's'}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>How this works</CardTitle>
              <CardDescription>
                Outcomes are derived by scanning leads in won/lost stages and
                properties marked sold/rented. Recompute is idempotent — it never
                duplicates existing rows. Event-driven capture is planned.
              </CardDescription>
            </CardHeader>
          </Card>
        </>
      )}
    </div>
  )
}

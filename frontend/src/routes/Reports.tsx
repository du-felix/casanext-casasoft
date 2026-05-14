import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  Cell,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts'
import { TrendingUp, Clock, Users, DollarSign, Info } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import {
  useReportRevenue,
  useReportSources,
  useReportAgents,
  useReportDom,
  useReportPortals,
} from '@/lib/reports'

const CHART_COLORS = [
  'var(--clay)',
  'oklch(0.696 0.17 162.48)',
  'oklch(0.769 0.188 70.08)',
  'oklch(0.645 0.246 16.439)',
  'oklch(0.627 0.265 303.9)',
  'oklch(0.55 0.18 230)',
]

const TOOLTIP_STYLE = {
  background: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: '6px',
}

export function Reports() {
  const revenue = useReportRevenue()
  const sources = useReportSources()
  const agents = useReportAgents()
  const dom = useReportDom()
  const portals = useReportPortals()

  const totals = useMemo(() => {
    const totalCommission = (revenue.data || []).reduce((s, r) => s + r.value, 0)
    const totalDeals = (revenue.data || []).reduce((s, r) => s + r.deals, 0)
    const activeAgents = (agents.data || []).filter((a) => a.user_id).length
    return { totalCommission, totalDeals, activeAgents }
  }, [revenue.data, agents.data])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Pipeline performance, agent KPIs, and market signals — computed from live data."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Won pipeline value (12m)"
          value={
            revenue.data
              ? `CHF ${Math.round(totals.totalCommission).toLocaleString('en-CH')}`
              : '—'
          }
          icon={DollarSign}
        />
        <KpiCard
          label="Won deals (12m)"
          value={revenue.data ? String(totals.totalDeals) : '—'}
          icon={TrendingUp}
        />
        <KpiCard
          label="Active properties (DoM bucketed)"
          value={
            dom.data ? String(dom.data.reduce((s, r) => s + r.count, 0)) : '—'
          }
          icon={Clock}
        />
        <KpiCard
          label="Active agents"
          value={agents.data ? String(totals.activeAgents) : '—'}
          icon={Users}
        />
      </div>

      <Tabs defaultValue="revenue">
        <TabsList>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="sources">Lead sources</TabsTrigger>
          <TabsTrigger value="agents">Agent performance</TabsTrigger>
          <TabsTrigger value="market">Market</TabsTrigger>
          <TabsTrigger value="portals">Portals</TabsTrigger>
        </TabsList>

        <TabsContent value="revenue">
          <Card>
            <CardHeader>
              <CardTitle>Won pipeline value by month</CardTitle>
              <CardDescription>
                Sum of <code>estimated_value</code> for leads in the <em>won</em> stage, bucketed by month.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {revenue.isLoading && <ChartSkeleton />}
              {revenue.data && revenue.data.length === 0 && (
                <EmptyState text="No won leads in the selected window yet." />
              )}
              {revenue.data && revenue.data.length > 0 && (
                <ResponsiveContainer width="100%" height={340}>
                  <LineChart data={revenue.data}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis
                      dataKey="month"
                      className="text-xs"
                      tickFormatter={(v: string) => v.slice(0, 7)}
                    />
                    <YAxis
                      className="text-xs"
                      tickFormatter={(v) => `${(Number(v) / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(v) => `CHF ${Number(v).toLocaleString()}`}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="value" stroke="var(--clay)" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sources">
          <Card>
            <CardHeader>
              <CardTitle>Leads by source</CardTitle>
              <CardDescription>All leads in the agency, grouped by source field.</CardDescription>
            </CardHeader>
            <CardContent>
              {sources.isLoading && <ChartSkeleton />}
              {sources.data && sources.data.length === 0 && <EmptyState text="No leads yet." />}
              {sources.data && sources.data.length > 0 && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={sources.data}
                        dataKey="count"
                        nameKey="source"
                        innerRadius={60}
                        outerRadius={100}
                      >
                        {sources.data.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={sources.data}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="source" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        {sources.data.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="agents">
          <Card>
            <CardHeader>
              <CardTitle>Agent leaderboard</CardTitle>
              <CardDescription>
                Leads open / won / lost, viewings booked, and pipeline value per assigned agent.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {agents.isLoading && <ChartSkeleton />}
              {agents.data && agents.data.length === 0 && (
                <EmptyState text="No assigned leads yet." />
              )}
              {agents.data && agents.data.length > 0 && (
                <ResponsiveContainer width="100%" height={Math.max(260, agents.data.length * 56)}>
                  <BarChart data={agents.data} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis type="number" className="text-xs" />
                    <YAxis type="category" dataKey="name" className="text-xs" width={140} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend />
                    <Bar dataKey="leads_open" name="Open" fill={CHART_COLORS[0]} radius={[0, 4, 4, 0]} />
                    <Bar dataKey="leads_won" name="Won" fill={CHART_COLORS[1]} radius={[0, 4, 4, 0]} />
                    <Bar dataKey="viewings" name="Viewings" fill={CHART_COLORS[2]} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="market">
          <Card>
            <CardHeader>
              <CardTitle>Days on market</CardTitle>
              <CardDescription>Histogram of how long active listings have been published.</CardDescription>
            </CardHeader>
            <CardContent>
              {dom.isLoading && <ChartSkeleton />}
              {dom.data && dom.data.every((b) => b.count === 0) && (
                <EmptyState text="No active listings with a publication date yet." />
              )}
              {dom.data && dom.data.some((b) => b.count > 0) && (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={dom.data}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="bucket" className="text-xs" />
                    <YAxis className="text-xs" allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="count" fill="var(--clay)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="portals">
          <Card>
            <CardHeader>
              <CardTitle>Publications per portal</CardTitle>
              <CardDescription>
                Live data from <code>PortalPublication</code> records.{' '}
                <Badge variant="outline" className="ml-1 text-[10px]">
                  <Info className="mr-1 h-3 w-3" /> View / lead counts require portal sync
                </Badge>
              </CardDescription>
            </CardHeader>
            <CardContent>
              {portals.isLoading && <ChartSkeleton />}
              {portals.data && portals.data.length === 0 && (
                <EmptyState text="No portal publications yet." />
              )}
              {portals.data && portals.data.length > 0 && (
                <div className="overflow-hidden rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left">Portal</th>
                        <th className="px-3 py-2 text-right">Active</th>
                        <th className="px-3 py-2 text-right">Queued</th>
                        <th className="px-3 py-2 text-right">Error</th>
                        <th className="px-3 py-2 text-right">Views</th>
                        <th className="px-3 py-2 text-right">Leads</th>
                      </tr>
                    </thead>
                    <tbody>
                      {portals.data.map((p) => (
                        <tr key={p.portal} className="border-t">
                          <td className="px-3 py-2 font-medium capitalize">{p.portal}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{p.active}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{p.queued}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{p.error}</td>
                          <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                            {p.views ?? '—'}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                            {p.leads ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function KpiCard({
  label,
  value,
  icon: Icon,
}: {
  label: string
  value: string
  icon: typeof TrendingUp
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  )
}

function ChartSkeleton() {
  return (
    <div className="h-[300px] animate-pulse rounded-md border border-dashed bg-muted/30" />
  )
}

function EmptyState({ text }: { text: string }) {
  return <p className="py-12 text-center text-sm text-muted-foreground">{text}</p>
}

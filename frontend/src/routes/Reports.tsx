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
import { Download, TrendingUp, Clock, Users, DollarSign } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'

const REVENUE_DATA = [
  { month: 'Jan', commission: 78_000, target: 80_000 },
  { month: 'Feb', commission: 92_000, target: 80_000 },
  { month: 'Mar', commission: 108_000, target: 95_000 },
  { month: 'Apr', commission: 125_000, target: 95_000 },
  { month: 'May', commission: 142_000, target: 110_000 },
  { month: 'Jun', commission: 156_000, target: 110_000 },
]

const SOURCE_DATA = [
  { name: 'ImmoScout24', value: 38, color: 'oklch(0.488 0.243 264.376)' },
  { name: 'Homegate', value: 31, color: 'oklch(0.696 0.17 162.48)' },
  { name: 'Referral', value: 18, color: 'oklch(0.769 0.188 70.08)' },
  { name: 'Website', value: 12, color: 'oklch(0.627 0.265 303.9)' },
  { name: 'Other', value: 7, color: 'oklch(0.645 0.246 16.439)' },
]

const AGENT_PERF = [
  { agent: 'Sophie M.', deals: 14, commission: 156_000 },
  { agent: 'Liam B.', deals: 11, commission: 132_000 },
  { agent: 'Noémi S.', deals: 9, commission: 98_000 },
  { agent: 'Luca R.', deals: 8, commission: 87_000 },
]

const DAYS_ON_MARKET = [
  { type: 'Apartment', avg: 38 },
  { type: 'House', avg: 52 },
  { type: 'Villa', avg: 87 },
  { type: 'Loft', avg: 64 },
  { type: 'Office', avg: 124 },
]

export function Reports() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Pipeline performance, agent KPIs, portal ROI, and mandate reports"
        actions={
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">YTD Commission</div>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">CHF 701,000</div>
            <div className="text-xs text-emerald-600">+22% vs last year</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Closed deals</div>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">42</div>
            <div className="text-xs text-emerald-600">+8 vs last year</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Avg. days on market</div>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">54</div>
            <div className="text-xs text-rose-600">+4 days vs last quarter</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Active mandates</div>
              <Users className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">68</div>
            <div className="text-xs text-muted-foreground">12 expiring this quarter</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="revenue">
        <TabsList>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="sources">Lead sources</TabsTrigger>
          <TabsTrigger value="agents">Agent performance</TabsTrigger>
          <TabsTrigger value="market">Market</TabsTrigger>
        </TabsList>

        <TabsContent value="revenue">
          <Card>
            <CardHeader>
              <CardTitle>Commission vs. target</CardTitle>
              <CardDescription>Monthly brokerage commission against target</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={340}>
                <LineChart data={REVENUE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" className="text-xs" />
                  <YAxis className="text-xs" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '6px' }}
                    formatter={(v) => `CHF ${Number(v).toLocaleString()}`}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="commission" stroke="oklch(0.488 0.243 264.376)" strokeWidth={2} />
                  <Line type="monotone" dataKey="target" stroke="oklch(0.769 0.188 70.08)" strokeWidth={2} strokeDasharray="5 5" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sources">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Leads by source</CardTitle>
                <CardDescription>Where your leads come from (last 90 days)</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie data={SOURCE_DATA} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100}>
                      {SOURCE_DATA.map((s, i) => (
                        <Cell key={i} fill={s.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '6px' }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Conversion rate by source</CardTitle>
                <CardDescription>Lead → closed deal %</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={SOURCE_DATA}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="name" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip
                      contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '6px' }}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {SOURCE_DATA.map((s, i) => (
                        <Cell key={i} fill={s.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="agents">
          <Card>
            <CardHeader>
              <CardTitle>Agent leaderboard</CardTitle>
              <CardDescription>YTD performance</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={AGENT_PERF} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" className="text-xs" />
                  <YAxis type="category" dataKey="agent" className="text-xs" width={90} />
                  <Tooltip
                    contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '6px' }}
                    formatter={(v, k) => k === 'commission' ? `CHF ${Number(v).toLocaleString()}` : String(v)}
                  />
                  <Legend />
                  <Bar dataKey="deals" fill="oklch(0.488 0.243 264.376)" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="commission" fill="oklch(0.696 0.17 162.48)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="market">
          <Card>
            <CardHeader>
              <CardTitle>Average days on market</CardTitle>
              <CardDescription>By property type</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={DAYS_ON_MARKET}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="type" className="text-xs" />
                  <YAxis className="text-xs" />
                  <Tooltip
                    contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '6px' }}
                  />
                  <Bar dataKey="avg" fill="oklch(0.488 0.243 264.376)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

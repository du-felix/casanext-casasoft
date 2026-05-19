import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  Building2,
  Users,
  Target,
  CalendarDays,
  TrendingUp,
  Bell,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import { api } from '@/lib/api'
import type { KanbanColumn, PropertyListItem, Viewing, Task } from '@/lib/types'

interface DashboardStats {
  counts: {
    properties_total: number
    properties_active: number
    properties_draft: number
    properties_sold: number
    contacts: number
    leads_open: number
    viewings_week: number
    open_tasks: number
    urgent_tasks: number
    duplicate_groups: number
  }
  pipeline_value: number
  lead_stages: { stage: string; count: number }[]
  property_status: { status: string; count: number }[]
  upcoming_birthdays: { id: number; name: string; date: string; days: number }[]
  alerts: { kind: string; title: string; body: string }[]
}
import { formatCurrency, formatDateTime, initials } from '@/lib/utils'
import { LEAD_STAGE_LABEL, PROPERTY_STATUS_LABEL, PROPERTY_STATUS_TONE, TASK_PRIORITY_TONE } from '@/lib/labels'
import { useAuth } from '@/lib/auth'
import { useReportPortals } from '@/lib/reports'

const ACTIVITY_TREND = [
  { month: 'Jan', leads: 24, deals: 8 },
  { month: 'Feb', leads: 32, deals: 11 },
  { month: 'Mar', leads: 28, deals: 9 },
  { month: 'Apr', leads: 41, deals: 14 },
  { month: 'May', leads: 52, deals: 18 },
  { month: 'Jun', leads: 47, deals: 16 },
]

export function Dashboard() {
  const { user } = useAuth()

  const statsQ = useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: async () => (await api.get<DashboardStats>('/dashboard/stats')).data,
  })

  const propertiesQ = useQuery({
    queryKey: ['properties', { limit: 5 }],
    queryFn: async () => {
      const res = await api.get<{ items: PropertyListItem[]; count: number }>('/properties/', {
        params: { limit: 5 },
      })
      return res.data
    },
  })

  const kanbanQ = useQuery({
    queryKey: ['leads', 'kanban'],
    queryFn: async () => {
      const res = await api.get<{ columns: KanbanColumn[] }>('/leads/kanban')
      return res.data
    },
  })

  const viewingsQ = useQuery({
    queryKey: ['viewings', 'upcoming'],
    queryFn: async () => {
      const res = await api.get<Viewing[]>('/viewings/upcoming', { params: { limit: 5 } })
      return res.data
    },
  })

  const tasksQ = useQuery({
    queryKey: ['tasks', 'mine'],
    queryFn: async () => {
      const res = await api.get<Task[]>('/tasks/', { params: { mine: true, status: 'open' } })
      return res.data
    },
  })

  const counts = statsQ.data?.counts
  const totalPipelineValue = statsQ.data?.pipeline_value ?? 0
  const wonThisMonth = statsQ.data?.lead_stages.find((c) => c.stage === 'won')?.count ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good morning, ${user?.first_name || 'agent'}`}
        description="Here's what's happening across your portfolio today."
        actions={
          <Button>
            <Bell className="mr-2 h-4 w-4" />
            {statsQ.data?.alerts.length ?? 0} alerts
          </Button>
        }
      />

      {statsQ.data?.alerts && statsQ.data.alerts.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {statsQ.data.alerts.map((a, i) => (
            <Card key={i} className={`border-l-4 ${a.kind === 'warning' ? 'border-l-amber-500' : 'border-l-blue-500'}`}>
              <CardContent className="p-4">
                <div className="text-sm font-medium">{a.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{a.body}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Active listings"
          value={String(counts?.properties_active ?? 0)}
          subValue={`${counts?.properties_total ?? 0} total · ${counts?.properties_draft ?? 0} draft`}
          icon={Building2}
          trend="+12%"
          trendUp
        />
        <KpiCard
          label="Pipeline value"
          value={formatCurrency(totalPipelineValue)}
          subValue={`${counts?.leads_open ?? 0} open leads`}
          icon={Target}
          trend="+8%"
          trendUp
        />
        <KpiCard
          label="Won this month"
          value={String(wonThisMonth)}
          subValue="closed deals"
          icon={TrendingUp}
          trend="+24%"
          trendUp
        />
        <KpiCard
          label="Upcoming viewings"
          value={String(counts?.viewings_week ?? 0)}
          subValue="next 7 days"
          icon={CalendarDays}
          trend="-5%"
          trendUp={false}
        />
      </div>

      {(counts?.duplicate_groups ?? 0) > 0 && (
        <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/30">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <div className="font-medium">{counts!.duplicate_groups} duplicate contact groups detected</div>
              <div className="text-xs text-muted-foreground">Review and merge to keep the CRM tidy.</div>
            </div>
            <Button variant="outline" asChild size="sm">
              <Link to="/contacts">Review</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {statsQ.data?.upcoming_birthdays && statsQ.data.upcoming_birthdays.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Upcoming birthdays</CardTitle>
            <CardDescription>Send a personal note — small touch, big effect.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {statsQ.data.upcoming_birthdays.map((b) => (
              <Link
                key={b.id}
                to="/contacts/$id"
                params={{ id: String(b.id) }}
                className="rounded-md border px-3 py-2 text-sm hover:bg-accent/50"
              >
                <div className="font-medium">{b.name}</div>
                <div className="text-xs text-muted-foreground">
                  in {b.days} {b.days === 1 ? 'day' : 'days'}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Lead activity</CardTitle>
            <CardDescription>New leads vs. closed deals over the last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={ACTIVITY_TREND}>
                <defs>
                  <linearGradient id="leadsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="oklch(0.56 0.21 285)" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="oklch(0.56 0.21 285)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="dealsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="oklch(0.696 0.17 162.48)" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="oklch(0.696 0.17 162.48)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip
                  contentStyle={{
                    background: 'var(--popover)',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="leads"
                  stroke="oklch(0.56 0.21 285)"
                  fill="url(#leadsGradient)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="deals"
                  stroke="oklch(0.696 0.17 162.48)"
                  fill="url(#dealsGradient)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pipeline snapshot</CardTitle>
            <CardDescription>Leads by stage</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {kanbanQ.data?.columns.map((col) => {
              const max = Math.max(...(kanbanQ.data?.columns.map((c) => c.count) ?? [1]))
              return (
                <div key={col.stage} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{LEAD_STAGE_LABEL[col.stage]}</span>
                    <span className="font-medium tabular-nums">{col.count}</span>
                  </div>
                  <Progress value={(col.count / max) * 100} className="h-2" />
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming viewings</CardTitle>
              <CardDescription>Confirmed and scheduled appointments</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/viewings">View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {viewingsQ.data?.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">No upcoming viewings.</p>
            )}
            {viewingsQ.data?.map((v) => (
              <div
                key={v.id}
                className="flex items-center gap-4 rounded-md border bg-card p-3 transition-colors hover:bg-accent/50"
              >
                <div className="flex h-12 w-12 flex-col items-center justify-center rounded-md bg-primary/10 text-primary">
                  <div className="text-xs uppercase">
                    {new Date(v.scheduled_at).toLocaleString('en', { month: 'short' })}
                  </div>
                  <div className="text-lg font-semibold leading-none">
                    {new Date(v.scheduled_at).getDate()}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{v.property_title}</div>
                  <div className="text-xs text-muted-foreground">
                    {formatDateTime(v.scheduled_at)} · {v.contact_name || 'No contact'}
                  </div>
                </div>
                <Badge variant="outline" className="capitalize">
                  {v.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>My tasks</CardTitle>
              <CardDescription>{Array.isArray(tasksQ.data) ? tasksQ.data.length : 0} open</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/tasks">All</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {(Array.isArray(tasksQ.data) ? tasksQ.data : []).slice(0, 6).map((t) => (
              <div key={t.id} className="flex items-start gap-3 rounded-md p-2 hover:bg-accent/50">
                <span
                  className={`mt-1 h-2 w-2 rounded-full ${
                    t.priority === 'urgent'
                      ? 'bg-rose-500'
                      : t.priority === 'high'
                        ? 'bg-amber-500'
                        : 'bg-zinc-300'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{t.title}</div>
                  <div className="text-xs text-muted-foreground">
                    Due {formatDateTime(t.due_at)}
                  </div>
                </div>
                <Badge variant="outline" className={`${TASK_PRIORITY_TONE[t.priority]} border-0 text-[10px]`}>
                  {t.priority}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Publications</CardTitle>
            <CardDescription>
              Real portal publications by status — view / lead counts will appear once portal sync is wired.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PortalPublicationsCard />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent listings</CardTitle>
              <CardDescription>Just updated</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/properties">All</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {propertiesQ.data?.items.map((p) => (
              <Link
                key={p.id}
                to="/properties/$id"
                params={{ id: String(p.id) }}
                className="flex items-center gap-3 rounded-md border p-2 transition-colors hover:bg-accent/50"
              >
                <Avatar className="h-12 w-12 rounded-md">
                  <AvatarImage src={p.primary_image || undefined} className="object-cover" />
                  <AvatarFallback className="rounded-md">
                    {initials(p.title)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{p.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {p.city} · {formatCurrency(p.price ? Number(p.price) : null, p.currency)}
                  </div>
                </div>
                <Badge className={`${PROPERTY_STATUS_TONE[p.status]} border-0 text-[10px] capitalize`}>
                  {PROPERTY_STATUS_LABEL[p.status]}
                </Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function KpiCard({
  label,
  value,
  subValue,
  icon: Icon,
  trend,
  trendUp,
}: {
  label: string
  value: string
  subValue: string
  icon: typeof Building2
  trend: string
  trendUp: boolean
}) {
  return (
    <Card>
      <CardContent className="space-y-2 p-6">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </div>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center font-medium ${
              trendUp ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {trendUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {trend}
          </span>
          <span className="text-muted-foreground">{subValue}</span>
        </div>
      </CardContent>
    </Card>
  )
}

function PortalPublicationsCard() {
  const { data, isLoading } = useReportPortals()
  if (isLoading) return <div className="h-40 animate-pulse rounded-md bg-muted/30" />
  if (!data || data.length === 0)
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No portal publications yet. Publish a property to a portal to populate this card.
      </p>
    )
  const max = Math.max(1, ...data.map((d) => d.active + d.queued + d.error))
  return (
    <div className="space-y-2">
      {data.map((p) => (
        <div key={p.portal} className="flex items-center gap-3">
          <div className="w-24 truncate text-xs font-medium capitalize">{p.portal}</div>
          <div className="flex h-3 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="bg-emerald-500"
              style={{ width: `${(p.active / max) * 100}%` }}
              title={`Active: ${p.active}`}
            />
            <div
              className="bg-amber-500"
              style={{ width: `${(p.queued / max) * 100}%` }}
              title={`Queued: ${p.queued}`}
            />
            <div
              className="bg-rose-500"
              style={{ width: `${(p.error / max) * 100}%` }}
              title={`Error: ${p.error}`}
            />
          </div>
          <div className="w-28 text-right text-xs tabular-nums text-muted-foreground">
            {p.active} active · {p.queued + p.error > 0 ? `${p.queued + p.error} other` : 'OK'}
          </div>
        </div>
      ))}
      <div className="pt-2 text-[11px] text-muted-foreground">
        View / lead metrics require portal sync — not shown until that adapter ships.
      </div>
    </div>
  )
}

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Filter, Circle, CheckCircle2, Clock } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { api } from '@/lib/api'
import type { Task } from '@/lib/types'
import { formatDateTime, initials } from '@/lib/utils'
import { TASK_PRIORITY_TONE } from '@/lib/labels'
import { useQuickCreate } from '@/components/QuickCreate'

export function TasksList() {
  const [status, setStatus] = useState<'all' | 'open' | 'in_progress' | 'done'>('open')
  const openQuickCreate = useQuickCreate((s) => s.open)

  const query = useQuery({
    queryKey: ['tasks', status],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (status !== 'all') params.status = status
      const res = await api.get<Task[]>('/tasks/', { params })
      return res.data
    },
  })

  const byStatus = (s: string) => query.data?.filter(t => t.status === s) ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Follow-ups, reminders, and to-dos"
        actions={
          <Button onClick={() => openQuickCreate('task')}>
            <Plus className="mr-2 h-4 w-4" /> New task
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard label="Open" value={byStatus('open').length} icon={Circle} />
        <StatCard label="In progress" value={byStatus('in_progress').length} icon={Clock} />
        <StatCard label="Done" value={byStatus('done').length} icon={CheckCircle2} />
        <StatCard label="Overdue" value={query.data?.filter(t => t.due_at && new Date(t.due_at) < new Date() && t.status === 'open').length ?? 0} icon={Clock} />
      </div>

      <Card>
        <CardContent className="flex items-center gap-2 p-4">
          <Tabs value={status} onValueChange={(v) => setStatus(v as any)}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="open">Open</TabsTrigger>
              <TabsTrigger value="in_progress">In progress</TabsTrigger>
              <TabsTrigger value="done">Done</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button variant="outline" size="icon" className="ml-auto">
            <Filter className="h-4 w-4" />
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="divide-y p-0">
          {query.data?.map((t) => (
            <div key={t.id} className="flex items-start gap-3 p-4 hover:bg-accent/50">
              <Checkbox className="mt-1" checked={t.status === 'done'} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className={`font-medium ${t.status === 'done' ? 'text-muted-foreground line-through' : ''}`}>
                    {t.title}
                  </span>
                  <Badge className={`${TASK_PRIORITY_TONE[t.priority]} border-0 text-[10px] capitalize`}>
                    {t.priority}
                  </Badge>
                </div>
                {t.description && <p className="mt-1 text-sm text-muted-foreground">{t.description}</p>}
                <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
                  {t.due_at && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> Due {formatDateTime(t.due_at)}
                    </span>
                  )}
                  {t.related_property_id && <span>· Property #{t.related_property_id}</span>}
                  {t.related_contact_id && <span>· Contact #{t.related_contact_id}</span>}
                </div>
              </div>
              {t.assigned_to_name && (
                <div className="flex items-center gap-2 text-xs">
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className="text-[10px]">{initials(t.assigned_to_name)}</AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline">{t.assigned_to_name}</span>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: typeof Circle }) {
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

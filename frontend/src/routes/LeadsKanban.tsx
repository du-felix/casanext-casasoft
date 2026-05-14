import { useQuery } from '@tanstack/react-query'
import { Plus, MoreHorizontal, TrendingUp } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { api } from '@/lib/api'
import type { KanbanColumn } from '@/lib/types'
import { formatCurrency, formatDate, initials } from '@/lib/utils'
import { LEAD_STAGE_TONE } from '@/lib/labels'
import { useQuickCreate } from '@/components/QuickCreate'

export function LeadsKanban() {
  const openQuickCreate = useQuickCreate((s) => s.open)
  const query = useQuery({
    queryKey: ['leads', 'kanban'],
    queryFn: async () => {
      const res = await api.get<{ columns: KanbanColumn[] }>('/leads/kanban')
      return res.data
    },
  })

  const totalValue = query.data?.columns
    .filter((c) => !['won', 'lost'].includes(c.stage))
    .reduce((s, c) => s + c.total_value, 0) ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales pipeline"
        description={`${query.data?.columns.reduce((s, c) => s + c.count, 0) ?? 0} leads · ${formatCurrency(totalValue)} in pipeline`}
        actions={
          <Button onClick={() => openQuickCreate('lead')}>
            <Plus className="mr-2 h-4 w-4" /> New lead
          </Button>
        }
      />

      {query.isLoading ? (
        <div className="grid grid-cols-7 gap-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-96" />
          ))}
        </div>
      ) : (
        <div className="grid auto-cols-[18rem] grid-flow-col gap-3 overflow-x-auto pb-4">
          {query.data?.columns.map((col) => (
            <div key={col.stage} className={`flex flex-col rounded-lg border ${LEAD_STAGE_TONE[col.stage]}`}>
              <div className="flex items-center justify-between p-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{col.label}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {col.count}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {formatCurrency(col.total_value)}
                  </div>
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-2">
                {col.leads.map((l) => (
                  <Card key={l.id} className="cursor-grab p-3 transition-shadow hover:shadow-md active:cursor-grabbing">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="line-clamp-2 text-sm font-medium">{l.title}</div>
                        <Badge variant="outline" className="shrink-0 text-[10px] capitalize">
                          {l.source}
                        </Badge>
                      </div>
                      {l.property_title && (
                        <div className="line-clamp-1 text-xs text-muted-foreground">
                          {l.property_title}
                        </div>
                      )}
                      <div className="flex items-center justify-between text-xs">
                        <div className="font-medium tabular-nums">
                          {formatCurrency(l.estimated_value ? Number(l.estimated_value) : null)}
                        </div>
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <TrendingUp className="h-3 w-3" />
                          {l.probability}%
                        </div>
                      </div>
                      <Progress value={l.probability} className="h-1" />
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                          <Avatar className="h-5 w-5">
                            <AvatarFallback className="text-[8px]">
                              {initials(l.contact_name)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="line-clamp-1">{l.contact_name}</span>
                        </div>
                        {l.expected_close_date && (
                          <span className="text-[10px] text-muted-foreground">
                            {formatDate(l.expected_close_date, { month: 'short', day: 'numeric' })}
                          </span>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
                {col.leads.length === 0 && (
                  <div className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
                    No leads here yet.
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

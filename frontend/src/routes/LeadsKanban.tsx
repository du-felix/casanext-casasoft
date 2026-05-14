import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { Plus, MoreHorizontal, TrendingUp } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { api } from '@/lib/api'
import type { KanbanColumn, Lead, LeadStage } from '@/lib/types'
import { formatCurrency, formatDate, initials } from '@/lib/utils'
import { LEAD_STAGE_TONE } from '@/lib/labels'
import { useQuickCreate } from '@/components/QuickCreate'
import { useUpdateLeadStage } from '@/lib/mutations'

export function LeadsKanban() {
  const openQuickCreate = useQuickCreate((s) => s.open)
  const updateStage = useUpdateLeadStage()
  const query = useQuery({
    queryKey: ['leads', 'kanban'],
    queryFn: async () => {
      const res = await api.get<{ columns: KanbanColumn[] }>('/leads/kanban')
      return res.data
    },
  })

  const [columns, setColumns] = useState<KanbanColumn[]>([])
  useEffect(() => {
    if (query.data) setColumns(query.data.columns)
  }, [query.data])

  const [activeLead, setActiveLead] = useState<Lead | null>(null)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  function handleDragEnd(event: DragEndEvent) {
    setActiveLead(null)
    if (!event.over) return
    const fromStage = event.active.data.current?.stage as LeadStage
    const toStage = event.over.id as LeadStage
    const leadId = Number(event.active.id)
    if (fromStage === toStage) return

    // Optimistic
    setColumns((cols) => {
      const newCols = cols.map((c) => ({ ...c, leads: [...c.leads] }))
      const fromCol = newCols.find((c) => c.stage === fromStage)
      const toCol = newCols.find((c) => c.stage === toStage)
      if (!fromCol || !toCol) return cols
      const idx = fromCol.leads.findIndex((l) => l.id === leadId)
      if (idx === -1) return cols
      const [lead] = fromCol.leads.splice(idx, 1)
      lead.stage = toStage
      toCol.leads.unshift(lead)
      fromCol.count = fromCol.leads.length
      toCol.count = toCol.leads.length
      fromCol.total_value = fromCol.leads.reduce((s, l) => s + Number(l.estimated_value || 0), 0)
      toCol.total_value = toCol.leads.reduce((s, l) => s + Number(l.estimated_value || 0), 0)
      return newCols
    })

    updateStage.mutate({ id: leadId, stage: toStage })
  }

  const totalValue = columns
    .filter((c) => !['won', 'lost'].includes(c.stage))
    .reduce((s, c) => s + c.total_value, 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales pipeline"
        description={`${columns.reduce((s, c) => s + c.count, 0)} leads · ${formatCurrency(totalValue)} in pipeline`}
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
        <DndContext
          sensors={sensors}
          onDragStart={(e) => {
            const stage = e.active.data.current?.stage as LeadStage
            const lead = columns.find((c) => c.stage === stage)?.leads.find((l) => l.id === Number(e.active.id))
            setActiveLead(lead || null)
          }}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveLead(null)}
        >
          <div className="grid auto-cols-[18rem] grid-flow-col gap-3 overflow-x-auto pb-4">
            {columns.map((col) => (
              <KanbanCol key={col.stage} col={col} />
            ))}
          </div>
          <DragOverlay>
            {activeLead && <LeadCard lead={activeLead} dragging />}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  )
}

function KanbanCol({ col }: { col: KanbanColumn }) {
  const { isOver, setNodeRef } = useDroppable({ id: col.stage })

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col rounded-lg border ${LEAD_STAGE_TONE[col.stage]} ${isOver ? 'ring-2 ring-[var(--clay)]' : ''}`}
    >
      <div className="flex items-center justify-between p-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium">{col.label}</span>
            <Badge variant="secondary" className="text-[10px]">{col.count}</Badge>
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
          <DraggableLead key={l.id} lead={l} />
        ))}
        {col.leads.length === 0 && (
          <div className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
            Drop here
          </div>
        )}
      </div>
    </div>
  )
}

function DraggableLead({ lead }: { lead: Lead }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: String(lead.id),
    data: { stage: lead.stage },
  })
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{ opacity: isDragging ? 0.4 : 1 }}
      className="cursor-grab active:cursor-grabbing"
    >
      <LeadCard lead={lead} />
    </div>
  )
}

function LeadCard({ lead, dragging = false }: { lead: Lead; dragging?: boolean }) {
  return (
    <Card className={`p-3 ${dragging ? 'rotate-2 shadow-lg' : 'transition-shadow hover:shadow-md'}`}>
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="line-clamp-2 text-sm font-medium">{lead.title}</div>
          <Badge variant="outline" className="shrink-0 text-[10px] capitalize">
            {lead.source}
          </Badge>
        </div>
        {lead.property_title && (
          <div className="line-clamp-1 text-xs text-muted-foreground">{lead.property_title}</div>
        )}
        <div className="flex items-center justify-between text-xs">
          <div className="font-medium tabular-nums">
            {formatCurrency(lead.estimated_value ? Number(lead.estimated_value) : null)}
          </div>
          <div className="flex items-center gap-1 text-muted-foreground">
            <TrendingUp className="h-3 w-3" />
            {lead.probability}%
          </div>
        </div>
        <Progress value={lead.probability} className="h-1" />
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Avatar className="h-5 w-5">
              <AvatarFallback className="text-[8px]">{initials(lead.contact_name)}</AvatarFallback>
            </Avatar>
            <span className="line-clamp-1">{lead.contact_name}</span>
          </div>
          {lead.expected_close_date && (
            <span className="text-[10px] text-muted-foreground">
              {formatDate(lead.expected_close_date, { month: 'short', day: 'numeric' })}
            </span>
          )}
        </div>
      </div>
    </Card>
  )
}

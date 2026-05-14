import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Calendar as CalendarIcon, List, ChevronLeft, ChevronRight, MapPin, Users } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { api } from '@/lib/api'
import type { Viewing } from '@/lib/types'
import { formatDate, formatDateTime, initials } from '@/lib/utils'
import { useQuickCreate } from '@/components/QuickCreate'

export function ViewingsCalendar() {
  const [view, setView] = useState<'calendar' | 'list'>('calendar')
  const [weekOffset, setWeekOffset] = useState(0)
  const openQuickCreate = useQuickCreate((s) => s.open)

  const query = useQuery({
    queryKey: ['viewings'],
    queryFn: async () => {
      const res = await api.get<{ items: Viewing[]; count: number }>('/viewings/', { params: { limit: 200 } })
      return res.data
    },
  })

  const weekStart = startOfWeek(new Date(), weekOffset)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Viewings & Calendar"
        description={`${query.data?.count ?? 0} viewings`}
        actions={
          <Button onClick={() => openQuickCreate('viewing')}>
            <Plus className="mr-2 h-4 w-4" /> Schedule viewing
          </Button>
        }
      />

      <Card>
        <CardContent className="flex items-center justify-between p-4">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setWeekOffset((w) => w - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={() => setWeekOffset(0)}>
              Today
            </Button>
            <Button variant="outline" size="icon" onClick={() => setWeekOffset((w) => w + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <div className="ml-3 text-sm font-medium">
              {formatDate(weekStart)} – {formatDate(addDays(weekStart, 6))}
            </div>
          </div>
          <Tabs value={view} onValueChange={(v) => setView(v as any)}>
            <TabsList>
              <TabsTrigger value="calendar">
                <CalendarIcon className="mr-1 h-4 w-4" /> Week
              </TabsTrigger>
              <TabsTrigger value="list">
                <List className="mr-1 h-4 w-4" /> List
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardContent>
      </Card>

      {view === 'calendar' ? (
        <WeekView weekStart={weekStart} viewings={query.data?.items ?? []} />
      ) : (
        <ListView viewings={query.data?.items ?? []} />
      )}
    </div>
  )
}

function WeekView({ weekStart, viewings }: { weekStart: Date; viewings: Viewing[] }) {
  const days = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i))
  const hours = Array.from({ length: 11 }).map((_, i) => i + 8) // 08:00 .. 18:00

  return (
    <Card className="overflow-x-auto">
      <div className="grid min-w-[900px] grid-cols-[60px_repeat(7,minmax(0,1fr))] border-t">
        <div className="border-r bg-muted/40" />
        {days.map((d) => {
          const isToday = sameDay(d, new Date())
          return (
            <div
              key={d.toISOString()}
              className={`border-r border-b p-2 text-center text-sm ${isToday ? 'bg-primary/10 font-semibold' : 'bg-muted/40'}`}
            >
              <div className="text-xs uppercase text-muted-foreground">
                {d.toLocaleString('en', { weekday: 'short' })}
              </div>
              <div className="text-lg tabular-nums">{d.getDate()}</div>
            </div>
          )
        })}
        {hours.map((h) => (
          <div key={`row-${h}`} className="contents">
            <div className="border-r border-b p-2 text-right text-xs text-muted-foreground tabular-nums">
              {String(h).padStart(2, '0')}:00
            </div>
            {days.map((d) => {
              const slot = new Date(d)
              slot.setHours(h, 0, 0, 0)
              const slotViewings = viewings.filter((v) => {
                const t = new Date(v.scheduled_at)
                return sameDay(t, d) && t.getHours() === h
              })
              return (
                <div key={`${d.toISOString()}-${h}`} className="relative min-h-[60px] border-r border-b p-1">
                  {slotViewings.map((v) => (
                    <div
                      key={v.id}
                      className="cursor-pointer rounded-sm bg-primary/90 p-1.5 text-[11px] leading-tight text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
                    >
                      <div className="font-medium line-clamp-1">{v.property_title}</div>
                      <div className="line-clamp-1 opacity-80">{v.contact_name || ''}</div>
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </Card>
  )
}

function ListView({ viewings }: { viewings: Viewing[] }) {
  const sorted = [...viewings].sort(
    (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
  )
  return (
    <Card>
      <CardContent className="divide-y p-0">
        {sorted.map((v) => (
          <div key={v.id} className="flex items-center gap-4 p-4 hover:bg-accent/50">
            <div className="flex h-14 w-14 flex-col items-center justify-center rounded-md bg-muted">
              <div className="text-[10px] uppercase">
                {new Date(v.scheduled_at).toLocaleString('en', { month: 'short' })}
              </div>
              <div className="text-lg font-semibold leading-none">
                {new Date(v.scheduled_at).getDate()}
              </div>
              <div className="text-[10px] text-muted-foreground">
                {new Date(v.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{v.property_title}</div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {formatDateTime(v.scheduled_at)}
                </span>
                <span>{v.duration_minutes} min</span>
                {v.is_group_viewing && (
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3" /> {v.attendees_count} attendees
                  </span>
                )}
              </div>
            </div>
            {v.contact_name && (
              <div className="flex items-center gap-2">
                <Avatar className="h-7 w-7">
                  <AvatarFallback className="text-[10px]">{initials(v.contact_name)}</AvatarFallback>
                </Avatar>
                <span className="text-sm">{v.contact_name}</span>
              </div>
            )}
            <Badge variant="outline" className="capitalize">
              {v.status}
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function startOfWeek(d: Date, offsetWeeks = 0) {
  const date = new Date(d)
  const day = date.getDay() || 7
  date.setDate(date.getDate() - day + 1 + offsetWeeks * 7)
  date.setHours(0, 0, 0, 0)
  return date
}

function addDays(d: Date, n: number) {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

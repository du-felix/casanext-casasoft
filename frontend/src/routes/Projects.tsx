import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  Plus,
  Building2,
  MapPin,
  CalendarDays,
  Layers,
  CheckCircle2,
  Clock,
  HardHat,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'

interface Project {
  id: number
  name: string
  slug: string
  status: string
  city: string
  zip_code: string
  total_units: number
  completion_date: string | null
  units_available: number
  units_reserved: number
  units_sold: number
  created_at: string
  updated_at: string
}

const STATUS_LABEL: Record<string, string> = {
  planning: 'Planning',
  under_construction: 'Under construction',
  completed: 'Completed',
  on_hold: 'On hold',
  cancelled: 'Cancelled',
}

const STATUS_TONE: Record<string, string> = {
  planning: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  under_construction: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  on_hold: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

const STATUS_ICON: Record<string, typeof HardHat> = {
  planning: Clock,
  under_construction: HardHat,
  completed: CheckCircle2,
  on_hold: Clock,
  cancelled: Clock,
}

export function Projects() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({
    name: '',
    description: '',
    address: '',
    city: '',
    zip_code: '',
    status: 'planning',
    total_units: '',
    completion_date: '',
  })

  const query = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await api.get<Project[]>('/projects/')
      return res.data
    },
  })

  const createMutation = useMutation({
    mutationFn: async (payload: any) => (await api.post('/projects/', payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project created')
      setShowCreate(false)
      setForm({ name: '', description: '', address: '', city: '', zip_code: '', status: 'planning', total_units: '', completion_date: '' })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not create project')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => (await api.delete(`/projects/${id}`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project deleted')
      setSelected(new Set())
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not delete project')
    },
  })

  function toggle(id: number) {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const projects = query.data ?? []

  function update(k: string, v: any) {
    setForm((f) => ({ ...f, [k]: v }))
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description={`${projects.length} new-construction project${projects.length !== 1 ? 's' : ''}`}
        actions={
          <Button
            size="sm"
            onClick={() => setShowCreate(true)}
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
          >
            <Plus className="mr-2 h-4 w-4" /> New project
          </Button>
        }
      />

      {/* Bulk toolbar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/50 px-4 py-2">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => {
              Array.from(selected).forEach((id) => deleteMutation.mutate(id))
            }}
          >
            <Trash2 className="mr-2 h-4 w-4" /> Delete
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}

      {/* Summary cards */}
      {!query.isLoading && projects.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: 'Total projects', value: projects.length, icon: Building2 },
            { label: 'Total units', value: projects.reduce((s, p) => s + p.total_units, 0), icon: Layers },
            { label: 'Available', value: projects.reduce((s, p) => s + p.units_available, 0), icon: CheckCircle2 },
            { label: 'Sold', value: projects.reduce((s, p) => s + p.units_sold, 0), icon: CalendarDays },
          ].map(({ label, value, icon: Icon }) => (
            <Card key={label}>
              <CardContent className="flex items-center gap-3 pt-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--clay-soft)]">
                  <Icon className="h-5 w-5 text-[var(--clay)]" />
                </div>
                <div>
                  <div className="text-2xl font-semibold tabular-nums">{value}</div>
                  <div className="text-xs text-muted-foreground">{label}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Project table */}
      {query.isLoading ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
        </div>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Building2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No projects yet.</p>
            <Button
              size="sm"
              className="mt-4 bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              onClick={() => setShowCreate(true)}
            >
              <Plus className="mr-2 h-4 w-4" /> Create first project
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={selected.size === projects.length && projects.length > 0}
                    onCheckedChange={(v) => setSelected(v ? new Set(projects.map((p) => p.id)) : new Set())}
                  />
                </TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Location</TableHead>
                <TableHead className="text-right">Units</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead className="text-right">Reserved</TableHead>
                <TableHead className="text-right">Sold</TableHead>
                <TableHead>Completion</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.map((p) => {
                const StatusIcon = STATUS_ICON[p.status] ?? Clock
                return (
                  <TableRow key={p.id} className={selected.has(p.id) ? 'bg-muted/40' : ''}>
                    <TableCell>
                      <Checkbox
                        checked={selected.has(p.id)}
                        onCheckedChange={() => toggle(p.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/projects/$id"
                        params={{ id: String(p.id) }}
                        className="font-medium hover:text-[var(--clay)]"
                      >
                        {p.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge className={`${STATUS_TONE[p.status]} border-0`}>
                        <StatusIcon className="mr-1 h-3 w-3" />
                        {STATUS_LABEL[p.status] ?? p.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        {p.zip_code} {p.city}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{p.total_units}</TableCell>
                    <TableCell className="text-right tabular-nums text-emerald-600">{p.units_available}</TableCell>
                    <TableCell className="text-right tabular-nums text-amber-600">{p.units_reserved}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{p.units_sold}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {p.completion_date ? formatDate(p.completion_date, { dateStyle: 'medium' }) : '—'}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const payload: any = { ...form }
              if (payload.total_units) payload.total_units = Number(payload.total_units)
              if (!payload.completion_date) delete payload.completion_date
              createMutation.mutate(payload)
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label>Project name *</Label>
              <Input
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                required
                placeholder="e.g. Seeblick Residences"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => update('status', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_LABEL).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Total units</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.total_units}
                  onChange={(e) => update('total_units', e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Input
                value={form.address}
                onChange={(e) => update('address', e.target.value)}
                placeholder="Street address"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>ZIP</Label>
                <Input value={form.zip_code} onChange={(e) => update('zip_code', e.target.value)} />
              </div>
              <div className="col-span-2 space-y-2">
                <Label>City</Label>
                <Input value={form.city} onChange={(e) => update('city', e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Completion date</Label>
              <Input
                type="date"
                value={form.completion_date}
                onChange={(e) => update('completion_date', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                rows={3}
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              >
                {createMutation.isPending ? 'Creating…' : 'Create project'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import {
  ArrowLeft,
  Building2,
  MapPin,
  CalendarDays,
  Layers,
  CheckCircle2,
  Clock,
  HardHat,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { formatCurrency, formatDate } from '@/lib/utils'

interface ProjectDetail {
  id: number
  name: string
  slug: string
  description: string
  address: string
  city: string
  zip_code: string
  country: string
  status: string
  developer_contact_id: number | null
  completion_date: string | null
  total_units: number
  branding_json: Record<string, any>
  units_available: number
  units_reserved: number
  units_sold: number
  created_at: string
  updated_at: string
}

interface Unit {
  id: number
  reference: string
  title: string
  property_type: string
  status: string
  price: string | null
  currency: string
  rooms: string | null
  living_surface: number | null
  floor: number | null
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

const UNIT_STATUS_TONE: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  reserved: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  sold: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
  draft: 'bg-muted text-muted-foreground',
}

export function ProjectDetail() {
  const { id } = useParams({ from: '/app/projects/$id' })

  const projectQuery = useQuery({
    queryKey: ['project', id],
    queryFn: async () => (await api.get<ProjectDetail>(`/projects/${id}`)).data,
  })

  const unitsQuery = useQuery({
    queryKey: ['project-units', id],
    queryFn: async () => (await api.get<Unit[]>(`/projects/${id}/units`)).data,
  })

  if (projectQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-48 md:col-span-2" />
          <Skeleton className="h-48" />
        </div>
      </div>
    )
  }

  const p = projectQuery.data
  if (!p) return null

  const heroUrl = p.branding_json?.hero_url as string | undefined
  const brandColor = p.branding_json?.brand_color as string | undefined

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/projects">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{p.name}</h1>
              <Badge className={`${STATUS_TONE[p.status]} border-0`}>
                {STATUS_LABEL[p.status] ?? p.status}
              </Badge>
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="h-3 w-3" />
              {p.address}, {p.zip_code} {p.city}
            </div>
          </div>
        </div>
      </div>

      {heroUrl && (
        <div className="overflow-hidden rounded-lg">
          <img src={heroUrl} alt={p.name} className="h-[280px] w-full object-cover" />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Unit availability summary */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Available', value: p.units_available, color: 'text-emerald-600' },
              { label: 'Reserved', value: p.units_reserved, color: 'text-amber-600' },
              { label: 'Sold', value: p.units_sold, color: 'text-muted-foreground' },
            ].map(({ label, value, color }) => (
              <Card key={label}>
                <CardContent className="pt-5">
                  <div className={`text-3xl font-semibold tabular-nums ${color}`}>{value}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{label}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Description */}
          {p.description && (
            <Card>
              <CardHeader>
                <CardTitle>Description</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {p.description}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Units table */}
          <Card>
            <CardHeader>
              <CardTitle>Units ({unitsQuery.data?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {unitsQuery.isLoading ? (
                <div className="px-6 py-4 space-y-2">
                  {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : !unitsQuery.data?.length ? (
                <p className="px-6 pb-6 text-sm text-muted-foreground">No units linked to this project.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Rooms</TableHead>
                      <TableHead className="text-right">Surface</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {unitsQuery.data.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <Link
                            to="/properties/$id"
                            params={{ id: String(u.id) }}
                            className="font-mono text-xs text-[var(--clay)] hover:underline"
                          >
                            {u.reference}
                          </Link>
                        </TableCell>
                        <TableCell className="text-sm">{u.title}</TableCell>
                        <TableCell className="capitalize text-sm text-muted-foreground">{u.property_type}</TableCell>
                        <TableCell>
                          <Badge className={`${UNIT_STATUS_TONE[u.status] ?? ''} border-0 capitalize`}>
                            {u.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-sm">{u.rooms ?? '—'}</TableCell>
                        <TableCell className="text-right text-sm text-muted-foreground">
                          {u.living_surface ? `${u.living_surface} m²` : '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-sm">
                          {u.price ? formatCurrency(Number(u.price), u.currency) : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Project info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <div className="text-xs text-muted-foreground">Total units</div>
                <div className="font-medium tabular-nums">{p.total_units}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Completion</div>
                <div className="font-medium">
                  {p.completion_date ? formatDate(p.completion_date, { dateStyle: 'long' }) : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Location</div>
                <div className="font-medium">{p.address || '—'}</div>
                <div className="text-muted-foreground">{p.zip_code} {p.city}, {p.country}</div>
              </div>
              {p.developer_contact_id && (
                <div>
                  <div className="text-xs text-muted-foreground">Developer contact</div>
                  <Link
                    to="/contacts/$id"
                    params={{ id: String(p.developer_contact_id) }}
                    className="font-medium text-[var(--clay)] hover:underline"
                  >
                    Contact #{p.developer_contact_id}
                  </Link>
                </div>
              )}
              <div>
                <div className="text-xs text-muted-foreground">Created</div>
                <div className="text-muted-foreground">{formatDate(p.created_at, { dateStyle: 'medium' })}</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

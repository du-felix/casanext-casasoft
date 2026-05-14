import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus, LayoutGrid, List, Filter, MapPin, Bed, Square, Trash2, Download, Copy } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import type { PropertyListItem } from '@/lib/types'
import { formatCurrency, formatNumber, initials } from '@/lib/utils'
import {
  PROPERTY_STATUS_LABEL,
  PROPERTY_STATUS_TONE,
  PROPERTY_TYPE_LABEL,
  OFFER_TYPE_LABEL,
} from '@/lib/labels'
import { useQuickCreate } from '@/components/QuickCreate'
import {
  useBulkDeleteProperties,
  useBulkStatusProperties,
  useDuplicateProperty,
} from '@/lib/mutations'

export function PropertiesList() {
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<string>('all')
  const [offerType, setOfferType] = useState<string>('all')
  const [propertyType, setPropertyType] = useState<string>('all')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const openQuickCreate = useQuickCreate((s) => s.open)
  const bulkDelete = useBulkDeleteProperties()
  const bulkStatus = useBulkStatusProperties()
  const duplicate = useDuplicateProperty()

  function toggle(id: number) {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  function clearSelection() {
    setSelected(new Set())
  }

  const query = useQuery({
    queryKey: ['properties', { q, status, offerType, propertyType }],
    queryFn: async () => {
      const params: Record<string, string> = { limit: '60' }
      if (q) params.q = q
      if (status !== 'all') params.status = status
      if (offerType !== 'all') params.offer_type = offerType
      if (propertyType !== 'all') params.property_type = propertyType
      const res = await api.get<{ items: PropertyListItem[]; count: number }>('/properties/', {
        params,
      })
      return res.data
    },
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Properties"
        description={`${query.data?.count ?? 0} listings in your portfolio`}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                window.open('/api/exports/properties.csv', '_blank')
              }}
            >
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
            <Button onClick={() => openQuickCreate('property')}>
              <Plus className="mr-2 h-4 w-4" /> New listing
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Search title, reference, city…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="max-w-xs"
            />
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="reserved">Reserved</SelectItem>
                <SelectItem value="sold">Sold</SelectItem>
                <SelectItem value="rented">Rented</SelectItem>
                <SelectItem value="withdrawn">Withdrawn</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
            <Select value={offerType} onValueChange={setOfferType}>
              <SelectTrigger className="w-[120px]">
                <SelectValue placeholder="Offer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All offers</SelectItem>
                <SelectItem value="sale">For sale</SelectItem>
                <SelectItem value="rent">For rent</SelectItem>
              </SelectContent>
            </Select>
            <Select value={propertyType} onValueChange={setPropertyType}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="apartment">Apartment</SelectItem>
                <SelectItem value="house">House</SelectItem>
                <SelectItem value="villa">Villa</SelectItem>
                <SelectItem value="loft">Loft</SelectItem>
                <SelectItem value="studio">Studio</SelectItem>
                <SelectItem value="office">Office</SelectItem>
                <SelectItem value="retail">Retail</SelectItem>
                <SelectItem value="land">Land</SelectItem>
                <SelectItem value="parking">Parking</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon">
              <Filter className="h-4 w-4" />
            </Button>
            <div className="ml-auto">
              <Tabs value={view} onValueChange={(v) => setView(v as any)}>
                <TabsList>
                  <TabsTrigger value="grid">
                    <LayoutGrid className="h-4 w-4" />
                  </TabsTrigger>
                  <TabsTrigger value="list">
                    <List className="h-4 w-4" />
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
        </CardContent>
      </Card>

      {selected.size > 0 && (
        <Card className="border-[var(--clay)]/40 bg-[oklch(0.55_0.13_40/0.05)]">
          <CardContent className="flex flex-wrap items-center gap-3 p-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em]">
              {selected.size} selected
            </div>
            <Select onValueChange={(v) => bulkStatus.mutate({ ids: [...selected], status: v }, { onSuccess: clearSelection })}>
              <SelectTrigger className="h-8 w-44 text-xs">
                <SelectValue placeholder="Change status…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Mark as draft</SelectItem>
                <SelectItem value="active">Publish (active)</SelectItem>
                <SelectItem value="reserved">Reserved</SelectItem>
                <SelectItem value="sold">Sold</SelectItem>
                <SelectItem value="rented">Rented</SelectItem>
                <SelectItem value="withdrawn">Withdrawn</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm(`Delete ${selected.size} listing(s)?`)) {
                  bulkDelete.mutate([...selected], { onSuccess: clearSelection })
                }
              }}
            >
              <Trash2 className="mr-2 h-3 w-3" /> Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              Clear
            </Button>
          </CardContent>
        </Card>
      )}

      {view === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {query.data?.items.map((p) => (
            <PropertyCard
              key={p.id}
              property={p}
              selected={selected.has(p.id)}
              onToggle={() => toggle(p.id)}
              onDuplicate={() => duplicate.mutate(p.id)}
            />
          ))}
        </div>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <Checkbox
                    checked={query.data?.items.every((p) => selected.has(p.id)) && (query.data?.items.length ?? 0) > 0}
                    onCheckedChange={(v) => {
                      if (v) setSelected(new Set(query.data?.items.map((p) => p.id) ?? []))
                      else clearSelection()
                    }}
                  />
                </TableHead>
                <TableHead>Property</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Rooms</TableHead>
                <TableHead className="text-right">Surface</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data?.items.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Checkbox checked={selected.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                  </TableCell>
                  <TableCell>
                    <Link to="/properties/$id" params={{ id: String(p.id) }} className="flex items-center gap-3">
                      <Avatar className="h-10 w-10 rounded-md">
                        <AvatarImage src={p.primary_image || undefined} className="object-cover" />
                        <AvatarFallback className="rounded-md">{initials(p.title)}</AvatarFallback>
                      </Avatar>
                      <div className="font-medium">{p.title}</div>
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{p.reference}</TableCell>
                  <TableCell>{p.city}</TableCell>
                  <TableCell>{PROPERTY_TYPE_LABEL[p.property_type]}</TableCell>
                  <TableCell>
                    <Badge className={`${PROPERTY_STATUS_TONE[p.status]} border-0 capitalize`}>
                      {PROPERTY_STATUS_LABEL[p.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{p.rooms ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {p.living_surface ? `${formatNumber(p.living_surface)} m²` : '—'}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatCurrency(p.price ? Number(p.price) : null, p.currency)}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => {
                        e.preventDefault()
                        duplicate.mutate(p.id)
                      }}
                      title="Duplicate"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}

function PropertyCard({
  property: p,
  selected,
  onToggle,
  onDuplicate,
}: {
  property: PropertyListItem
  selected: boolean
  onToggle: () => void
  onDuplicate: () => void
}) {
  return (
    <Card className={`overflow-hidden p-0 transition-shadow hover:shadow-md ${selected ? 'ring-2 ring-[var(--clay)]' : ''}`}>
      <Link to="/properties/$id" params={{ id: String(p.id) }} className="block">
        <div className="relative aspect-[4/3] bg-muted">
          {p.primary_image ? (
            <img
              src={p.primary_image}
              alt={p.title}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
              No image
            </div>
          )}
          <div
            className="absolute left-3 top-3 flex h-6 w-6 items-center justify-center rounded bg-background/90 backdrop-blur"
            onClick={(e) => {
              e.preventDefault()
              onToggle()
            }}
          >
            <Checkbox checked={selected} onCheckedChange={onToggle} />
          </div>
          <button
            className="absolute right-3 top-12 flex h-8 w-8 items-center justify-center rounded bg-background/90 backdrop-blur opacity-0 transition-opacity hover:bg-background group-hover:opacity-100"
            onClick={(e) => {
              e.preventDefault()
              onDuplicate()
            }}
            title="Duplicate"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <Badge
            className={`absolute left-12 top-3 ${PROPERTY_STATUS_TONE[p.status]} border-0 capitalize`}
          >
            {PROPERTY_STATUS_LABEL[p.status]}
          </Badge>
          <Badge variant="outline" className="absolute right-3 top-3 bg-background/90 backdrop-blur">
            {OFFER_TYPE_LABEL[p.offer_type]}
          </Badge>
        </div>
        <div className="space-y-2 p-4">
          <div>
            <div className="line-clamp-1 font-medium">{p.title}</div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" /> {p.zip_code} {p.city}
            </div>
          </div>
          <div className="text-lg font-semibold tabular-nums">
            {formatCurrency(p.price ? Number(p.price) : null, p.currency)}
            {p.offer_type === 'rent' && <span className="text-xs font-normal text-muted-foreground"> /mo</span>}
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            {p.rooms && (
              <span className="inline-flex items-center gap-1">
                <Bed className="h-3 w-3" /> {p.rooms} rooms
              </span>
            )}
            {p.living_surface && (
              <span className="inline-flex items-center gap-1">
                <Square className="h-3 w-3" /> {p.living_surface} m²
              </span>
            )}
            <span className="ml-auto font-mono text-[10px]">{p.reference}</span>
          </div>
        </div>
      </Link>
    </Card>
  )
}

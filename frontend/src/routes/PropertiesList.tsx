import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus, LayoutGrid, List, Filter, MapPin, Bed, Bath, Square } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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

export function PropertiesList() {
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<string>('all')
  const [offerType, setOfferType] = useState<string>('all')
  const [propertyType, setPropertyType] = useState<string>('all')
  const openQuickCreate = useQuickCreate((s) => s.open)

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
          <Button onClick={() => openQuickCreate('property')}>
            <Plus className="mr-2 h-4 w-4" /> New listing
          </Button>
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

      {view === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {query.data?.items.map((p) => <PropertyCard key={p.id} property={p} />)}
        </div>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Property</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Rooms</TableHead>
                <TableHead className="text-right">Surface</TableHead>
                <TableHead className="text-right">Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data?.items.map((p) => (
                <TableRow key={p.id} className="cursor-pointer">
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
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}

function PropertyCard({ property: p }: { property: PropertyListItem }) {
  return (
    <Link to="/properties/$id" params={{ id: String(p.id) }}>
      <Card className="overflow-hidden p-0 transition-shadow hover:shadow-md">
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
          <Badge
            className={`absolute left-3 top-3 ${PROPERTY_STATUS_TONE[p.status]} border-0 capitalize`}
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
      </Card>
    </Link>
  )
}

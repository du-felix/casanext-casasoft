import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import {
  ArrowLeft,
  MapPin,
  Bed,
  Bath,
  Square,
  Calendar,
  Building,
  Zap,
  Edit,
  Share2,
  Send,
  Sparkles,
  Globe,
  CheckCircle2,
  AlertCircle,
  Train,
  School,
  ShoppingCart,
  ExternalLink,
  StickyNote,
  Plus,
  Trash2,
  Calculator,
  Gauge,
  RefreshCw,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { api } from '@/lib/api'
import { useGenerateExpose } from '@/lib/mutations'
import type { PropertyDetail as P } from '@/lib/types'
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils'
import { PROPERTY_STATUS_LABEL, PROPERTY_STATUS_TONE, PROPERTY_TYPE_LABEL, OFFER_TYPE_LABEL } from '@/lib/labels'
import { useQuickCreate } from '@/components/QuickCreate'
import { useCma, useComputeCma } from '@/lib/intelligence'

// ── Affordability calculator ────────────────────────────────────────────────

function AffordabilityCalc({ price }: { price: number | null }) {
  const [income, setIncome] = useState('')
  const [equity, setEquity] = useState('')

  const result = useMemo(() => {
    if (!price) return null
    const priceN = price
    const equityN = equity ? Number(equity) : priceN * 0.2
    const loanAmount = priceN - equityN
    const minEquity = priceN * 0.2
    const equityOk = equityN >= minEquity

    // Swiss Tragbarkeit: (imputed interest 5% + amortisation ~1% + maintenance 1%) / price
    const imputedRate = 0.05
    const maintenance = 0.01
    const amortisation = 0.01
    const annualCost = loanAmount * imputedRate + priceN * maintenance + loanAmount * amortisation
    const monthlyBurden = annualCost / 12

    const incomeN = income ? Number(income) : null
    const affordableAt = annualCost / 0.33  // min annual income for ≤33% rule
    const burdenPct = incomeN ? (annualCost / incomeN) * 100 : null
    const affordable = burdenPct !== null ? burdenPct <= 33 : null

    return {
      loanAmount,
      equityOk,
      equityPct: (equityN / priceN) * 100,
      monthlyBurden,
      burdenPct,
      affordable,
      affordableAt,
    }
  }, [price, income, equity])

  if (!price) return <p className="text-sm text-muted-foreground">No price set.</p>

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs">Equity (CHF)</Label>
          <Input
            type="number"
            placeholder={`${Math.round(price * 0.2).toLocaleString()} (20%)`}
            value={equity}
            onChange={(e) => setEquity(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Annual gross income (CHF)</Label>
          <Input
            type="number"
            placeholder="e.g. 120000"
            value={income}
            onChange={(e) => setIncome(e.target.value)}
          />
        </div>
      </div>

      {result && (
        <div className="rounded-lg border bg-muted/30 p-4 space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-xs text-muted-foreground">Loan amount</div>
              <div className="font-semibold tabular-nums">{formatCurrency(result.loanAmount)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Equity</div>
              <div className={`font-semibold tabular-nums ${result.equityOk ? 'text-emerald-600' : 'text-red-500'}`}>
                {result.equityPct.toFixed(1)}% {!result.equityOk && '(min. 20%)'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Est. monthly burden</div>
              <div className="font-semibold tabular-nums">{formatCurrency(result.monthlyBurden)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Income burden</div>
              <div className={`font-semibold tabular-nums ${
                result.affordable === true ? 'text-emerald-600' :
                result.affordable === false ? 'text-red-500' : ''
              }`}>
                {result.burdenPct !== null ? `${result.burdenPct.toFixed(1)}%` : '—'}
                {result.affordable === false && ' (> 33%)'}
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Tragbarkeit: 5% imputed rate · 1% maintenance · 1% amortisation · max 33% of gross income.
            Min. income required: {formatCurrency(result.affordableAt)}/yr.
          </p>
        </div>
      )}
    </div>
  )
}

// ── Note card ────────────────────────────────────────────────────────────────

const NOTE_COLORS: Record<string, string> = {
  yellow: 'bg-yellow-50 border-yellow-200 dark:bg-yellow-950/40 dark:border-yellow-900',
  blue: 'bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:border-blue-900',
  green: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900',
  pink: 'bg-pink-50 border-pink-200 dark:bg-pink-950/40 dark:border-pink-900',
  orange: 'bg-orange-50 border-orange-200 dark:bg-orange-950/40 dark:border-orange-900',
}

interface PropertyNote {
  id: number
  body: string
  color: string
  author_id: number | null
  author_name: string | null
  created_at: string
}

export function PropertyDetail() {
  const { id } = useParams({ from: '/app/properties/$id' })
  const openQuickCreate = useQuickCreate((s) => s.open)
  const qc = useQueryClient()
  const [newNote, setNewNote] = useState('')
  const [newNoteColor, setNewNoteColor] = useState('yellow')
  const [exposeOpen, setExposeOpen] = useState(false)

  const query = useQuery({
    queryKey: ['property', id],
    queryFn: async () => {
      const res = await api.get<P>(`/properties/${id}`)
      return res.data
    },
  })

  const notesQ = useQuery({
    queryKey: ['property-notes', id],
    queryFn: async () => (await api.get<PropertyNote[]>(`/properties/${id}/notes`)).data,
  })

  const addNote = useMutation({
    mutationFn: async (payload: { body: string; color: string }) =>
      (await api.post(`/properties/${id}/notes`, payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['property-notes', id] })
      setNewNote('')
      toast.success('Note added')
    },
    onError: () => toast.error('Could not add note'),
  })

  const deleteNote = useMutation({
    mutationFn: async (noteId: number) =>
      (await api.delete(`/properties/${id}/notes/${noteId}`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['property-notes', id] })
      toast.success('Note deleted')
    },
  })

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-96 md:col-span-2" />
          <Skeleton className="h-96" />
        </div>
      </div>
    )
  }

  const p = query.data
  if (!p) return null

  const photos = p.media.filter((m) => m.kind === 'photo')
  const floorplans = p.media.filter((m) => m.kind === 'floorplan')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/properties">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{p.title}</h1>
              <Badge className={`${PROPERTY_STATUS_TONE[p.status]} border-0 capitalize`}>
                {PROPERTY_STATUS_LABEL[p.status]}
              </Badge>
              <Badge variant="outline">{OFFER_TYPE_LABEL[p.offer_type]}</Badge>
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="h-3 w-3" />
              {p.street} {p.street_number}, {p.zip_code} {p.city}
              <span className="font-mono text-xs">· {p.reference}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              navigator.clipboard?.writeText(`${window.location.origin}/properties/${p.id}`)
              toast.success('Link copied', { description: 'Share the public listing URL.' })
            }}
          >
            <Share2 className="mr-2 h-4 w-4" /> Share
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExposeOpen(true)}
          >
            <Sparkles className="mr-2 h-4 w-4" /> Generate exposé
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openQuickCreate('message')}
          >
            <Send className="mr-2 h-4 w-4" /> Send exposé
          </Button>
          <Button
            asChild
            size="sm"
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
          >
            <Link to="/properties/$id/edit" params={{ id: String(p.id) }}>
              <Edit className="mr-2 h-4 w-4" /> Edit
            </Link>
          </Button>
        </div>
      </div>

      {photos.length > 0 && (
        <div className="grid grid-cols-1 gap-2 overflow-hidden rounded-lg md:grid-cols-4">
          <div className="md:col-span-2 md:row-span-2">
            <img
              src={photos[0].url}
              alt=""
              className="h-full max-h-[450px] w-full object-cover"
            />
          </div>
          {photos.slice(1, 5).map((m) => (
            <img
              key={m.id}
              src={m.url}
              alt=""
              className="h-[220px] w-full object-cover"
            />
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-baseline justify-between">
                <div className="text-3xl font-semibold tabular-nums">
                  {formatCurrency(p.price ? Number(p.price) : null, p.currency)}
                  {p.offer_type === 'rent' && <span className="text-base font-normal text-muted-foreground"> / month</span>}
                </div>
                <div className="text-sm text-muted-foreground">
                  {PROPERTY_TYPE_LABEL[p.property_type]}
                </div>
              </div>
              {p.offer_type === 'rent' && (
                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                  {p.extra_costs && <span>Extra costs: {formatCurrency(Number(p.extra_costs))}</span>}
                  {p.deposit && <span>Deposit: {formatCurrency(Number(p.deposit))}</span>}
                </div>
              )}
            </CardHeader>
            <CardContent>
              <Separator className="mb-4" />
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Spec icon={Bed} label="Rooms" value={p.rooms ?? '—'} />
                <Spec icon={Bath} label="Bathrooms" value={p.bathrooms ?? '—'} />
                <Spec
                  icon={Square}
                  label="Living surface"
                  value={p.living_surface ? `${formatNumber(p.living_surface)} m²` : '—'}
                />
                <Spec icon={Calendar} label="Built" value={p.year_built ?? '—'} />
              </div>
            </CardContent>
          </Card>

          <Tabs defaultValue="overview">
            <TabsList className="flex-wrap h-auto gap-1">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="features">Features</TabsTrigger>
              <TabsTrigger value="affordability">Affordability</TabsTrigger>
              <TabsTrigger value="valuation">Valuation (CMA)</TabsTrigger>
              <TabsTrigger value="floorplans">Floor plans</TabsTrigger>
              <TabsTrigger value="documents">Documents</TabsTrigger>
              <TabsTrigger value="leads">Leads</TabsTrigger>
              <TabsTrigger value="viewings">Viewings</TabsTrigger>
              <TabsTrigger value="notes">Notes</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Description</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {p.description || 'No description provided.'}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Address &amp; Location</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 text-sm">
                  <Field label="Street" value={`${p.street} ${p.street_number}`} />
                  <Field label="ZIP / City" value={`${p.zip_code} ${p.city}`} />
                  <Field label="Region" value={p.region || '—'} />
                  <Field label="Country" value={p.country} />
                  <Field label="Latitude" value={p.latitude ?? '—'} />
                  <Field label="Longitude" value={p.longitude ?? '—'} />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="features">
              <Card>
                <CardHeader>
                  <CardTitle>Features &amp; equipment</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {[
                      ['Balcony', p.has_balcony],
                      ['Terrace', p.has_terrace],
                      ['Garden', p.has_garden],
                      ['Garage', p.has_garage],
                      ['Elevator', p.has_elevator],
                      ['Basement', p.has_basement],
                      ['Furnished', p.is_furnished],
                      ['Pets allowed', p.pets_allowed],
                      ['Wheelchair accessible', p.wheelchair_accessible],
                    ].map(([label, on]) => (
                      <div key={label as string} className="flex items-center gap-2 text-sm">
                        {on ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <span className="h-4 w-4 rounded-full border border-dashed border-muted" />
                        )}
                        <span className={on ? '' : 'text-muted-foreground'}>{label}</span>
                      </div>
                    ))}
                  </div>
                  <Separator className="my-4" />
                  <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
                    <Field label="Parking spaces" value={p.parking_spaces} />
                    <Field label="Floor" value={p.floor ?? '—'} />
                    <Field label="Floors total" value={p.floors_total ?? '—'} />
                    <Field label="Plot surface" value={p.plot_surface ? `${p.plot_surface} m²` : '—'} />
                    <Field label="Heating" value={p.heating_type || '—'} />
                    <Field
                      label="Energy certificate"
                      value={p.energy_certificate || '—'}
                    />
                    <Field label="Year renovated" value={p.year_renovated ?? '—'} />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="valuation">
              <CmaPanel propertyId={id} currency={p.currency} />
            </TabsContent>

            <TabsContent value="floorplans">
              {floorplans.length === 0 ? (
                <Card><CardContent className="py-12 text-center text-muted-foreground">No floor plans uploaded.</CardContent></Card>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {floorplans.map((m) => (
                    <Card key={m.id} className="overflow-hidden p-0">
                      <img src={m.url} alt="" className="aspect-square w-full object-cover" />
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="documents">
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  Documents will appear here.
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="leads">
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  Linked leads (pipeline) will appear here.
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="viewings">
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  Viewings for this property will appear here.
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="affordability">
              <Card>
                <CardHeader>
                  <CardTitle>
                    <span className="flex items-center gap-2">
                      <Calculator className="h-4 w-4" /> Swiss Affordability (Tragbarkeit)
                    </span>
                  </CardTitle>
                  <CardDescription>
                    Check if this property is financeable under Swiss bank guidelines
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AffordabilityCalc price={p.price ? Number(p.price) : null} />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="notes">
              <div className="space-y-4">
                {/* Add note form */}
                <Card>
                  <CardHeader>
                    <CardTitle>
                      <span className="flex items-center gap-2">
                        <StickyNote className="h-4 w-4" /> Internal notes
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex gap-2">
                      <Textarea
                        rows={2}
                        placeholder="Add a note…"
                        value={newNote}
                        onChange={(e) => setNewNote(e.target.value)}
                        className="flex-1"
                      />
                      <div className="flex flex-col gap-2">
                        <Select value={newNoteColor} onValueChange={setNewNoteColor}>
                          <SelectTrigger className="w-28">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.keys(NOTE_COLORS).map((c) => (
                              <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          size="sm"
                          disabled={!newNote.trim() || addNote.isPending}
                          onClick={() => addNote.mutate({ body: newNote, color: newNoteColor })}
                          className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Notes grid */}
                {notesQ.isLoading ? (
                  <div className="grid grid-cols-2 gap-3">
                    <Skeleton className="h-24 rounded-lg" />
                    <Skeleton className="h-24 rounded-lg" />
                  </div>
                ) : notesQ.data?.length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-sm text-muted-foreground">
                      No notes yet.
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {notesQ.data!.map((note) => (
                      <div
                        key={note.id}
                        className={`group relative rounded-lg border p-4 ${NOTE_COLORS[note.color] ?? ''}`}
                      >
                        <p className="whitespace-pre-wrap text-sm">{note.body}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            {note.author_name ?? 'Unknown'} · {formatDate(note.created_at, { dateStyle: 'short' })}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100"
                            onClick={() => deleteNote.mutate(note.id)}
                          >
                            <Trash2 className="h-3 w-3 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Portal publication</CardTitle>
              <CardDescription>Sync status across listing portals</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {p.publications.length === 0 && (
                <p className="text-sm text-muted-foreground">Not yet published.</p>
              )}
              {p.publications.map((pub) => (
                <div key={pub.id} className="flex items-center gap-3 rounded-md border p-3">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <div className="flex-1">
                    <div className="text-sm font-medium capitalize">{pub.portal}</div>
                    <div className="text-xs text-muted-foreground">
                      Last sync: {pub.last_synced_at ? formatDate(pub.last_synced_at, { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                    </div>
                  </div>
                  {pub.status === 'published' ? (
                    <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-400">
                      <CheckCircle2 className="mr-1 h-3 w-3" /> Live
                    </Badge>
                  ) : pub.status === 'error' ? (
                    <Badge variant="destructive">
                      <AlertCircle className="mr-1 h-3 w-3" /> Error
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="capitalize">
                      {pub.status}
                    </Badge>
                  )}
                </div>
              ))}
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link to="/publication">Manage portals →</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assigned agent</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary/10" />
                <div>
                  <div className="text-sm font-medium">Sophie Müller</div>
                  <div className="text-xs text-muted-foreground">Senior Broker</div>
                </div>
              </div>
              <Separator />
              <Field label="Owner" value={p.owner_id ? `Contact #${p.owner_id}` : 'Unassigned'} />
              <Field label="Available from" value={formatDate(p.available_from)} />
              <Field label="Published at" value={formatDate(p.published_at)} />
            </CardContent>
          </Card>

          {/* POI / Distances */}
          {(() => {
            const poi = (p as any).poi_json as Record<string, { name: string; distance_m: number }> | undefined
            const hasPoi = poi && Object.keys(poi).length > 0
            const poiItems = [
              { key: 'station', icon: Train, label: 'Station' },
              { key: 'school', icon: School, label: 'School' },
              { key: 'supermarket', icon: ShoppingCart, label: 'Supermarket' },
            ]
            return hasPoi ? (
              <Card>
                <CardHeader>
                  <CardTitle>Nearby</CardTitle>
                  <CardDescription>Approximate distances from property</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {poiItems.map(({ key, icon: Icon, label }) => {
                    const item = poi[key]
                    if (!item) return null
                    const distKm = item.distance_m >= 1000
                      ? `${(item.distance_m / 1000).toFixed(1)} km`
                      : `${item.distance_m} m`
                    return (
                      <div key={key} className="flex items-center gap-3 text-sm">
                        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="flex-1">
                          <div className="font-medium">{item.name}</div>
                          <div className="text-xs text-muted-foreground">{label}</div>
                        </div>
                        <div className="tabular-nums text-muted-foreground">{distKm}</div>
                      </div>
                    )
                  })}
                </CardContent>
              </Card>
            ) : null
          })()}

          {/* External links */}
          {(() => {
            const ext = p as any
            const links = [
              { url: ext.youtube_url, icon: ExternalLink, label: 'YouTube video' },
              { url: ext.tour_3d_url, icon: ExternalLink, label: '360° tour' },
              { url: ext.matterport_url, icon: ExternalLink, label: 'Matterport' },
            ].filter((l) => l.url)
            return links.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>External links</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {links.map(({ url, icon: Icon, label }) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/50"
                    >
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <span>{label}</span>
                      <ExternalLink className="ml-auto h-3 w-3 text-muted-foreground" />
                    </a>
                  ))}
                </CardContent>
              </Card>
            ) : null
          })()}

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex gap-2">
                <Building className="h-4 w-4 text-muted-foreground" />
                <div>
                  <div>Listing updated</div>
                  <div className="text-xs text-muted-foreground">{formatDate(p.updated_at, { dateStyle: 'medium', timeStyle: 'short' })}</div>
                </div>
              </div>
              <div className="flex gap-2">
                <Zap className="h-4 w-4 text-muted-foreground" />
                <div>
                  <div>Listing created</div>
                  <div className="text-xs text-muted-foreground">{formatDate(p.created_at)}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <GenerateExposeDialog
        open={exposeOpen}
        onOpenChange={setExposeOpen}
        propertyId={p.id}
        propertyTitle={p.title}
      />
    </div>
  )
}

function GenerateExposeDialog({
  open,
  onOpenChange,
  propertyId,
  propertyTitle,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  propertyId: number
  propertyTitle: string
}) {
  const [language, setLanguage] = useState('en')
  const [tone, setTone] = useState('confident')
  const generate = useGenerateExpose()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate exposé PDF</DialogTitle>
          <DialogDescription>
            AI-written marketing copy for <span className="font-medium">{propertyTitle}</span> on
            a branded A4 brochure. Saved to Documents and linked to this property.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="space-y-1.5">
            <Label>Language</Label>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="de">German</SelectItem>
                <SelectItem value="fr">French</SelectItem>
                <SelectItem value="it">Italian</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Tone</Label>
            <Select value={tone} onValueChange={setTone}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="confident">Confident</SelectItem>
                <SelectItem value="warm">Warm</SelectItem>
                <SelectItem value="luxury">Luxury</SelectItem>
                <SelectItem value="factual">Factual</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            disabled={generate.isPending}
            onClick={() =>
              generate.mutate(
                { property_id: propertyId, language, tone },
                { onSuccess: () => onOpenChange(false) },
              )
            }
          >
            <Sparkles className="mr-2 h-4 w-4" />
            {generate.isPending ? 'Generating…' : 'Generate PDF'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Spec({ icon: Icon, label, value }: { icon: typeof Building; label: string; value: any }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="font-medium tabular-nums">{value}</div>
      </div>
    </div>
  )
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm">{value}</div>
    </div>
  )
}

function CmaPanel({ propertyId, currency }: { propertyId: string; currency?: string }) {
  const cma = useCma(propertyId)
  const compute = useComputeCma(propertyId)

  // GET 404 = no report yet (any non-pending error → treat as "not computed").
  const notComputed = cma.isError && !cma.data
  const data = cma.data
  const pct = data ? Math.round(data.confidence * 100) : 0
  const thin = data ? data.comparable_count < 5 : false
  const confidenceLabel = data
    ? thin
      ? `Low confidence — only ${data.comparable_count} comparable${data.comparable_count === 1 ? '' : 's'} found`
      : `Based on ${data.comparable_count} comparables`
    : ''
  const busy = compute.isPending

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Gauge className="h-4 w-4" /> Comparative Market Analysis
          </CardTitle>
          <CardDescription>
            Numeric estimate is computed deterministically from your comparable
            listings. The narrative is AI-generated when available.
          </CardDescription>
        </div>
        <Button
          size="sm"
          disabled={busy}
          onClick={() => compute.mutate()}
          className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
          {data ? 'Refresh CMA' : 'Compute CMA'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-6">
        {cma.isLoading && !notComputed && (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        )}

        {!cma.isLoading && notComputed && !data && (
          <div className="rounded-lg border border-dashed py-10 text-center">
            <Gauge className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">No valuation computed yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Run a CMA to estimate this property against comparable listings.
            </p>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => compute.mutate()}
              className="mt-4 bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
              Compute CMA
            </Button>
          </div>
        )}

        {data && (
          <>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border p-4">
                <div className="text-xs text-muted-foreground">Low</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">
                  {formatCurrency(data.low, currency)}
                </div>
              </div>
              <div className="rounded-lg border bg-[var(--clay-soft)] p-4">
                <div className="text-xs text-muted-foreground">Mid estimate</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatCurrency(data.mid, currency)}
                </div>
              </div>
              <div className="rounded-lg border p-4">
                <div className="text-xs text-muted-foreground">High</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">
                  {formatCurrency(data.high, currency)}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-medium">Confidence</span>
                <span className="tabular-nums text-muted-foreground">{pct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${thin ? 'bg-amber-500' : 'bg-[var(--clay)]'}`}
                  style={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
                />
              </div>
              <p className={`mt-1 text-xs ${thin ? 'text-amber-600 dark:text-amber-500' : 'text-muted-foreground'}`}>
                {confidenceLabel}
              </p>
            </div>

            <Separator />

            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                <Sparkles className="h-4 w-4" /> Narrative
              </div>
              {data.narrative ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {data.narrative}
                </p>
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  AI narrative unavailable — the numeric estimate above is derived
                  directly from your comparables.
                </p>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

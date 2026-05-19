/**
 * Smart Listing Pages — in-app MANAGEMENT view.
 *
 * The persona mock is gone. This view lets a broker:
 *  - pick one of their active properties,
 *  - preview the persona-tailored AI narrative (live from the same PUBLIC
 *    endpoint the visitor page uses),
 *  - copy the public share link (/l/<agency-slug>/<id>?persona=…),
 *  - see the real per-persona view count the public endpoint records.
 *
 * The visitor-facing page lives in `PublicListing.tsx` at /l/$slug/$id.
 */
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Sparkles,
  Users,
  TrendingUp,
  Heart,
  Train,
  Copy,
  ExternalLink,
  Eye,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { useSmartListingPreview } from '@/lib/mutations'
import { formatCurrency, formatDateTime } from '@/lib/utils'
import type { Agency, SmartListingPersona } from '@/lib/types'

const PERSONAS: {
  id: SmartListingPersona
  label: string
  icon: typeof Users
  tagline: string
}[] = [
  { id: 'family', label: 'Family', icon: Users, tagline: 'Schools, parks, safety' },
  { id: 'investor', label: 'Investor', icon: TrendingUp, tagline: 'Yield, vacancy, ROI' },
  { id: 'couple', label: 'Couple', icon: Heart, tagline: 'Lifestyle, dining, weekends' },
  { id: 'pro', label: 'Professional', icon: Train, tagline: 'Commute, transit, home-office' },
]

interface PropertyOption {
  id: number
  reference: string
  title: string
  status: string
  city: string
  price: number | null
  currency: string
}

export function SmartListing() {
  const [propertyId, setPropertyId] = useState<number | null>(null)
  const [persona, setPersona] = useState<SmartListingPersona>('family')

  const agencyQuery = useQuery<Agency | null>({
    queryKey: ['agency', 'me'],
    queryFn: async () => (await api.get<Agency | null>('/agencies/me')).data,
  })
  const agencySlug = agencyQuery.data?.slug

  const propsQuery = useQuery<PropertyOption[]>({
    queryKey: ['properties', 'smart-listing-picker'],
    queryFn: async () => {
      const res = await api.get('/properties/', {
        params: { status: 'active', limit: 100 },
      })
      const items = Array.isArray(res.data) ? res.data : res.data.items || []
      return items as PropertyOption[]
    },
  })

  // Default to the first active property once loaded.
  useEffect(() => {
    if (propertyId == null && propsQuery.data && propsQuery.data.length > 0) {
      setPropertyId(propsQuery.data[0].id)
    }
  }, [propsQuery.data, propertyId])

  const preview = useSmartListingPreview(agencySlug, propertyId, persona)

  const selected = useMemo(
    () => propsQuery.data?.find((p) => p.id === propertyId) || null,
    [propsQuery.data, propertyId],
  )

  const publicUrl =
    agencySlug && propertyId
      ? `${window.location.origin}/l/${agencySlug}/${propertyId}?persona=${persona}`
      : ''

  function copyLink() {
    if (!publicUrl) return
    navigator.clipboard?.writeText(publicUrl)
    toast.success('Public link copied')
  }

  const n = preview.data?.narrative

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Listing Pages"
        description="One listing — every visitor sees the version that matches them. Pick a property, preview each persona, and share the public link."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={copyLink} disabled={!publicUrl}>
              <Copy className="mr-2 h-4 w-4" /> Copy public link
            </Button>
            <Button
              onClick={() => publicUrl && window.open(publicUrl, '_blank')}
              disabled={!publicUrl}
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            >
              <ExternalLink className="mr-2 h-4 w-4" /> Open public page
            </Button>
          </div>
        }
      />

      {/* Property picker + persona tabs */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="min-w-[260px]">
            <div className="mb-1 text-xs font-medium text-muted-foreground">
              Property
            </div>
            <Select
              value={propertyId != null ? String(propertyId) : undefined}
              onValueChange={(v) => setPropertyId(Number(v))}
            >
              <SelectTrigger className="w-[320px]">
                <SelectValue
                  placeholder={
                    propsQuery.isLoading
                      ? 'Loading…'
                      : 'Select an active property'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {(propsQuery.data || []).map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.reference} — {p.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {propsQuery.data && propsQuery.data.length === 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                No active properties. Set a property to “active” to publish a
                smart page.
              </p>
            )}
          </div>

          <div>
            <div className="mb-1 text-right text-xs font-medium text-muted-foreground">
              Previewing as
            </div>
            <Tabs
              value={persona}
              onValueChange={(v) => setPersona(v as SmartListingPersona)}
            >
              <TabsList>
                {PERSONAS.map((p) => {
                  const Icon = p.icon
                  return (
                    <TabsTrigger key={p.id} value={p.id} className="gap-2">
                      <Icon className="h-3.5 w-3.5" />
                      {p.label}
                    </TabsTrigger>
                  )
                })}
              </TabsList>
            </Tabs>
          </div>
        </CardContent>
      </Card>

      {/* Live preview of the public page narrative */}
      <Card className="overflow-hidden p-0 shadow-lg">
        <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2">
          <div className="flex gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
            <div className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
            <div className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
          </div>
          <div className="ml-3 flex flex-1 items-center gap-2 rounded-md border bg-background px-3 py-1 text-xs">
            <Eye className="h-3 w-3 text-muted-foreground" />
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              {publicUrl || 'select a property'}
            </span>
            <Badge variant="outline" className="ml-auto gap-1 text-[10px]">
              <Sparkles className="h-2.5 w-2.5" />
              {PERSONAS.find((p) => p.id === persona)?.label}
            </Badge>
          </div>
        </div>

        <div className="bg-[var(--paper)] p-8" style={{ minHeight: 420 }}>
          {preview.isLoading && (
            <div className="space-y-4">
              <Skeleton className="h-9 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <div className="grid gap-6 pt-6 lg:grid-cols-3">
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
              </div>
            </div>
          )}

          {preview.isError && (
            <div className="text-sm text-muted-foreground">
              Could not load the preview. The property may be inactive or the
              public endpoint is unavailable.
            </div>
          )}

          {n && preview.data && (
            <div className="space-y-8">
              <div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  {preview.data.reference} · {preview.data.city}
                </div>
                <h1 className="mt-2 max-w-3xl text-balance text-3xl font-semibold tracking-tight">
                  {n.hero || preview.data.title}
                </h1>
                {n.summary && (
                  <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--ink)]/75">
                    {n.summary}
                  </p>
                )}
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                {(n.sections || []).map((s, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--clay-soft-strong)] text-[var(--clay)]">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <h3 className="text-base font-semibold tracking-tight">
                      {s.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--ink)]/75">
                      {s.body}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-lg bg-[var(--clay-soft)] px-6 py-5">
                <div className="text-xs font-medium text-[var(--clay)]">
                  Next step
                </div>
                <div className="mt-1 text-lg font-semibold tracking-tight">
                  {n.cta}
                </div>
              </div>

              {!preview.data.ai_configured && (
                <p className="text-xs text-muted-foreground">
                  No AI provider configured for this agency — the public page
                  falls back to the listing facts without a personalised
                  narrative. Configure one in Settings → AI.
                </p>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Real per-persona stats */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-medium text-muted-foreground">
              Views ({PERSONAS.find((p) => p.id === persona)?.label})
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">
              {preview.data ? preview.data.view_count : '—'}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              Counted by the public page endpoint
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-medium text-muted-foreground">
              Narrative source
            </div>
            <div className="mt-2 text-2xl font-semibold">
              {preview.data
                ? preview.data.cached
                  ? 'Cached'
                  : 'Freshly generated'
                : '—'}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              24h cache per (property, persona)
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-medium text-muted-foreground">
              Listing price
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">
              {selected
                ? selected.price != null
                  ? formatCurrency(selected.price, selected.currency)
                  : 'On request'
                : '—'}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {preview.data
                ? `Last preview ${formatDateTime(new Date().toISOString())}`
                : 'Pick a property to preview'}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

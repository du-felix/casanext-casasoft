/**
 * Public, unauthenticated Smart Listing page.
 *
 * Mounted OUTSIDE appLayoutRoute at `/l/$agencySlug/$propertyId` — no sidebar,
 * no auth, no AppLayout. The persona is read from the `?persona=` query param
 * (family | investor | couple | pro). It calls the PUBLIC backend endpoint
 * `/public/listing/{slug}/{id}` directly (no credentials) and renders the
 * persona-tailored AI narrative the server cached.
 *
 * This is the visitor-facing surface. The in-app management view lives in
 * `SmartListing.tsx`.
 */
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { API_BASE } from '@/lib/api'
import { formatCurrency } from '@/lib/utils'
import type { SmartListingPublic, SmartListingPersona } from '@/lib/types'

const PERSONAS: { id: SmartListingPersona; label: string }[] = [
  { id: 'family', label: 'Family' },
  { id: 'investor', label: 'Investor' },
  { id: 'couple', label: 'Couple' },
  { id: 'pro', label: 'Professional' },
]

function readParams() {
  // Root-level route, parsed manually to keep this component free of the
  // authed router context. Path shape: /l/<agencySlug>/<propertyId>
  const path = window.location.pathname.replace(/\/+$/, '')
  const parts = path.split('/').filter(Boolean) // ["l", slug, id]
  const agencySlug = decodeURIComponent(parts[1] || '')
  const propertyId = parts[2] || ''
  const qp = new URLSearchParams(window.location.search).get('persona') || ''
  const persona = (PERSONAS.find((p) => p.id === qp)?.id ||
    'family') as SmartListingPersona
  return { agencySlug, propertyId, persona }
}

export function PublicListing() {
  const initial = useMemo(readParams, [])
  const [persona, setPersona] = useState<SmartListingPersona>(initial.persona)
  const { agencySlug, propertyId } = initial

  const query = useQuery<SmartListingPublic>({
    queryKey: ['public-listing', agencySlug, propertyId, persona],
    queryFn: async () => {
      const res = await fetch(
        `${API_BASE}/public/listing/${encodeURIComponent(
          agencySlug,
        )}/${encodeURIComponent(propertyId)}?persona=${persona}`,
      )
      if (!res.ok) throw new Error(`Listing not found (${res.status})`)
      return res.json()
    },
    retry: 0,
  })

  const data = query.data

  // Drive document title / OG meta from the loaded listing so link unfurls
  // and tab titles are real (SPA, so we set them at runtime).
  useEffect(() => {
    if (!data) return
    const title = `${data.title} — ${data.agency_name}`
    document.title = title
    const setMeta = (attr: 'property' | 'name', key: string, val: string) => {
      let el = document.head.querySelector(
        `meta[${attr}="${key}"]`,
      ) as HTMLMetaElement | null
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute(attr, key)
        document.head.appendChild(el)
      }
      el.content = val
    }
    const desc = data.narrative?.summary || data.title
    setMeta('name', 'description', desc)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', desc)
    setMeta('property', 'og:type', 'website')
    if (data.hero_image) setMeta('property', 'og:image', data.hero_image)
  }, [data])

  function pickPersona(next: SmartListingPersona) {
    setPersona(next)
    const url = new URL(window.location.href)
    url.searchParams.set('persona', next)
    window.history.replaceState({}, '', url.toString())
  }

  if (query.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--canvas)] text-sm text-muted-foreground">
        Loading listing…
      </div>
    )
  }

  if (query.isError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-[var(--canvas)] px-6 text-center">
        <div className="text-lg font-semibold tracking-tight">
          Listing unavailable
        </div>
        <p className="max-w-md text-sm text-muted-foreground">
          This listing has been removed, is no longer active, or the link is
          incorrect. Please contact the agency directly.
        </p>
      </div>
    )
  }

  const n = data.narrative
  const priceLabel = data.price_on_request
    ? 'Price on request'
    : data.price != null
      ? formatCurrency(data.price, data.currency)
      : 'Price not published'

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {/* Persona switcher (also reflected in the URL query param) */}
      <div className="sticky top-0 z-10 border-b border-black/5 bg-[var(--paper)]/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="text-sm font-semibold tracking-tight">
            {data.agency_name}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                onClick={() => pickPersona(p.id)}
                className={
                  'rounded-full px-3 py-1 text-xs font-medium transition-colors ' +
                  (p.id === persona
                    ? 'bg-[var(--clay)] text-white'
                    : 'bg-[var(--clay-soft)] text-[var(--clay)] hover:bg-[var(--clay-soft-strong)]')
                }
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hero */}
      <div className="relative h-[60vh] min-h-[360px] w-full overflow-hidden">
        {data.hero_image ? (
          <img
            src={data.hero_image}
            alt={data.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full bg-[var(--clay-soft-strong)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-5xl px-6 pb-8 text-white">
          <div className="font-mono text-[11px] opacity-80">
            {data.reference} · {data.city}
          </div>
          <h1 className="mt-2 max-w-3xl text-balance text-4xl font-semibold tracking-tight md:text-5xl">
            {n.hero || data.title}
          </h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm opacity-90">
            <span>{priceLabel}</span>
            {data.rooms != null && <span>{data.rooms} rooms</span>}
            {data.living_surface != null && (
              <span>{data.living_surface} m²</span>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-6 py-12">
        {n.summary && (
          <p className="max-w-3xl text-lg leading-relaxed text-[var(--ink)]/80">
            {n.summary}
          </p>
        )}

        {n.sections.length > 0 && (
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {n.sections.map((s, i) => (
              <div key={i} className="space-y-2">
                <h3 className="text-lg font-semibold tracking-tight">
                  {s.title}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--ink)]/75">
                  {s.body}
                </p>
              </div>
            ))}
          </div>
        )}

        {data.description && (
          <div className="mt-14 max-w-3xl">
            <h2 className="text-xl font-semibold tracking-tight">
              About this property
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[var(--ink)]/75">
              {data.description}
            </p>
          </div>
        )}

        <div className="mt-14 rounded-xl bg-[var(--clay-soft)] px-7 py-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[var(--clay)]">
                Next step
              </div>
              <div className="mt-1 text-xl font-semibold tracking-tight">
                {n.cta || 'Contact the agency to arrange a viewing'}
              </div>
            </div>
            <a
              href={`mailto:?subject=${encodeURIComponent(
                data.title,
              )}&body=${encodeURIComponent(
                `I'm interested in ${data.title} (${data.reference}).`,
              )}`}
              className="inline-flex h-11 items-center rounded-md bg-[var(--clay)] px-6 text-sm font-medium text-white hover:bg-[var(--clay-hover)]"
            >
              Enquire about this listing
            </a>
          </div>
        </div>

        {!data.ai_configured && (
          <p className="mt-6 text-xs text-muted-foreground">
            This page shows the standard listing details. A personalised
            narrative is unavailable because the agency has not configured an
            AI provider.
          </p>
        )}

        <div className="mt-10 text-center text-xs text-muted-foreground">
          {data.agency_name}
        </div>
      </div>
    </div>
  )
}

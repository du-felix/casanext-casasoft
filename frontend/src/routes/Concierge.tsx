import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { MessageSquare, Building2, Sparkles, UserCheck } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ConciergeWidget } from '@/components/ConciergeWidget'
import { api } from '@/lib/api'
import type { PropertyListItem } from '@/lib/types'

interface AgencyMe {
  id: number
  name: string
  slug: string
}

export function Concierge() {
  const agencyQ = useQuery({
    queryKey: ['agency', 'me'],
    queryFn: async () => (await api.get<AgencyMe | null>('/agencies/me')).data,
  })

  const propsQ = useQuery({
    queryKey: ['properties', { for: 'concierge-preview' }],
    queryFn: async () => {
      const res = await api.get<{ items: PropertyListItem[]; count: number }>('/properties/', {
        params: { limit: '60' },
      })
      return res.data.items
    },
  })

  const [propertyId, setPropertyId] = useState<number | null>(null)

  useEffect(() => {
    if (propertyId === null && propsQ.data && propsQ.data.length > 0) {
      setPropertyId(propsQ.data[0].id)
    }
  }, [propsQ.data, propertyId])

  const slug = agencyQ.data?.slug
  const selected = propsQ.data?.find((p) => p.id === propertyId) ?? null

  return (
    <div className="space-y-6">
      <PageHeader
        title="Concierge"
        description="This is the 24/7 buyer assistant that runs on your public listing pages. A prospect can ask about a listing any time — it answers only from that listing’s own data and hands you a qualified lead."
      />

      <div className="grid grid-cols-3 gap-4">
        <FeatureCard
          icon={MessageSquare}
          title="Always on"
          body="Buyers get instant answers about a listing 24/7, in their own language — no missed enquiries overnight."
        />
        <FeatureCard
          icon={Sparkles}
          title="Grounded answers"
          body="It only uses that one listing’s facts. If a detail isn’t published it says so and offers to connect the agent — it never guesses a price."
        />
        <FeatureCard
          icon={UserCheck}
          title="Qualified leads"
          body="Once a buyer shares their email it creates a Website lead in your pipeline with any budget / timeline it captured."
        />
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              Preview a listing
            </div>
            <Select
              value={propertyId !== null ? String(propertyId) : undefined}
              onValueChange={(v) => setPropertyId(Number(v))}
              disabled={propsQ.isLoading || (propsQ.data?.length ?? 0) === 0}
            >
              <SelectTrigger className="w-[360px]">
                <SelectValue
                  placeholder={propsQ.isLoading ? 'Loading listings…' : 'Choose a listing'}
                />
              </SelectTrigger>
              <SelectContent>
                {propsQ.data?.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.title} · {p.city}{' '}
                    <span className="font-mono text-xs text-muted-foreground">
                      {p.reference}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selected && (
              <span className="text-xs text-muted-foreground">
                You’re chatting exactly as a buyer would on the public page for{' '}
                <span className="font-medium text-foreground">{selected.title}</span>.
              </span>
            )}
          </div>

          {agencyQ.isLoading || propsQ.isLoading ? (
            <div className="flex h-[520px] items-center justify-center rounded-xl border text-sm text-muted-foreground">
              Loading preview…
            </div>
          ) : !slug ? (
            <div className="flex h-[520px] items-center justify-center rounded-xl border text-sm text-muted-foreground">
              No agency is linked to your account, so the public widget can’t be previewed.
            </div>
          ) : (propsQ.data?.length ?? 0) === 0 ? (
            <div className="flex h-[520px] items-center justify-center rounded-xl border text-sm text-muted-foreground">
              Add a listing first — the concierge always answers from one specific listing.
            </div>
          ) : propertyId !== null ? (
            <ConciergeWidget
              key={`${slug}:${propertyId}`}
              agencySlug={slug}
              propertyId={propertyId}
            />
          ) : null}

          <p className="text-xs text-muted-foreground">
            This is a live preview of the embeddable public widget — it calls the same
            unauthenticated endpoint a website visitor would. If your agency hasn’t
            connected an AI provider yet, the assistant honestly says so and points the
            buyer to the contact form rather than inventing an answer.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function FeatureCard({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof MessageSquare
  title: string
  body: string
}) {
  return (
    <Card>
      <CardContent className="space-y-2 p-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--clay-soft-strong)] text-[var(--clay)]">
          <Icon className="h-4 w-4" />
        </span>
        <div className="text-sm font-medium">{title}</div>
        <p className="text-xs leading-relaxed text-muted-foreground">{body}</p>
      </CardContent>
    </Card>
  )
}

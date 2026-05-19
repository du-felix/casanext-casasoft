import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Languages,
  Calendar,
  Tag,
  Edit,
  MessageSquare,
  FileText,
  Sparkles,
  Plus,
  Download,
  CreditCard,
  Trash2,
  Shield,
  Link2,
  RefreshCw,
  Building2,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, API_BASE } from '@/lib/api'
import type { ContactDetail as C, ContactMortgage } from '@/lib/types'
import { formatCurrency, formatDate, formatDateTime, initials } from '@/lib/utils'
import { CONTACT_KIND_LABEL, CONTACT_KIND_TONE } from '@/lib/labels'
import { useQuickCreate } from '@/components/QuickCreate'
import {
  useCreateMortgage,
  useUpdateMortgage,
  useDeleteMortgage,
  useMintDsgToken,
} from '@/lib/mutations'

interface BuyerProfile {
  contact_id: number
  summary: string
  signals_json: {
    needs?: string[]
    concerns?: string[]
    budget_flex?: string
    intent?: string
    cross_listing_interest?: string[]
    snapshot?: Record<string, unknown>
    model?: string
  }
  budget_estimate: string | null
  confidence: number
  refreshed_at: string | null
  updated_at: string
  configured: boolean
}

interface ConversationMessage {
  id: number
  folder: string
  direction: 'inbound' | 'outbound'
  subject: string
  preview: string
  from_name: string
  from_address: string
  intent: string
  thread_id: string
  received_at: string
  read: boolean
}

interface ConversationGroup {
  property_id: number | null
  property_title: string
  property_reference: string
  message_count: number
  last_received_at: string
  messages: ConversationMessage[]
}

const INTENT_TONE: Record<string, string> = {
  hot: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400',
  warm: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  cold: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  unknown: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800',
}

export function ContactDetail() {
  const { id } = useParams({ from: '/app/contacts/$id' })
  const openQuickCreate = useQuickCreate((s) => s.open)
  const mintDsg = useMintDsgToken(Number(id))
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['contact', id],
    queryFn: async () => {
      const res = await api.get<C>(`/contacts/${id}`)
      return res.data
    },
  })

  const mortgagesQuery = useQuery({
    queryKey: ['mortgages', Number(id)],
    queryFn: async () => {
      const res = await api.get<ContactMortgage[]>(`/contacts/${id}/mortgages`)
      return res.data
    },
  })

  const profileQ = useQuery({
    queryKey: ['buyer-profile', id],
    queryFn: async () => {
      const res = await api.get<BuyerProfile>(`/contacts/${id}/buyer-profile`)
      return res.data
    },
  })

  const conversationsQ = useQuery({
    queryKey: ['conversations', id],
    queryFn: async () => {
      const res = await api.get<ConversationGroup[]>(`/contacts/${id}/conversations`)
      return res.data
    },
  })

  const refreshProfile = useMutation({
    mutationFn: async () => {
      const res = await api.get<BuyerProfile>(`/contacts/${id}/buyer-profile`, {
        params: { refresh: true },
      })
      return res.data
    },
    onSuccess: (data) => {
      qc.setQueryData(['buyer-profile', id], data)
      toast.success('Buyer profile refreshed')
    },
    onError: () => toast.error('Could not refresh profile'),
  })

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  const c = query.data
  if (!c) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/contacts">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h1 className="text-xl font-medium text-muted-foreground">Contacts /</h1>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="text-lg">{initials(c.display_name)}</AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-semibold">{c.display_name}</h2>
                  <Badge className={`${CONTACT_KIND_TONE[c.kind]} border-0 capitalize`}>
                    {CONTACT_KIND_LABEL[c.kind]}
                  </Badge>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  {c.email && (
                    <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 hover:underline">
                      <Mail className="h-3 w-3" /> {c.email}
                    </a>
                  )}
                  {c.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {c.phone}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Languages className="h-3 w-3" /> {c.language.toUpperCase()}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {c.city}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {c.tags.map((t) => (
                    <Badge key={t} variant="outline" className="text-[10px]">
                      <Tag className="mr-1 h-3 w-3" /> {t}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => openQuickCreate('message')}>
                <MessageSquare className="mr-2 h-4 w-4" /> Message
              </Button>
              {/* E4 — vCard export */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(`${API_BASE}/contacts/${id}/vcard`, '_blank')}
              >
                <Download className="mr-2 h-4 w-4" /> vCard
              </Button>
              {/* E4 — address-sheet PDF */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(`${API_BASE}/contacts/${id}/address-sheet`, '_blank')}
              >
                <FileText className="mr-2 h-4 w-4" /> Address sheet
              </Button>
              {/* E4 — DSG self-service link */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => mintDsg.mutate()}
                disabled={mintDsg.isPending}
              >
                <Shield className="mr-2 h-4 w-4" /> DSG link
              </Button>
              <Button size="sm" onClick={() => toast('Opening contact editor…')}>
                <Edit className="mr-2 h-4 w-4" /> Edit
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="searches">Search profiles ({c.search_profiles.length})</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
              <TabsTrigger value="mortgages">
                Mortgages ({mortgagesQuery.data?.length ?? 0})
              </TabsTrigger>
              <TabsTrigger value="properties">Listings &amp; threads</TabsTrigger>
              <TabsTrigger value="documents">Documents</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Personal information</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
                  <Field label="Salutation" value={c.salutation || '—'} />
                  <Field label="First name" value={c.first_name || '—'} />
                  <Field label="Last name" value={c.last_name || '—'} />
                  <Field label="Company" value={c.company_name || '—'} />
                  <Field label="Birthday" value={formatDate(c.birthdate)} />
                  <Field label="Nationality" value={c.nationality || '—'} />
                  <Field label="Language" value={c.language.toUpperCase()} />
                  <Field label="Source" value={c.source || '—'} />
                  <Field label="Status" value={<span className="capitalize">{c.status}</span>} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Contact &amp; address</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-4 text-sm">
                  <Field label="Email" value={c.email || '—'} />
                  <Field label="Phone" value={c.phone || '—'} />
                  <Field label="Mobile" value={c.mobile || '—'} />
                  <Field label="Street" value={c.street || '—'} />
                  <Field label="ZIP / City" value={`${c.zip_code} ${c.city}`} />
                  <Field label="Country" value={c.country} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Compliance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span>GDPR consent</span>
                    <Badge variant={c.gdpr_consent ? 'default' : 'outline'}>
                      {c.gdpr_consent
                        ? `Given ${formatDate(c.gdpr_consent_at)}`
                        : 'Not given'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Newsletter opt-in</span>
                    <Badge variant={c.newsletter_opt_in ? 'default' : 'outline'}>
                      {c.newsletter_opt_in ? 'Subscribed' : 'Not subscribed'}
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">
                    {c.notes || 'No notes.'}
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="searches" className="space-y-4">
              {c.search_profiles.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                    <Sparkles className="h-8 w-8 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      No search profiles yet. Add one to start receiving auto-matches.
                    </p>
                    <Button onClick={() => toast.success('New search profile form opened')}>
                      <Plus className="mr-2 h-4 w-4" /> Add search profile
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                c.search_profiles.map((sp) => (
                  <Card key={sp.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-base">{sp.title}</CardTitle>
                          <CardDescription>
                            {sp.is_active ? 'Active · auto-matching enabled' : 'Paused'}
                          </CardDescription>
                        </div>
                        <Badge variant={sp.is_active ? 'default' : 'outline'}>
                          {sp.is_active ? 'Active' : 'Paused'}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="grid grid-cols-2 gap-3 text-sm">
                      <Field label="Offer type" value={<span className="capitalize">{sp.offer_type}</span>} />
                      <Field label="Property types" value={sp.property_types.join(', ') || '—'} />
                      <Field label="Cities" value={sp.cities.join(', ') || 'Any'} />
                      <Field
                        label="Price range"
                        value={
                          <>
                            {formatCurrency(sp.min_price ? Number(sp.min_price) : null)} –{' '}
                            {formatCurrency(sp.max_price ? Number(sp.max_price) : null)}
                          </>
                        }
                      />
                      <Field
                        label="Rooms"
                        value={`${sp.min_rooms ?? '—'} – ${sp.max_rooms ?? '∞'}`}
                      />
                      <Field
                        label="Surface"
                        value={`${sp.min_living_surface ?? '—'} – ${sp.max_living_surface ?? '∞'} m²`}
                      />
                      <div className="col-span-2">
                        <div className="text-xs text-muted-foreground">Features</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {sp.required_features.length === 0 ? (
                            <span className="text-sm text-muted-foreground">None</span>
                          ) : (
                            sp.required_features.map((f) => (
                              <Badge key={f} variant="outline" className="text-[10px] capitalize">
                                {f}
                              </Badge>
                            ))
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            <TabsContent value="activity" className="space-y-3">
              {c.recent_activities.length === 0 ? (
                <Card><CardContent className="py-12 text-center text-muted-foreground">No activity recorded.</CardContent></Card>
              ) : (
                <Card>
                  <CardContent className="space-y-1 p-2">
                    {c.recent_activities.map((a) => (
                      <div key={a.id} className="flex gap-3 rounded-md p-3 hover:bg-accent/50">
                        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
                          {a.kind === 'email' ? <Mail className="h-4 w-4" /> : a.kind === 'call' ? <Phone className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-medium">{a.title}</span>
                            <Badge variant="outline" className="text-[10px] capitalize">{a.kind}</Badge>
                          </div>
                          {a.body && <p className="mt-1 text-sm text-muted-foreground">{a.body}</p>}
                          <div className="mt-1 text-xs text-muted-foreground">
                            {formatDateTime(a.occurred_at)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* E4 — Mortgages tab */}
            <TabsContent value="mortgages">
              <MortgagesSection contactId={Number(id)} mortgages={mortgagesQuery.data ?? []} />
            </TabsContent>

            <TabsContent value="properties" className="space-y-4">
              {conversationsQ.isLoading ? (
                <Skeleton className="h-40" />
              ) : (conversationsQ.data?.length ?? 0) === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-muted-foreground">
                    No listing inquiries linked to this contact yet.
                  </CardContent>
                </Card>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    This buyer asked about{' '}
                    <span className="font-medium text-foreground">
                      {
                        conversationsQ.data!.filter((g) => g.property_id !== null)
                          .length
                      }
                    </span>{' '}
                    listing(s) — auto-threaded across inquiries.
                  </p>
                  {conversationsQ.data!.map((g) => (
                    <Card key={g.property_id ?? 'unassigned'}>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="flex items-center gap-2 text-base">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                            {g.property_id ? (
                              <Link
                                to="/properties/$id"
                                params={{ id: String(g.property_id) }}
                                className="hover:underline"
                              >
                                {g.property_title}
                              </Link>
                            ) : (
                              g.property_title
                            )}
                          </CardTitle>
                          <Badge variant="outline" className="text-[10px]">
                            {g.message_count} message{g.message_count === 1 ? '' : 's'}
                          </Badge>
                        </div>
                        {g.property_reference && (
                          <CardDescription className="font-mono text-[11px]">
                            {g.property_reference}
                          </CardDescription>
                        )}
                      </CardHeader>
                      <CardContent className="space-y-1 p-2">
                        {g.messages.map((m) => (
                          <div
                            key={m.id}
                            className="flex gap-3 rounded-md p-3 hover:bg-accent/50"
                          >
                            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
                              <Mail className="h-4 w-4" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 text-sm">
                                <span className="font-medium">
                                  {m.subject || '(no subject)'}
                                </span>
                                <Badge
                                  variant="outline"
                                  className="text-[10px] capitalize"
                                >
                                  {m.direction}
                                </Badge>
                              </div>
                              <p className="mt-1 text-sm text-muted-foreground">
                                {m.preview}
                              </p>
                              <div className="mt-1 text-xs text-muted-foreground">
                                {formatDateTime(m.received_at)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  ))}
                </>
              )}
            </TabsContent>

            <TabsContent value="documents">
              <Card><CardContent className="py-12 text-center text-muted-foreground">Documents will appear here.</CardContent></Card>
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Owner agent</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <Avatar><AvatarFallback>SM</AvatarFallback></Avatar>
                <div>
                  <div className="text-sm font-medium">Sophie Müller</div>
                  <div className="text-xs text-muted-foreground">Senior Broker</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Activities (90d)</span>
                <span className="font-medium tabular-nums">{c.recent_activities.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Search profiles</span>
                <span className="font-medium tabular-nums">{c.search_profiles.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Created</span>
                <span>{formatDate(c.created_at)}</span>
              </div>
              <Separator />
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" /> Last updated {formatDate(c.updated_at)}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-[var(--clay)]" /> AI buyer profile
                </CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => refreshProfile.mutate()}
                  disabled={refreshProfile.isPending}
                  title="Re-derive from latest activity"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshProfile.isPending ? 'animate-spin' : ''}`}
                  />
                </Button>
              </div>
              <CardDescription>
                Evolves from activity, emails &amp; viewings — not a typed wish-list.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {profileQ.isLoading ? (
                <Skeleton className="h-20" />
              ) : !profileQ.data?.configured ? (
                <p className="text-xs text-muted-foreground">
                  Connect an AI provider in Settings → Integrations to generate
                  evolving buyer profiles.
                </p>
              ) : !profileQ.data?.summary ? (
                <p className="text-xs text-muted-foreground">
                  Not enough signal yet. Log activity, viewings or emails and the
                  profile will build itself.
                </p>
              ) : (
                <>
                  <p className="rounded-md bg-[var(--clay-soft)] p-3 text-xs leading-relaxed text-foreground/90">
                    {profileQ.data.summary}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {profileQ.data.signals_json.intent && (
                      <Badge
                        className={`${
                          INTENT_TONE[profileQ.data.signals_json.intent] ??
                          INTENT_TONE.unknown
                        } border-0 capitalize`}
                      >
                        {profileQ.data.signals_json.intent}
                      </Badge>
                    )}
                    {profileQ.data.signals_json.budget_flex && (
                      <Badge variant="outline" className="text-[10px] capitalize">
                        budget: {profileQ.data.signals_json.budget_flex}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[10px]">
                      {Math.round((profileQ.data.confidence || 0) * 100)}% confidence
                    </Badge>
                  </div>
                  {profileQ.data.budget_estimate && (
                    <div className="flex items-center gap-2 text-xs">
                      <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground">Inferred budget</span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(Number(profileQ.data.budget_estimate))}
                      </span>
                    </div>
                  )}
                  {(profileQ.data.signals_json.needs?.length ?? 0) > 0 && (
                    <div>
                      <div className="text-xs text-muted-foreground">Inferred needs</div>
                      <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs">
                        {profileQ.data.signals_json.needs!.slice(0, 5).map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(profileQ.data.signals_json.concerns?.length ?? 0) > 0 && (
                    <div>
                      <div className="text-xs text-muted-foreground">Concerns</div>
                      <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-muted-foreground">
                        {profileQ.data.signals_json.concerns!.slice(0, 5).map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {profileQ.data.refreshed_at && (
                    <div className="text-[10px] text-muted-foreground">
                      Updated {formatDateTime(profileQ.data.refreshed_at)}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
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

// ---------------------------------------------------------------------------
// E4 — Mortgages section
// ---------------------------------------------------------------------------

function MortgagesSection({
  contactId,
  mortgages,
}: {
  contactId: number
  mortgages: ContactMortgage[]
}) {
  const createMortgage = useCreateMortgage(contactId)
  const updateMortgage = useUpdateMortgage(contactId)
  const deleteMortgage = useDeleteMortgage(contactId)

  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState({
    lender: '',
    amount: '',
    rate: '',
    term_end: '',
    notes: '',
  })

  function resetForm() {
    setForm({ lender: '', amount: '', rate: '', term_end: '', notes: '' })
    setShowForm(false)
    setEditId(null)
  }

  function startEdit(m: ContactMortgage) {
    setForm({
      lender: m.lender,
      amount: m.amount ?? '',
      rate: m.rate ?? '',
      term_end: m.term_end ?? '',
      notes: m.notes,
    })
    setEditId(m.id)
    setShowForm(true)
  }

  function handleSubmit() {
    const payload = {
      lender: form.lender,
      amount: form.amount ? parseFloat(form.amount) : null,
      rate: form.rate ? parseFloat(form.rate) : null,
      term_end: form.term_end || null,
      notes: form.notes,
    }
    if (editId !== null) {
      updateMortgage.mutate({ id: editId, ...payload }, { onSuccess: resetForm })
    } else {
      createMortgage.mutate(payload, { onSuccess: resetForm })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">Mortgages</h3>
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="mr-2 h-4 w-4" /> Add mortgage
          </Button>
        )}
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {editId !== null ? 'Edit mortgage' : 'New mortgage'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Lender</Label>
                <Input
                  value={form.lender}
                  onChange={(e) => setForm((f) => ({ ...f, lender: e.target.value }))}
                  placeholder="UBS, ZKB…"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Amount (CHF)</Label>
                <Input
                  type="number"
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                  placeholder="500000"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Rate (e.g. 0.0175 = 1.75%)</Label>
                <Input
                  type="number"
                  step="0.0001"
                  value={form.rate}
                  onChange={(e) => setForm((f) => ({ ...f, rate: e.target.value }))}
                  placeholder="0.0175"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Fixed-rate term end</Label>
                <Input
                  type="date"
                  value={form.term_end}
                  onChange={(e) => setForm((f) => ({ ...f, term_end: e.target.value }))}
                />
              </div>
              <div className="col-span-2">
                <Label className="text-xs text-muted-foreground">Notes</Label>
                <Input
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Any notes…"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={createMortgage.isPending || updateMortgage.isPending}
                className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              >
                {editId !== null ? 'Update' : 'Save'}
              </Button>
              <Button size="sm" variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {mortgages.length === 0 && !showForm ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <CreditCard className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No mortgages recorded for this contact.</p>
          </CardContent>
        </Card>
      ) : (
        mortgages.map((m) => (
          <Card key={m.id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="grid grid-cols-2 gap-2 text-sm flex-1">
                  <Field label="Lender" value={m.lender || '—'} />
                  <Field
                    label="Amount"
                    value={m.amount ? formatCurrency(Number(m.amount)) : '—'}
                  />
                  <Field
                    label="Rate"
                    value={
                      m.rate
                        ? `${(Number(m.rate) * 100).toFixed(2)} %`
                        : '—'
                    }
                  />
                  <Field label="Term end" value={formatDate(m.term_end)} />
                  {m.notes && (
                    <div className="col-span-2">
                      <div className="text-xs text-muted-foreground">Notes</div>
                      <div className="text-sm">{m.notes}</div>
                    </div>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(m)}>
                    <Edit className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => {
                      if (confirm('Delete this mortgage record?')) {
                        deleteMortgage.mutate(m.id)
                      }
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}

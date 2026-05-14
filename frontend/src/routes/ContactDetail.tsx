import { useQuery } from '@tanstack/react-query'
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
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import type { ContactDetail as C } from '@/lib/types'
import { formatCurrency, formatDate, formatDateTime, initials } from '@/lib/utils'
import { CONTACT_KIND_LABEL, CONTACT_KIND_TONE } from '@/lib/labels'
import { useQuickCreate } from '@/components/QuickCreate'

export function ContactDetail() {
  const { id } = useParams({ from: '/app/contacts/$id' })
  const openQuickCreate = useQuickCreate((s) => s.open)

  const query = useQuery({
    queryKey: ['contact', id],
    queryFn: async () => {
      const res = await api.get<C>(`/contacts/${id}`)
      return res.data
    },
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
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => openQuickCreate('message')}>
                <MessageSquare className="mr-2 h-4 w-4" /> Message
              </Button>
              <Button variant="outline" size="sm" onClick={() => toast.success('Exposé email prepared')}>
                <FileText className="mr-2 h-4 w-4" /> Send exposé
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
              <TabsTrigger value="properties">Properties</TabsTrigger>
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

            <TabsContent value="properties">
              <Card><CardContent className="py-12 text-center text-muted-foreground">Linked properties will appear here.</CardContent></Card>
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

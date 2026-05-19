import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  LayoutGrid,
  Plus,
  Trash2,
  Activity,
  Users,
  Check,
  Globe,
  Download,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api'
import {
  useCreateLandingPage,
  useDeleteLandingPage,
  useCreateMagnet,
  useDeleteMagnet,
  useCreateFunnel,
  useDeleteFunnel,
  useAdvanceFunnel,
} from '@/lib/leadgen-mutations'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface LandingPage {
  id: number
  slug: string
  title: string
  blocks_json: unknown[]
  lead_magnet_id: number | null
  lead_magnet_title: string
  active: boolean
  capture_count: number
  created_at: string
}

interface LeadMagnet {
  id: number
  kind: string
  title: string
  description: string
  url: string
  active: boolean
  landing_page_count: number
  created_at: string
}

interface Funnel {
  id: number
  name: string
  trigger: string
  steps_json: unknown[]
  active: boolean
  active_run_count: number
  created_at: string
}

interface DashboardStats {
  total_captures: number
  captures_today: number
  active_funnel_runs: number
  completed_funnel_runs: number
  active_landing_pages: number
  active_magnets: number
  recent_captures: Array<{
    id: number
    landing_page_title: string
    magnet_kind: string
    lead_id: number | null
    created_at: string
  }>
}

// ---------------------------------------------------------------------------
// Fetchers
// ---------------------------------------------------------------------------

function useLeadgenDashboard() {
  return useQuery<DashboardStats>({
    queryKey: ['leadgen', 'dashboard'],
    queryFn: () => api.get('/leadgen/dashboard').then((r) => r.data),
  })
}

function useLandingPages() {
  return useQuery<LandingPage[]>({
    queryKey: ['leadgen', 'pages'],
    queryFn: () => api.get('/leadgen/pages').then((r) => r.data),
  })
}

function useMagnets() {
  return useQuery<LeadMagnet[]>({
    queryKey: ['leadgen', 'magnets'],
    queryFn: () => api.get('/leadgen/magnets').then((r) => r.data),
  })
}

function useFunnels() {
  return useQuery<Funnel[]>({
    queryKey: ['leadgen', 'funnels'],
    queryFn: () => api.get('/leadgen/funnels').then((r) => r.data),
  })
}

// ---------------------------------------------------------------------------
// Dashboard panel
// ---------------------------------------------------------------------------

function LeadDashboard() {
  const { data, isLoading } = useLeadgenDashboard()

  const stats = [
    {
      label: 'Total captures',
      value: data?.total_captures ?? '—',
      icon: Users,
      sub: `${data?.captures_today ?? 0} today`,
    },
    {
      label: 'Active funnels',
      value: data?.active_funnel_runs ?? '—',
      icon: Activity,
      sub: `${data?.completed_funnel_runs ?? 0} completed`,
    },
    {
      label: 'Landing pages',
      value: data?.active_landing_pages ?? '—',
      icon: Globe,
      sub: 'active',
    },
    {
      label: 'Lead magnets',
      value: data?.active_magnets ?? '—',
      icon: Download,
      sub: 'active',
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <Card key={s.label} className="bg-[var(--paper)]">
              <CardContent className="pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
                    {isLoading ? (
                      <Skeleton className="mt-1 h-7 w-16" />
                    ) : (
                      <p className="mt-0.5 text-2xl font-semibold tracking-tight">{s.value}</p>
                    )}
                    <p className="mt-0.5 text-xs text-muted-foreground">{s.sub}</p>
                  </div>
                  <Icon className="h-5 w-5 text-[var(--clay)]" strokeWidth={1.5} />
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card className="bg-[var(--paper)]">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Recent captures</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
            </div>
          ) : !data?.recent_captures?.length ? (
            <p className="text-sm text-muted-foreground">No captures yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Landing page</TableHead>
                  <TableHead>Magnet type</TableHead>
                  <TableHead>Lead</TableHead>
                  <TableHead>Captured</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recent_captures.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.landing_page_title}</TableCell>
                    <TableCell>
                      {c.magnet_kind ? (
                        <Badge variant="outline" className="text-xs">{c.magnet_kind}</Badge>
                      ) : '—'}
                    </TableCell>
                    <TableCell>
                      {c.lead_id ? (
                        <span className="font-mono text-xs text-muted-foreground">#{c.lead_id}</span>
                      ) : '—'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(c.created_at).toLocaleString('de-CH', {
                        day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
                      })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Landing Pages tab
// ---------------------------------------------------------------------------

function NewPageDialog({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [slug, setSlug] = useState('')
  const [title, setTitle] = useState('')
  const [active, setActive] = useState(true)
  const create = useCreateLandingPage()

  function handleSubmit() {
    if (!slug || !title) return
    create.mutate({ slug, title, active, blocks_json: [], lead_magnet_id: null }, {
      onSuccess: () => { setOpen(false); setSlug(''); setTitle(''); onDone() },
    })
  }

  return (
    <>
      <Button
        size="sm"
        onClick={() => setOpen(true)}
        className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
      >
        <Plus className="mr-1.5 h-3.5 w-3.5" /> New page
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New landing page</DialogTitle>
            <DialogDescription>
              Published at <code>/a/&lt;agency&gt;/lp/&lt;slug&gt;/</code> — crawlable HTML.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="lp-title">Title</Label>
              <Input
                id="lp-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Free Home Valuation"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lp-slug">URL slug</Label>
              <Input
                id="lp-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''))}
                placeholder="free-valuation"
              />
              <p className="text-xs text-muted-foreground">Only lowercase letters, numbers, and hyphens.</p>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={active} onCheckedChange={setActive} />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={!slug || !title || create.isPending}
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            >
              {create.isPending ? 'Creating…' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function LandingPagesTab() {
  const { data, isLoading, refetch } = useLandingPages()
  const deletePage = useDeleteLandingPage()

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Server-rendered HTML pages that capture leads via the JSON API.
        </p>
        <NewPageDialog onDone={refetch} />
      </div>
      {isLoading ? (
        <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : !data?.length ? (
        <Card className="bg-[var(--paper)] py-10 text-center text-sm text-muted-foreground">
          No landing pages yet — create one to start capturing leads.
        </Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>URL</TableHead>
              <TableHead>Lead magnet</TableHead>
              <TableHead className="text-right">Captures</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.title}</TableCell>
                <TableCell>
                  <a
                    href={`/a/alpine-immobilien/lp/${p.slug}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs text-[var(--clay)] hover:underline"
                  >
                    /lp/{p.slug}/
                  </a>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {p.lead_magnet_title || '—'}
                </TableCell>
                <TableCell className="text-right font-mono text-sm">{p.capture_count}</TableCell>
                <TableCell>
                  {p.active ? (
                    <Badge className="border-0 bg-[var(--chart-2)]/15 text-[var(--chart-2)]">Active</Badge>
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">Draft</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive/60 hover:text-destructive"
                    onClick={() => {
                      if (confirm(`Delete "${p.title}"?`)) {
                        deletePage.mutate(p.id, { onSuccess: refetch })
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Lead Magnets tab
// ---------------------------------------------------------------------------

const MAGNET_KIND_LABEL: Record<string, string> = {
  guide: 'Downloadable Guide',
  valuation: 'Valuation Widget',
  quiz: 'Quiz / Questionnaire',
}

function NewMagnetDialog({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState('guide')
  const [description, setDescription] = useState('')
  const [url, setUrl] = useState('')
  const create = useCreateMagnet()

  function handleSubmit() {
    if (!title) return
    create.mutate({ title, kind, description, url, active: true }, {
      onSuccess: () => { setOpen(false); setTitle(''); setDescription(''); setUrl(''); onDone() },
    })
  }

  return (
    <>
      <Button
        size="sm"
        onClick={() => setOpen(true)}
        className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
      >
        <Plus className="mr-1.5 h-3.5 w-3.5" /> New magnet
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New lead magnet</DialogTitle>
            <DialogDescription>A guide, valuation widget, or quiz that captures leads.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={kind} onValueChange={setKind}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="guide">Downloadable Guide</SelectItem>
                  <SelectItem value="valuation">Valuation Widget</SelectItem>
                  <SelectItem value="quiz">Quiz / Questionnaire</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Free buyer's guide" />
            </div>
            <div className="space-y-1.5">
              <Label>Description (optional)</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description shown on the landing page" />
            </div>
            {kind === 'guide' && (
              <div className="space-y-1.5">
                <Label>Download URL</Label>
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com/guide.pdf"
                />
              </div>
            )}
            {kind === 'valuation' && (
              <p className="text-xs text-muted-foreground">
                Valuation requests are captured as leads. Real IAZI pricing requires an IAZI integration key (configure in Integrations).
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={!title || create.isPending}
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            >
              {create.isPending ? 'Creating…' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function MagnetsTab() {
  const { data, isLoading, refetch } = useMagnets()
  const deleteMagnet = useDeleteMagnet()

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Guides, valuation widgets, and quizzes that convert visitors into leads.
        </p>
        <NewMagnetDialog onDone={refetch} />
      </div>
      {isLoading ? (
        <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : !data?.length ? (
        <Card className="bg-[var(--paper)] py-10 text-center text-sm text-muted-foreground">
          No lead magnets yet.
        </Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Used on pages</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-medium">{m.title}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-xs">{MAGNET_KIND_LABEL[m.kind] ?? m.kind}</Badge>
                </TableCell>
                <TableCell className="text-right font-mono text-sm">{m.landing_page_count}</TableCell>
                <TableCell>
                  {m.active ? (
                    <Badge className="border-0 bg-[var(--chart-2)]/15 text-[var(--chart-2)]">Active</Badge>
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">Inactive</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive/60 hover:text-destructive"
                    onClick={() => {
                      if (confirm(`Delete "${m.title}"?`)) {
                        deleteMagnet.mutate(m.id, { onSuccess: refetch })
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Funnels tab
// ---------------------------------------------------------------------------

const TRIGGER_LABEL: Record<string, string> = {
  landing_page_submit: 'Landing page submit',
  lead_magnet_download: 'Lead magnet download',
  manual: 'Manual enrolment',
}

function NewFunnelDialog({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [trigger, setTrigger] = useState('landing_page_submit')
  const create = useCreateFunnel()

  function handleSubmit() {
    if (!name) return
    create.mutate({ name, trigger, active: true, steps_json: [] }, {
      onSuccess: () => { setOpen(false); setName(''); onDone() },
    })
  }

  return (
    <>
      <Button
        size="sm"
        onClick={() => setOpen(true)}
        className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
      >
        <Plus className="mr-1.5 h-3.5 w-3.5" /> New funnel
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New email funnel</DialogTitle>
            <DialogDescription>
              Automatically enrolls contacts and sends drip steps. Real send requires an email integration.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Valuation follow-up" />
            </div>
            <div className="space-y-1.5">
              <Label>Trigger</Label>
              <Select value={trigger} onValueChange={setTrigger}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="landing_page_submit">Landing page submit</SelectItem>
                  <SelectItem value="lead_magnet_download">Lead magnet download</SelectItem>
                  <SelectItem value="manual">Manual enrolment</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={!name || create.isPending}
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            >
              {create.isPending ? 'Creating…' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function FunnelsTab() {
  const { data, isLoading, refetch } = useFunnels()
  const deleteFunnel = useDeleteFunnel()
  const advance = useAdvanceFunnel()

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Email drip funnels that advance when triggered.{' '}
          <span className="text-[var(--chart-4)]">Real send requires an email integration.</span>
        </p>
        <NewFunnelDialog onDone={refetch} />
      </div>
      {isLoading ? (
        <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : !data?.length ? (
        <Card className="bg-[var(--paper)] py-10 text-center text-sm text-muted-foreground">
          No funnels yet — create one to start drip-nurturing your leads.
        </Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Trigger</TableHead>
              <TableHead className="text-right">Steps</TableHead>
              <TableHead className="text-right">Active runs</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((f) => (
              <TableRow key={f.id}>
                <TableCell className="font-medium">{f.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {TRIGGER_LABEL[f.trigger] ?? f.trigger}
                </TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {Array.isArray(f.steps_json) ? f.steps_json.length : 0}
                </TableCell>
                <TableCell className="text-right font-mono text-sm">{f.active_run_count}</TableCell>
                <TableCell>
                  {f.active ? (
                    <Badge className="border-0 bg-[var(--chart-2)]/15 text-[var(--chart-2)]">Active</Badge>
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">Paused</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={advance.isPending}
                      onClick={() => advance.mutate(f.id)}
                    >
                      <Check className="mr-1 h-3 w-3" />
                      Advance
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive/60 hover:text-destructive"
                      onClick={() => {
                        if (confirm(`Delete funnel "${f.name}"?`)) {
                          deleteFunnel.mutate(f.id, { onSuccess: refetch })
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export function Leadgen() {
  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Lead-gen suite"
        description="Landing pages, lead magnets, and email funnels (G4 — CASALEAD equivalent)."
      />

      <Tabs defaultValue="dashboard">
        <TabsList className="mb-4">
          <TabsTrigger value="dashboard" className="gap-1.5">
            <LayoutGrid className="h-3.5 w-3.5" /> Dashboard
          </TabsTrigger>
          <TabsTrigger value="pages" className="gap-1.5">
            <Globe className="h-3.5 w-3.5" /> Landing pages
          </TabsTrigger>
          <TabsTrigger value="magnets" className="gap-1.5">
            <Download className="h-3.5 w-3.5" /> Magnets
          </TabsTrigger>
          <TabsTrigger value="funnels" className="gap-1.5">
            <Activity className="h-3.5 w-3.5" /> Funnels
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard">
          <LeadDashboard />
        </TabsContent>
        <TabsContent value="pages">
          <LandingPagesTab />
        </TabsContent>
        <TabsContent value="magnets">
          <MagnetsTab />
        </TabsContent>
        <TabsContent value="funnels">
          <FunnelsTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}

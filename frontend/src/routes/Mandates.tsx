import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Plus,
  FileSignature,
  Mail,
  ExternalLink,
  AlertTriangle,
  TrendingUp,
  FileText,
  Loader2,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { formatDate, initials } from '@/lib/utils'
import {
  useCreateMandate,
  useGenerateOwnerReport,
  useMintOwnerLink,
} from '@/lib/mutations'

interface Mandate {
  id: number
  reference: string
  property_id: number
  property_title: string
  property_reference: string
  property_city: string
  owner_contact_id: number
  owner_name: string
  owner_email: string
  signed_at: string | null
  expires_at: string | null
  days_left: number | null
  commission_label: string
  exclusive: boolean
  status: string
  effective_status: string
  latest_report_id: number | null
  latest_report_url: string | null
  owner_link_token: string | null
  owner_link_expires_at: string | null
}

const STATUS_TONE: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  expiring: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  expired: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400',
  completed: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  released: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  draft: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
}

export function Mandates() {
  const [newOpen, setNewOpen] = useState(false)

  const query = useQuery({
    queryKey: ['mandates'],
    queryFn: async () => {
      const res = await api.get<Mandate[]>('/mandates/')
      return res.data
    },
  })

  const mandates = query.data ?? []
  const active = mandates.filter((m) =>
    ['active', 'expiring'].includes(m.effective_status),
  )
  const expiring = mandates.filter(
    (m) => m.days_left !== null && m.days_left < 30 && m.days_left >= 0,
  )

  const avgKpi = useMemo(() => {
    if (!active.length) return '—'
    const withDays = active.filter((m) => m.days_left !== null)
    if (!withDays.length) return '—'
    return `${Math.round(
      withDays.reduce((s, m) => s + (m.days_left ?? 0), 0) / withDays.length,
    )} d`
  }, [active])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mandates"
        description="Owner agreements, expiry tracking, and auto-generated activity reports."
        actions={
          <Button
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            onClick={() => setNewOpen(true)}
          >
            <Plus className="mr-2 h-4 w-4" /> New mandate
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Active mandates" value={active.length} hint="across portfolio" />
        <KpiCard
          label="Expiring < 30 days"
          value={expiring.length}
          hint="renew or release"
          tone="amber"
        />
        <KpiCard label="Avg. days to expiry" value={avgKpi} hint="of active mandates" />
        <KpiCard label="Total mandates" value={mandates.length} hint="all statuses" />
      </div>

      {query.isLoading ? (
        <Card>
          <CardContent className="space-y-2 p-6">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-2/3" />
          </CardContent>
        </Card>
      ) : query.isError ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Could not load mandates. Please retry.
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="active">
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="expiring">Expiring soon</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="reports">Owner reports</TabsTrigger>
          </TabsList>

          <TabsContent value="active">
            <MandateTable rows={active} empty="No active mandates yet." />
          </TabsContent>

          <TabsContent value="expiring" className="space-y-3">
            {expiring.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  Nothing expiring in the next 30 days.
                </CardContent>
              </Card>
            )}
            {expiring.map((m) => (
              <Card key={m.id} className="border-amber-200 dark:border-amber-900">
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        <span className="font-medium">{m.owner_name}</span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {m.reference}
                        </Badge>
                      </div>
                      <div className="mt-1 text-sm text-muted-foreground">
                        {m.property_title} · {m.property_reference}
                      </div>
                      <div className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                        Expires in <strong>{m.days_left} days</strong> ·{' '}
                        {formatDate(m.expires_at)}
                      </div>
                    </div>
                    <ReportActions mandate={m} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="all">
            <MandateTable rows={mandates} empty="No mandates yet." />
          </TabsContent>

          <TabsContent value="reports">
            <div className="space-y-3">
              {mandates.length === 0 && (
                <Card>
                  <CardContent className="py-12 text-center text-muted-foreground">
                    Create a mandate to generate owner reports.
                  </CardContent>
                </Card>
              )}
              {mandates.map((m) => (
                <Card key={m.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <CardTitle className="text-base">
                          {m.owner_name} — quarterly report
                        </CardTitle>
                        <CardDescription>
                          {m.property_title} · Mandate {m.reference}
                        </CardDescription>
                      </div>
                      <ReportActions mandate={m} />
                    </div>
                  </CardHeader>
                  <CardContent>
                    {m.latest_report_url ? (
                      <a
                        href={m.latest_report_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 text-sm text-[var(--clay)] hover:underline"
                      >
                        <FileText className="h-4 w-4" /> Latest generated report (PDF)
                      </a>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No report generated yet — use “Generate report” to compile
                        the quarterly activity PDF from live CRM data.
                      </p>
                    )}
                    {m.owner_link_token && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Owner magic-link active · expires{' '}
                        {formatDate(m.owner_link_expires_at)}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Owner portal</CardTitle>
          <CardDescription>
            Owners open a read-only magic-link (no login) to see their listing's
            live activity report.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 rounded-md border bg-muted/30 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--clay-soft)] text-[var(--clay)]">
              <TrendingUp className="h-4 w-4" />
            </div>
            <p className="text-xs text-muted-foreground">
              “Generate report” compiles a quarterly PDF from real inquiries,
              viewings and portal performance and stores it as a Document.
              “Owner link” mints a 7-day opaque token served at{' '}
              <span className="font-mono">/api/public/owner-report/&lt;token&gt;</span>{' '}
              — the token is the only credential and expires automatically.
            </p>
          </div>
        </CardContent>
      </Card>

      <NewMandateDialog open={newOpen} onOpenChange={setNewOpen} />
    </div>
  )
}

function MandateTable({ rows, empty }: { rows: Mandate[]; empty: string }) {
  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          {empty}
        </CardContent>
      </Card>
    )
  }
  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Mandate</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>Property</TableHead>
            <TableHead>Commission</TableHead>
            <TableHead>Expires</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="font-mono text-xs">{m.reference}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="text-[9px]">
                      {initials(m.owner_name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="font-medium">{m.owner_name}</span>
                </div>
              </TableCell>
              <TableCell className="max-w-[280px]">
                <div className="line-clamp-1 text-sm">{m.property_title}</div>
                <div className="font-mono text-[10px] text-muted-foreground">
                  {m.property_reference} · {m.exclusive ? 'Exclusive' : 'Open'}
                </div>
              </TableCell>
              <TableCell className="text-sm">{m.commission_label}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <div className="text-sm">{formatDate(m.expires_at)}</div>
                  {m.days_left !== null && m.days_left < 30 && m.days_left >= 0 && (
                    <Badge variant="outline" className="text-[10px]">
                      <AlertTriangle className="mr-1 h-2.5 w-2.5" /> {m.days_left}d
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  className={`${STATUS_TONE[m.effective_status] ?? ''} border-0 capitalize`}
                >
                  {m.effective_status}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <ReportActions mandate={m} compact />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}

function ReportActions({ mandate, compact }: { mandate: Mandate; compact?: boolean }) {
  const gen = useGenerateOwnerReport()
  const link = useMintOwnerLink()
  return (
    <div className="flex gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={gen.isPending}
        onClick={() => gen.mutate(mandate.id)}
      >
        {gen.isPending ? (
          <Loader2 className="mr-2 h-3 w-3 animate-spin" />
        ) : (
          <FileText className="mr-2 h-3 w-3" />
        )}
        {compact ? 'Report' : 'Generate report'}
      </Button>
      <Button
        size="sm"
        className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
        disabled={link.isPending}
        onClick={() => link.mutate(mandate.id)}
      >
        {link.isPending ? (
          <Loader2 className="mr-2 h-3 w-3 animate-spin" />
        ) : (
          <ExternalLink className="mr-2 h-3 w-3" />
        )}
        {compact ? 'Link' : 'Owner link'}
      </Button>
    </div>
  )
}

function NewMandateDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const create = useCreateMandate()
  const [propertyId, setPropertyId] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [signedAt, setSignedAt] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [rate, setRate] = useState('3.0')
  const [exclusive, setExclusive] = useState(true)

  function submit() {
    create.mutate(
      {
        property_id: Number(propertyId),
        owner_contact_id: ownerId ? Number(ownerId) : null,
        signed_at: signedAt || null,
        expires_at: expiresAt || null,
        commission_rate: rate ? Number(rate) : null,
        exclusive,
        status: 'active',
      },
      {
        onSuccess: () => {
          onOpenChange(false)
          setPropertyId('')
          setOwnerId('')
          setSignedAt('')
          setExpiresAt('')
          setRate('3.0')
          setExclusive(true)
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New mandate</DialogTitle>
          <DialogDescription>
            Link a property to its owner agreement. Leave the owner blank to use
            the property's existing owner contact.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="m-prop">Property ID</Label>
              <Input
                id="m-prop"
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                placeholder="e.g. 12"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-owner">Owner contact ID</Label>
              <Input
                id="m-owner"
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                placeholder="optional"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="m-signed">Signed at</Label>
              <Input
                id="m-signed"
                type="date"
                value={signedAt}
                onChange={(e) => setSignedAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-expires">Expires at</Label>
              <Input
                id="m-expires"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="m-rate">Commission rate %</Label>
              <Input
                id="m-rate"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="3.0"
              />
            </div>
            <div className="flex items-center gap-2 pb-2">
              <Switch
                id="m-exclusive"
                checked={exclusive}
                onCheckedChange={setExclusive}
              />
              <Label htmlFor="m-exclusive">Exclusive</Label>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            disabled={!propertyId || create.isPending}
            onClick={submit}
          >
            {create.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            <FileSignature className="mr-2 h-4 w-4" /> Create mandate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function KpiCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: number | string
  hint: string
  tone?: 'amber'
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <div
          className={`mt-2 text-2xl font-semibold tabular-nums ${
            tone === 'amber' ? 'text-amber-600' : ''
          }`}
        >
          {value}
        </div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}

/**
 * Tenancies — property-management vertical (G5).
 *
 * List view with status filters + create dialog (property + tenant pickers,
 * rent, dates) + per-row "tenant portal link" action (mints + copies, real).
 */
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus,
  Copy,
  Check,
  Home,
  Users,
  AlertTriangle,
  Filter,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { formatDate, formatCurrency } from '@/lib/utils'

// ---------- Types ------------------------------------------------------------

interface Tenancy {
  id: number
  property_id: number
  property_title: string
  property_reference: string
  tenant_contact_id: number | null
  tenant_contact_name: string | null
  start_date: string
  end_date: string | null
  rent: string
  deposit: string | null
  status: 'active' | 'notice' | 'ended' | 'vacant'
  is_vacant: boolean
  notes: string
  created_at: string
  updated_at: string
}

interface PropertyOption {
  id: number
  title: string
  reference: string
}

interface ContactOption {
  id: number
  display_name: string
  email: string
}

// ---------- Labels -----------------------------------------------------------

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  notice: 'Notice given',
  ended: 'Ended',
  vacant: 'Vacant',
}

const STATUS_TONE: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  notice: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  ended: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
  vacant: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400',
}

// ---------- Create dialog ----------------------------------------------------

function CreateTenancyDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [propertyId, setPropertyId] = useState('')
  const [tenantContactId, setTenantContactId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [rent, setRent] = useState('')
  const [deposit, setDeposit] = useState('')
  const [status, setStatus] = useState('active')
  const [notes, setNotes] = useState('')

  // Fetch property options
  const propsQuery = useQuery({
    queryKey: ['properties', 'options'],
    queryFn: async () => {
      const res = await api.get<{ items: PropertyOption[] }>('/properties/', {
        params: { limit: '200' },
      })
      return res.data.items ?? []
    },
    enabled: open,
  })

  // Fetch contact options (tenant kind preferred)
  const contactsQuery = useQuery({
    queryKey: ['contacts', 'options'],
    queryFn: async () => {
      const res = await api.get<{ items: ContactOption[] }>('/contacts/', {
        params: { limit: '200' },
      })
      return res.data.items ?? []
    },
    enabled: open,
  })

  const create = useMutation({
    mutationFn: async () => {
      if (!propertyId || !startDate || !rent) {
        throw new Error('Property, start date, and monthly rent are required.')
      }
      const payload: Record<string, unknown> = {
        property_id: Number(propertyId),
        start_date: startDate,
        rent: parseFloat(rent),
        status,
        notes,
      }
      if (tenantContactId) payload.tenant_contact_id = Number(tenantContactId)
      if (endDate) payload.end_date = endDate
      if (deposit) payload.deposit = parseFloat(deposit)
      const res = await api.post<Tenancy>('/tenancies/', payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tenancies'] })
      toast.success('Tenancy created')
      onClose()
      // Reset form
      setPropertyId('')
      setTenantContactId('')
      setStartDate('')
      setEndDate('')
      setRent('')
      setDeposit('')
      setStatus('active')
      setNotes('')
    },
    onError: (err: unknown) => {
      const msg =
        err instanceof Error
          ? err.message
          : (err as { response?: { data?: { detail?: string } } })?.response?.data
              ?.detail ?? 'Could not save. Please retry.'
      toast.error(msg)
    },
  })

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New tenancy</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Property */}
          <div className="space-y-1.5">
            <Label>Property</Label>
            <Select value={propertyId} onValueChange={setPropertyId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a property…" />
              </SelectTrigger>
              <SelectContent>
                {(propsQuery.data ?? []).map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    <span className="font-mono text-xs text-muted-foreground mr-2">
                      {p.reference}
                    </span>
                    {p.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Tenant contact */}
          <div className="space-y-1.5">
            <Label>Tenant contact <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Select value={tenantContactId} onValueChange={setTenantContactId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a contact…" />
              </SelectTrigger>
              <SelectContent>
                {(contactsQuery.data ?? []).map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.display_name}
                    {c.email ? (
                      <span className="ml-2 text-xs text-muted-foreground">{c.email}</span>
                    ) : null}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Start date</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>End date <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          {/* Financials */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Monthly rent (CHF)</Label>
              <Input
                type="number"
                min="0"
                step="50"
                placeholder="2 400"
                value={rent}
                onChange={(e) => setRent(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Deposit (CHF) <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input
                type="number"
                min="0"
                step="100"
                placeholder="4 800"
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
              />
            </div>
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="notice">Notice given</SelectItem>
                <SelectItem value="ended">Ended</SelectItem>
                <SelectItem value="vacant">Vacant</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Input
              placeholder="Internal notes…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            onClick={() => create.mutate()}
            disabled={create.isPending}
          >
            {create.isPending ? 'Saving…' : 'Create tenancy'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Portal link button -----------------------------------------------

function PortalLinkButton({ tenancyId }: { tenancyId: number }) {
  const [copied, setCopied] = useState(false)

  const mint = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ token: string; portal_url: string; expires_at: string }>(
        `/tenancies/${tenancyId}/mint-portal-link`,
        null,
        { params: { kind: 'tenant' } },
      )
      return res.data
    },
    onSuccess: (data) => {
      const url = `${window.location.origin}${data.portal_url}`
      navigator.clipboard.writeText(url).catch(() => {
        // Fallback if clipboard API unavailable
        toast.info(`Portal link: ${url}`)
      })
      setCopied(true)
      toast.success('Tenant portal link copied to clipboard')
      setTimeout(() => setCopied(false), 3000)
    },
    onError: () => {
      toast.error('Could not generate portal link. Please retry.')
    },
  })

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => mint.mutate()}
      disabled={mint.isPending}
      className="h-7 px-2 text-xs"
    >
      {copied ? (
        <Check className="h-3 w-3 text-emerald-600" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
      <span className="ml-1">Portal link</span>
    </Button>
  )
}

// ---------- Main component ---------------------------------------------------

export function Tenancies() {
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [showCreate, setShowCreate] = useState(false)

  const query = useQuery({
    queryKey: ['tenancies', statusFilter],
    queryFn: async () => {
      const params: Record<string, string> = { limit: '200' }
      if (statusFilter !== 'all') params.status = statusFilter
      const res = await api.get<{ items: Tenancy[]; count: number }>('/tenancies/', { params })
      return res.data
    },
  })

  const tenancies = query.data?.items ?? []
  const total = query.data?.count ?? 0

  const counts = {
    active: tenancies.filter((t) => t.status === 'active').length,
    notice: tenancies.filter((t) => t.status === 'notice').length,
    ended: tenancies.filter((t) => t.status === 'ended').length,
    vacant: tenancies.filter((t) => t.status === 'vacant').length,
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tenancies"
        description="Lease management, vacancy tracking, and tenant self-service portals."
        actions={
          <Button
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="mr-2 h-4 w-4" /> New tenancy
          </Button>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiCard label="Active" value={counts.active} icon={Home} />
        <KpiCard label="Notice given" value={counts.notice} icon={AlertTriangle} tone="amber" />
        <KpiCard label="Vacant" value={counts.vacant} icon={Users} tone="rose" />
        <KpiCard label="Total" value={total} icon={Filter} />
      </div>

      {/* Filter tabs */}
      <Card>
        <CardContent className="flex items-center gap-2 p-4">
          <Tabs value={statusFilter} onValueChange={setStatusFilter}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="notice">Notice</TabsTrigger>
              <TabsTrigger value="vacant">Vacant</TabsTrigger>
              <TabsTrigger value="ended">Ended</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        {query.isLoading ? (
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading tenancies…
          </CardContent>
        ) : tenancies.length === 0 ? (
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No tenancies found.{' '}
            <button
              className="text-[var(--clay)] underline-offset-4 hover:underline"
              onClick={() => setShowCreate(true)}
            >
              Create one
            </button>
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Property</TableHead>
                <TableHead>Tenant</TableHead>
                <TableHead>Lease period</TableHead>
                <TableHead className="text-right">Rent / mo</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenancies.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <div className="font-medium">{t.property_title}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {t.property_reference}
                    </div>
                  </TableCell>
                  <TableCell>
                    {t.tenant_contact_name ? (
                      <span>{t.tenant_contact_name}</span>
                    ) : (
                      <span className="text-muted-foreground italic text-sm">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    <span>{formatDate(t.start_date)}</span>
                    {t.end_date && (
                      <>
                        <span className="mx-1 text-muted-foreground">→</span>
                        <span>{formatDate(t.end_date)}</span>
                      </>
                    )}
                    {!t.end_date && (
                      <span className="ml-1 text-xs text-muted-foreground">open-ended</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCurrency(parseFloat(t.rent))}
                  </TableCell>
                  <TableCell>
                    <Badge className={`${STATUS_TONE[t.status] ?? ''} border-0 capitalize`}>
                      {STATUS_LABEL[t.status] ?? t.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <PortalLinkButton tenancyId={t.id} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <CreateTenancyDialog open={showCreate} onClose={() => setShowCreate(false)} />
    </div>
  )
}

// ---------- Sub-components ---------------------------------------------------

function KpiCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value: number
  icon: React.ElementType
  tone?: 'amber' | 'rose'
}) {
  const toneClass =
    tone === 'amber'
      ? 'text-amber-600'
      : tone === 'rose'
        ? 'text-rose-600'
        : ''
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          <Icon className={`h-4 w-4 text-muted-foreground/60`} strokeWidth={1.5} />
        </div>
        <div className={`mt-2 text-2xl font-semibold tabular-nums ${toneClass}`}>{value}</div>
      </CardContent>
    </Card>
  )
}

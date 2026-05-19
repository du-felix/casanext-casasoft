import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Mail, Link2, AlertTriangle, FileText } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { api } from '@/lib/api'
import { formatDate, initials } from '@/lib/utils'
import { useCreateMandate, useGenerateOwnerReport, useMintOwnerLink } from '@/lib/mutations'

interface Mandate {
  id: number
  kind: string
  status: string
  exclusive: boolean
  property_id: number
  property_reference: string
  property_title: string
  owner_contact_id: number | null
  owner_name: string
  commission_rate: number | null
  signed_at: string | null
  expires_at: string | null
  notes: string
  inquiries: number
  viewings: number
}

const STATUS_TONE: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  expired: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  completed: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-400',
  cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400',
}

function daysLeft(expires: string | null): number | null {
  if (!expires) return null
  return Math.ceil((new Date(expires).getTime() - Date.now()) / 86_400_000)
}

export function Mandates() {
  const [createOpen, setCreateOpen] = useState(false)
  const [propertyId, setPropertyId] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [commission, setCommission] = useState('')
  const [expires, setExpires] = useState('')

  const mandates = useQuery({
    queryKey: ['mandates'],
    queryFn: async () => (await api.get<Mandate[]>('/mandates/')).data,
  })

  const properties = useQuery({
    queryKey: ['properties', 'picker'],
    enabled: createOpen,
    queryFn: async () =>
      (
        await api.get<{ items: { id: number; title: string; reference: string }[] }>('/properties/', {
          params: { limit: '200' },
        })
      ).data.items,
  })
  const contacts = useQuery({
    queryKey: ['contacts', 'picker'],
    enabled: createOpen,
    queryFn: async () =>
      (
        await api.get<{ items: { id: number; display_name: string }[] }>('/contacts/', {
          params: { limit: '200' },
        })
      ).data.items,
  })

  const createMandate = useCreateMandate()
  const genReport = useGenerateOwnerReport()
  const mintLink = useMintOwnerLink()

  const rows = mandates.data ?? []
  const kpis = useMemo(() => {
    const active = rows.filter((m) => m.status === 'active').length
    const expiringSoon = rows.filter((m) => {
      const d = daysLeft(m.expires_at)
      return d !== null && d < 30 && d >= 0
    }).length
    return {
      active,
      expiringSoon,
      inquiries: rows.reduce((s, m) => s + m.inquiries, 0),
      viewings: rows.reduce((s, m) => s + m.viewings, 0),
    }
  }, [rows])

  const expiring = rows.filter((m) => {
    const d = daysLeft(m.expires_at)
    return d !== null && d < 30
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mandates"
        description="Owner agreements, expiry tracking, and real activity reports (PDF + owner magic-link)."
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]">
                <Plus className="mr-2 h-4 w-4" /> New mandate
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New mandate</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Property</Label>
                  <Select value={propertyId} onValueChange={setPropertyId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a property…" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties.data?.map((p) => (
                        <SelectItem key={p.id} value={String(p.id)}>
                          {p.reference} — {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Owner contact</Label>
                  <Select value={ownerId} onValueChange={setOwnerId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select the owner…" />
                    </SelectTrigger>
                    <SelectContent>
                      {contacts.data?.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.display_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Commission %</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={commission}
                      onChange={(e) => setCommission(e.target.value)}
                      placeholder="3.0"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Expires</Label>
                    <Input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button
                  className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                  disabled={!propertyId || createMandate.isPending}
                  onClick={() =>
                    createMandate.mutate(
                      {
                        property_id: Number(propertyId),
                        owner_contact_id: ownerId ? Number(ownerId) : null,
                        commission_rate: commission ? Number(commission) : null,
                        expires_at: expires || null,
                      },
                      {
                        onSuccess: () => {
                          setCreateOpen(false)
                          setPropertyId('')
                          setOwnerId('')
                          setCommission('')
                          setExpires('')
                        },
                      },
                    )
                  }
                >
                  {createMandate.isPending ? 'Creating…' : 'Create mandate'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Active mandates" value={kpis.active} hint="currently marketed" />
        <KpiCard label="Expiring < 30 days" value={kpis.expiringSoon} hint="renew or release" tone="amber" />
        <KpiCard label="Total inquiries" value={kpis.inquiries} hint="across mandated listings" />
        <KpiCard label="Total viewings" value={kpis.viewings} hint="across mandated listings" />
      </div>

      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active">All mandates</TabsTrigger>
          <TabsTrigger value="expiring">Expiring soon</TabsTrigger>
          <TabsTrigger value="reports">Owner reports</TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Owner</TableHead>
                  <TableHead>Property</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead className="text-right">Inquiries</TableHead>
                  <TableHead className="text-right">Viewings</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((m) => {
                  const d = daysLeft(m.expires_at)
                  return (
                    <TableRow key={m.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Avatar className="h-7 w-7">
                            <AvatarFallback className="text-[9px]">
                              {initials(m.owner_name || '—')}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{m.owner_name || 'Unassigned owner'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[280px]">
                        <div className="line-clamp-1 text-sm">{m.property_title}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">
                          {m.property_reference} · {m.exclusive ? 'Exclusive' : 'Open'} {m.kind}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {m.commission_rate != null ? `${m.commission_rate}% + VAT` : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{m.inquiries}</TableCell>
                      <TableCell className="text-right tabular-nums">{m.viewings}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="text-sm">{m.expires_at ? formatDate(m.expires_at) : '—'}</div>
                          {d !== null && d < 30 && (
                            <Badge variant="outline" className="text-[10px]">
                              <AlertTriangle className="mr-1 h-2.5 w-2.5" /> {d}d
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={`${STATUS_TONE[m.status] ?? ''} border-0 capitalize`}>
                          {m.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                      No mandates yet. Create one to start tracking owner agreements.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="expiring" className="space-y-3">
          {expiring.map((m) => {
            const d = daysLeft(m.expires_at)
            return (
              <Card key={m.id} className="border-amber-200 dark:border-amber-900">
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        <span className="font-medium">{m.owner_name || 'Unassigned owner'}</span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {m.property_reference}
                        </Badge>
                      </div>
                      <div className="mt-1 text-sm text-muted-foreground">{m.property_title}</div>
                      <div className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                        {d !== null && d < 0
                          ? `Expired ${formatDate(m.expires_at!)}`
                          : `Expires in ${d} days · ${formatDate(m.expires_at!)}`}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={mintLink.isPending}
                        onClick={() => mintLink.mutate(m.id)}
                      >
                        <Link2 className="mr-2 h-3 w-3" /> Owner link
                      </Button>
                      <Button
                        size="sm"
                        className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                        disabled={genReport.isPending}
                        onClick={() => genReport.mutate(m.id)}
                      >
                        <FileText className="mr-2 h-3 w-3" /> Generate report
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
          {expiring.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No mandates expiring within 30 days.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="reports">
          <div className="space-y-3">
            {rows.map((m) => (
              <Card key={m.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">
                        {m.owner_name || 'Owner'} — activity report
                      </CardTitle>
                      <CardDescription>
                        {m.property_title} · {m.property_reference}
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={mintLink.isPending}
                        onClick={() => mintLink.mutate(m.id)}
                      >
                        <Link2 className="mr-2 h-3 w-3" /> Owner magic-link
                      </Button>
                      <Button
                        size="sm"
                        className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                        disabled={genReport.isPending}
                        onClick={() => genReport.mutate(m.id)}
                      >
                        <Mail className="mr-2 h-3 w-3" /> Generate PDF
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <Metric label="Inquiries" value={m.inquiries} />
                    <Metric label="Viewings" value={m.viewings} />
                    <Metric
                      label="Commission"
                      value={m.commission_rate != null ? `${m.commission_rate}%` : '—'}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
            {rows.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  Reports appear here once you have mandates.
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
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
          className={`mt-2 text-2xl font-semibold tabular-nums ${tone === 'amber' ? 'text-amber-600' : ''}`}
        >
          {value}
        </div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
    </div>
  )
}

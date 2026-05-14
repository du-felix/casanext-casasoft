import { toast } from 'sonner'
import {
  Plus,
  FileSignature,
  Mail,
  ExternalLink,
  Calendar,
  AlertTriangle,
  TrendingUp,
  Eye,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Progress } from '@/components/ui/progress'
import { formatDate, initials } from '@/lib/utils'

const MANDATES = [
  {
    id: 'M-2026-001',
    owner: 'Familie Brunner',
    property: 'Stilvolle Eigentumswohnung in Zürich · AI-2026014',
    started: '2026-01-15',
    expires: '2026-07-15',
    daysLeft: 62,
    type: 'Exclusive sale',
    commission: '3.0 % + VAT',
    status: 'active',
    viewings: 14,
    inquiries: 47,
    daysOnMarket: 119,
  },
  {
    id: 'M-2026-002',
    owner: 'Markus Keller',
    property: 'Renoviertes Doppelhaus · AI-2026027',
    started: '2026-03-02',
    expires: '2026-06-02',
    daysLeft: 19,
    type: 'Exclusive sale',
    commission: '3.5 % + VAT',
    status: 'expiring',
    viewings: 8,
    inquiries: 21,
    daysOnMarket: 73,
  },
  {
    id: 'M-2026-003',
    owner: 'Alessandro Conti',
    property: 'Exklusive Villa mit Seesicht · AI-2026008',
    started: '2025-11-20',
    expires: '2026-05-20',
    daysLeft: 6,
    type: 'Exclusive sale',
    commission: 'Flat CHF 180,000',
    status: 'urgent',
    viewings: 23,
    inquiries: 89,
    daysOnMarket: 175,
  },
  {
    id: 'M-2026-004',
    owner: 'Léa Dubois',
    property: 'Loft mit Galerie · AI-2026031',
    started: '2026-04-08',
    expires: '2026-10-08',
    daysLeft: 147,
    type: 'Rental',
    commission: '1 month gross',
    status: 'active',
    viewings: 3,
    inquiries: 12,
    daysOnMarket: 36,
  },
]

const STATUS_TONE: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  expiring: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  urgent: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400',
  expired: 'bg-zinc-100 text-zinc-700',
}

export function Mandates() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Mandates"
        description="Owner agreements, expiry tracking, and auto-generated activity reports."
        actions={
          <Button>
            <Plus className="mr-2 h-4 w-4" /> New mandate
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Active mandates" value={MANDATES.filter(m => m.status === 'active' || m.status === 'expiring' || m.status === 'urgent').length} hint="" />
        <KpiCard label="Expiring < 30 days" value={MANDATES.filter(m => m.daysLeft < 30).length} hint="renew or release" tone="amber" />
        <KpiCard label="Avg. days on market" value={Math.round(MANDATES.reduce((s, m) => s + m.daysOnMarket, 0) / MANDATES.length)} hint="across portfolio" />
        <KpiCard label="Expected commission" value="CHF 712k" hint="if all close at list" />
      </div>

      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="expiring">Expiring soon</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="reports">Owner reports</TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mandate</TableHead>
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
                {MANDATES.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs">{m.id}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-[9px]">{initials(m.owner)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{m.owner}</span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[280px]">
                      <div className="line-clamp-1 text-sm">{m.property.split(' · ')[0]}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {m.property.split(' · ')[1]} · {m.type}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{m.commission}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.inquiries}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.viewings}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="text-sm">{formatDate(m.expires)}</div>
                        {m.daysLeft < 30 && (
                          <Badge variant="outline" className="text-[10px]">
                            <AlertTriangle className="mr-1 h-2.5 w-2.5" /> {m.daysLeft}d
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={`${STATUS_TONE[m.status]} border-0 capitalize`}>
                        {m.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="expiring" className="space-y-3">
          {MANDATES.filter(m => m.daysLeft < 30).map((m) => (
            <Card key={m.id} className="border-amber-200 dark:border-amber-900">
              <CardContent className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      <span className="font-medium">{m.owner}</span>
                      <Badge variant="outline" className="font-mono text-[10px]">{m.id}</Badge>
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">{m.property}</div>
                    <div className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                      Expires in <strong>{m.daysLeft} days</strong> · {formatDate(m.expires)}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => toast.success('Renewal proposal sent')}>
                      <Mail className="mr-2 h-3 w-3" /> Send renewal
                    </Button>
                    <Button size="sm" onClick={() => toast.success('Mandate extended by 6 months')}>
                      <FileSignature className="mr-2 h-3 w-3" /> Renew now
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="all">
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              Full archive of mandates, including completed and released.
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <div className="space-y-3">
            {MANDATES.slice(0, 3).map((m) => (
              <Card key={m.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">{m.owner} — quarterly report</CardTitle>
                      <CardDescription>
                        {m.property.split(' · ')[0]} · Mandate {m.id}
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm">
                        <Eye className="mr-2 h-3 w-3" /> Preview
                      </Button>
                      <Button size="sm" onClick={() => toast.success(`Report dispatched to ${m.owner}`)}>
                        <Mail className="mr-2 h-3 w-3" /> Email owner
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Inquiries</div>
                      <div className="text-xl font-semibold tabular-nums">{m.inquiries}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Viewings</div>
                      <div className="text-xl font-semibold tabular-nums">{m.viewings}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Days on market</div>
                      <div className="text-xl font-semibold tabular-nums">{m.daysOnMarket}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Portal CTR</div>
                      <div className="text-xl font-semibold tabular-nums">3.4 %</div>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono uppercase tracking-wider text-muted-foreground">Engagement vs. portfolio avg</span>
                      <span className="tabular-nums text-emerald-600">+18 %</span>
                    </div>
                    <Progress value={72} className="mt-1 h-1.5" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <Card>
        <CardHeader>
          <CardTitle>Owner portal</CardTitle>
          <CardDescription>Owners can sign in with a magic-link to track their listing live.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between rounded-md border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                <ExternalLink className="h-4 w-4" />
              </div>
              <div>
                <div className="font-medium">alpine-immo.ch/owner/&lt;token&gt;</div>
                <div className="text-xs text-muted-foreground">Magic-link valid 7 days · expires on use</div>
              </div>
            </div>
            <Button variant="outline" onClick={() => toast.success('Magic-link generated and copied')}>
              <Calendar className="mr-2 h-4 w-4" /> Send owner link
            </Button>
          </div>
          <div className="rounded-md border bg-muted/30 p-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--clay)]" />
              <div className="text-sm font-medium">Auto-report schedule</div>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Every Monday at 09:00 — Casanext compiles activity reports and emails owners. Toggle per mandate.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function KpiCard({ label, value, hint, tone }: { label: string; value: number | string; hint: string; tone?: 'amber' }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{label}</div>
        <div className={`mt-2 text-2xl font-semibold tabular-nums ${tone === 'amber' ? 'text-amber-600' : ''}`}>
          {value}
        </div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}

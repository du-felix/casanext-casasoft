import { useMemo, useState } from 'react'
import {
  Radar,
  TrendingUp,
  ArrowUpDown,
  Sparkles,
  UserPlus,
  ShieldAlert,
  CircleCheck,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatDate } from '@/lib/utils'
import {
  useProspects,
  useScan,
  useDraftOutreach,
  useConvertProspect,
  type Prospect,
  type SignalSource,
} from '@/lib/acquisition'

function scoreTone(score: number): string {
  if (score >= 70) return 'bg-[var(--chart-2)]/15 text-[var(--chart-2)]'
  if (score >= 40) return 'bg-[var(--chart-3)]/15 text-[var(--chart-3)]'
  return 'bg-muted text-muted-foreground'
}

const STATUS_LABEL: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  dismissed: 'Dismissed',
}

function sourceTone(status: string): string {
  if (status === 'live') return 'bg-[var(--chart-2)]/15 text-[var(--chart-2)] border-0'
  if (status === 'gated') return 'bg-[var(--chart-4)]/15 text-[var(--chart-4)] border-0'
  return 'bg-muted text-muted-foreground border-0' // stub
}

function signalSummary(signals: Record<string, any>): string {
  if (!signals) return '—'
  const parts: string[] = []
  if (typeof signals.ownership_years === 'number' && signals.ownership_years > 0)
    parts.push(`${signals.ownership_years}y tenure`)
  if (signals.renovation_recent) parts.push('recent reno')
  if (signals.building_permit_filed) parts.push('permit filed')
  if (signals.life_event_public) parts.push('life event')
  if (signals._origin === 'agency_sold_history') parts.push('own sold history')
  return parts.length ? parts.join(' · ') : '—'
}

export function Acquisition() {
  const [zip, setZip] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortDesc, setSortDesc] = useState(true)
  const [scanSources, setScanSources] = useState<SignalSource[] | null>(null)
  const [scanNote, setScanNote] = useState<string | null>(null)

  const [draftOpen, setDraftOpen] = useState(false)
  const [draftText, setDraftText] = useState('')
  const [draftFor, setDraftFor] = useState<Prospect | null>(null)
  const [draftConfigured, setDraftConfigured] = useState(true)

  const query = useProspects(statusFilter === 'all' ? undefined : statusFilter)
  const scan = useScan()
  const draft = useDraftOutreach()
  const convert = useConvertProspect()

  const prospects = useMemo(() => {
    const list = [...(query.data ?? [])]
    list.sort((a, b) => (sortDesc ? b.score - a.score : a.score - b.score))
    return list
  }, [query.data, sortDesc])

  function runScan(e: React.FormEvent) {
    e.preventDefault()
    if (!zip.trim()) return
    scan.mutate(
      { zip: zip.trim() },
      {
        onSuccess: (data) => {
          setScanSources(data.signal_sources)
          setScanNote(data.note)
        },
      },
    )
  }

  function openDraft(p: Prospect) {
    setDraftFor(p)
    setDraftText(p.signals_json?.outreach?.draft ?? '')
    setDraftConfigured(true)
    setDraftOpen(true)
    draft.mutate(p.id, {
      onSuccess: (data) => {
        setDraftConfigured(data.configured)
        setDraftText(data.draft)
      },
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Acquisition"
        description="Predict likely sellers and AI-draft outreach — using only legal, tenant-owned data."
      />

      <Card>
        <CardContent className="p-4">
          <form onSubmit={runScan} className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                ZIP / area code
              </label>
              <Input
                placeholder="e.g. 8001"
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                className="w-40 font-mono"
              />
            </div>
            <Button
              type="submit"
              disabled={!zip.trim() || scan.isPending}
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            >
              <Radar className="mr-2 h-4 w-4" />
              {scan.isPending ? 'Scanning…' : 'Scan area'}
            </Button>
          </form>

          {(scanNote || scanSources) && (
            <div className="mt-4 space-y-3 rounded-md border border-[var(--clay)]/30 bg-[var(--clay-soft)] p-3">
              <div className="flex items-start gap-2 text-sm">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--clay)]" />
                <p className="text-muted-foreground">{scanNote}</p>
              </div>
              {scanSources && (
                <div className="flex flex-wrap gap-2">
                  {scanSources.map((s) => (
                    <Badge key={s.source} className={sourceTone(s.status)}>
                      <span className="font-medium capitalize">
                        {s.source.replace(/_/g, ' ')}
                      </span>
                      <span className="ml-1 uppercase">· {s.status}</span>
                    </Badge>
                  ))}
                </div>
              )}
              {scanSources && (
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {scanSources.map((s) => (
                    <li key={s.source}>
                      <span className="font-medium capitalize">
                        {s.source.replace(/_/g, ' ')}:
                      </span>{' '}
                      {s.detail}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-4">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="contacted">Contacted</SelectItem>
              <SelectItem value="qualified">Qualified</SelectItem>
              <SelectItem value="dismissed">Dismissed</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSortDesc((v) => !v)}
          >
            <ArrowUpDown className="mr-2 h-4 w-4" />
            Score {sortDesc ? 'high → low' : 'low → high'}
          </Button>
          <div className="ml-auto text-sm text-muted-foreground">
            {query.data?.length ?? 0} prospect(s)
          </div>
        </CardContent>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-24">Score</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Signals</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Found</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-9 w-full" />
                  </TableCell>
                </TableRow>
              ))}

            {!query.isLoading && prospects.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-12 text-center">
                  <div className="mx-auto max-w-md space-y-2">
                    <TrendingUp className="mx-auto h-8 w-8 text-muted-foreground" />
                    <p className="text-sm font-medium">No prospects yet</p>
                    <p className="text-xs text-muted-foreground">
                      Scan a ZIP/area above. Prospects are seeded only from
                      legal, tenant-owned data (your agency's own sold-listing
                      history) — no scraped or restricted sources.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}

            {!query.isLoading &&
              prospects.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Badge className={`${scoreTone(p.score)} border-0`}>
                      {p.score}/100
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{p.address || '—'}</div>
                    <div className="text-xs text-muted-foreground">
                      {p.zip} {p.city}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {p.owner_name || (
                      <span className="text-muted-foreground">Unknown</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {signalSummary(p.signals_json)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {STATUS_LABEL[p.status] ?? p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(p.created_at)}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openDraft(p)}
                      >
                        <Sparkles className="mr-2 h-3 w-3" /> Draft outreach
                      </Button>
                      {p.lead_id ? (
                        <Badge className="bg-[var(--chart-2)]/15 text-[var(--chart-2)] border-0">
                          <CircleCheck className="mr-1 h-3 w-3" /> Lead #{p.lead_id}
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                          disabled={convert.isPending}
                          onClick={() => convert.mutate(p.id)}
                        >
                          <UserPlus className="mr-2 h-3 w-3" /> Convert to lead
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={draftOpen} onOpenChange={setDraftOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>AI outreach draft</DialogTitle>
            <DialogDescription>
              {draftFor
                ? `${draftFor.address}, ${draftFor.zip} ${draftFor.city}`
                : ''}
            </DialogDescription>
          </DialogHeader>

          {draft.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/6" />
            </div>
          ) : !draftConfigured ? (
            <div className="flex items-start gap-2 rounded-md border border-[var(--chart-4)]/40 bg-[var(--chart-4)]/10 p-3 text-sm">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--chart-4)]" />
              <p className="text-muted-foreground">
                No AI provider is configured for this agency, so no outreach
                draft could be generated. This is shown honestly — nothing was
                fabricated. Add an API key in Settings to enable AI drafting.
              </p>
            </div>
          ) : (
            <Textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={12}
              className="font-sans text-sm"
              placeholder="No draft generated."
            />
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDraftOpen(false)}>
              Close
            </Button>
            {draftConfigured && !draft.isPending && (
              <Button
                className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                disabled={!draftText.trim()}
                onClick={() => {
                  navigator.clipboard?.writeText(draftText)
                  setDraftOpen(false)
                }}
              >
                Copy draft
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

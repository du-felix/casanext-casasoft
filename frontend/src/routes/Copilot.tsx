import { useEffect, useState } from 'react'
import { Bot, Check, X, Sparkles, Inbox } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { cn, formatDateTime } from '@/lib/utils'
import {
  useAgentQueue,
  useRunAgent,
  useApproveAction,
  useRejectAction,
  type AgentAction,
} from '@/lib/agent'

function humanizeKind(kind: string) {
  return kind
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

function confidenceTone(confidence: number) {
  if (confidence >= 0.8) return 'border-transparent bg-[var(--clay-soft)] text-[var(--clay)]'
  if (confidence >= 0.5) return 'border-transparent bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
  return 'border-transparent bg-muted text-muted-foreground'
}

function ConfidenceBadge({ confidence }: { confidence: number }) {
  return (
    <Badge variant="outline" className={cn('tabular-nums', confidenceTone(confidence))}>
      {Math.round(confidence * 100)}% confidence
    </Badge>
  )
}

function PayloadSummary({ payload }: { payload: Record<string, any> }) {
  const entries = Object.entries(payload).filter(
    ([, v]) => v !== null && v !== undefined && v !== '',
  )
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">No additional details.</p>
  }
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      {entries.map(([k, v]) => (
        <div key={k} className="flex min-w-0 gap-2">
          <dt className="shrink-0 text-muted-foreground">{humanizeKind(k)}:</dt>
          <dd className="min-w-0 truncate font-medium">
            {typeof v === 'object' ? JSON.stringify(v) : String(v)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function ActionCard({ action }: { action: AgentAction }) {
  const approve = useApproveAction()
  const reject = useRejectAction()
  const busy = approve.isPending || reject.isPending

  const isDraft = action.kind === 'draft_reply'
  const [draft, setDraft] = useState<string>(
    isDraft ? (action.payload?.draft ?? '') : '',
  )

  useEffect(() => {
    if (isDraft) setDraft(action.payload?.draft ?? '')
  }, [action.payload, isDraft])

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base">{humanizeKind(action.kind)}</CardTitle>
            <ConfidenceBadge confidence={action.confidence} />
          </div>
          <span className="text-xs text-muted-foreground">
            {formatDateTime(action.created_at)}
          </span>
        </div>
        <CardDescription className="pt-1">{action.rationale}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isDraft ? (
          <div className="space-y-2">
            {(action.payload?.subject || action.payload?.to_address) && (
              <div className="space-y-0.5 text-xs text-muted-foreground">
                {action.payload?.to_address && <div>To: {action.payload.to_address}</div>}
                {action.payload?.subject && <div>Subject: {action.payload.subject}</div>}
              </div>
            )}
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={6}
              className="resize-y font-mono text-sm"
              aria-label="Draft reply"
            />
            <p className="text-xs text-muted-foreground">
              Editing here is for review only — approving saves the proposed draft.
            </p>
          </div>
        ) : (
          <div className="rounded-md border bg-muted/40 p-3">
            <PayloadSummary payload={action.payload} />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            disabled={busy}
            onClick={() => approve.mutate(action.id)}
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
          >
            <Check className="mr-2 h-4 w-4" />
            {isDraft ? 'Approve (saves as draft)' : 'Approve'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => reject.mutate(action.id)}
          >
            <X className="mr-2 h-4 w-4" /> Reject
          </Button>
          <span className="text-xs text-muted-foreground">Nothing is ever sent.</span>
        </div>
      </CardContent>
    </Card>
  )
}

function QueueSkeleton() {
  return (
    <div className="space-y-4">
      {[0, 1, 2].map((i) => (
        <Card key={i}>
          <CardHeader className="pb-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-4 w-72" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <div className="flex gap-2">
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-8 w-20" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function Copilot() {
  const queue = useAgentQueue()
  const run = useRunAgent()

  const lastRun = run.data
  const lastRunCounts = lastRun
    ? Object.entries(lastRun.created ?? {}).filter(([, n]) => n > 0)
    : []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Copilot"
        description="The agent proposes — you approve. Nothing is sent automatically; approving a reply saves it as a draft."
        actions={
          <Button
            disabled={run.isPending}
            onClick={() => run.mutate()}
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
          >
            <Sparkles className="mr-2 h-4 w-4" />
            {run.isPending ? 'Scanning…' : 'Run copilot'}
          </Button>
        }
      />

      {lastRun && (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3 p-4">
            <Bot className="h-4 w-4 text-[var(--clay)]" />
            <span className="text-sm font-medium">Last run</span>
            {lastRunCounts.length > 0 ? (
              lastRunCounts.map(([kind, n]) => (
                <Badge key={kind} variant="outline">
                  {n} {humanizeKind(kind)}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">No new proposals</span>
            )}
            <span className="ml-auto text-xs text-muted-foreground">
              {lastRun.total_proposed} awaiting review
            </span>
          </CardContent>
        </Card>
      )}

      {queue.isLoading ? (
        <QueueSkeleton />
      ) : queue.isError ? (
        <Card>
          <CardContent className="p-10 text-center">
            <p className="text-sm text-muted-foreground">
              Could not load the copilot queue. Try again.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => queue.refetch()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (queue.data?.length ?? 0) === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--clay-soft)]">
              <Inbox className="h-6 w-6 text-[var(--clay)]" />
            </div>
            <div>
              <p className="font-medium">Inbox zero</p>
              <p className="mt-1 text-sm text-muted-foreground">
                No proposed actions. Run the copilot to scan for follow-ups,
                draft replies and nudges.
              </p>
            </div>
            <Button
              disabled={run.isPending}
              onClick={() => run.mutate()}
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            >
              <Sparkles className="mr-2 h-4 w-4" /> Run copilot
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {queue.data!.map((action) => (
            <ActionCard key={action.id} action={action} />
          ))}
        </div>
      )}
    </div>
  )
}

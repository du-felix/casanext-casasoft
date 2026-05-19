import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Inbox as InboxIcon,
  Star,
  Send as SendIcon,
  Archive,
  Trash2,
  Sparkles,
  Mail,
  MessageSquare,
  Globe,
  Search,
  Reply as ReplyIcon,
  CheckCircle2,
  Loader2,
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Textarea } from '@/components/ui/textarea'
import { initials } from '@/lib/utils'
import { api } from '@/lib/api'
import { useSmartReply } from '@/lib/ai'
import { useAutoDraftMessage } from '@/lib/mutations'

interface InboxRow {
  id: number
  folder: string
  channel: 'email' | 'sms' | 'portal'
  from_name: string
  from_address: string
  subject: string
  preview: string
  intent: 'viewing' | 'price' | 'general' | 'urgent' | 'spam'
  ai_summary: string
  portal_source: string
  contact_id: number | null
  contact_name: string
  related_property_id: number | null
  related_property_title: string
  received_at: string
  read: boolean
  starred: boolean
  replied: boolean
  auto_drafted: boolean
}

interface InboxDetail extends InboxRow {
  body_text: string
  body_html: string
  draft_id: number | null
  draft_body: string
}

const INTENT_TONE: Record<InboxRow['intent'], string> = {
  viewing: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-400',
  price: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  general: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  urgent: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400',
  spam: 'bg-zinc-100 text-zinc-500',
}

type Folder = 'inbox' | 'starred' | 'sent' | 'archived'

export function UnifiedInbox() {
  const qc = useQueryClient()
  const [folder, setFolder] = useState<Folder>('inbox')
  const [activeId, setActiveId] = useState<number | null>(null)
  const [query, setQuery] = useState('')

  const folderParam = folder === 'starred' ? 'inbox' : folder
  const starredParam = folder === 'starred' ? true : undefined

  const listQ = useQuery({
    queryKey: ['inbox', folderParam, starredParam, query],
    queryFn: async () => {
      const params: Record<string, any> = { folder: folderParam, limit: 100 }
      if (starredParam !== undefined) params.starred = true
      if (query) params.q = query
      const res = await api.get<InboxRow[]>('/communications/inbox', { params })
      return res.data
    },
  })

  const countsQ = useQuery({
    queryKey: ['inbox', 'counts'],
    queryFn: async () =>
      (
        await api.get<{ inbox_unread: number; inbox_total: number; starred: number; sent: number; archived: number }>(
          '/communications/inbox/counts',
        )
      ).data,
  })

  const detailQ = useQuery({
    queryKey: ['inbox', 'detail', activeId],
    queryFn: async () => {
      const res = await api.get<InboxDetail>(`/communications/inbox/${activeId}`)
      return res.data
    },
    enabled: !!activeId,
  })

  const intentCounts = useMemo(() => {
    const c: Record<string, number> = { viewing: 0, price: 0, urgent: 0, general: 0 }
    ;(listQ.data || []).forEach((t) => {
      c[t.intent] = (c[t.intent] || 0) + 1
    })
    return c
  }, [listQ.data])

  const star = useMutation({
    mutationFn: async (id: number) => (await api.post(`/communications/inbox/${id}/star`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inbox'] })
    },
  })

  const archive = useMutation({
    mutationFn: async (id: number) => (await api.post(`/communications/inbox/${id}/archive`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inbox'] })
      setActiveId(null)
      toast.success('Archived')
    },
  })

  const autoDraft = useAutoDraftMessage()

  const reply = useMutation({
    mutationFn: async ({ id, body, subject }: { id: number; body: string; subject?: string }) =>
      (await api.post(`/communications/inbox/${id}/reply`, { body, subject })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inbox'] })
      toast.success('Reply saved (will SMTP-send once email integration is wired)')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not save reply')
    },
  })

  const del = useMutation({
    mutationFn: async (id: number) => (await api.post(`/communications/inbox/${id}/delete`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inbox'] })
      setActiveId(null)
      toast.success('Moved to trash')
    },
  })

  const replyLater = useMutation({
    mutationFn: async (id: number) => (await api.post(`/communications/inbox/${id}/unread`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inbox'] })
      setActiveId(null)
      toast.success('Flagged for later — back at the top of your inbox')
    },
  })

  const items = listQ.data || []
  const active = detailQ.data

  // B1: the sender's evolving buyer profile — the broker-relevant context to
  // read before replying. Replaces the seeded per-message ai_summary when a
  // linked contact has one.
  const buyerProfileQ = useQuery({
    queryKey: ['buyer-profile', active?.contact_id],
    queryFn: async () => {
      const res = await api.get<{
        summary: string
        confidence: number
        budget_estimate: string | null
        signals_json: { intent?: string; budget_flex?: string }
        configured: boolean
      }>(`/contacts/${active!.contact_id}/buyer-profile`)
      return res.data
    },
    enabled: !!active?.contact_id,
  })
  const buyerProfile = buyerProfileQ.data

  return (
    <div className="space-y-6">
      <PageHeader
        title="Unified Inbox"
        description="Inbound conversations across email, SMS, and portal inquiries — classified by intent. SMTP send is gated until an email integration is connected."
      />

      <Card className="grid h-[calc(100vh-220px)] grid-cols-1 overflow-hidden p-0 md:grid-cols-[200px_360px_1fr]">
        <div className="border-r bg-muted/20 p-3">
          <div className="space-y-0.5">
            {(
              [
                { id: 'inbox', label: 'Inbox', icon: InboxIcon, count: countsQ.data?.inbox_unread ?? 0 },
                { id: 'starred', label: 'Starred', icon: Star, count: countsQ.data?.starred ?? 0 },
                { id: 'sent', label: 'Sent', icon: SendIcon, count: countsQ.data?.sent ?? 0 },
                { id: 'archived', label: 'Archive', icon: Archive, count: countsQ.data?.archived ?? 0 },
              ] as { id: Folder; label: string; icon: typeof InboxIcon; count: number }[]
            ).map((f) => {
              const Icon = f.icon
              const isActive = folder === f.id
              return (
                <button
                  key={f.id}
                  onClick={() => {
                    setFolder(f.id)
                    setActiveId(null)
                  }}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-[var(--clay-soft-strong)] font-medium text-[var(--clay)]'
                      : 'text-foreground/75 hover:bg-foreground/[0.04]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="flex-1 text-left">{f.label}</span>
                  {f.count > 0 && (
                    <Badge variant="secondary" className="text-[10px] tabular-nums">
                      {f.count}
                    </Badge>
                  )}
                </button>
              )
            })}
          </div>

          <div className="mt-6">
            <div className="px-2 text-xs font-medium text-muted-foreground">Intent (this folder)</div>
            <div className="mt-2 space-y-0.5">
              {(
                [
                  { label: 'Viewing request', key: 'viewing', color: 'bg-violet-500' },
                  { label: 'Price question', key: 'price', color: 'bg-amber-500' },
                  { label: 'Urgent / hot', key: 'urgent', color: 'bg-rose-500' },
                  { label: 'General', key: 'general', color: 'bg-zinc-400' },
                ] as const
              ).map((i) => (
                <div
                  key={i.key}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs"
                >
                  <span className={`h-2 w-2 rounded-full ${i.color}`} />
                  <span className="flex-1 text-left">{i.label}</span>
                  <span className="tabular-nums text-muted-foreground">{intentCounts[i.key] || 0}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col border-r">
          <div className="border-b p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-8 pl-8 text-sm"
                placeholder="Search inbox…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 divide-y overflow-y-auto">
            {listQ.isLoading && (
              <div className="p-6 text-center text-xs text-muted-foreground">Loading…</div>
            )}
            {!listQ.isLoading && items.length === 0 && (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No messages in this folder. Real IMAP / Gmail / M365 sync is gated until an email integration is connected.
              </div>
            )}
            {items.map((t) => {
              const isActive = activeId === t.id
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveId(t.id)}
                  className={`flex w-full flex-col gap-1 p-3 text-left transition-colors ${
                    isActive ? 'bg-[var(--clay-soft)]' : 'hover:bg-foreground/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <ChannelIcon ch={t.channel} />
                    <span className={`flex-1 truncate text-sm ${!t.read ? 'font-semibold' : ''}`}>
                      {t.from_name || t.from_address}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground">
                      {formatDistanceToNow(new Date(t.received_at), { addSuffix: false })}
                    </span>
                  </div>
                  <div className={`truncate text-sm ${!t.read ? 'font-medium' : 'text-muted-foreground'}`}>
                    {t.subject}
                  </div>
                  <div className="line-clamp-1 text-xs text-muted-foreground">{t.preview}</div>
                  <div className="mt-1 flex items-center gap-1">
                    <Badge className={`${INTENT_TONE[t.intent]} border-0 text-[9px] capitalize`}>
                      <Sparkles className="mr-0.5 h-2.5 w-2.5" />
                      {t.intent}
                    </Badge>
                    {t.portal_source && (
                      <Badge variant="outline" className="text-[9px]">
                        {t.portal_source}
                      </Badge>
                    )}
                    {t.auto_drafted && (
                      <Badge className="border-0 bg-[var(--clay-soft-strong)] text-[9px] text-[var(--clay)]">
                        <Sparkles className="mr-0.5 h-2.5 w-2.5" />
                        AI drafted
                      </Badge>
                    )}
                    {t.starred && <Star className="ml-auto h-3 w-3 fill-amber-400 text-amber-400" />}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-col">
          {!active && (
            <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
              {detailQ.isFetching ? 'Loading message…' : 'Pick a message to read.'}
            </div>
          )}
          {active && (
            <>
              <div className="flex items-center justify-between border-b p-4">
                <div>
                  <div className="text-base font-semibold">{active.subject}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <Avatar className="h-5 w-5">
                      <AvatarFallback className="text-[8px]">
                        {initials(active.from_name || active.from_address)}
                      </AvatarFallback>
                    </Avatar>
                    {active.from_name || active.from_address}
                    {active.related_property_title && <span>· {active.related_property_title}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => autoDraft.mutate(active.id)}
                    disabled={autoDraft.isPending}
                    className="mr-1"
                  >
                    {autoDraft.isPending ? (
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="mr-2 h-3.5 w-3.5 text-[var(--clay)]" />
                    )}
                    AI auto-draft
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => star.mutate(active.id)}
                    disabled={star.isPending}
                  >
                    <Star className={`h-4 w-4 ${active.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => archive.mutate(active.id)}
                    disabled={archive.isPending}
                  >
                    <Archive className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => del.mutate(active.id)}
                    disabled={del.isPending}
                    title="Move to trash"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {buyerProfile?.summary ? (
                <div className="border-b bg-[var(--clay-soft)] px-4 py-3">
                  <div className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 text-[var(--clay)]" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <div className="text-xs font-medium text-[var(--clay)]">
                          AI · Buyer profile
                        </div>
                        {buyerProfile.signals_json?.intent && (
                          <span className="rounded-sm bg-[var(--clay)]/10 px-1.5 py-0.5 text-[10px] font-medium capitalize text-[var(--clay)]">
                            {buyerProfile.signals_json.intent}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-foreground/85">
                        {buyerProfile.summary}
                      </p>
                      {buyerProfile.budget_estimate && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Inferred budget ~CHF{' '}
                          {Number(buyerProfile.budget_estimate).toLocaleString('de-CH')}
                          {buyerProfile.signals_json?.budget_flex
                            ? ` · ${buyerProfile.signals_json.budget_flex}`
                            : ''}
                        </p>
                      )}
                    </div>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  </div>
                </div>
              ) : (
                active.ai_summary && (
                  <div className="border-b bg-[var(--clay-soft)] px-4 py-3">
                    <div className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 text-[var(--clay)]" />
                      <div className="flex-1">
                        <div className="text-xs font-medium text-[var(--clay)]">AI · Intent summary</div>
                        <p className="mt-1 text-xs text-foreground/85">{active.ai_summary}</p>
                      </div>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    </div>
                  </div>
                )
              )}

              {active.auto_drafted && active.draft_body && (
                <div className="border-b border-[var(--clay)]/20 bg-[var(--clay-soft)] px-4 py-3">
                  <div className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 text-[var(--clay)]" />
                    <div className="flex-1">
                      <div className="text-xs font-medium text-[var(--clay)]">
                        AI auto-drafted reply
                      </div>
                      <p className="mt-1 whitespace-pre-line text-xs text-foreground/85">
                        {active.draft_body}
                      </p>
                      <p className="mt-1.5 text-[10px] text-muted-foreground">
                        Loaded into the composer below. Review, edit, then save —
                        SMTP send stays gated until an email provider is connected.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-6">
                <p className="whitespace-pre-line text-sm leading-relaxed">{active.body_text}</p>
              </div>

              <div className="border-t p-3">
                <ReplyComposer
                  key={`${active.id}:${active.draft_id ?? 'none'}`}
                  threadFrom={active.from_name || active.from_address}
                  threadText={active.body_text}
                  initialDraft={active.draft_body || ''}
                  onSend={(body) => reply.mutate({ id: active.id, body })}
                  sending={reply.isPending}
                  onReplyLater={() => replyLater.mutate(active.id)}
                  replyLaterPending={replyLater.isPending}
                />
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  )
}

function ReplyComposer({
  threadFrom,
  threadText,
  initialDraft = '',
  onSend,
  sending,
  onReplyLater,
  replyLaterPending,
}: {
  threadFrom: string
  threadText: string
  initialDraft?: string
  onSend: (body: string) => void
  sending: boolean
  onReplyLater: () => void
  replyLaterPending: boolean
}) {
  const [draft, setDraft] = useState(initialDraft)
  const smart = useSmartReply()

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium text-muted-foreground">Reply to {threadFrom}</div>
        <button
          onClick={() =>
            smart.mutate(
              { thread_text: threadText, tone: 'professional' },
              { onSuccess: (data) => setDraft(data.reply) },
            )
          }
          disabled={smart.isPending}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--clay)] hover:text-[var(--clay-hover)] disabled:opacity-50"
        >
          {smart.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
          Smart-reply
        </button>
      </div>
      <Textarea
        rows={4}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Write a reply, or click Smart-reply for an AI draft…"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={() => onSend(draft)}
          disabled={!draft.trim() || sending}
          className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
        >
          {sending ? (
            <>
              <Loader2 className="mr-2 h-3 w-3 animate-spin" /> Saving
            </>
          ) : (
            <>
              <SendIcon className="mr-2 h-3 w-3" /> Save as reply
            </>
          )}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={onReplyLater}
          disabled={replyLaterPending}
          title="Flag as unread and resurface at the top of the inbox"
        >
          {replyLaterPending ? (
            <Loader2 className="mr-2 h-3 w-3 animate-spin" />
          ) : (
            <ReplyIcon className="mr-2 h-3 w-3" />
          )}
          Reply later
        </Button>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Reply is saved to the timeline. Actual SMTP send is gated until an email provider is configured in{' '}
        <a href="/integrations" className="underline">
          Integrations
        </a>
        .
      </p>
    </div>
  )
}

function ChannelIcon({ ch }: { ch: InboxRow['channel'] }) {
  if (ch === 'email') return <Mail className="h-3 w-3 text-muted-foreground" />
  if (ch === 'sms') return <MessageSquare className="h-3 w-3 text-muted-foreground" />
  return <Globe className="h-3 w-3 text-muted-foreground" />
}

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Plus,
  Mail,
  Send,
  MessageSquare,
  FileText,
  Inbox,
  Megaphone,
  Eye,
  MousePointerClick,
  Users,
  ChevronDown,
  X,
  Sparkles,
  Loader2,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet'
import { Separator } from '@/components/ui/separator'
import { api } from '@/lib/api'
import type { MessageTemplate, Message, Campaign, ContactListItem } from '@/lib/types'
import { formatDateTime } from '@/lib/utils'
import { useQuickCreate } from '@/components/QuickCreate'
import { IntegrationGate } from '@/components/IntegrationGate'
import {
  useCreateCampaign,
  useUpdateCampaign,
  useDraftCampaignContent,
  useSendCampaign,
} from '@/lib/mutations'

// ---- Campaign builder sheet -------------------------------------------------

interface BuilderState {
  id?: number
  name: string
  subject: string
  body: string
  filterKind: string
  filterTags: string
}

const EMPTY_BUILDER: BuilderState = {
  name: '',
  subject: '',
  body: '',
  filterKind: '',
  filterTags: '',
}

function CampaignBuilder({
  open,
  onClose,
  initial,
}: {
  open: boolean
  onClose: () => void
  initial?: Campaign
}) {
  const [form, setForm] = useState<BuilderState>(
    initial
      ? {
          id: initial.id,
          name: initial.name,
          subject: initial.subject,
          body: initial.body,
          filterKind: initial.recipient_filter?.kind ?? '',
          filterTags: (initial.recipient_filter?.tags ?? []).join(', '),
        }
      : EMPTY_BUILDER,
  )
  const [preview, setPreview] = useState(false)

  const createCampaign = useCreateCampaign()
  const updateCampaign = useUpdateCampaign()
  const draftContent = useDraftCampaignContent()
  const sendCampaign = useSendCampaign()

  // Count matching contacts preview
  const contacts = useQuery({
    queryKey: ['contacts', 'all'],
    queryFn: async () => {
      const res = await api.get<{ items: ContactListItem[]; count: number }>('/contacts/', {
        params: { limit: 500 },
      })
      return res.data
    },
  })

  function buildFilter() {
    const filter: Record<string, any> = {}
    if (form.filterKind) filter.kind = form.filterKind
    const tags = form.filterTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    if (tags.length) filter.tags = tags
    return filter
  }

  function countMatching(): number {
    const items = contacts.data?.items ?? []
    const kind = form.filterKind
    const tags = form.filterTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    return items.filter((c) => {
      if (kind && c.kind !== kind) return false
      if (tags.length && !tags.every((tag) => c.tags.includes(tag))) return false
      return !!c.email
    }).length
  }

  async function handleSave() {
    const recipient_filter = buildFilter()
    if (form.id) {
      await updateCampaign.mutateAsync({
        id: form.id,
        name: form.name,
        subject: form.subject,
        body: form.body,
        recipient_filter,
      })
    } else {
      const created = await createCampaign.mutateAsync({
        name: form.name,
        subject: form.subject,
        body: form.body,
        recipient_filter,
      })
      setForm((f) => ({ ...f, id: created.id }))
    }
  }

  async function handleSend() {
    if (!form.id) {
      // Save first, then send
      const recipient_filter = buildFilter()
      const created = await createCampaign.mutateAsync({
        name: form.name,
        subject: form.subject,
        body: form.body,
        recipient_filter,
      })
      await sendCampaign.mutateAsync(created.id)
    } else {
      // Persist latest edits before sending
      await updateCampaign.mutateAsync({
        id: form.id,
        name: form.name,
        subject: form.subject,
        body: form.body,
        recipient_filter: buildFilter(),
      })
      await sendCampaign.mutateAsync(form.id)
    }
    onClose()
  }

  // AI draft-content (from the calm-spark track): persist the campaign if
  // needed so the server has an id, ask the AI for subject + body, then merge
  // the result back into the form.
  async function handleAiDraft() {
    let campaignId = form.id
    const recipient_filter = buildFilter()
    if (!campaignId) {
      const created = await createCampaign.mutateAsync({
        name: form.name || 'Untitled campaign',
        subject: form.subject,
        body: form.body,
        recipient_filter,
      })
      campaignId = created.id
      setForm((f) => ({ ...f, id: created.id }))
    } else {
      await updateCampaign.mutateAsync({
        id: campaignId,
        name: form.name,
        subject: form.subject,
        body: form.body,
        recipient_filter,
      })
    }
    const drafted = await draftContent.mutateAsync(campaignId!)
    setForm((f) => ({ ...f, subject: drafted.subject, body: drafted.body }))
  }

  const matchCount = countMatching()
  const sending = sendCampaign.isPending || createCampaign.isPending || updateCampaign.isPending

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-lg">
        <SheetHeader className="px-6 py-4">
          <SheetTitle>{form.id ? 'Edit campaign' : 'New campaign'}</SheetTitle>
          <SheetDescription>
            Write your email, filter recipients, preview, then send.
          </SheetDescription>
        </SheetHeader>
        <Separator />

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div className="space-y-1">
            <Label htmlFor="cname">Campaign name</Label>
            <Input
              id="cname"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. May newsletter"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="csubject">Subject line</Label>
            <Input
              id="csubject"
              value={form.subject}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
              placeholder="Your email subject"
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={draftContent.isPending || createCampaign.isPending || updateCampaign.isPending}
              onClick={handleAiDraft}
            >
              {draftContent.isPending ? (
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-3.5 w-3.5 text-[var(--clay)]" />
              )}
              AI draft copy
            </Button>
            <span className="text-xs text-muted-foreground">
              Generates subject + body with {'{{first_name}}'} merge fields.
            </span>
          </div>

          <div className="space-y-1">
            <Label htmlFor="cbody">Body</Label>
            <Textarea
              id="cbody"
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              rows={8}
              placeholder="Write your message here. Use {{first_name}} for merge fields."
            />
          </div>

          <Separator />
          <div className="text-sm font-medium tracking-tight">Recipient filter</div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="fkind">Contact type</Label>
              <Select
                value={form.filterKind || 'all'}
                onValueChange={(v) => setForm((f) => ({ ...f, filterKind: v === 'all' ? '' : v }))}
              >
                <SelectTrigger id="fkind">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="buyer">Buyer</SelectItem>
                  <SelectItem value="seller">Seller</SelectItem>
                  <SelectItem value="tenant">Tenant</SelectItem>
                  <SelectItem value="landlord">Landlord</SelectItem>
                  <SelectItem value="prospect">Prospect</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ftags">Tags (comma-separated)</Label>
              <Input
                id="ftags"
                value={form.filterTags}
                onChange={(e) => setForm((f) => ({ ...f, filterTags: e.target.value }))}
                placeholder="vip, newsletter"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">
              {contacts.isLoading ? 'Counting…' : `${matchCount} matching contact${matchCount !== 1 ? 's' : ''} with email`}
            </span>
          </div>

          {preview && form.body && (
            <div className="rounded-md border bg-card p-4 space-y-2">
              <div className="text-xs font-medium text-muted-foreground">Preview</div>
              <div className="text-sm font-medium">{form.subject || '(no subject)'}</div>
              <div className="text-sm whitespace-pre-wrap text-muted-foreground">{form.body}</div>
            </div>
          )}
        </div>

        <Separator />
        <SheetFooter className="flex-col gap-2 px-6 py-4 sm:flex-row sm:justify-between">
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setPreview((p) => !p)}>
              <Eye className="mr-2 h-4 w-4" />
              {preview ? 'Hide preview' : 'Preview'}
            </Button>
            <Button variant="outline" onClick={handleSave} disabled={sending || !form.name}>
              Save draft
            </Button>
          </div>
          {/* Send is always rendered; email gate is shown via the IntegrationGate panel
              only when the user actually tries to click Send without a configured
              email adapter — the mutation itself returns email_not_configured and
              the toast explains what to do. */}
          <Button
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            onClick={handleSend}
            disabled={sending || !form.name || !form.subject || matchCount === 0}
          >
            <Send className="mr-2 h-4 w-4" />
            {sending ? 'Sending…' : `Send to ${matchCount}`}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// ---- Main component ---------------------------------------------------------

export function CommunicationsHub() {
  const openQuickCreate = useQuickCreate((s) => s.open)
  const [builderOpen, setBuilderOpen] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState<Campaign | undefined>(undefined)

  const templates = useQuery({
    queryKey: ['templates'],
    queryFn: async () => {
      const res = await api.get<MessageTemplate[]>('/communications/templates')
      return res.data
    },
  })

  const messages = useQuery({
    queryKey: ['messages'],
    queryFn: async () => {
      const res = await api.get<{ items: Message[]; count: number }>('/communications/messages', {
        params: { limit: 50 },
      })
      return res.data
    },
  })

  const campaigns = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => {
      const res = await api.get<Campaign[]>('/communications/campaigns')
      return res.data
    },
  })

  function openNewCampaign() {
    setEditingCampaign(undefined)
    setBuilderOpen(true)
  }

  function openEditCampaign(c: Campaign) {
    setEditingCampaign(c)
    setBuilderOpen(true)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communications"
        description="Email, SMS, templates and outreach campaigns"
        actions={
          <Button onClick={() => openQuickCreate('message')}>
            <Send className="mr-2 h-4 w-4" /> Compose
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Inbox} label="Messages sent" value={String(messages.data?.count ?? 0)} sub="total" />
        <StatCard
          icon={Eye}
          label="Total opens"
          value={String(campaigns.data?.reduce((s, c) => s + c.opened_count, 0) ?? 0)}
          sub="across all campaigns"
        />
        <StatCard icon={MessageSquare} label="Active templates" value={String(templates.data?.length ?? 0)} sub="across all languages" />
        <StatCard
          icon={Megaphone}
          label="Campaigns"
          value={String(campaigns.data?.length ?? 0)}
          sub={`${campaigns.data?.filter((c) => c.status === 'sent').length ?? 0} sent`}
        />
      </div>

      <Tabs defaultValue="campaigns">
        <TabsList>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="messages">Messages</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="inbox">Inbox</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-3">
          <div className="flex justify-end">
            <Button
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              onClick={openNewCampaign}
            >
              <Plus className="mr-2 h-4 w-4" /> New campaign
            </Button>
          </div>

          {campaigns.data?.length === 0 && (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-muted-foreground">
                <Megaphone className="mx-auto mb-3 h-8 w-8" />
                <p className="mb-4">No campaigns yet. Create one to start sending to your contacts.</p>
                <Button
                  className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                  onClick={openNewCampaign}
                >
                  <Plus className="mr-2 h-4 w-4" /> Create first campaign
                </Button>
              </CardContent>
            </Card>
          )}

          {campaigns.data?.map((c) => {
            const openRate = c.sent_count > 0 ? Math.round((c.opened_count / c.sent_count) * 100) : 0
            const clickRate = c.sent_count > 0 ? Math.round((c.clicked_count / c.sent_count) * 100) : 0
            return (
              <Card
                key={c.id}
                className="cursor-pointer hover:border-[var(--clay)]/40 transition-colors"
                onClick={() => openEditCampaign(c)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--clay-soft)] text-[var(--clay)]">
                        <Megaphone className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium">{c.name}</div>
                        <div className="text-xs text-muted-foreground">
                          <span className="capitalize">{c.status}</span>
                          {' · '}
                          {c.recipient_count} recipient{c.recipient_count !== 1 ? 's' : ''}
                          {c.sent_at && ` · sent ${formatDateTime(c.sent_at)}`}
                        </div>
                        {c.subject && (
                          <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{c.subject}</div>
                        )}
                      </div>
                    </div>
                    <div className="hidden gap-6 sm:flex items-center">
                      <div className="text-center min-w-[3rem]">
                        <div className="text-lg font-semibold tabular-nums">{c.sent_count}</div>
                        <div className="text-xs text-muted-foreground">Sent</div>
                      </div>
                      <div className="text-center min-w-[4rem]">
                        <div className="flex items-center gap-1 justify-center">
                          <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-lg font-semibold tabular-nums">{openRate}%</span>
                        </div>
                        <Progress value={openRate} className="h-1 mt-1" />
                        <div className="text-xs text-muted-foreground mt-0.5">{c.opened_count} opens</div>
                      </div>
                      <div className="text-center min-w-[4rem]">
                        <div className="flex items-center gap-1 justify-center">
                          <MousePointerClick className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-lg font-semibold tabular-nums">{clickRate}%</span>
                        </div>
                        <Progress value={clickRate} className="h-1 mt-1" />
                        <div className="text-xs text-muted-foreground mt-0.5">{c.clicked_count} clicks</div>
                      </div>
                      <Badge
                        variant={c.status === 'sent' ? 'default' : 'outline'}
                        className={c.status === 'sent' ? 'bg-[var(--clay)] text-white' : 'capitalize'}
                      >
                        {c.status}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </TabsContent>

        <TabsContent value="messages">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Channel</TableHead>
                  <TableHead>Subject / preview</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {messages.data?.items.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {m.channel === 'email' ? <Mail className="mr-1 h-3 w-3" /> : <MessageSquare className="mr-1 h-3 w-3" />}
                        {m.channel}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[400px]">
                      <div className="font-medium">{m.subject || '(no subject)'}</div>
                      <div className="line-clamp-1 text-xs text-muted-foreground">{m.body}</div>
                    </TableCell>
                    <TableCell className="text-sm">{m.to_address}</TableCell>
                    <TableCell>
                      <Badge variant={m.status === 'failed' ? 'destructive' : 'outline'} className="capitalize">
                        {m.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {m.sent_at ? formatDateTime(m.sent_at) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.data?.map((t) => (
            <Card key={t.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{t.name}</CardTitle>
                    <CardDescription className="capitalize">
                      {t.kind} · {t.language}
                    </CardDescription>
                  </div>
                  <Badge variant={t.is_active ? 'default' : 'outline'}>{t.is_active ? 'Active' : 'Draft'}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {t.subject && <div className="text-sm font-medium line-clamp-1">{t.subject}</div>}
                <p className="line-clamp-3 text-xs text-muted-foreground">{t.body}</p>
                <Button variant="outline" size="sm" className="w-full">
                  <FileText className="mr-2 h-3 w-3" /> Edit
                </Button>
              </CardContent>
            </Card>
          ))}
          <Card className="flex flex-col items-center justify-center border-dashed">
            <Button variant="outline">
              <Plus className="mr-2 h-4 w-4" /> New template
            </Button>
          </Card>
        </TabsContent>

        <TabsContent value="inbox">
          <IntegrationGate provider="imap" mode="panel" label="Email inbox">
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <Inbox className="mx-auto mb-3 h-8 w-8" />
                Connect your email account to see inbound messages here.
              </CardContent>
            </Card>
          </IntegrationGate>
        </TabsContent>
      </Tabs>

      <CampaignBuilder
        open={builderOpen}
        onClose={() => {
          setBuilderOpen(false)
          setEditingCampaign(undefined)
        }}
        initial={editingCampaign}
      />
    </div>
  )
}

// NOTE: The calm-spark track shipped an alternative campaigns experience
// (`CampaignsTab` + an inline campaign editor) that was superseded by the
// verified-base CampaignBuilder sheet above. Its editor called the campaign
// mutation hooks with a different argument shape than the merged
// `lib/mutations.ts` exposes, so it is intentionally not retained here. The
// AI-draft capability it introduced is preserved via `useDraftCampaignContent`
// and can be wired into CampaignBuilder in a follow-up.

function StatCard({ icon: Icon, label, value, sub }: { icon: typeof Inbox; label: string; value: string; sub: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-xs text-muted-foreground">{label}</div>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
        <div className="text-xs text-muted-foreground">{sub}</div>
      </CardContent>
    </Card>
  )
}

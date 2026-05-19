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
  Sparkles,
  Loader2,
  MousePointerClick,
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
import { api } from '@/lib/api'
import type { MessageTemplate, Message, Campaign } from '@/lib/types'
import { formatDateTime } from '@/lib/utils'
import { useQuickCreate } from '@/components/QuickCreate'
import {
  useCreateCampaign,
  useUpdateCampaign,
  useDraftCampaignContent,
  useSendCampaign,
} from '@/lib/mutations'

export function CommunicationsHub() {
  const openQuickCreate = useQuickCreate((s) => s.open)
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

      {(() => {
        const cs = campaigns.data || []
        const totalSent = cs.reduce((a, c) => a + c.sent_count, 0)
        const totalOpened = cs.reduce((a, c) => a + c.opened_count, 0)
        const openRate = totalSent > 0 ? ((totalOpened / totalSent) * 100).toFixed(1) : '0.0'
        return (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard icon={Inbox} label="Campaign sends" value={String(totalSent)} sub="tracked messages" />
            <StatCard icon={Eye} label="Open rate" value={`${openRate}%`} sub="from tracking pixel" />
            <StatCard icon={MessageSquare} label="Active templates" value={String(templates.data?.length ?? 0)} sub="across 4 languages" />
            <StatCard icon={Megaphone} label="Campaigns" value={String(cs.length)} sub={`${cs.filter((c) => c.status === 'sent').length} sent`} />
          </div>
        )
      })()}

      <Tabs defaultValue="messages">
        <TabsList>
          <TabsTrigger value="messages">Messages</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="inbox">Inbox</TabsTrigger>
        </TabsList>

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

        <TabsContent value="campaigns">
          <CampaignsTab campaigns={campaigns.data || []} />
        </TabsContent>

        <TabsContent value="inbox">
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Inbox className="mx-auto mb-3 h-8 w-8" />
              Connect your email account to see inbound messages here.
              <div className="mt-4">
                <Button variant="outline">Connect email</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

interface ContactLite {
  id: number
  display_name: string
  email: string
  kind: string
  city: string
  tags: string[]
}

function CampaignsTab({ campaigns }: { campaigns: Campaign[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')

  const create = useCreateCampaign()
  const selected = campaigns.find((c) => c.id === selectedId) || null

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">Campaigns</div>
          <Button size="sm" variant="outline" onClick={() => setCreating((v) => !v)}>
            <Plus className="mr-1 h-3.5 w-3.5" /> New
          </Button>
        </div>
        {creating && (
          <Card>
            <CardContent className="space-y-2 p-3">
              <Input
                placeholder="Campaign name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <Button
                size="sm"
                className="w-full bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                disabled={!newName.trim() || create.isPending}
                onClick={() =>
                  create.mutate(
                    { name: newName.trim(), language: 'de', recipient_filter: {} },
                    {
                      onSuccess: (c: any) => {
                        setSelectedId(c.id)
                        setNewName('')
                        setCreating(false)
                      },
                    },
                  )
                }
              >
                {create.isPending ? 'Creating…' : 'Create campaign'}
              </Button>
            </CardContent>
          </Card>
        )}
        {campaigns.length === 0 && !creating && (
          <div className="rounded-md border border-dashed bg-muted/30 p-4 text-xs text-muted-foreground">
            No campaigns yet. Create one, let AI draft the copy, pick recipients, and send.
          </div>
        )}
        {campaigns.map((c) => {
          const openRate = c.sent_count > 0 ? Math.round((c.opened_count / c.sent_count) * 100) : 0
          const isActive = c.id === selectedId
          return (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`w-full rounded-md border p-3 text-left transition-colors ${
                isActive ? 'border-[var(--clay)] bg-[var(--clay-soft)]' : 'hover:border-[var(--clay)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium">{c.name}</span>
                <Badge variant="outline" className="capitalize text-[10px]">
                  {c.status}
                </Badge>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {c.recipient_count} recipients · {c.sent_count} sent · {openRate}% open
              </div>
            </button>
          )
        })}
      </div>

      {selected ? (
        <CampaignBuilder key={selected.id} campaign={selected} />
      ) : (
        <Card className="flex items-center justify-center border-dashed">
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            <Megaphone className="mx-auto mb-3 h-8 w-8" />
            Select a campaign to edit, or create a new one.
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function CampaignBuilder({ campaign }: { campaign: Campaign }) {
  const [form, setForm] = useState({
    name: campaign.name,
    subject: campaign.subject,
    body: campaign.body,
    audience: campaign.audience,
    goal: campaign.goal,
    language: campaign.language || 'de',
    related_property_id: campaign.related_property_id,
    recipient_filter: campaign.recipient_filter || {},
  })
  const update = useUpdateCampaign()
  const draft = useDraftCampaignContent()
  const send = useSendCampaign()

  const recipientsQ = useQuery({
    queryKey: ['campaign-recipients', form.recipient_filter],
    queryFn: async () => {
      const params: Record<string, any> = { limit: 500 }
      const f = form.recipient_filter as any
      if (f.kind) params.kind = f.kind
      if (f.tag) params.tag = f.tag
      const res = await api.get<{ items: ContactLite[]; count: number }>('/contacts/', { params })
      let items = res.data.items
      if (f.city) items = items.filter((c) => c.city?.toLowerCase().includes(String(f.city).toLowerCase()))
      // Eligible = has email (server also enforces newsletter opt-in at send).
      return items.filter((c) => c.email)
    },
  })

  const sent = campaign.status === 'sent'
  const openRate =
    campaign.sent_count > 0 ? Math.round((campaign.opened_count / campaign.sent_count) * 100) : 0
  const clickRate =
    campaign.sent_count > 0 ? Math.round((campaign.clicked_count / campaign.sent_count) * 100) : 0

  function setF<K extends keyof typeof form>(k: K, v: any) {
    setForm((s) => ({ ...s, [k]: v }))
  }
  function setFilter(k: 'kind' | 'tag' | 'city', v: string) {
    setForm((s) => ({
      ...s,
      recipient_filter: { ...s.recipient_filter, [k]: v || undefined },
    }))
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">{campaign.name}</CardTitle>
          <CardDescription className="capitalize">
            {campaign.status}
            {sent && campaign.sent_at ? ` · sent ${formatDateTime(campaign.sent_at)}` : ''}
          </CardDescription>
        </div>
        {sent && (
          <div className="flex gap-5 text-center">
            <div>
              <div className="text-lg font-semibold tabular-nums">{campaign.sent_count}</div>
              <div className="text-xs text-muted-foreground">Sent</div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-lg font-semibold tabular-nums">
                <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                {openRate}%
              </div>
              <div className="text-xs text-muted-foreground">Opened</div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-lg font-semibold tabular-nums">
                <MousePointerClick className="h-3.5 w-3.5 text-muted-foreground" />
                {clickRate}%
              </div>
              <div className="text-xs text-muted-foreground">Clicked</div>
            </div>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Audience (brief for AI)</Label>
            <Input
              placeholder="e.g. buyers interested in lakeside apartments"
              value={form.audience}
              onChange={(e) => setF('audience', e.target.value)}
              disabled={sent}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Goal</Label>
            <Input
              placeholder="e.g. invite to an open house this weekend"
              value={form.goal}
              onChange={(e) => setF('goal', e.target.value)}
              disabled={sent}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={draft.isPending || sent}
            onClick={() =>
              update.mutate(
                { id: campaign.id, payload: form },
                {
                  onSuccess: () =>
                    draft.mutate(campaign.id, {
                      onSuccess: (d) => setForm((s) => ({ ...s, subject: d.subject, body: d.body })),
                    }),
                },
              )
            }
          >
            {draft.isPending ? (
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

        <div className="space-y-1.5">
          <Label className="text-xs">Subject</Label>
          <Input
            value={form.subject}
            onChange={(e) => setF('subject', e.target.value)}
            disabled={sent}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Body</Label>
          <Textarea
            rows={9}
            value={form.body}
            onChange={(e) => setF('body', e.target.value)}
            disabled={sent}
            placeholder="Write or AI-draft the email. Supports {{first_name}}, {{last_name}}, {{property_title}}."
          />
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-md border bg-muted/20 p-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Recipient kind</Label>
            <Input
              placeholder="buyer / owner / …"
              value={(form.recipient_filter as any).kind || ''}
              onChange={(e) => setFilter('kind', e.target.value)}
              disabled={sent}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Tag</Label>
            <Input
              placeholder="e.g. vip"
              value={(form.recipient_filter as any).tag || ''}
              onChange={(e) => setFilter('tag', e.target.value)}
              disabled={sent}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">City contains</Label>
            <Input
              placeholder="e.g. Zürich"
              value={(form.recipient_filter as any).city || ''}
              onChange={(e) => setFilter('city', e.target.value)}
              disabled={sent}
            />
          </div>
          <div className="col-span-3 text-xs text-muted-foreground">
            {recipientsQ.isLoading
              ? 'Counting recipients…'
              : `${recipientsQ.data?.length ?? 0} contacts match (with an email). The server also requires newsletter opt-in at send.`}
          </div>
        </div>

        {form.subject && form.body && recipientsQ.data && recipientsQ.data[0] && (
          <div className="rounded-md border p-3">
            <div className="text-xs font-medium text-muted-foreground">
              Preview · {recipientsQ.data[0].display_name}
            </div>
            <div className="mt-2 text-sm font-medium">
              {form.subject.replace('{{first_name}}', recipientsQ.data[0].display_name.split(' ')[0])}
            </div>
            <p className="mt-1 whitespace-pre-line text-sm text-foreground/85">
              {form.body
                .replace(/\{\{first_name\}\}/g, recipientsQ.data[0].display_name.split(' ')[0])
                .replace(/\{\{last_name\}\}/g, recipientsQ.data[0].display_name.split(' ').slice(1).join(' '))}
            </p>
          </div>
        )}

        {!sent && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={update.isPending}
              onClick={() => update.mutate({ id: campaign.id, payload: form })}
            >
              {update.isPending ? 'Saving…' : 'Save draft'}
            </Button>
            <Button
              size="sm"
              className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              disabled={send.isPending || !form.body.trim()}
              onClick={() =>
                update.mutate(
                  { id: campaign.id, payload: form },
                  { onSuccess: () => send.mutate(campaign.id) },
                )
              }
            >
              {send.isPending ? (
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="mr-2 h-3.5 w-3.5" />
              )}
              Send campaign
            </Button>
            <span className="text-xs text-muted-foreground">
              No email provider connected → recipients are written as tracked drafts. Connect one in{' '}
              <a href="/integrations" className="text-[var(--clay)] hover:underline">
                Integrations
              </a>{' '}
              to actually deliver.
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function StatCard({ icon: Icon, label, value, sub }: { icon: typeof Inbox; label: string; value: string; sub: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
        <div className="text-xs text-muted-foreground">{sub}</div>
      </CardContent>
    </Card>
  )
}

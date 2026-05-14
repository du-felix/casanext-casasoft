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
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Progress } from '@/components/ui/progress'
import { api } from '@/lib/api'
import type { MessageTemplate, Message, Campaign } from '@/lib/types'
import { formatDateTime } from '@/lib/utils'
import { useQuickCreate } from '@/components/QuickCreate'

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Inbox} label="Messages sent" value="247" sub="last 30 days" />
        <StatCard icon={Eye} label="Open rate" value="42.3%" sub="+3.2% vs prev" />
        <StatCard icon={MessageSquare} label="Active templates" value={String(templates.data?.length ?? 0)} sub="across 4 languages" />
        <StatCard icon={Megaphone} label="Live campaigns" value={String(campaigns.data?.filter(c => c.status === 'scheduled').length ?? 0)} sub="scheduled" />
      </div>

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

        <TabsContent value="campaigns" className="space-y-3">
          {campaigns.data?.map((c) => {
            const openRate = c.sent_count > 0 ? Math.round((c.opened_count / c.sent_count) * 100) : 0
            return (
              <Card key={c.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Megaphone className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium">{c.name}</div>
                        <div className="text-xs text-muted-foreground capitalize">
                          {c.status} · {c.recipient_count} recipients
                        </div>
                      </div>
                    </div>
                    <div className="hidden gap-6 sm:flex">
                      <div className="text-center">
                        <div className="text-lg font-semibold tabular-nums">{c.sent_count}</div>
                        <div className="text-xs text-muted-foreground">Sent</div>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-semibold tabular-nums">{c.opened_count}</div>
                        <div className="text-xs text-muted-foreground">Opens</div>
                      </div>
                      <div className="w-32">
                        <div className="text-lg font-semibold tabular-nums">{openRate}%</div>
                        <Progress value={openRate} className="h-1" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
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

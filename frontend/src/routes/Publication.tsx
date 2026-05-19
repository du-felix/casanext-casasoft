import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertCircle, CheckCircle2, Lock, RefreshCw, Share2, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { IntegrationGate } from '@/components/IntegrationGate'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { useIntegrations } from '@/lib/integrations'
import { usePropertyOptions, useSocialPost } from '@/lib/mutations'
import type { SocialPostResult } from '@/lib/mutations'
import { useReportPortals } from '@/lib/reports'

const SOCIAL_KIND = 'social' as string

export function Publication() {
  const qc = useQueryClient()
  const portalsQ = useReportPortals()
  const { data: integrations = [] } = useIntegrations()

  const portalProviders = integrations.filter((i) => i.kind === 'portal')
  const socialProviders = integrations.filter((i) => (i.kind as string) === SOCIAL_KIND)

  const [composeChannel, setComposeChannel] = useState<string | null>(null)

  const syncAll = useMutation({
    mutationFn: async () => (await api.post('/integrations/portals/sync-all')).data,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['reports', 'portals'] })
      qc.invalidateQueries({ queryKey: ['integrations'] })
      toast.success(
        `Sync done — refreshed ${data.refreshed}, skipped ${data.skipped}, errored ${data.errored}.`,
      )
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Sync failed')
    },
  })

  const stats = portalsQ.data || []
  const byPortal = new Map(stats.map((p) => [p.portal, p]))
  const totalActive = stats.reduce((s, p) => s + p.active, 0)
  const totalErrors = stats.reduce((s, p) => s + p.error, 0)
  const totalQueued = stats.reduce((s, p) => s + p.queued, 0)
  const configuredPortals = portalProviders.filter((p) => p.status === 'configured').length

  return (
    <div className="space-y-6">
      <PageHeader
        title="Portal publication"
        description="Sync your listings to property portals — Swiss and international. Sync is real; calls fall through to an adapter that returns an honest error until a partner contract is signed."
        actions={
          <Button onClick={() => syncAll.mutate()} disabled={syncAll.isPending}>
            <RefreshCw className={`mr-2 h-4 w-4 ${syncAll.isPending ? 'animate-spin' : ''}`} />
            Sync all
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard label="Active publications" value={totalActive} note={`across ${stats.length} portals`} />
        <StatCard
          label="Sync errors"
          value={totalErrors}
          tone={totalErrors > 0 ? 'rose' : undefined}
          note="need attention"
        />
        <StatCard label="Queued" value={totalQueued} note="awaiting first sync" />
        <StatCard label="Configured portals" value={configuredPortals} note={`of ${portalProviders.length}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {portalProviders.map((portal) => {
          const stat = byPortal.get(portal.slug)
          const live = stat?.active ?? 0
          const queued = stat?.queued ?? 0
          const errors = stat?.error ?? 0
          const total = live + queued + errors
          const configured = portal.status === 'configured'
          const isStub = portal.adapter_status === 'stub'
          return (
            <Card key={portal.slug}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-sm font-semibold uppercase">
                      {portal.name.replace(/[^A-Za-z]/g, '').slice(0, 2)}
                    </div>
                    <div>
                      <CardTitle className="text-base">{portal.name}</CardTitle>
                      <CardDescription className="flex items-center gap-1.5">
                        {configured ? (
                          <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                            Connected
                          </Badge>
                        ) : (
                          <Badge variant="outline">Not configured</Badge>
                        )}
                        {isStub && (
                          <Badge variant="outline" className="text-[10px]">
                            <Lock className="mr-1 h-2.5 w-2.5" />
                            Partner
                          </Badge>
                        )}
                      </CardDescription>
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/integrations?slug=${portal.slug}`}>Configure</a>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-xl font-semibold tabular-nums">{live}</div>
                    <div className="text-xs text-muted-foreground">Live</div>
                  </div>
                  <div>
                    <div className="text-xl font-semibold tabular-nums">{queued}</div>
                    <div className="text-xs text-muted-foreground">Queued</div>
                  </div>
                  <div>
                    <div className={`text-xl font-semibold tabular-nums ${errors > 0 ? 'text-rose-600' : ''}`}>
                      {errors}
                    </div>
                    <div className="text-xs text-muted-foreground">Errors</div>
                  </div>
                </div>
                <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                  {total > 0 && (
                    <>
                      <div className="bg-emerald-500" style={{ width: `${(live / total) * 100}%` }} />
                      <div className="bg-amber-500" style={{ width: `${(queued / total) * 100}%` }} />
                      <div className="bg-rose-500" style={{ width: `${(errors / total) * 100}%` }} />
                    </>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {errors > 0 ? (
                      <>
                        <AlertCircle className="h-3 w-3 text-rose-500" />
                        Re-sync required
                      </>
                    ) : !configured ? (
                      <>
                        <Lock className="h-3 w-3" />
                        Add credentials to enable sync
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        {isStub ? 'Awaiting partner adapter' : 'Healthy'}
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
        {portalProviders.length === 0 && (
          <Card className="lg:col-span-2">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">Loading providers…</CardContent>
          </Card>
        )}
      </div>

      {socialProviders.length > 0 && (
        <div className="space-y-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Social media</h2>
            <p className="text-sm text-muted-foreground">
              AI drafts a channel-tuned caption and picks the hero photo. Posting goes live
              once the account is connected — until then the draft is honestly held back.
            </p>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {socialProviders.map((social) => {
              const configured = social.status === 'configured'
              const isStub = social.adapter_status === 'stub'
              return (
                <Card key={social.slug}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--clay-soft)] text-[var(--clay)]">
                          <Share2 className="h-4 w-4" />
                        </div>
                        <div>
                          <CardTitle className="text-base">{social.name}</CardTitle>
                          <CardDescription className="flex items-center gap-1.5">
                            {configured ? (
                              <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                                Connected
                              </Badge>
                            ) : (
                              <Badge variant="outline">Not connected</Badge>
                            )}
                            {isStub && (
                              <Badge variant="outline" className="text-[10px]">
                                <Lock className="mr-1 h-2.5 w-2.5" />
                                Partner OAuth
                              </Badge>
                            )}
                          </CardDescription>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground">{social.description}</p>
                    <IntegrationGate provider={social.slug} mode="inline" label={social.name}>
                      <Button
                        className="w-full bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                        size="sm"
                        onClick={() => setComposeChannel(social.slug)}
                      >
                        <Sparkles className="mr-2 h-4 w-4" />
                        Draft &amp; post
                      </Button>
                    </IntegrationGate>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      <SocialComposeDialog
        channel={composeChannel}
        channelName={
          socialProviders.find((s) => s.slug === composeChannel)?.name || composeChannel || ''
        }
        onClose={() => setComposeChannel(null)}
      />
    </div>
  )
}

function SocialComposeDialog({
  channel,
  channelName,
  onClose,
}: {
  channel: string | null
  channelName: string
  onClose: () => void
}) {
  const { data: properties = [] } = usePropertyOptions()
  const post = useSocialPost()
  const [propertyId, setPropertyId] = useState<string>('')
  const [language, setLanguage] = useState('en')
  const [caption, setCaption] = useState('')

  const open = channel !== null

  function reset() {
    setPropertyId('')
    setLanguage('en')
    setCaption('')
  }

  function draft(generateAi: boolean) {
    if (!channel || !propertyId) return
    post.mutate(
      {
        property_id: Number(propertyId),
        channel,
        language,
        caption: generateAi ? undefined : caption || undefined,
      },
      {
        onSuccess: (data: SocialPostResult) => {
          setCaption(data.caption)
        },
      },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          reset()
          onClose()
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Post to {channelName}</DialogTitle>
          <DialogDescription>
            Pick a listing — AI drafts the caption and uses the hero photo. Review, then post.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="social-property">Listing</Label>
            <select
              id="social-property"
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
            >
              <option value="">Select a listing…</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.reference} — {p.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="social-lang">Language</Label>
            <select
              id="social-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
            >
              <option value="en">English</option>
              <option value="de">German</option>
              <option value="fr">French</option>
              <option value="it">Italian</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="social-caption">Caption</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!propertyId || post.isPending}
                onClick={() => draft(true)}
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                {post.isPending ? 'Drafting…' : 'AI draft'}
              </Button>
            </div>
            <Textarea
              id="social-caption"
              rows={5}
              placeholder="Click “AI draft”, or write your own caption."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            disabled={!propertyId || !caption || post.isPending}
            onClick={() => draft(false)}
          >
            <Share2 className="mr-2 h-4 w-4" />
            Post
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function StatCard({
  label,
  value,
  note,
  tone,
}: {
  label: string
  value: number
  note: string
  tone?: 'rose'
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div
          className={`mt-2 text-2xl font-semibold tabular-nums ${
            tone === 'rose' ? 'text-rose-600' : ''
          }`}
        >
          {value}
        </div>
        <div className="text-xs text-muted-foreground">{note}</div>
      </CardContent>
    </Card>
  )
}

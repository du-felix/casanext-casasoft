import { useState } from 'react'
import {
  Sparkles,
  Wand2,
  Mic,
  FileText,
  MessageSquare,
  ScanLine,
  Languages,
  Mail,
  Zap,
  Brain,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { IntegrationGate } from '@/components/IntegrationGate'
import {
  useAIUsage,
  useSmartReply,
  useTranslate,
  useExtractListing,
  useExtractListingPdf,
  useMatchBuyer,
  type MatchRow,
} from '@/lib/ai'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { PropertyListItem } from '@/lib/types'

export function AIHub() {
  const { data: usage } = useAIUsage()

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Atelier"
        description="Agentic shortcuts for replying, drafting, and capturing listings. Calls live Infomaniak AI (Swiss-hosted)."
        actions={
          usage?.configured ? (
            <Badge className="gap-1.5 bg-[var(--clay-soft-strong)] text-[var(--clay)] hover:bg-[var(--clay-soft-strong)]">
              <Sparkles className="h-3 w-3" />{' '}
              {usage.hours_saved_est > 0
                ? `${usage.hours_saved_est}h saved (7d)`
                : 'Ready'}
            </Badge>
          ) : null
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Hours saved (7d)"
          value={usage ? String(usage.hours_saved_est) : '—'}
          icon={Zap}
        />
        <KpiCard
          label="Smart-replies"
          value={String(usage?.by_endpoint?.['smart-reply'] ?? 0)}
          icon={Mail}
        />
        <KpiCard
          label="Translations"
          value={String(usage?.by_endpoint?.['translate'] ?? 0)}
          icon={Languages}
        />
        <KpiCard
          label="Listings captured"
          value={String(usage?.by_endpoint?.['extract-listing'] ?? 0)}
          icon={ScanLine}
        />
      </div>

      <Tabs defaultValue="reply">
        <TabsList>
          <TabsTrigger value="reply">Smart Reply</TabsTrigger>
          <TabsTrigger value="translate">Translate</TabsTrigger>
          <TabsTrigger value="capture">PDF Capture</TabsTrigger>
          <TabsTrigger value="match">AI Matching</TabsTrigger>
          <TabsTrigger value="voice">Voice Notes</TabsTrigger>
          <TabsTrigger value="scan">Email scan</TabsTrigger>
        </TabsList>

        <TabsContent value="reply" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wand2 className="h-5 w-5 text-[var(--clay)]" /> Smart-reply composer
              </CardTitle>
              <CardDescription>
                Drafts a reply to an inbound message in the same language. Calls Infomaniak AI directly — never a templated stub.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <IntegrationGate provider="infomaniak">
                <SmartReplyPanel />
              </IntegrationGate>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="translate">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Languages className="h-5 w-5 text-[var(--clay)]" /> Listing translator
              </CardTitle>
              <CardDescription>Translate listing copy across DE / FR / IT / EN.</CardDescription>
            </CardHeader>
            <CardContent>
              <IntegrationGate provider="infomaniak">
                <TranslatePanel />
              </IntegrationGate>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="capture" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ScanLine className="h-5 w-5 text-[var(--clay)]" /> Intelligent Data Capture
              </CardTitle>
              <CardDescription>
                Paste a brochure's text (or upload PDF — coming next pass). The model returns a typed property draft.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <IntegrationGate provider="infomaniak">
                <ExtractPanel />
              </IntegrationGate>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="match" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-[var(--clay)]" /> Property × buyer matching
              </CardTitle>
              <CardDescription>
                Hard-filter score (always real). Optional one-sentence rationales from Infomaniak when connected.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MatchingPanel />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="voice">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mic className="h-5 w-5 text-[var(--clay)]" /> Voice memos
              </CardTitle>
              <CardDescription>
                Dictate viewing notes from your car. Requires a speech-to-text provider (Whisper).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <NotYetWired
                label="Voice transcription"
                detail="Whisper integration isn't wired in this pass. ~20 lines once a provider is chosen."
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scan">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-[var(--clay)]" /> Email archive scan
              </CardTitle>
              <CardDescription>
                Connect an inbox once. Casanext mines history and recovers contacts, interests, and dormant leads.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <NotYetWired
                label="Email scan"
                detail="Requires a connected email provider (Gmail / M365 / IMAP) and the inbox sync pipeline. Configure one in Integrations to unlock this tab."
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function KpiCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Zap }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          <Icon className="h-4 w-4 text-[var(--clay)]" />
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  )
}

function NotYetWired({ label, detail }: { label: string; detail: string }) {
  return (
    <Card className="border-dashed bg-muted/30">
      <CardContent className="flex flex-col items-start gap-2 py-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          <AlertCircle className="h-4 w-4" />
          <span className="text-xs font-medium uppercase tracking-wide">Not wired yet</span>
        </div>
        <div className="text-base font-semibold tracking-tight">{label}</div>
        <p className="max-w-prose text-sm text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  )
}

function SmartReplyPanel() {
  const [inbound, setInbound] = useState(
    "Bonjour, je suis intéressée par l'appartement à Genève-Carouge. Est-il possible de visiter cette semaine ? Je cherche surtout un espace lumineux avec de la hauteur sous plafond.",
  )
  const [tone, setTone] = useState('professional')
  const [reply, setReply] = useState('')
  const smartReply = useSmartReply()

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <div>
          <div className="text-xs font-medium text-muted-foreground">Incoming message</div>
          <Textarea
            value={inbound}
            onChange={(e) => setInbound(e.target.value)}
            rows={5}
            className="mt-1"
          />
        </div>
        <div>
          <div className="text-xs font-medium text-muted-foreground">Reply draft</div>
          <Textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            rows={10}
            className="mt-1 font-sans"
            placeholder={smartReply.isPending ? 'Generating…' : '(empty — click Generate)'}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={smartReply.isPending || !inbound.trim()}
            onClick={() => {
              smartReply.mutate(
                { thread_text: inbound, tone },
                { onSuccess: (data) => setReply(data.reply) },
              )
            }}
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
          >
            {smartReply.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating
              </>
            ) : (
              <>
                <Wand2 className="mr-2 h-4 w-4" /> Generate reply
              </>
            )}
          </Button>
          {reply && (
            <Button
              variant="outline"
              disabled={smartReply.isPending}
              onClick={() =>
                smartReply.mutate(
                  { thread_text: inbound, tone },
                  { onSuccess: (data) => setReply(data.reply) },
                )
              }
            >
              <Wand2 className="mr-2 h-4 w-4" /> Regenerate
            </Button>
          )}
        </div>
      </div>
      <div className="space-y-3">
        <div className="rounded-md border p-4">
          <div className="text-xs font-medium text-muted-foreground">Tone</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {['professional', 'warm', 'concise', 'formal'].map((t) => (
              <button
                key={t}
                onClick={() => setTone(t)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] capitalize transition-colors ${
                  tone === t
                    ? 'border-[var(--clay)] bg-[var(--clay-soft-strong)] text-[var(--clay)]'
                    : 'border-transparent text-muted-foreground hover:bg-muted'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-md border bg-[var(--clay-soft)] p-4 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-[var(--clay)]">
            <Sparkles className="h-3 w-3" /> How it works
          </div>
          <ul className="mt-2 space-y-1.5 text-muted-foreground">
            <li className="flex items-start gap-2">
              <MessageSquare className="mt-0.5 h-3 w-3" />
              Matches the language of the inbound message.
            </li>
            <li className="flex items-start gap-2">
              <FileText className="mt-0.5 h-3 w-3" />
              Never invents prices or dates — it asks instead.
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}

function TranslatePanel() {
  const [text, setText] = useState(
    'Helle 4.5-Zimmer-Wohnung in renovierter Liegenschaft an Toplage. Eigener Balkon mit Seesicht und moderner Küche.',
  )
  const [out, setOut] = useState<Record<string, string> | null>(null)
  const translate = useTranslate()

  return (
    <div className="space-y-4">
      <div>
        <div className="text-xs font-medium text-muted-foreground">Source text</div>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          className="mt-1"
        />
      </div>
      <Button
        disabled={translate.isPending || !text.trim()}
        onClick={() =>
          translate.mutate(
            { text },
            { onSuccess: (data) => setOut(data.translations) },
          )
        }
        className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
      >
        {translate.isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Translating
          </>
        ) : (
          <>
            <Languages className="mr-2 h-4 w-4" /> Translate to DE / FR / IT / EN
          </>
        )}
      </Button>

      {out && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(['de', 'fr', 'it', 'en'] as const).map((lang) => (
            <div key={lang} className="rounded-md border bg-card p-4">
              <div className="text-xs font-medium uppercase text-muted-foreground">{lang}</div>
              <p className="mt-2 whitespace-pre-wrap text-sm">{out[lang] || '—'}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function MatchingPanel() {
  const { data: properties = [] } = useQuery({
    queryKey: ['properties', 'all-min'],
    queryFn: async (): Promise<PropertyListItem[]> => {
      const res = await api.get<any>('/properties/?page=1&page_size=100')
      return (res.data as any).items || res.data
    },
  })
  const [propertyId, setPropertyId] = useState<number | null>(null)
  const [rows, setRows] = useState<MatchRow[]>([])
  const [aiRationales, setAiRationales] = useState(false)
  const matchBuyer = useMatchBuyer()
  const { data: usage } = useAIUsage()

  const run = () => {
    if (!propertyId) return
    matchBuyer.mutate(
      { property_id: propertyId, rerank_with_ai: usage?.configured ?? false },
      {
        onSuccess: (d) => {
          setRows(d.matches)
          setAiRationales(d.ai_rationales)
        },
      },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[240px] space-y-1.5">
          <div className="text-xs font-medium text-muted-foreground">Property</div>
          <select
            className="block w-full rounded-md border bg-background px-3 py-2 text-sm"
            value={propertyId ?? ''}
            onChange={(e) => setPropertyId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Choose a property…</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} · {p.city}
              </option>
            ))}
          </select>
        </div>
        <Button
          onClick={run}
          disabled={!propertyId || matchBuyer.isPending}
          className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
        >
          {matchBuyer.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Scoring
            </>
          ) : (
            <>
              <Brain className="mr-2 h-4 w-4" /> Score matches
            </>
          )}
        </Button>
        {usage && !usage.configured && (
          <Badge variant="outline" className="text-[10px]">
            <AlertCircle className="mr-1 h-3 w-3" />
            Connect Infomaniak for rationales
          </Badge>
        )}
      </div>

      {rows.length === 0 && !matchBuyer.isPending && (
        <p className="text-sm text-muted-foreground">
          Choose a property and click Score matches. The first 30 matches above 50 % overlap are returned.
        </p>
      )}

      {rows.length > 0 && (
        <>
          <div className="text-xs text-muted-foreground">
            {rows.length} matches · {aiRationales ? 'AI rationales applied' : 'Deterministic explanations'}
          </div>
          <div className="space-y-2">
            {rows.map((m) => (
              <div key={`${m.contact_id}-${m.search_profile_id}`} className="flex items-center gap-4 rounded-md border bg-card p-4">
                <div className="flex h-12 w-12 flex-col items-center justify-center rounded-md bg-[var(--clay-soft-strong)] text-[var(--clay)]">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-[10px] font-medium tabular-nums">{m.score}%</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{m.contact_name}</div>
                  <div className="text-xs text-muted-foreground">{m.search_profile_title}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{m.rationale}</div>
                </div>
                <Button asChild size="sm" variant="outline">
                  <a href={`/contacts/${m.contact_id}`}>View contact</a>
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function ExtractPanel() {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const extract = useExtractListing()
  const extractPdf = useExtractListingPdf()
  const pending = extract.isPending || extractPdf.isPending

  const handlePdf = (file: File) => {
    setText('')
    extractPdf.mutate(file, { onSuccess: (d) => setDraft(d.draft) })
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          const file = e.dataTransfer.files?.[0]
          if (file) handlePdf(file)
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-8 text-center transition-colors ${
          dragOver ? 'border-[var(--clay)] bg-[var(--clay-soft)]' : 'border-border bg-muted/30'
        }`}
      >
        <ScanLine className="h-6 w-6 text-muted-foreground" />
        <div className="text-sm font-medium">Drop a PDF brochure here</div>
        <div className="text-xs text-muted-foreground">Text-based PDFs only (no OCR yet)</div>
        <label className="mt-1 inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-xs font-medium shadow-sm hover:bg-muted">
          <FileText className="h-3.5 w-3.5" />
          Choose file
          <Input
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handlePdf(file)
            }}
          />
        </label>
      </div>

      <div>
        <div className="text-xs font-medium text-muted-foreground">…or paste brochure text</div>
        <Textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="mt-1"
          placeholder="Paste the brochure text here…"
        />
      </div>

      <Button
        disabled={pending || !text.trim()}
        onClick={() => extract.mutate({ text }, { onSuccess: (d) => setDraft(d.draft) })}
        className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
      >
        {pending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Extracting
          </>
        ) : (
          <>
            <ScanLine className="mr-2 h-4 w-4" /> Extract from pasted text
          </>
        )}
      </Button>

      {draft && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-[var(--clay)]" /> Extracted draft
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(draft).map(([k, v]) => (
              <div key={k}>
                <div className="text-xs font-medium uppercase text-muted-foreground">{k}</div>
                <div className="font-medium">
                  {v == null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

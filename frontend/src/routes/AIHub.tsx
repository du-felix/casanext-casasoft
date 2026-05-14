import { useState } from 'react'
import { toast } from 'sonner'
import {
  Sparkles,
  Wand2,
  Mic,
  FileText,
  MessageSquare,
  ScanLine,
  Languages,
  Mail,
  ArrowRight,
  Zap,
  Brain,
  Upload,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'

export function AIHub() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Atelier"
        description="Agentic shortcuts for listing, matching, drafting, and dictating — the work that drains a broker's day."
        actions={
          <Badge className="gap-1.5 bg-[oklch(0.55_0.13_40/0.1)] text-[var(--clay)] hover:bg-[oklch(0.55_0.13_40/0.15)]">
            <Sparkles className="h-3 w-3" /> 14.2h saved this week
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Hours saved (MTD)" value="68.4" icon={Zap} />
        <KpiCard label="Smart-replies sent" value="142" icon={Mail} />
        <KpiCard label="Match suggestions" value="93" icon={Brain} />
        <KpiCard label="Brochures captured" value="11" icon={ScanLine} />
      </div>

      <Tabs defaultValue="capture">
        <TabsList>
          <TabsTrigger value="capture">PDF Capture</TabsTrigger>
          <TabsTrigger value="reply">Smart Reply</TabsTrigger>
          <TabsTrigger value="voice">Voice Notes</TabsTrigger>
          <TabsTrigger value="match">AI Matching</TabsTrigger>
          <TabsTrigger value="translate">Translate</TabsTrigger>
          <TabsTrigger value="scan">Email scan</TabsTrigger>
        </TabsList>

        <TabsContent value="capture" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ScanLine className="h-5 w-5 text-[var(--clay)]" /> Intelligent Data Capture
              </CardTitle>
              <CardDescription>
                Drop a property brochure (PDF) — Casanext extracts address, surface, rooms, price, and equipment automatically.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PDFDropzone />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reply" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wand2 className="h-5 w-5 text-[var(--clay)]" /> Smart-reply composer
              </CardTitle>
              <CardDescription>
                Generates context-aware drafts grounded in the property, the buyer's profile, and prior thread.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SmartReplyDemo />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="voice" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mic className="h-5 w-5 text-[var(--clay)]" /> Voice memos
              </CardTitle>
              <CardDescription>
                After a viewing, dictate notes from your car. Casanext transcribes (incl. Swiss German) and attaches to the property and contact timelines.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <VoiceDemo />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="match" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-[var(--clay)]" /> Soft-criteria matching
              </CardTitle>
              <CardDescription>
                Beyond hard filters. Pulls signal from inquiry behaviour, opened exposés, and conversation tone to suggest buyer/property fits.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { contact: 'Familie Brunner', property: 'Stilvolle Eigentumswohnung in Zürich', fit: 96, why: 'Family of 4 · Schools nearby · 4-5 rooms · Quiet area preference' },
                { contact: 'Markus Keller', property: 'Renoviertes Doppelhaus in Winterthur', fit: 91, why: 'Investor profile · Yield > 3.5% · Recently renovated' },
                { contact: 'Léa Dubois', property: 'Loft mit Galerie in Genève', fit: 88, why: 'Single professional · Architectural taste · Genève-Carouge' },
                { contact: 'Alessandro Conti', property: 'Exklusive Villa mit Seesicht', fit: 94, why: 'Luxury budget · Lake view priority · Ticino italophone' },
              ].map((m) => (
                <div key={m.contact} className="flex items-center gap-4 rounded-md border bg-card p-4">
                  <div className="flex h-12 w-12 flex-col items-center justify-center rounded-md bg-[oklch(0.55_0.13_40/0.1)] text-[var(--clay)]">
                    <Sparkles className="h-4 w-4" />
                    <span className="text-[10px] font-medium">{m.fit}%</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium">{m.contact}</span>
                      <ArrowRight className="h-3 w-3 text-muted-foreground" />
                      <span>{m.property}</span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">{m.why}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toast.success(`Match notification sent to ${m.contact}`)}
                  >
                    <Mail className="mr-2 h-3 w-3" /> Notify
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="translate">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Languages className="h-5 w-5 text-[var(--clay)]" /> Listing translator
              </CardTitle>
              <CardDescription>
                One click: translate any listing across DE / FR / IT / EN with property-specific glossary.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-md border bg-card p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Source · DE</div>
                <p className="mt-2 text-sm">
                  Helle 4.5-Zimmer-Wohnung in renovierter Liegenschaft an Toplage. Eigener Balkon mit Seesicht und moderner Küche.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { lang: 'FR', text: 'Lumineux 4,5 pièces dans un immeuble rénové en emplacement de premier choix. Balcon privé avec vue sur le lac et cuisine moderne.' },
                  { lang: 'IT', text: 'Luminoso 4,5 locali in stabile ristrutturato in posizione di pregio. Balcone privato con vista lago e cucina moderna.' },
                  { lang: 'EN', text: 'Bright 4.5-room apartment in a renovated building in a top location. Private balcony with lake view and modern kitchen.' },
                ].map((t) => (
                  <div key={t.lang} className="rounded-md border bg-card p-4">
                    <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{t.lang}</div>
                    <p className="mt-2 text-sm">{t.text}</p>
                  </div>
                ))}
              </div>
              <Button onClick={() => toast.success('Translations saved to listing')}>
                <Languages className="mr-2 h-4 w-4" /> Apply to listing
              </Button>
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
                Connect your inbox once. Casanext mines 10+ years of email history and recovers contacts, interests, and dormant leads.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md border bg-card p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">Microsoft 365 — sophie@alpine-immo.ch</div>
                    <div className="text-xs text-muted-foreground">Last scanned: 3 days ago</div>
                  </div>
                  <Badge className="bg-emerald-100 text-emerald-700">Connected</Badge>
                </div>
                <div className="mt-4 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Scanning 2014 — present</span>
                      <span className="tabular-nums">73 %</span>
                    </div>
                    <Progress value={73} className="mt-1 h-1.5" />
                  </div>
                  <div className="grid grid-cols-4 gap-3 text-center">
                    <div>
                      <div className="text-xl font-semibold tabular-nums">2,418</div>
                      <div className="text-xs text-muted-foreground">Messages</div>
                    </div>
                    <div>
                      <div className="text-xl font-semibold tabular-nums">347</div>
                      <div className="text-xs text-muted-foreground">Contacts found</div>
                    </div>
                    <div>
                      <div className="text-xl font-semibold tabular-nums text-[var(--clay)]">42</div>
                      <div className="text-xs text-muted-foreground">Dormant leads</div>
                    </div>
                    <div>
                      <div className="text-xl font-semibold tabular-nums">14</div>
                      <div className="text-xs text-muted-foreground">Duplicate merges</div>
                    </div>
                  </div>
                </div>
              </div>
              <Button onClick={() => toast.success('Scan resumed', { description: 'You will be notified when complete.' })}>
                <ScanLine className="mr-2 h-4 w-4" /> Resume scan
              </Button>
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
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{label}</div>
          <Icon className="h-4 w-4 text-[var(--clay)]" />
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  )
}

function PDFDropzone() {
  const [dragged, setDragged] = useState(false)
  const [extracted, setExtracted] = useState(false)

  function fakeExtract() {
    setDragged(false)
    toast.loading('Extracting fields from brochure…', { id: 'pdf' })
    setTimeout(() => {
      toast.success('Listing draft created from brochure', { id: 'pdf' })
      setExtracted(true)
    }, 1600)
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragged(true)
        }}
        onDragLeave={() => setDragged(false)}
        onDrop={(e) => {
          e.preventDefault()
          fakeExtract()
        }}
        onClick={fakeExtract}
        className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed p-12 text-center transition-colors ${
          dragged ? 'border-[var(--clay)] bg-[oklch(0.55_0.13_40/0.05)]' : 'border-border bg-muted/30'
        }`}
      >
        <Upload className="h-8 w-8 text-muted-foreground" />
        <div className="text-sm font-medium">Drop a PDF brochure here</div>
        <div className="text-xs text-muted-foreground">or click to choose a file</div>
        <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--clay)]">
          ✦ AI-powered field extraction
        </div>
      </div>

      {extracted && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--clay)]" />
              <CardTitle className="text-base">Extracted</CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">brochure_2026_zurich.pdf</Badge>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[
              ['Type', 'Apartment'],
              ['Rooms', '4.5'],
              ['Surface', '142 m²'],
              ['Floor', '3 / 5'],
              ['City', 'Zürich'],
              ['ZIP', '8002'],
              ['Year built', '1932 (reno. 2022)'],
              ['Price', 'CHF 2,150,000'],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{k}</div>
                <div className="font-medium">{v}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function SmartReplyDemo() {
  const [reply, setReply] = useState(
    `Bonjour Léa,\n\nMerci pour votre intérêt pour le loft à Carouge. Au vu de votre recherche d'un espace avec hauteur sous plafond et lumière naturelle, ce bien correspond particulièrement bien — la verrière originale donne sur un patio calme.\n\nJe vous propose deux créneaux pour la visite :\n— Jeudi à 18 h 30\n— Samedi à 11 h\n\nLequel vous conviendrait ?\n\nCordialement,\nSophie`,
  )

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        <div className="rounded-md border bg-muted/40 p-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Original inquiry · Léa Dubois · Genève
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            "Bonjour, je suis intéressée par l'appartement à Genève-Carouge. Est-il possible de visiter cette semaine ? Je
            cherche surtout un espace lumineux avec de la hauteur sous plafond."
          </p>
        </div>
        <Textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={12} />
        <div className="flex gap-2">
          <Button
            onClick={() => toast.success('Reply sent · timeline updated')}
            className="bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]"
          >
            <Mail className="mr-2 h-4 w-4" /> Send
          </Button>
          <Button variant="outline" onClick={() => toast('Regenerated')}>
            <Wand2 className="mr-2 h-4 w-4" /> Regenerate
          </Button>
        </div>
      </div>
      <div className="space-y-3">
        <div className="rounded-md border bg-[oklch(0.55_0.13_40/0.04)] p-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--clay)]">
            Grounded in
          </div>
          <ul className="mt-2 space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <FileText className="mt-0.5 h-3 w-3 text-muted-foreground" />
              <div>
                <div className="font-medium">Loft mit Galerie · AI-2026031</div>
                <div className="text-xs text-muted-foreground">Genève · 145 m² · CHF 4,200 / mo</div>
              </div>
            </li>
            <li className="flex items-start gap-2">
              <MessageSquare className="mt-0.5 h-3 w-3 text-muted-foreground" />
              <div>
                <div className="font-medium">Léa's profile</div>
                <div className="text-xs text-muted-foreground">FR · Single · Architect · "lumière" mentioned 4× in prior threads</div>
              </div>
            </li>
          </ul>
        </div>
        <div className="rounded-md border p-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Tone</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {['Warm', 'Professional', 'Concise'].map((t) => (
              <Badge key={t} variant="outline" className="text-[10px]">
                {t}
              </Badge>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function VoiceDemo() {
  const [recording, setRecording] = useState(false)
  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <div className="flex flex-col items-center justify-center gap-4 rounded-md border bg-card p-6 text-center">
        <button
          onClick={() => {
            setRecording((r) => !r)
            toast(recording ? 'Recording stopped · transcribing' : 'Recording…')
          }}
          className={`relative flex h-24 w-24 items-center justify-center rounded-full transition-all ${
            recording
              ? 'bg-[var(--clay)] text-[var(--paper)] ring-8 ring-[oklch(0.55_0.13_40/0.2)]'
              : 'bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]'
          }`}
        >
          <Mic className="h-8 w-8" />
          {recording && <span className="absolute inset-0 animate-ping rounded-full bg-[var(--clay)]/40" />}
        </button>
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {recording ? 'Recording · DE-CH' : 'Tap to record'}
        </div>
      </div>
      <div>
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Recent · Tuesday 14:32
        </div>
        <p className="mt-2 text-sm">
          "Besichtigung mit Herr und Frau Tanner für die Wohnung in Wollishofen, AI-2026019. Sehr interessiert, finden aber
          den Lärm von der Strasse problematisch. Möchten am Donnerstag noch einmal vorbeikommen, dieses Mal abends. Frau
          Tanner fragt, ob der Preis verhandelbar ist — Eigentümer hat letzte Woche 50k Spielraum erwähnt. Followup-Mail
          mit zwei Alternativwohnungen versenden."
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge variant="outline" className="text-[10px]">→ Property AI-2026019</Badge>
          <Badge variant="outline" className="text-[10px]">→ Contact Familie Tanner</Badge>
          <Badge variant="outline" className="text-[10px]">→ Task: send 2 alternatives</Badge>
          <Badge variant="outline" className="text-[10px]">→ Viewing: Thursday evening</Badge>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { toast } from 'sonner'
import {
  Sparkles,
  Users,
  TrendingUp,
  Heart,
  GraduationCap,
  Train,
  Trees,
  ExternalLink,
  Copy,
  Eye,
  ArrowRight,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

type Persona = 'family' | 'investor' | 'couple' | 'professional'

const PERSONAS: { id: Persona; label: string; icon: typeof Users; tagline: string }[] = [
  { id: 'family', label: 'Family', icon: Users, tagline: 'Schools, parks, safety' },
  { id: 'investor', label: 'Investor', icon: TrendingUp, tagline: 'Yield, vacancy, ROI' },
  { id: 'couple', label: 'Couple', icon: Heart, tagline: 'Lifestyle, dining, weekends' },
  { id: 'professional', label: 'Professional', icon: Train, tagline: 'Commute, coworking, transit' },
]

const CONTENT: Record<Persona, { hero: string; sections: { icon: typeof GraduationCap; title: string; body: string }[]; cta: string }> = {
  family: {
    hero: 'A home where children grow.',
    sections: [
      { icon: GraduationCap, title: 'Schools nearby', body: 'Kindergarten Wollishofen 4 min walk · Primary School Manegg 9 min · Kantonsschule Enge 12 min by tram.' },
      { icon: Trees, title: 'Green spaces', body: 'Belvoirpark 6 min · Zürichhorn 11 min · A protected nature reserve borders the southern lot.' },
      { icon: Heart, title: 'Family-ready', body: 'Two bathrooms · second bedroom with bunk-bed fit · pet-friendly building · stroller storage in basement.' },
    ],
    cta: 'Book a Saturday family viewing',
  },
  investor: {
    hero: 'Income-grade, premium location.',
    sections: [
      { icon: TrendingUp, title: 'Yield profile', body: 'Gross yield 3.4 % · Net yield 2.6 % · Vacancy 0 % over trailing 5 years · Rent index +6 % CHF / m² since 2022.' },
      { icon: Train, title: 'Macro location', body: 'Zone 110 · 14 min to HB Zürich · IAZI score 8.7 / 10 · IAZI Digital Twin available on request.' },
      { icon: Heart, title: 'Hold or flip', body: 'Recently renovated (2022). 30-yr CapEx forecast: roof 2034, façade 2040. No deferred maintenance.' },
    ],
    cta: 'Request the financial dossier',
  },
  couple: {
    hero: 'Long weekends, lake views, late dinners.',
    sections: [
      { icon: Heart, title: 'A lifestyle, not just a flat', body: 'Two minutes to Seefeld restaurants · weekly Saturday farmers market · the apartment is built for hosting.' },
      { icon: Train, title: 'City + escape', body: 'HB Zürich 11 min · ski lift at Flumserberg 47 min by car · weekly Friday vinyl night around the corner.' },
      { icon: Trees, title: 'The terrace', body: 'A 28 m² south-east-facing terrace — espresso in the morning, aperitivo at sundown.' },
    ],
    cta: 'Book a sunset viewing',
  },
  professional: {
    hero: 'Built around your calendar.',
    sections: [
      { icon: Train, title: 'Commute', body: 'Tram 7 outside the door · HB Zürich 11 min · ZRH airport 22 min · S-Bahn every 7 min.' },
      { icon: GraduationCap, title: 'Workspace nearby', body: 'Impact Hub Sihlquai 8 min · Spaces Bahnhofstrasse 14 min · 200/200 Mbit fibre included.' },
      { icon: Heart, title: 'Quiet rooms', body: 'Triple-glazed windows · acoustically separated home-office room with NW window light.' },
    ],
    cta: 'Schedule a 30-min weekday viewing',
  },
}

export function SmartListing() {
  const [persona, setPersona] = useState<Persona>('family')
  const content = CONTENT[persona]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Listing Pages"
        description="One listing — every visitor sees the version that matches them. Preview the personas below."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText('https://alpine-immo.ch/p/AI-2026014')
                toast.success('URL copied')
              }}
            >
              <Copy className="mr-2 h-4 w-4" /> Copy URL
            </Button>
            <Button onClick={() => toast.success('Opening in new tab')}>
              <ExternalLink className="mr-2 h-4 w-4" /> View live
            </Button>
          </div>
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Previewing as
              </div>
              <div className="mt-1 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--clay)]" />
                <span className="text-sm font-medium">{PERSONAS.find(p => p.id === persona)?.label}</span>
                <span className="text-xs text-muted-foreground">— {PERSONAS.find(p => p.id === persona)?.tagline}</span>
              </div>
            </div>
            <Tabs value={persona} onValueChange={(v) => setPersona(v as Persona)}>
              <TabsList>
                {PERSONAS.map((p) => {
                  const Icon = p.icon
                  return (
                    <TabsTrigger key={p.id} value={p.id} className="gap-2">
                      <Icon className="h-3.5 w-3.5" />
                      {p.label}
                    </TabsTrigger>
                  )
                })}
              </TabsList>
            </Tabs>
          </div>
        </CardContent>
      </Card>

      {/* Browser chrome mockup */}
      <Card className="overflow-hidden p-0 shadow-lg">
        <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2">
          <div className="flex gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
            <div className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
            <div className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
          </div>
          <div className="ml-3 flex flex-1 items-center gap-2 rounded-md border bg-background px-3 py-1 text-xs">
            <Eye className="h-3 w-3 text-muted-foreground" />
            <span className="font-mono text-[11px] text-muted-foreground">alpine-immo.ch/p/AI-2026014</span>
            <Badge variant="outline" className="ml-auto gap-1 text-[10px]">
              <Sparkles className="h-2.5 w-2.5" /> Personalized for {PERSONAS.find(p => p.id === persona)?.label}
            </Badge>
          </div>
        </div>

        <div className="relative bg-[var(--paper)]" style={{ minHeight: 500 }}>
          {/* Hero */}
          <div className="relative h-64 w-full overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1600"
              alt=""
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
            <div className="absolute bottom-6 left-8 right-8 text-white">
              <div className="font-mono text-[10px] uppercase tracking-[0.3em] opacity-90">AI-2026014 · Zürich</div>
              <h1
                className="mt-2 max-w-3xl text-balance text-4xl"
                style={{ fontFamily: 'var(--font-display)', fontWeight: 400 }}
              >
                {content.hero}
              </h1>
            </div>
          </div>

          {/* Persona-tuned sections */}
          <div className="grid gap-6 px-8 py-10 lg:grid-cols-3">
            {content.sections.map((s) => {
              const Icon = s.icon
              return (
                <div key={s.title} className="space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[oklch(0.55_0.13_40/0.1)] text-[var(--clay)]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3
                    className="text-xl"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {s.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink)]/75">{s.body}</p>
                </div>
              )
            })}
          </div>

          {/* CTA */}
          <div className="border-t bg-[oklch(0.55_0.13_40/0.04)] px-8 py-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--clay)]">Next step</div>
                <div
                  className="mt-1 text-2xl"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {content.cta}
                </div>
              </div>
              <Button
                onClick={() => toast.success('Mock CTA — would open the booking page')}
                className="h-11 rounded-none bg-[var(--ink)] px-6 text-[12px] uppercase tracking-[0.18em] text-[var(--paper)] hover:bg-[var(--clay)]"
              >
                Book viewing
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Performance */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Visitors (7d)</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">2,418</div>
            <div className="mt-1 text-xs text-emerald-600">+38 % vs. static page</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Avg. time on page</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">3 m 04 s</div>
            <div className="mt-1 text-xs text-emerald-600">+1 m 12 s vs. static</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Inquiry rate</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">5.8 %</div>
            <div className="mt-1 text-xs text-emerald-600">+2.3 pts vs. static</div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

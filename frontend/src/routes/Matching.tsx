import { Search, Sparkles, Target, Mail } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'

const MOCK_MATCHES = [
  {
    contact: 'Familie Brunner',
    profile: 'Family home Zürich',
    property: 'Stilvolle Eigentumswohnung in Zürich',
    price: 'CHF 1,850,000',
    score: 96,
    matched: '2 hours ago',
    notified: true,
  },
  {
    contact: 'Markus Keller',
    profile: 'Investment property',
    property: 'Renoviertes Doppelhaus in Winterthur',
    price: 'CHF 2,100,000',
    score: 89,
    matched: '5 hours ago',
    notified: true,
  },
  {
    contact: 'Léa Dubois',
    profile: 'Apartment Geneva',
    property: 'Charmante Altbauwohnung in Genève',
    price: 'CHF 4,200 / mo',
    score: 84,
    matched: 'Yesterday',
    notified: false,
  },
  {
    contact: 'Alessandro Conti',
    profile: 'Villa Lugano',
    property: 'Exklusive Villa mit Seesicht in Lugano',
    price: 'CHF 6,400,000',
    score: 92,
    matched: '2 days ago',
    notified: true,
  },
]

export function Matching() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Matching"
        description="Automatic property suggestions for buyers based on active search profiles"
        actions={
          <Button>
            <Sparkles className="mr-2 h-4 w-4" /> Run match
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Active profiles</div>
              <Target className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">87</div>
            <div className="text-xs text-muted-foreground">across 64 contacts</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">New matches (24h)</div>
              <Sparkles className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">14</div>
            <div className="text-xs text-muted-foreground">12 auto-notified</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Avg. match score</div>
              <Target className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">81%</div>
            <div className="text-xs text-muted-foreground">last 30 days</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Conversion</div>
              <Mail className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">11.4%</div>
            <div className="text-xs text-muted-foreground">match → viewing</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent matches</CardTitle>
          <CardDescription>Properties that automatically matched a buyer's search profile</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {MOCK_MATCHES.map((m) => (
            <div key={m.contact + m.property} className="flex items-center gap-4 rounded-md border bg-card p-4">
              <div className="flex h-12 w-12 flex-col items-center justify-center rounded-md bg-primary/10 text-primary">
                <Search className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{m.contact}</span>
                  <Badge variant="outline" className="text-[10px]">{m.profile}</Badge>
                </div>
                <div className="text-sm">{m.property}</div>
                <div className="text-xs text-muted-foreground">
                  {m.price} · matched {m.matched}
                </div>
              </div>
              <div className="hidden w-32 sm:block">
                <div className="text-xs text-muted-foreground">Match score</div>
                <div className="flex items-center gap-2">
                  <Progress value={m.score} className="h-1" />
                  <span className="text-sm font-medium tabular-nums">{m.score}%</span>
                </div>
              </div>
              {m.notified ? (
                <Badge>Notified</Badge>
              ) : (
                <Button size="sm" variant="outline">
                  <Mail className="mr-2 h-3 w-3" /> Notify
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

import { useState } from 'react'
import { toast } from 'sonner'
import {
  Mailbox,
  Inbox as InboxIcon,
  Star,
  Send as SendIcon,
  Archive,
  Trash2,
  Sparkles,
  Mail,
  MessageSquare,
  Globe,
  Filter,
  Search,
  Reply as ReplyIcon,
  Forward,
  CheckCircle2,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Textarea } from '@/components/ui/textarea'
import { initials } from '@/lib/utils'

interface Thread {
  id: number
  from: string
  subject: string
  preview: string
  body: string
  channel: 'email' | 'sms' | 'portal'
  source?: string
  property?: string
  intent: 'viewing' | 'price' | 'general' | 'urgent' | 'spam'
  unread: boolean
  starred: boolean
  time: string
  contactSummary?: string
}

const THREADS: Thread[] = [
  {
    id: 1,
    from: 'Léa Dubois',
    subject: 'Visite — Loft à Carouge',
    preview: "Bonjour, je suis intéressée par l'appartement à Genève-Carouge. Est-il possible de…",
    body: "Bonjour,\n\nJe suis intéressée par l'appartement à Genève-Carouge présenté sur Homegate. Est-il possible de visiter cette semaine ? Je cherche surtout un espace lumineux avec de la hauteur sous plafond.\n\nMerci d'avance,\nLéa Dubois",
    channel: 'portal',
    source: 'Homegate',
    property: 'Loft mit Galerie · AI-2026031',
    intent: 'viewing',
    unread: true,
    starred: false,
    time: '14 min',
    contactSummary:
      'Single professional · Architect · Mentioned "lumière" 4× across prior threads · Geneva-Carouge focus · Budget CHF 3,500–5,000 / mo',
  },
  {
    id: 2,
    from: 'Markus Keller',
    subject: 'Rendement du bien à Winterthur',
    preview: "Pouvez-vous m'envoyer les chiffres détaillés sur le rendement net…",
    body: "Pouvez-vous m'envoyer les chiffres détaillés sur le rendement net et les frais d'exploitation des dernières années ? Je voudrais comparer avec un autre objet.\n\nMarkus",
    channel: 'email',
    property: 'Renoviertes Doppelhaus · AI-2026027',
    intent: 'price',
    unread: true,
    starred: true,
    time: '1 h',
    contactSummary: 'Investor profile · Yield-focused · Owns 3 rental properties · Direct, transactional tone',
  },
  {
    id: 3,
    from: 'Familie Brunner',
    subject: 'Termin am Donnerstag',
    preview: 'Bestätigung für die Besichtigung morgen um 14 Uhr...',
    body: 'Sehr geehrte Frau Müller,\n\nWir bestätigen den Termin morgen um 14 Uhr. Wir bringen auch unseren Architekten mit, falls möglich.\n\nMit freundlichen Grüssen,\nFamilie Brunner',
    channel: 'email',
    property: 'Stilvolle Eigentumswohnung · AI-2026014',
    intent: 'viewing',
    unread: false,
    starred: false,
    time: '3 h',
    contactSummary: 'Family of 4 · Two children (ages 6, 9) · Schools priority · Quiet neighborhood',
  },
  {
    id: 4,
    from: 'ImmoScout24',
    subject: '🔔 5 new inquiries for your listings',
    preview: 'Summary of inbound inquiries from your active listings on ImmoScout24',
    body: 'You have received 5 new inquiries today across your active listings.',
    channel: 'portal',
    source: 'ImmoScout24',
    intent: 'general',
    unread: true,
    starred: false,
    time: '5 h',
  },
  {
    id: 5,
    from: 'Alessandro Conti',
    subject: 'Villa con vista — disponibile?',
    preview: 'Buongiorno, ho visto la villa a Lugano e vorrei sapere se è ancora…',
    body: "Buongiorno,\n\nHo visto la villa a Lugano sul vostro sito e vorrei sapere se è ancora disponibile. Sono pronto a fare un'offerta seria. Posso visitare questo weekend?\n\nGrazie,\nAlessandro",
    channel: 'email',
    property: 'Exklusive Villa mit Seesicht · AI-2026008',
    intent: 'urgent',
    unread: true,
    starred: true,
    time: 'Yesterday',
    contactSummary: 'IT-speaker · Luxury budget · Lake view priority · Ready buyer signals',
  },
  {
    id: 6,
    from: '+41 79 444 12 34',
    subject: 'SMS',
    preview: 'Hi, bin 10 min später beim Termin. Sorry!',
    body: 'Hi, bin 10 min später beim Termin. Sorry!',
    channel: 'sms',
    intent: 'general',
    unread: false,
    starred: false,
    time: 'Yesterday',
  },
]

const INTENT_TONE: Record<Thread['intent'], string> = {
  viewing: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-400',
  price: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  general: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  urgent: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400',
  spam: 'bg-zinc-100 text-zinc-500',
}

export function UnifiedInbox() {
  const [active, setActive] = useState<Thread | null>(THREADS[0])
  const [folder, setFolder] = useState<'inbox' | 'starred' | 'sent' | 'archive'>('inbox')

  const filtered = THREADS.filter((t) => {
    if (folder === 'starred') return t.starred
    if (folder === 'sent') return false
    if (folder === 'archive') return false
    return true
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Unified Inbox"
        description="Every conversation — email, SMS, portal inquiries — in one place, classified by intent."
        actions={
          <Button>
            <SendIcon className="mr-2 h-4 w-4" /> Compose
          </Button>
        }
      />

      <Card className="grid h-[calc(100vh-220px)] grid-cols-1 overflow-hidden p-0 md:grid-cols-[200px_360px_1fr]">
        {/* Folders */}
        <div className="border-r bg-muted/20 p-3">
          <div className="space-y-0.5">
            {[
              { id: 'inbox', label: 'Inbox', icon: InboxIcon, count: filtered.filter(t => t.unread).length },
              { id: 'starred', label: 'Starred', icon: Star, count: THREADS.filter(t => t.starred).length },
              { id: 'sent', label: 'Sent', icon: SendIcon, count: 0 },
              { id: 'archive', label: 'Archive', icon: Archive, count: 0 },
            ].map((f) => {
              const Icon = f.icon
              const active = folder === f.id
              return (
                <button
                  key={f.id}
                  onClick={() => setFolder(f.id as any)}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${
                    active
                      ? 'bg-[oklch(0.55_0.13_40/0.08)] font-medium text-[var(--clay)]'
                      : 'text-foreground/75 hover:bg-foreground/[0.04]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="flex-1 text-left">{f.label}</span>
                  {f.count > 0 && (
                    <Badge variant="secondary" className="text-[10px] tabular-nums">{f.count}</Badge>
                  )}
                </button>
              )
            })}
          </div>

          <div className="mt-6">
            <div className="px-2 font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground">Intent</div>
            <div className="mt-2 space-y-0.5">
              {[
                { label: 'Viewing request', value: THREADS.filter(t => t.intent === 'viewing').length, color: 'bg-violet-500' },
                { label: 'Price question', value: THREADS.filter(t => t.intent === 'price').length, color: 'bg-amber-500' },
                { label: 'Urgent / hot', value: THREADS.filter(t => t.intent === 'urgent').length, color: 'bg-rose-500' },
                { label: 'General', value: THREADS.filter(t => t.intent === 'general').length, color: 'bg-zinc-400' },
              ].map((i) => (
                <button
                  key={i.label}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-foreground/[0.04]"
                >
                  <span className={`h-2 w-2 rounded-full ${i.color}`} />
                  <span className="flex-1 text-left">{i.label}</span>
                  <span className="tabular-nums text-muted-foreground">{i.value}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Thread list */}
        <div className="flex flex-col border-r">
          <div className="border-b p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input className="h-8 pl-8 text-sm" placeholder="Search inbox…" />
            </div>
          </div>
          <div className="flex-1 divide-y overflow-y-auto">
            {filtered.map((t) => {
              const isActive = active?.id === t.id
              return (
                <button
                  key={t.id}
                  onClick={() => setActive(t)}
                  className={`flex w-full flex-col gap-1 p-3 text-left transition-colors ${
                    isActive ? 'bg-[oklch(0.55_0.13_40/0.06)]' : 'hover:bg-foreground/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <ChannelIcon ch={t.channel} />
                    <span className={`flex-1 truncate text-sm ${t.unread ? 'font-semibold' : ''}`}>{t.from}</span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t.time}</span>
                  </div>
                  <div className={`truncate text-sm ${t.unread ? 'font-medium' : 'text-muted-foreground'}`}>{t.subject}</div>
                  <div className="line-clamp-1 text-xs text-muted-foreground">{t.preview}</div>
                  <div className="mt-1 flex items-center gap-1">
                    <Badge className={`${INTENT_TONE[t.intent]} border-0 text-[9px] capitalize`}>
                      <Sparkles className="mr-0.5 h-2.5 w-2.5" />
                      {t.intent}
                    </Badge>
                    {t.source && (
                      <Badge variant="outline" className="text-[9px]">{t.source}</Badge>
                    )}
                    {t.starred && <Star className="ml-auto h-3 w-3 fill-amber-400 text-amber-400" />}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Detail */}
        <div className="flex flex-col">
          {active && (
            <>
              <div className="flex items-center justify-between border-b p-4">
                <div>
                  <div className="text-base font-semibold">{active.subject}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <Avatar className="h-5 w-5">
                      <AvatarFallback className="text-[8px]">{initials(active.from)}</AvatarFallback>
                    </Avatar>
                    {active.from}
                    {active.property && <span>· {active.property}</span>}
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => toast('Archived')}>
                    <Archive className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => toast('Moved to trash')}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {active.contactSummary && (
                <div className="border-b bg-[oklch(0.55_0.13_40/0.04)] px-4 py-3">
                  <div className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 text-[var(--clay)]" />
                    <div className="flex-1">
                      <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--clay)]">
                        AI · Buyer summary
                      </div>
                      <p className="mt-1 text-xs text-foreground/85">{active.contactSummary}</p>
                    </div>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-6">
                <p className="whitespace-pre-line text-sm leading-relaxed">{active.body}</p>
              </div>

              <div className="border-t p-3">
                <ReplyComposer thread={active} />
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  )
}

function ReplyComposer({ thread }: { thread: Thread }) {
  const [draft, setDraft] = useState('')
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Reply to {thread.from}
        </div>
        <button
          onClick={() =>
            setDraft(
              `Bonjour ${thread.from.split(' ')[0]},\n\nMerci pour votre message. Je vous propose deux créneaux pour la visite :\n— Jeudi à 18 h 30\n— Samedi à 11 h\n\nLequel vous conviendrait ?\n\nCordialement,\nSophie`,
            )
          }
          className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[var(--clay)] hover:text-[var(--clay-hover)]"
        >
          <Sparkles className="h-3 w-3" /> Smart-reply
        </button>
      </div>
      <Textarea
        rows={4}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Write a reply, or generate one with AI…"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={() => toast.success('Reply sent · logged to timeline')}
          className="bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]"
        >
          <SendIcon className="mr-2 h-3 w-3" /> Send
        </Button>
        <Button size="sm" variant="outline">
          <ReplyIcon className="mr-2 h-3 w-3" /> Reply later
        </Button>
        <Button size="sm" variant="outline">
          <Forward className="mr-2 h-3 w-3" /> Forward
        </Button>
      </div>
    </div>
  )
}

function ChannelIcon({ ch }: { ch: Thread['channel'] }) {
  if (ch === 'email') return <Mail className="h-3 w-3 text-muted-foreground" />
  if (ch === 'sms') return <MessageSquare className="h-3 w-3 text-muted-foreground" />
  return <Globe className="h-3 w-3 text-muted-foreground" />
}

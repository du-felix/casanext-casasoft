import { useEffect, useRef, useState } from 'react'
import { Bot, Send as SendIcon, Loader2, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useConcierge } from '@/lib/concierge'

interface ChatMessage {
  role: 'buyer' | 'assistant'
  content: string
  /** True for the honest "assistant not configured" fallback reply. */
  fallback?: boolean
}

/**
 * Self-contained buyer-facing chat widget for a single public listing.
 *
 * This is the exact component that would embed on a public listing page: it
 * only talks to the unauthenticated /public/concierge endpoint and renders
 * whatever the server returns. When the server replies with
 * `configured: false` we still show its text — it's the honest fallback
 * ("use the contact form"), not an error and not a fabricated answer.
 */
export function ConciergeWidget({
  agencySlug,
  propertyId,
}: {
  agencySlug: string
  propertyId: number
}) {
  const { send, isSending } = useConcierge(agencySlug, propertyId)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Hi! I can answer questions about this listing — price, rooms, surface, availability and features. Ask me anything, or share what you’re looking for and I’ll connect you with the agent.',
    },
  ])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, isSending])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const text = draft.trim()
    if (!text || isSending) return
    setError(null)
    setDraft('')
    setMessages((m) => [...m, { role: 'buyer', content: text }])
    try {
      const data = await send(text)
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: data.reply, fallback: !data.configured },
      ])
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Something went wrong reaching the assistant. Please try again in a moment.'
      setError(detail)
    }
  }

  return (
    <div className="flex h-[520px] flex-col overflow-hidden rounded-xl border bg-[var(--paper)]">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--clay-soft-strong)] text-[var(--clay)]">
          <Bot className="h-4 w-4" />
        </span>
        <div>
          <div className="text-sm font-medium">Listing assistant</div>
          <div className="text-xs text-muted-foreground">
            Answers from this listing’s details · available 24/7
          </div>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex items-end gap-2 ${
              m.role === 'buyer' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                m.role === 'buyer'
                  ? 'bg-[var(--clay)] text-white'
                  : 'bg-[var(--clay-soft-strong)] text-[var(--clay)]'
              }`}
            >
              {m.role === 'buyer' ? <User className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
            </span>
            <div
              className={`max-w-[78%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                m.role === 'buyer'
                  ? 'rounded-br-sm bg-[var(--clay)] text-white'
                  : m.fallback
                    ? 'rounded-bl-sm bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                    : 'rounded-bl-sm bg-muted text-foreground'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--clay-soft-strong)] text-[var(--clay)]">
              <Bot className="h-3 w-3" />
            </span>
            <div className="rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      <form onSubmit={submit} className="flex items-center gap-2 border-t p-3">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask about price, rooms, availability…"
          disabled={isSending}
          className="flex-1"
        />
        <Button
          type="submit"
          size="icon"
          disabled={!draft.trim() || isSending}
          className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <SendIcon className="h-4 w-4" />
          )}
        </Button>
      </form>
    </div>
  )
}

import { useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'

/**
 * Buyer-side conversational concierge (Phase F3).
 *
 * Talks to the PUBLIC, unauthenticated endpoint:
 *   POST /api/public/concierge/{agency_slug}/{property_id}
 *        body { session_id, message } -> { reply, configured, session_id }
 *
 * The backend is honest: when no AI provider is configured for the agency it
 * returns a real "use the contact form" reply with `configured: false` (HTTP
 * 200, NOT an error). We surface that text as a normal assistant message —
 * we never fabricate an answer here.
 */

export interface ConciergeReply {
  reply: string
  configured: boolean
  session_id: string
}

function makeSessionId(): string {
  // Stable, client-generated, opaque. Fits the backend's 64-char cap.
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return `cx-${c.randomUUID()}`
  return `cx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function useConcierge(agencySlug: string, propertyId: number) {
  // One session id for the lifetime of this hook instance (chat window).
  const sessionIdRef = useRef<string>(makeSessionId())

  const mutation = useMutation<ConciergeReply, unknown, string>({
    mutationFn: async (message: string) => {
      const res = await api.post<ConciergeReply>(
        `/public/concierge/${encodeURIComponent(agencySlug)}/${propertyId}`,
        { session_id: sessionIdRef.current, message },
      )
      return res.data
    },
  })

  return {
    sessionId: sessionIdRef.current,
    send: (message: string) => mutation.mutateAsync(message),
    isSending: mutation.isPending,
  }
}

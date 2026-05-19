import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './api'

/**
 * F6 · Multimodal listing creation  +  B3 · Voice commands  +  B4 · Email archive scan.
 *
 * These endpoints are honest about their failure modes:
 * - 503 → AI provider not configured for the agency
 * - 501 → server capability missing (ffmpeg / Whisper key)
 * - 422 → unusable input (no audio track, empty transcript, …)
 *
 * We surface `err.response.data.detail` verbatim instead of pretending the
 * call succeeded. The mutation rejects so the panel can render the message in
 * an alert rather than a fake transcript / draft.
 */

export interface VoiceAction {
  type: 'viewing' | 'task' | 'note'
  title: string
  detail: string
  when: string | null
  property_ref: string | null
}

export interface TranscriptOut {
  transcript: string
  /** Previewed only — applied explicitly via useApplyVoiceAction(). */
  actions: VoiceAction[]
}

export interface ApplyVoiceActionOut {
  kind: string
  id: number
  label: string
}

export interface ListingFromVideoOut {
  draft: Record<string, unknown>
  model: string
}

/** Pull the backend's honest `detail` string off an axios error. */
export function aiErrorDetail(err: unknown, fallback: string): string {
  const e = err as { response?: { data?: { detail?: unknown } } }
  const detail = e?.response?.data?.detail
  return typeof detail === 'string' && detail.trim() ? detail : fallback
}

/**
 * POST an audio clip (voice note) to /ai/voice-transcribe.
 * FormData is passed straight to axios so it sets the multipart boundary.
 */
export function useVoiceTranscribe() {
  return useMutation({
    mutationFn: async (file: File | Blob): Promise<TranscriptOut> => {
      const form = new FormData()
      const name = file instanceof File ? file.name : 'voice-note.webm'
      form.append('file', file, name)
      const res = await api.post<TranscriptOut>('/ai/voice-transcribe', form)
      return res.data
    },
    onError: (err) => {
      toast.error(aiErrorDetail(err, 'Voice transcription failed'))
    },
  })
}

/**
 * POST a walk-through video + a target language to /ai/listing-from-video.
 * Returns a structured property draft (or an honest 501/503/422 detail).
 */
export function useListingFromVideo() {
  return useMutation({
    mutationFn: async (vars: {
      file: File
      language: string
    }): Promise<ListingFromVideoOut> => {
      const form = new FormData()
      form.append('file', vars.file, vars.file.name)
      form.append('language', vars.language)
      const res = await api.post<ListingFromVideoOut>('/ai/listing-from-video', form)
      return res.data
    },
    onError: (err) => {
      toast.error(aiErrorDetail(err, 'Listing-from-video failed'))
    },
  })
}

/**
 * Apply ONE previewed voice action (the broker clicked its chip).
 * Creates a viewing / task / note on the server.
 */
export function useApplyVoiceAction() {
  return useMutation({
    mutationFn: async (
      action: VoiceAction & { contact_id?: number | null },
    ): Promise<ApplyVoiceActionOut> => {
      const res = await api.post<ApplyVoiceActionOut>('/ai/voice-actions/apply', action)
      return res.data
    },
    onSuccess: (d) => toast.success(`Created: ${d.label}`),
    onError: (err) => {
      toast.error(aiErrorDetail(err, 'Could not apply this action'))
    },
  })
}

export interface InboxScanOut {
  fetched: number
  created: number
  duplicates: number
  contacts_linked: number
  contacts_created: number
  recovered: number
  classified: number
  errors: string[]
}

/**
 * Run the email archive scan (B4). Synchronous on the server for the demo —
 * pulls the connected IMAP mailbox, classifies + links, recovers dormant
 * contacts/leads. Honest: returns errors[] if no IMAP credential is set.
 */
export function useInboxScan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (sinceDays: number): Promise<InboxScanOut> => {
      const res = await api.post<InboxScanOut>('/communications/inbox/scan', {
        since_days: sinceDays,
      })
      return res.data
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['inbox'] })
      qc.invalidateQueries({ queryKey: ['contacts'] })
      qc.invalidateQueries({ queryKey: ['leads'] })
      if (d.errors.length && d.created === 0) {
        toast.error(d.errors[0])
      } else {
        toast.success(
          `Scan complete — ${d.created} new, ${d.recovered} recovered`,
        )
      }
    },
    onError: (err) => {
      toast.error(aiErrorDetail(err, 'Email scan failed'))
    },
  })
}

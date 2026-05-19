import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'

export interface SignalSource {
  source: string
  status: string // "live" | "stub" | "gated"
  detail: string
  hits?: number
}

export interface Prospect {
  id: number
  address: string
  zip: string
  city: string
  owner_name: string
  score: number
  status: string
  signals_json: Record<string, any>
  lead_id: number | null
  created_at: string
  updated_at: string
}

export interface ScanResult {
  created: number
  note: string
  signal_sources: SignalSource[]
}

export interface DraftResult {
  draft: string
  configured: boolean
}

export interface ScanPayload {
  zip: string
  filters?: Record<string, any>
}

export function useProspects(status?: string) {
  return useQuery({
    queryKey: ['acquisition', 'prospects', status ?? 'all'],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (status) params.status = status
      const res = await api.get<Prospect[]>('/acquisition/prospects', { params })
      return res.data
    },
  })
}

export function useScan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: ScanPayload) => {
      const res = await api.post<ScanResult>('/acquisition/scan', payload)
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['acquisition', 'prospects'] })
      // Surface the backend's honest note verbatim (which sources are
      // live vs. stubbed/gated) — never hide it.
      if (data.created > 0) {
        toast.success(`${data.created} prospect(s) seeded`, {
          description: data.note,
          duration: 12000,
        })
      } else {
        toast.info('No new prospects', {
          description: data.note,
          duration: 12000,
        })
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Scan failed. Please retry.')
    },
  })
}

export function useDraftOutreach() {
  return useMutation({
    mutationFn: async (prospectId: number) => {
      const res = await api.post<DraftResult>(
        `/acquisition/${prospectId}/draft-outreach`,
      )
      return res.data
    },
    onSuccess: (data) => {
      if (!data.configured) {
        // Honest: the backend has no AI provider wired. Don't pretend.
        toast.warning('AI not configured', {
          description:
            'No AI provider is configured for this agency, so no outreach draft could be generated. Add an API key in Settings to enable AI drafting.',
          duration: 10000,
        })
      }
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.detail || 'Could not draft outreach. Please retry.',
      )
    },
  })
}

export function useConvertProspect() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (prospectId: number) => {
      const res = await api.post<Prospect>(`/acquisition/${prospectId}/convert`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['acquisition', 'prospects'] })
      qc.invalidateQueries({ queryKey: ['leads', 'kanban'] })
      qc.invalidateQueries({ queryKey: ['leads'] })
      toast.success('Converted to seller lead', {
        description: 'A seller contact and a mandate-acquisition lead were created.',
      })
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.detail || 'Could not convert prospect. Please retry.',
      )
    },
  })
}

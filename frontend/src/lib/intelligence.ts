import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'

// ---- Types — mirror backend/apps/intelligence/api.py schemas ----

export interface CmaResult {
  low: number
  mid: number
  high: number
  confidence: number
  narrative: string
  comparable_count: number
}

export interface OutcomesSummary {
  counts: Record<string, number>
  win_rate: number
  total_leads_decided: number
}

export interface RecomputeResult {
  created: Record<string, number>
  totals: Record<string, number>
}

const cmaKey = (propertyId: string | number) => ['intelligence', 'cma', String(propertyId)]
const outcomesKey = ['intelligence', 'outcomes', 'summary']

// ---- CMA ----

/** Latest CMA report for a property. 404 (no report yet) surfaces as query error. */
export function useCma(propertyId: string | number | undefined) {
  return useQuery<CmaResult>({
    queryKey: cmaKey(propertyId ?? ''),
    enabled: propertyId !== undefined && propertyId !== '',
    retry: false,
    queryFn: async () => {
      const res = await api.get<CmaResult>(`/intelligence/cma/${propertyId}`)
      return res.data
    },
  })
}

/** Compute (or refresh) a CMA, then refresh the cached latest-CMA query. */
export function useComputeCma(propertyId: string | number | undefined) {
  const qc = useQueryClient()
  return useMutation<CmaResult, any, void>({
    mutationFn: async () => {
      const res = await api.post<CmaResult>('/intelligence/cma', {
        property_id: Number(propertyId),
      })
      return res.data
    },
    onSuccess: (data) => {
      qc.setQueryData(cmaKey(propertyId ?? ''), data)
      qc.invalidateQueries({ queryKey: cmaKey(propertyId ?? '') })
      toast.success('Valuation computed', {
        description: `${data.comparable_count} comparable${data.comparable_count === 1 ? '' : 's'} used.`,
      })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not compute valuation. Please retry.')
    },
  })
}

// ---- Outcomes ----

export function useOutcomesSummary() {
  return useQuery<OutcomesSummary>({
    queryKey: outcomesKey,
    queryFn: async () => {
      const res = await api.get<OutcomesSummary>('/intelligence/outcomes/summary')
      return res.data
    },
  })
}

export function useRecomputeOutcomes() {
  const qc = useQueryClient()
  return useMutation<RecomputeResult, any, void>({
    mutationFn: async () => {
      const res = await api.post<RecomputeResult>('/intelligence/outcomes/recompute', {})
      return res.data
    },
    onSuccess: (data) => {
      const added = Object.values(data.created).reduce((a, b) => a + b, 0)
      qc.invalidateQueries({ queryKey: outcomesKey })
      toast.success('Outcomes recomputed', {
        description: added > 0 ? `${added} new outcome${added === 1 ? '' : 's'} derived.` : 'No new outcomes — already up to date.',
      })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not recompute outcomes. Please retry.')
    },
  })
}

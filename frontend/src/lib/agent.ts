import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'

export interface AgentAction {
  id: number
  kind: string
  status: string
  target_type: string
  target_id: number | null
  payload: Record<string, any>
  rationale: string
  confidence: number
  created_at: string
  executed_at: string | null
}

export interface RunResult {
  agency_id: number
  created: Record<string, number>
  total_proposed: number
}

const QUEUE_KEY = ['agent', 'queue'] as const

export function useAgentQueue() {
  return useQuery({
    queryKey: QUEUE_KEY,
    queryFn: async () => {
      const res = await api.get<AgentAction[]>('/agent/queue')
      return res.data
    },
  })
}

export function useRunAgent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<RunResult>('/agent/run')
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: QUEUE_KEY })
      const added = Object.values(data.created ?? {}).reduce((a, b) => a + b, 0)
      toast.success(
        added > 0
          ? `Copilot proposed ${added} new action${added === 1 ? '' : 's'}`
          : 'Copilot found nothing new',
      )
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not run copilot.')
    },
  })
}

export function useApproveAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await api.post<AgentAction>(`/agent/actions/${id}/approve`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUEUE_KEY })
      toast.success('Approved — saved as draft (nothing sent)')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not approve action.')
    },
  })
}

export function useRejectAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await api.post<AgentAction>(`/agent/actions/${id}/reject`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUEUE_KEY })
      toast.success('Action dismissed')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not reject action.')
    },
  })
}

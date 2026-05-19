/**
 * Leadgen mutations — landing pages, magnets, funnels.
 *
 * All mutations follow the same pattern as src/lib/mutations.ts:
 * useMutation + toast + queryKey invalidation.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './api'

// ---------------------------------------------------------------------------
// Landing pages
// ---------------------------------------------------------------------------

export function useCreateLandingPage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: {
      slug: string
      title: string
      blocks_json: unknown[]
      lead_magnet_id: number | null
      active: boolean
    }) => api.post('/leadgen/pages', payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leadgen', 'pages'] })
      qc.invalidateQueries({ queryKey: ['leadgen', 'dashboard'] })
      toast.success('Landing page created')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not create landing page.')
    },
  })
}

export function useDeleteLandingPage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete(`/leadgen/pages/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leadgen', 'pages'] })
      qc.invalidateQueries({ queryKey: ['leadgen', 'dashboard'] })
      toast.success('Landing page deleted')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not delete landing page.')
    },
  })
}

// ---------------------------------------------------------------------------
// Lead magnets
// ---------------------------------------------------------------------------

export function useCreateMagnet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: {
      kind: string
      title: string
      description: string
      url: string
      active: boolean
    }) => api.post('/leadgen/magnets', payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leadgen', 'magnets'] })
      qc.invalidateQueries({ queryKey: ['leadgen', 'dashboard'] })
      toast.success('Lead magnet created')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not create lead magnet.')
    },
  })
}

export function useDeleteMagnet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete(`/leadgen/magnets/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leadgen', 'magnets'] })
      qc.invalidateQueries({ queryKey: ['leadgen', 'dashboard'] })
      toast.success('Lead magnet deleted')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not delete lead magnet.')
    },
  })
}

// ---------------------------------------------------------------------------
// Funnels
// ---------------------------------------------------------------------------

export function useCreateFunnel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: {
      name: string
      trigger: string
      steps_json: unknown[]
      active: boolean
    }) => api.post('/leadgen/funnels', payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leadgen', 'funnels'] })
      qc.invalidateQueries({ queryKey: ['leadgen', 'dashboard'] })
      toast.success('Funnel created')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not create funnel.')
    },
  })
}

export function useDeleteFunnel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete(`/leadgen/funnels/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leadgen', 'funnels'] })
      qc.invalidateQueries({ queryKey: ['leadgen', 'dashboard'] })
      toast.success('Funnel deleted')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not delete funnel.')
    },
  })
}

export function useAdvanceFunnel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      api.post(`/leadgen/funnels/${id}/advance`).then((r) => r.data),
    onSuccess: (data: { advanced: number; completed: number; failed: number }) => {
      qc.invalidateQueries({ queryKey: ['leadgen', 'funnels'] })
      qc.invalidateQueries({ queryKey: ['leadgen', 'dashboard'] })
      const msg =
        data.advanced + data.completed > 0
          ? `Advanced ${data.advanced} run(s), completed ${data.completed}`
          : 'No runs due right now'
      toast.success(msg)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not advance funnel.')
    },
  })
}

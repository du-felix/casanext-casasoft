import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './api'

interface CreateOptions {
  invalidates: string[][] // list of queryKeys to invalidate
  successMessage?: string
}

function buildCreateHook<TIn, TOut>(path: string, opts: CreateOptions) {
  return function useCreate() {
    const qc = useQueryClient()
    return useMutation({
      mutationFn: async (payload: TIn) => {
        const res = await api.post<TOut>(path, payload)
        return res.data
      },
      onSuccess: () => {
        opts.invalidates.forEach((k) => qc.invalidateQueries({ queryKey: k }))
        if (opts.successMessage) toast.success(opts.successMessage)
      },
      onError: (err: any) => {
        toast.error(err?.response?.data?.detail || 'Could not save. Please retry.')
      },
    })
  }
}

export const useCreateProperty = buildCreateHook<any, any>('/properties/', {
  invalidates: [['properties'], ['palette', 'properties']],
  successMessage: 'Property created',
})

export const useCreateContact = buildCreateHook<any, any>('/contacts/', {
  invalidates: [['contacts'], ['palette', 'contacts']],
  successMessage: 'Contact created',
})

export const useCreateLead = buildCreateHook<any, any>('/leads/', {
  invalidates: [['leads', 'kanban'], ['leads']],
  successMessage: 'Lead added to pipeline',
})

export const useCreateViewing = buildCreateHook<any, any>('/viewings/', {
  invalidates: [['viewings'], ['viewings', 'upcoming']],
  successMessage: 'Viewing scheduled',
})

export const useCreateTask = buildCreateHook<any, any>('/tasks/', {
  invalidates: [['tasks']],
  successMessage: 'Task created',
})

export function useUpdateLeadStage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { id: number; stage: string }) => {
      const res = await api.patch(`/leads/${payload.id}/stage`, { stage: payload.stage })
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads', 'kanban'] })
      qc.invalidateQueries({ queryKey: ['dashboard', 'stats'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not move lead.')
    },
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      const res = await api.patch('/auth/me', payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user'] })
      toast.success('Profile saved')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not save profile.')
    },
  })
}

export function useUpdateAgency() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      const res = await api.patch('/agencies/me', payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agency'] })
      toast.success('Agency details saved')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not save agency.')
    },
  })
}

export function useBulkDeleteProperties() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: number[]) => {
      const res = await api.post('/properties/bulk/delete', { ids })
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['properties'] })
      toast.success(data.detail)
    },
  })
}

export function useBulkStatusProperties() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, status }: { ids: number[]; status: string }) => {
      const res = await api.post('/properties/bulk/status', { ids, status })
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['properties'] })
      toast.success(data.detail)
    },
  })
}

export function useDuplicateProperty() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await api.post(`/properties/${id}/duplicate`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['properties'] })
      toast.success('Property duplicated')
    },
  })
}

export function useDeleteProperty() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await api.delete(`/properties/${id}`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['properties'] })
      toast.success('Property deleted')
    },
  })
}

export function useBulkDeleteContacts() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: number[]) => {
      const res = await api.post('/contacts/bulk/delete', { ids })
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['contacts'] })
      toast.success(data.detail)
    },
  })
}

export function useBulkTagContacts() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, tag }: { ids: number[]; tag: string }) => {
      const res = await api.post('/contacts/bulk/tag', { ids, tag })
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['contacts'] })
      toast.success(data.detail)
    },
  })
}

export function useDeleteContact() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await api.delete(`/contacts/${id}`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contacts'] })
      toast.success('Contact deleted')
    },
  })
}

export function useCreateActivity(contactId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { kind: string; title: string; body?: string }) => {
      const res = await api.post(`/contacts/${contactId}/activities`, payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contact', String(contactId)] })
      toast.success('Activity logged')
    },
  })
}

export function useGenerateExpose() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      property_id: number
      language?: string
      tone?: string
    }) => {
      const res = await api.post('/documents/generate-expose', payload)
      return res.data as {
        id: number
        name: string
        file_url: string
        ai_used: boolean
        ai_model: string
        marketing_copy: string
      }
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['documents'] })
      qc.invalidateQueries({ queryKey: ['ai', 'usage-stats'] })
      toast.success('Exposé generated', {
        description: data.ai_used
          ? `AI copy via ${data.ai_model}. PDF saved to Documents.`
          : 'PDF saved to Documents (AI not configured — used the listing description).',
      })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not generate the exposé.')
    },
  })
}

export function useCreateSearchProfile(contactId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post(`/contacts/${contactId}/search-profiles`, payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contact', String(contactId)] })
      toast.success('Search profile added')
    },
  })
}

// ---------- Mandates (A4) ----------------------------------------------------

export const useCreateMandate = buildCreateHook<any, any>('/mandates/', {
  invalidates: [['mandates']],
  successMessage: 'Mandate created',
})

export function useGenerateOwnerReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (mandateId: number) => {
      const res = await api.post(`/mandates/${mandateId}/report`)
      return res.data as {
        document_id: number
        name: string
        file_url: string
        period_start: string
        period_end: string
        inquiries: number
        viewings: number
      }
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['mandates'] })
      qc.invalidateQueries({ queryKey: ['documents'] })
      toast.success(
        `Quarterly report generated (${data.inquiries} inquiries, ${data.viewings} viewings)`,
      )
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not generate report.')
    },
  })
}

export function useMintOwnerLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (mandateId: number) => {
      const res = await api.post(`/mandates/${mandateId}/owner-link`)
      return res.data as { token: string; url: string; expires_at: string }
    },
    onSuccess: async (data) => {
      qc.invalidateQueries({ queryKey: ['mandates'] })
      const fullUrl = `${window.location.origin}${data.url}`
      try {
        await navigator.clipboard.writeText(fullUrl)
        toast.success('Magic-link generated and copied to clipboard')
      } catch {
        toast.success('Magic-link generated')
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not mint owner link.')
    },
  })
}

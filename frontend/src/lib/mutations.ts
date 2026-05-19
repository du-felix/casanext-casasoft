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

// ---------- Campaign mutations -----------------------------------------------

export function useCreateCampaign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { name: string; subject: string; body: string; recipient_filter: Record<string, any> }) => {
      const res = await api.post('/communications/campaigns', payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] })
      toast.success('Campaign created')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not create campaign.')
    },
  })
}

export function useUpdateCampaign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: number; name?: string; subject?: string; body?: string; recipient_filter?: Record<string, any> }) => {
      const res = await api.patch(`/communications/campaigns/${id}`, payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] })
      toast.success('Campaign saved')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not save campaign.')
    },
  })
}

export function useSendCampaign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await api.post(`/communications/campaigns/${id}/send`)
      return res.data as { ok: boolean; email_not_configured: boolean; recipients: number; status: string }
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['campaigns'] })
      if (data.email_not_configured) {
        toast.info(`Campaign saved as draft — connect an email integration to send to ${data.recipients} recipients.`)
      } else {
        toast.success(`Campaign sent to ${data.recipients} recipients`)
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not send campaign.')
    },
  })
}

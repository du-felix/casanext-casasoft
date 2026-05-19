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

// ── 2FA mutations ──────────────────────────────────────────────────────────

export function use2FAEnroll() {
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<{ secret: string; otpauth_uri: string }>('/auth/2fa/enroll')
      return res.data
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not start 2FA enrolment.')
    },
  })
}

export function use2FAVerify() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (code: string) => {
      const res = await api.post('/auth/2fa/verify', { code })
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user'] })
      toast.success('Two-factor authentication enabled.')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Invalid code.')
    },
  })
}

export function use2FADisable() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (code: string) => {
      const res = await api.post('/auth/2fa/disable', { code })
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user'] })
      toast.success('Two-factor authentication disabled.')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Invalid code.')
    },
  })
}

// ── Tag manager mutations ──────────────────────────────────────────────────

export function useRenameTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { old: string; new: string }) => {
      const res = await api.post('/contacts/tags/rename', payload)
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['contacts', 'tags'] })
      qc.invalidateQueries({ queryKey: ['contacts'] })
      toast.success(data.detail)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not rename tag.')
    },
  })
}

export function useMergeTags() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { sources: string[]; target: string }) => {
      const res = await api.post('/contacts/tags/merge', payload)
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['contacts', 'tags'] })
      qc.invalidateQueries({ queryKey: ['contacts'] })
      toast.success(data.detail)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not merge tags.')
    },
  })
}

export function useDeleteTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (tag: string) => {
      const res = await api.post('/contacts/tags/delete', { tag })
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['contacts', 'tags'] })
      qc.invalidateQueries({ queryKey: ['contacts'] })
      toast.success(data.detail)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not delete tag.')
    },
  })
}

// ── Developer / Open Integration API ──────────────────────────────────────

export function useCreateApiKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { name: string; scopes: string[] }) => {
      const res = await api.post('/developer/keys', payload)
      return res.data as { id: number; name: string; prefix: string; scopes: string[]; key: string; created_at: string }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'keys'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not generate API key.')
    },
  })
}

export function useRevokeApiKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await api.delete(`/developer/keys/${id}`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'keys'] })
      toast.success('API key revoked')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not revoke key.')
    },
  })
}

export function useCreateWebhook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { url: string; events: string[] }) => {
      const res = await api.post('/developer/webhooks', payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'webhooks'] })
      toast.success('Webhook created')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not create webhook.')
    },
  })
}

export function useDeleteWebhook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await api.delete(`/developer/webhooks/${id}`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'webhooks'] })
      toast.success('Webhook deleted')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not delete webhook.')
    },
  })
}

// ---- A4: Mandates ---------------------------------------------------------

export function useCreateMandate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await api.post('/mandates/', payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['mandates'] })
      toast.success('Mandate created')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not create mandate.')
    },
  })
}

export function useGenerateOwnerReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (mandateId: number) => {
      const res = await api.post(`/mandates/${mandateId}/report`)
      return res.data as { document_id: number; download_url: string }
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['documents'] })
      window.open(`${api.defaults.baseURL}/documents/${data.document_id}/download`, '_blank')
      toast.success('Owner report generated')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Report generation failed.')
    },
  })
}

export function useMintOwnerLink() {
  return useMutation({
    mutationFn: async (mandateId: number) => {
      const res = await api.post(`/mandates/${mandateId}/owner-link`)
      return res.data as { path: string }
    },
    onSuccess: async (data) => {
      const url = `${window.location.origin}${data.path}`
      try {
        await navigator.clipboard.writeText(url)
        toast.success('Owner magic-link copied to clipboard')
      } catch {
        toast.success(`Owner link: ${url}`)
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not mint owner link.')
    },
  })
}

// ---- A5: Campaigns --------------------------------------------------------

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

// ---- E4: Mortgages + DSG self-service -------------------------------------

export function useCreateMortgage(contactId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      lender?: string
      amount?: number | null
      rate?: number | null
      term_end?: string | null
      notes?: string
    }) => {
      const res = await api.post(`/contacts/${contactId}/mortgages`, payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['mortgages', contactId] })
      toast.success('Mortgage added')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not save mortgage.')
    },
  })
}

export function useUpdateMortgage(contactId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: {
      id: number
      lender?: string
      amount?: number | null
      rate?: number | null
      term_end?: string | null
      notes?: string
    }) => {
      const res = await api.patch(`/contacts/${contactId}/mortgages/${id}`, payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['mortgages', contactId] })
      toast.success('Mortgage updated')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not update mortgage.')
    },
  })
}

export function useDeleteMortgage(contactId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (mortgageId: number) => {
      const res = await api.delete(`/contacts/${contactId}/mortgages/${mortgageId}`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['mortgages', contactId] })
      toast.success('Mortgage deleted')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not delete mortgage.')
    },
  })
}

export function useMintDsgToken(contactId: number) {
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<{ token: string; url: string }>(
        `/contacts/${contactId}/dsg-token`,
      )
      return res.data
    },
    onSuccess: (data) => {
      const fullUrl = `${window.location.origin}/api${data.url}`
      navigator.clipboard.writeText(fullUrl).catch(() => {})
      toast.success('Self-service link copied to clipboard', {
        description: 'Contact can use this link to review and update their data.',
      })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not generate link.')
    },
  })
}

// G3 — agency website theme
export function useSaveWebsiteTheme() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      accent?: string
      palette_json?: Record<string, unknown>
      font?: string
      layout?: string
      hero_copy?: string
    }) => {
      const res = await api.put('/website/theme', payload)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['website', 'theme'] })
      toast.success('Website theme saved')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not save website theme.')
    },
  })
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './api'
import type {
  PropertyListItem,
  SmartListingPersona,
  SmartListingPublic,
  WebsiteSettings,
} from './types'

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

// ---------- A3 · Auto-responder --------------------------------------------

export function useUpsertAutoResponderRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      intent: string
      enabled: boolean
      auto_send: boolean
      template_id: number | null
      tone: string
    }) => (await api.put('/communications/autoresponder-rules', payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['communications', 'autoresponder-rules'] })
      toast.success('Auto-responder rule saved')
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.detail || 'Could not save rule'),
  })
}

export function useAutoDraftMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) =>
      (await api.post<{ ok: boolean; drafted: boolean; draft_id: number | null; draft_body: string; reason: string }>(
        `/communications/inbox/${id}/auto-draft`,
      )).data,
    onSuccess: (data, id) => {
      qc.invalidateQueries({ queryKey: ['inbox'] })
      qc.invalidateQueries({ queryKey: ['inbox', 'detail', id] })
      if (data.drafted) toast.success(`AI draft ready — ${data.reason}`)
      else toast.message(data.reason)
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.detail || 'Could not auto-draft'),
  })
}

// ---------- A5 · Campaigns --------------------------------------------------

export function useCreateCampaign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Record<string, any>) =>
      (await api.post('/communications/campaigns', payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] })
      toast.success('Campaign created')
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.detail || 'Could not create campaign'),
  })
}

export function useUpdateCampaign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Record<string, any> }) =>
      (await api.patch(`/communications/campaigns/${id}`, payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] })
      toast.success('Campaign saved')
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.detail || 'Could not save campaign'),
  })
}

export function useDraftCampaignContent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) =>
      (await api.post<{ subject: string; body: string; model: string; ai: boolean }>(
        `/communications/campaigns/${id}/draft-content`,
      )).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] })
      toast.success('AI generated the campaign copy')
    },
    onError: (err: any) => {
      const detail = err?.response?.data?.detail
      if (err?.response?.status === 503) toast.error(detail || 'AI not configured')
      else toast.error(detail || 'AI request failed')
    },
  })
}

export function useSendCampaign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) =>
      (await api.post<{ ok: boolean; status: string; sent_count: number; recipient_count: number; sent: boolean; reason: string }>(
        `/communications/campaigns/${id}/send`,
      )).data,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['campaigns'] })
      if (data.sent) toast.success(data.reason)
      else toast.message(data.reason)
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.detail || 'Could not send campaign'),
  })
}

// ---------- Social publishing (C2) ------------------------------------------

/** Lightweight property picker for the social-post dialog. */
export function usePropertyOptions() {
  return useQuery({
    queryKey: ['properties', { social: true }],
    queryFn: async (): Promise<PropertyListItem[]> => {
      const res = await api.get<{ items: PropertyListItem[]; count: number }>(
        '/properties/',
        { params: { limit: 100 } },
      )
      return res.data.items
    },
    staleTime: 60_000,
  })
}

export interface SocialPostResult {
  ok: boolean
  status: string
  message: string
  channel: string
  caption: string
  image_url: string | null
  ai_used: boolean
  ai_model: string
}

export function useSocialPost() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      property_id: number
      channel: string
      language?: string
      caption?: string
    }) => {
      const { property_id, ...body } = payload
      const res = await api.post<SocialPostResult>(
        `/integrations/social/${property_id}/post`,
        body,
      )
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['integrations'] })
      qc.invalidateQueries({ queryKey: ['ai', 'usage-stats'] })
      if (data.ok) toast.success(data.message)
      else if (data.status === 'not_configured') toast.message(data.message)
      else toast.error(data.message)
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.detail || 'Could not post to social'),
  })
}

// ---------- Smart Listing (C1) ----------------------------------------------

/**
 * Loads (and warms) the persona-tailored public listing payload. Hits the
 * same PUBLIC endpoint the visitor page uses, so the in-app preview is the
 * real thing — not a mock. Each call also bumps the server view counter, so
 * we only fetch when a property + persona is actually selected.
 */
export function useSmartListingPreview(
  agencySlug: string | undefined,
  propertyId: number | null,
  persona: SmartListingPersona,
) {
  return useQuery<SmartListingPublic>({
    queryKey: ['smart-listing', agencySlug, propertyId, persona],
    enabled: Boolean(agencySlug && propertyId),
    retry: 0,
    queryFn: async () => {
      const res = await api.get<SmartListingPublic>(
        `/public/listing/${encodeURIComponent(
          agencySlug as string,
        )}/${propertyId}`,
        { params: { persona } },
      )
      return res.data
    },
  })
}

/* ------------------------------------------------------------------ */
/* D1 — Public GEO website settings                                    */
/* ------------------------------------------------------------------ */

/** Current agency's public-website configuration. */
export function useWebsiteSettings() {
  return useQuery<WebsiteSettings>({
    queryKey: ['website-settings'],
    queryFn: async () =>
      (await api.get<WebsiteSettings>('/agencies/website-settings')).data,
  })
}

/** PATCH the public-website configuration (toggle, bio, FAQ, listing mode). */
export function useUpdateWebsiteSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Partial<WebsiteSettings>) => {
      const res = await api.patch<WebsiteSettings>(
        '/agencies/website-settings',
        payload,
      )
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['website-settings'] })
      toast.success('Public website settings saved')
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.detail || 'Could not save website settings.',
      )
    },
  })
}

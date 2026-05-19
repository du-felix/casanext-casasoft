import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './api'

export type IntegrationKind =
  | 'portal'
  | 'email'
  | 'ai'
  | 'valuation'
  | 'photography'
  | 'esign'
  | 'accounting'
  | 'tour'
  | 'social'
  | 'connector'
  | 'other'

export type IntegrationStatus = 'not_configured' | 'configured' | 'error'

export interface IntegrationField {
  key: string
  label: string
  type: 'text' | 'password' | 'number'
  required?: boolean
  placeholder?: string
}

export interface Integration {
  slug: string
  name: string
  kind: IntegrationKind
  description: string
  docs_url: string
  requires_api_key: boolean
  requires_oauth: boolean
  requires_imap: boolean
  config_schema: IntegrationField[]
  adapter_status: 'ready' | 'stub'
  status: IntegrationStatus
  last_synced_at: string | null
  last_error: string
}

export function useIntegrations() {
  return useQuery({
    queryKey: ['integrations'],
    queryFn: async (): Promise<Integration[]> => {
      const res = await api.get<Integration[]>('/integrations/')
      return res.data
    },
    staleTime: 30_000,
  })
}

export function useIntegration(slug: string) {
  return useQuery({
    queryKey: ['integrations', slug],
    queryFn: async (): Promise<Integration> => {
      const res = await api.get<Integration>(`/integrations/${slug}/`)
      return res.data
    },
    enabled: !!slug,
  })
}

/** Lightweight read used by IntegrationGate. Returns null while loading. */
export function useIntegrationStatus(slug: string): {
  loading: boolean
  integration: Integration | null
  configured: boolean
} {
  const { data, isLoading } = useIntegrations()
  const integration = data?.find((i) => i.slug === slug) ?? null
  return {
    loading: isLoading,
    integration,
    configured: integration?.status === 'configured',
  }
}

export function useUpsertIntegration() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ slug, config }: { slug: string; config: Record<string, unknown> }) => {
      const res = await api.put<Integration>(`/integrations/${slug}/`, { config })
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['integrations'] })
      toast.success('Credentials saved')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not save credentials')
    },
  })
}

export function useDisconnectIntegration() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (slug: string) => {
      const res = await api.delete<Integration>(`/integrations/${slug}/`)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['integrations'] })
      toast.success('Disconnected')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not disconnect')
    },
  })
}

export function useTestIntegration() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (slug: string) => {
      const res = await api.post<{ ok: boolean; message: string }>(`/integrations/${slug}/test`)
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['integrations'] })
      if (data.ok) toast.success(data.message || 'Connection works')
      else toast.error(data.message || 'Test failed')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Test request failed')
    },
  })
}

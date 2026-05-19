import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './api'

// --- types ------------------------------------------------------------------

export interface Capabilities {
  scopes: string[]
  events: string[]
  openapi_url: string
  docs_url: string
  connectors: string[]
}

export interface ApiKeyRow {
  id: number
  name: string
  key_suffix: string
  scopes: string[]
  revoked: boolean
  last_used: string | null
  created_at: string
}

export interface ApiKeyCreated extends ApiKeyRow {
  plaintext: string
}

export interface WebhookRow {
  id: number
  url: string
  events: string[]
  active: boolean
  created_at: string
  last_delivery_at: string | null
  last_status: string
  failure_count: number
}

export interface WebhookCreated extends WebhookRow {
  secret: string
}

export interface ConnectorMappingRow {
  id: number
  connector_slug: string
  resource: string
  direction: string
  field_map: Record<string, string>
  enabled: boolean
  last_synced_at: string | null
  last_error: string
}

export interface ConnectorRow {
  slug: string
  name: string
  credential_status: 'not_configured' | 'configured' | 'error'
  mappings: ConnectorMappingRow[]
}

// --- queries ----------------------------------------------------------------

export function useCapabilities() {
  return useQuery({
    queryKey: ['developer', 'capabilities'],
    queryFn: async () => (await api.get<Capabilities>('/developer/capabilities')).data,
  })
}

export function useApiKeys() {
  return useQuery({
    queryKey: ['developer', 'keys'],
    queryFn: async () => (await api.get<ApiKeyRow[]>('/developer/keys')).data,
  })
}

export function useWebhooks() {
  return useQuery({
    queryKey: ['developer', 'webhooks'],
    queryFn: async () => (await api.get<WebhookRow[]>('/developer/webhooks')).data,
  })
}

export function useConnectors() {
  return useQuery({
    queryKey: ['developer', 'connectors'],
    queryFn: async () => (await api.get<ConnectorRow[]>('/developer/connectors')).data,
  })
}

// --- mutations (mutations.ts pattern) ---------------------------------------

export function useCreateApiKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { name: string; scopes: string[] }) =>
      (await api.post<ApiKeyCreated>('/developer/keys', payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'keys'] })
      toast.success('API key created — copy it now, it is shown only once')
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Could not create key'),
  })
}

export function useRevokeApiKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) =>
      (await api.post(`/developer/keys/${id}/revoke`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'keys'] })
      toast.success('Key revoked')
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Could not revoke key'),
  })
}

export function useDeleteApiKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => (await api.delete(`/developer/keys/${id}`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'keys'] })
      toast.success('Key deleted')
    },
  })
}

export function useCreateWebhook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { url: string; events: string[]; active: boolean }) =>
      (await api.post<WebhookCreated>('/developer/webhooks', payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'webhooks'] })
      toast.success('Webhook created — copy the signing secret now')
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Could not create webhook'),
  })
}

export function useDeleteWebhook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => (await api.delete(`/developer/webhooks/${id}`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'webhooks'] })
      toast.success('Webhook deleted')
    },
  })
}

export function useTestWebhook() {
  return useMutation({
    mutationFn: async (id: number) =>
      (await api.post<{ ok: boolean; delivered: number; message: string }>(
        `/developer/webhooks/${id}/test`,
      )).data,
    onSuccess: (d) => (d.ok ? toast.success(d.message) : toast.error(d.message)),
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Test failed'),
  })
}

export function useSyncConnector() {
  return useMutation({
    mutationFn: async (slug: string) =>
      (await api.post<{ ok: boolean; message: string }>(
        `/developer/connectors/${slug}/sync`,
      )).data,
    onSuccess: (d) => (d.ok ? toast.success(d.message) : toast.error(d.message)),
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Sync failed'),
  })
}

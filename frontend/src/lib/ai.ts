import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './api'

export interface UsageStats {
  total_calls: number
  prompt_tokens: number
  completion_tokens: number
  by_endpoint: Record<string, number>
  hours_saved_est: number
  configured: boolean
}

export function useAIUsage() {
  return useQuery({
    queryKey: ['ai', 'usage-stats'],
    queryFn: async (): Promise<UsageStats> => {
      const res = await api.get<UsageStats>('/ai/usage-stats')
      return res.data
    },
    staleTime: 15_000,
  })
}

interface SmartReplyIn {
  thread_text: string
  tone?: string
  language?: string
}
interface SmartReplyOut {
  reply: string
  model: string
}
export function useSmartReply() {
  return useMutation({
    mutationFn: async (payload: SmartReplyIn): Promise<SmartReplyOut> => {
      const res = await api.post<SmartReplyOut>('/ai/smart-reply', payload)
      return res.data
    },
    onError: (err: any) => {
      const detail = err?.response?.data?.detail
      if (err?.response?.status === 503) {
        toast.error(detail || 'AI not configured')
      } else {
        toast.error(detail || 'AI request failed')
      }
    },
  })
}

interface TranslateIn {
  text: string
  target_languages?: string[]
}
interface TranslateOut {
  translations: Record<string, string>
  model: string
}
export function useTranslate() {
  return useMutation({
    mutationFn: async (payload: TranslateIn): Promise<TranslateOut> => {
      const res = await api.post<TranslateOut>('/ai/translate', payload)
      return res.data
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Translate failed')
    },
  })
}

interface ExtractIn {
  text: string
}
interface ExtractOut {
  draft: Record<string, unknown>
  model: string
}
export function useExtractListing() {
  return useMutation({
    mutationFn: async (payload: ExtractIn): Promise<ExtractOut> => {
      const res = await api.post<ExtractOut>('/ai/extract-listing', payload)
      return res.data
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Extraction failed')
    },
  })
}

export interface MatchRow {
  contact_id: number
  contact_name: string
  contact_email: string
  search_profile_id: number | null
  search_profile_title: string
  score: number
  rationale: string
}

export interface MatchOut {
  property_id: number
  property_title: string
  matches: MatchRow[]
  ai_rationales: boolean
}

export function useMatchBuyer() {
  return useMutation({
    mutationFn: async (vars: { property_id: number; rerank_with_ai?: boolean }): Promise<MatchOut> => {
      const res = await api.post<MatchOut>('/ai/match-buyer', vars)
      return res.data
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Matching failed')
    },
  })
}

export function usePropertyMatches(propertyId: number | null | undefined) {
  return useQuery({
    queryKey: ['ai', 'matches', propertyId],
    queryFn: async (): Promise<MatchOut> => {
      const res = await api.get<MatchOut>(`/ai/matches/${propertyId}`)
      return res.data
    },
    enabled: !!propertyId,
  })
}

export function useExtractListingPdf() {
  return useMutation({
    mutationFn: async (file: File): Promise<ExtractOut> => {
      const form = new FormData()
      form.append('file', file)
      const res = await api.post<ExtractOut>('/ai/extract-listing-pdf', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return res.data
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'PDF extraction failed')
    },
  })
}

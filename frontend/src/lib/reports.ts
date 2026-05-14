import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export interface RevenuePoint {
  month: string
  value: number
  deals: number
}
export interface SourceRow {
  source: string
  count: number
}
export interface AgentRow {
  user_id: number | null
  name: string
  leads_open: number
  leads_won: number
  leads_lost: number
  viewings: number
  pipeline_value: number
}
export interface DomBucket {
  bucket: string
  count: number
}
export interface PortalRow {
  portal: string
  active: number
  queued: number
  error: number
  views: number | null
  leads: number | null
}

export function useReportRevenue(months = 12) {
  return useQuery({
    queryKey: ['reports', 'revenue', months],
    queryFn: async () => {
      const res = await api.get<RevenuePoint[]>(`/reports/revenue?months=${months}`)
      return res.data
    },
  })
}
export function useReportSources() {
  return useQuery({
    queryKey: ['reports', 'sources'],
    queryFn: async () => {
      const res = await api.get<SourceRow[]>('/reports/sources')
      return res.data
    },
  })
}
export function useReportAgents() {
  return useQuery({
    queryKey: ['reports', 'agents'],
    queryFn: async () => {
      const res = await api.get<AgentRow[]>('/reports/agent-performance')
      return res.data
    },
  })
}
export function useReportDom() {
  return useQuery({
    queryKey: ['reports', 'dom'],
    queryFn: async () => {
      const res = await api.get<DomBucket[]>('/reports/days-on-market')
      return res.data
    },
  })
}
export function useReportPortals() {
  return useQuery({
    queryKey: ['reports', 'portals'],
    queryFn: async () => {
      const res = await api.get<PortalRow[]>('/reports/portal-performance')
      return res.data
    },
  })
}

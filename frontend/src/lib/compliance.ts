import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'

// --------------------------------------------------------------------------- //
// Shapes — mirror backend/apps/compliance/api.py
// --------------------------------------------------------------------------- //
export type LexKollerRisk = 'none' | 'review' | 'restricted' | string

export interface LexKollerIn {
  nationality: string
  residency_permit?: string
  property_type?: string
  intended_use?: string
}

export interface LexKollerOut {
  risk: LexKollerRisk
  rule: string
  permits: string[]
  explanation: string
  disclaimer: string
}

export interface KycCheck {
  id: number
  contact_id: number
  status: string
  risk_level: string
  pep_flag: boolean
  notes: string
  checked_at: string | null
  created_at: string
}

export interface KycOut {
  kyc: KycCheck
  screening: { hit: boolean; source: string }
}

export interface ConsentRecord {
  id: number
  contact_id: number
  kind: string
  granted: boolean
  source: string
  created_at: string
}

export interface ComplianceContact {
  contact_id: number
  contact_name: string
  kyc: KycCheck | null
  kyc_history: KycCheck[]
  consents: ConsentRecord[]
}

// --------------------------------------------------------------------------- //
// Hooks
// --------------------------------------------------------------------------- //
export function useLexKoller() {
  return useMutation({
    mutationFn: async (payload: LexKollerIn) => {
      const res = await api.post<LexKollerOut>('/compliance/lexkoller', payload)
      return res.data
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not run Lex Koller pre-screen.')
    },
  })
}

export function useKyc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { contact_id: number }) => {
      const res = await api.post<KycOut>('/compliance/kyc', payload)
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['compliance', 'contact', data.kyc.contact_id] })
      toast.success('KYC check completed')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not run KYC check.')
    },
  })
}

export function useConsent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      contact_id: number
      kind: string
      granted: boolean
      source?: string
    }) => {
      const res = await api.post<ConsentRecord>('/compliance/consent', payload)
      return res.data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['compliance', 'contact', data.contact_id] })
      toast.success(data.granted ? 'Consent recorded' : 'Consent revocation recorded')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not record consent.')
    },
  })
}

export function useComplianceContact(id: number | null) {
  return useQuery({
    queryKey: ['compliance', 'contact', id],
    enabled: id != null,
    queryFn: async () => {
      const res = await api.get<ComplianceContact>(`/compliance/contact/${id}`)
      return res.data
    },
  })
}

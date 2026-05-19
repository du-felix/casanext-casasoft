import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Upload, FileText, FileCheck2, Download, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, API_BASE } from '@/lib/api'
import { useGenerateExpose } from '@/lib/mutations'
import type { Document, PropertyListItem } from '@/lib/types'
import { formatDate, formatNumber } from '@/lib/utils'

const KIND_LABELS: Record<string, string> = {
  expose: 'Exposé',
  contract: 'Contract',
  viewing_protocol: 'Viewing protocol',
  handover: 'Handover',
  id: 'ID document',
  floor_plan: 'Floor plan',
  certificate: 'Certificate',
  invoice: 'Invoice',
  other: 'Other',
}

function fileHref(d: Document): string | null {
  if (!d.file_url) return null
  if (/^https?:\/\//.test(d.file_url)) return d.file_url
  // Stored FileField → /media/... ; API_BASE is "/api" in dev, absolute in prod.
  const origin = API_BASE.startsWith('http') ? new URL(API_BASE).origin : ''
  return `${origin}${d.file_url}`
}

export function DocumentsList() {
  const [kind, setKind] = useState<string>('all')
  const [genOpen, setGenOpen] = useState(false)
  const [genProperty, setGenProperty] = useState<string>('')
  const [genLang, setGenLang] = useState('de')
  const [genTone, setGenTone] = useState('professional')
  const fileInput = useRef<HTMLInputElement>(null)
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['documents', kind],
    queryFn: async () => {
      const params: Record<string, string> = { limit: '200' }
      if (kind !== 'all') params.kind = kind
      const res = await api.get<{ items: Document[]; count: number }>('/documents/', { params })
      return res.data
    },
  })

  const properties = useQuery({
    queryKey: ['properties', 'picker'],
    enabled: genOpen,
    queryFn: async () => {
      const res = await api.get<{ items: { id: number; title: string; reference: string }[] }>(
        '/properties/',
        { params: { limit: '200' } },
      )
      return res.data.items
    },
  })

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      form.append('name', file.name)
      form.append('kind', 'other')
      const res = await api.post<Document>('/documents/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['documents'] })
      toast.success('Document uploaded')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Upload failed')
    },
  })

  const generate = useMutation({
    mutationFn: async () => {
      const res = await api.post<Document>('/documents/generate-expose', {
        property_id: Number(genProperty),
        language: genLang,
        tone: genTone,
      })
      return res.data
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['documents'] })
      setGenOpen(false)
      setGenProperty('')
      toast.success(`Exposé generated — ${d.name}`)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Exposé generation failed')
    },
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        description={`${query.data?.count ?? 0} files · exposés, contracts, protocols, certificates`}
        actions={
          <>
            <input
              ref={fileInput}
              type="file"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) upload.mutate(f)
                e.target.value = ''
              }}
            />
            <Button
              variant="outline"
              disabled={upload.isPending}
              onClick={() => fileInput.current?.click()}
            >
              <Upload className="mr-2 h-4 w-4" /> {upload.isPending ? 'Uploading…' : 'Upload'}
            </Button>
            <Dialog open={genOpen} onOpenChange={setGenOpen}>
              <DialogTrigger asChild>
                <Button className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]">
                  <Sparkles className="mr-2 h-4 w-4" /> Generate exposé
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Generate a branded exposé PDF</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Property</Label>
                    <Select value={genProperty} onValueChange={setGenProperty}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a property…" />
                      </SelectTrigger>
                      <SelectContent>
                        {properties.data?.map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.reference} — {p.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Language</Label>
                      <Select value={genLang} onValueChange={setGenLang}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="de">German</SelectItem>
                          <SelectItem value="fr">French</SelectItem>
                          <SelectItem value="it">Italian</SelectItem>
                          <SelectItem value="en">English</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Tone</Label>
                      <Select value={genTone} onValueChange={setGenTone}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="professional">Professional</SelectItem>
                          <SelectItem value="warm">Warm</SelectItem>
                          <SelectItem value="luxury">Luxury</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Marketing copy is AI-drafted when an AI provider is configured for your agency;
                    otherwise the listing's own description is used.
                  </p>
                </div>
                <DialogFooter>
                  <Button
                    className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
                    disabled={!genProperty || generate.isPending}
                    onClick={() => generate.mutate()}
                  >
                    {generate.isPending ? 'Generating…' : 'Generate PDF'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2">
            <Input placeholder="Search documents…" className="max-w-sm" />
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All kinds</SelectItem>
                {Object.entries(KIND_LABELS).map(([k, l]) => (
                  <SelectItem key={k} value={k}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Size</TableHead>
              <TableHead>Signed</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data?.items.map((d) => {
              const href = fileHref(d)
              return (
                <TableRow key={d.id} className="cursor-pointer">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium">{d.name}</div>
                        <div className="text-xs text-muted-foreground">{d.mime_type}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{KIND_LABELS[d.kind] ?? d.kind}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={d.status === 'signed' ? 'default' : 'outline'} className="capitalize">
                      {d.status === 'signed' && <FileCheck2 className="mr-1 h-3 w-3" />}
                      {d.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(d.file_size_kb)} KB</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{d.signed_at ? formatDate(d.signed_at) : '—'}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDate(d.updated_at)}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={!href}
                      onClick={() => {
                        if (href) window.open(href, '_blank', 'noopener')
                        else toast.error('No downloadable file for this record')
                      }}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

function GenerateExposeDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const [propertyId, setPropertyId] = useState<string>('')
  const [language, setLanguage] = useState('en')
  const [tone, setTone] = useState('confident')
  const generate = useGenerateExpose()

  const properties = useQuery({
    queryKey: ['properties', 'expose-picker'],
    enabled: open,
    queryFn: async () => {
      const res = await api.get<{ items: PropertyListItem[] }>('/properties/', {
        params: { limit: '200' },
      })
      return res.data.items
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate exposé PDF</DialogTitle>
          <DialogDescription>
            AI-written marketing copy on a branded A4 brochure. Saved to Documents and
            linked to the property.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Property</Label>
            <Select value={propertyId} onValueChange={setPropertyId}>
              <SelectTrigger>
                <SelectValue placeholder={properties.isLoading ? 'Loading…' : 'Select a property'} />
              </SelectTrigger>
              <SelectContent>
                {properties.data?.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.title} · {p.city} ({p.reference})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="de">German</SelectItem>
                  <SelectItem value="fr">French</SelectItem>
                  <SelectItem value="it">Italian</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tone</Label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="confident">Confident</SelectItem>
                  <SelectItem value="warm">Warm</SelectItem>
                  <SelectItem value="luxury">Luxury</SelectItem>
                  <SelectItem value="factual">Factual</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            disabled={!propertyId || generate.isPending}
            onClick={() =>
              generate.mutate(
                { property_id: Number(propertyId), language, tone },
                { onSuccess: () => onOpenChange(false) },
              )
            }
          >
            <Sparkles className="mr-2 h-4 w-4" />
            {generate.isPending ? 'Generating…' : 'Generate PDF'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

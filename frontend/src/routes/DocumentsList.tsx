import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Upload, FileText, FileCheck2, Download, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import type { Document } from '@/lib/types'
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

export function DocumentsList() {
  const [kind, setKind] = useState<string>('all')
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
            <Button disabled title="WeasyPrint generation is not wired in this pass">
              <AlertCircle className="mr-2 h-4 w-4" /> Generate (later)
            </Button>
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
            {query.data?.items.map((d) => (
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
                    onClick={() => toast.success(`Downloading ${d.name}`)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

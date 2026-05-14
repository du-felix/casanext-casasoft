import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus, Filter, Download, Upload, Mail, Phone, Trash2, Tag as TagIcon } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { api } from '@/lib/api'
import { toast } from 'sonner'
import type { ContactListItem } from '@/lib/types'
import { formatDate, initials } from '@/lib/utils'
import { CONTACT_KIND_LABEL, CONTACT_KIND_TONE } from '@/lib/labels'
import { useQuickCreate } from '@/components/QuickCreate'
import { useBulkDeleteContacts, useBulkTagContacts } from '@/lib/mutations'

export function ContactsList() {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<string>('all')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [tagInput, setTagInput] = useState('')
  const openQuickCreate = useQuickCreate((s) => s.open)
  const bulkDelete = useBulkDeleteContacts()
  const bulkTag = useBulkTagContacts()

  function toggle(id: number) {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  function clearSelection() {
    setSelected(new Set())
  }

  const query = useQuery({
    queryKey: ['contacts', { q, kind }],
    queryFn: async () => {
      const params: Record<string, string> = { limit: '100' }
      if (q) params.q = q
      if (kind !== 'all') params.kind = kind
      const res = await api.get<{ items: ContactListItem[]; count: number }>('/contacts/', { params })
      return res.data
    },
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contacts"
        description={`${query.data?.count ?? 0} contacts · ${query.data?.items.filter(c => c.kind === 'buyer').length ?? 0} buyers, ${query.data?.items.filter(c => c.kind === 'seller').length ?? 0} sellers`}
        actions={
          <>
            <Button variant="outline" onClick={() => toast('Importing — drag a CSV or vCard to upload')}>
              <Upload className="mr-2 h-4 w-4" /> Import
            </Button>
            <Button variant="outline" onClick={() => window.open('/api/exports/contacts.csv', '_blank')}>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
            <Button onClick={() => openQuickCreate('contact')}>
              <Plus className="mr-2 h-4 w-4" /> New contact
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Search by name, email, company…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="max-w-sm"
            />
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All contacts</SelectItem>
                <SelectItem value="buyer">Buyers</SelectItem>
                <SelectItem value="seller">Sellers / Owners</SelectItem>
                <SelectItem value="tenant">Tenants</SelectItem>
                <SelectItem value="landlord">Landlords</SelectItem>
                <SelectItem value="prospect">Prospects</SelectItem>
                <SelectItem value="supplier">Suppliers</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon">
              <Filter className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {selected.size > 0 && (
        <Card className="border-[var(--clay)]/40 bg-[oklch(0.55_0.13_40/0.05)]">
          <CardContent className="flex flex-wrap items-center gap-3 p-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em]">
              {selected.size} selected
            </div>
            <div className="flex items-center gap-2">
              <Input
                placeholder="tag…"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                className="h-8 w-32 text-xs"
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!tagInput.trim()}
                onClick={() => {
                  bulkTag.mutate(
                    { ids: [...selected], tag: tagInput.trim() },
                    {
                      onSuccess: () => {
                        setTagInput('')
                        clearSelection()
                      },
                    },
                  )
                }}
              >
                <TagIcon className="mr-2 h-3 w-3" /> Tag
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm(`Delete ${selected.size} contact(s)?`)) {
                  bulkDelete.mutate([...selected], { onSuccess: clearSelection })
                }
              }}
            >
              <Trash2 className="mr-2 h-3 w-3" /> Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              Clear
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <Checkbox
                  checked={
                    (query.data?.items.length ?? 0) > 0 &&
                    query.data?.items.every((c) => selected.has(c.id))
                  }
                  onCheckedChange={(v) => {
                    if (v) setSelected(new Set(query.data?.items.map((c) => c.id) ?? []))
                    else clearSelection()
                  }}
                />
              </TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data?.items.map((c) => (
              <TableRow key={c.id} className={selected.has(c.id) ? 'bg-[oklch(0.55_0.13_40/0.04)]' : ''}>
                <TableCell>
                  <Checkbox checked={selected.has(c.id)} onCheckedChange={() => toggle(c.id)} />
                </TableCell>
                <TableCell>
                  <Link
                    to="/contacts/$id"
                    params={{ id: String(c.id) }}
                    className="flex items-center gap-3"
                  >
                    <Avatar className="h-9 w-9">
                      <AvatarFallback>{initials(c.display_name)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium">{c.display_name}</div>
                      <div className="text-xs text-muted-foreground capitalize">{c.language}</div>
                    </div>
                  </Link>
                </TableCell>
                <TableCell>
                  <Badge className={`${CONTACT_KIND_TONE[c.kind]} border-0 capitalize`}>
                    {CONTACT_KIND_LABEL[c.kind]}
                  </Badge>
                </TableCell>
                <TableCell>
                  {c.email && (
                    <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 text-sm hover:underline">
                      <Mail className="h-3 w-3" /> {c.email}
                    </a>
                  )}
                </TableCell>
                <TableCell>
                  {c.phone && (
                    <span className="inline-flex items-center gap-1 text-sm">
                      <Phone className="h-3 w-3" /> {c.phone}
                    </span>
                  )}
                </TableCell>
                <TableCell>{c.city}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {c.tags.slice(0, 2).map((t) => (
                      <Badge key={t} variant="outline" className="text-[10px]">
                        {t}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{formatDate(c.updated_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

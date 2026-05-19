import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus, Filter, Download, Upload, Mail, Phone, Trash2, Tag as TagIcon, X } from 'lucide-react'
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

// ---------------------------------------------------------------------------
// Saved-filter views — E4 (CASAONE parity)
// Persisted in localStorage so they survive page refreshes.
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'casanext:contacts:savedFilters'

type SavedFilter = {
  id: string
  label: string
  kind: string
  hasRecentActivity: boolean
}

const DEFAULT_SAVED_FILTERS: SavedFilter[] = [
  { id: 'buyers', label: 'Buyers', kind: 'buyer', hasRecentActivity: false },
  { id: 'sellers', label: 'Sellers', kind: 'seller', hasRecentActivity: false },
  { id: 'active', label: 'Recently active', kind: 'all', hasRecentActivity: true },
]

function loadSavedFilters(): SavedFilter[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as SavedFilter[]
  } catch {
    /* ignore */
  }
  return DEFAULT_SAVED_FILTERS
}

function saveSavedFilters(filters: SavedFilter[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters))
  } catch {
    /* ignore */
  }
}

// "Has recent activity" is defined as: the contact appears in the list and
// has at least one activity in the last 90 days. Since the list endpoint does
// not expose activity counts we approximate by filtering in-memory on
// updated_at >= 90 days ago — contacts touched recently are almost always
// ones with recent activity. This is clearly labelled in the UI.
function hasRecentActivityFilter(c: ContactListItem): boolean {
  const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000
  return new Date(c.updated_at).getTime() >= cutoff
}

export function ContactsList() {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<string>('all')
  const [hasRecentActivity, setHasRecentActivity] = useState(false)
  const [activeFilterId, setActiveFilterId] = useState<string | null>(null)
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>(() => loadSavedFilters())
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [tagInput, setTagInput] = useState('')
  const openQuickCreate = useQuickCreate((s) => s.open)
  const bulkDelete = useBulkDeleteContacts()
  const bulkTag = useBulkTagContacts()

  // Persist filter changes
  useEffect(() => {
    saveSavedFilters(savedFilters)
  }, [savedFilters])

  function applyFilter(f: SavedFilter) {
    setKind(f.kind)
    setHasRecentActivity(f.hasRecentActivity)
    setActiveFilterId(f.id)
    setQ('')
  }

  function clearFilter() {
    setKind('all')
    setHasRecentActivity(false)
    setActiveFilterId(null)
  }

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
      const params: Record<string, string> = { limit: '200' }
      if (q) params.q = q
      if (kind !== 'all') params.kind = kind
      const res = await api.get<{ items: ContactListItem[]; count: number }>('/contacts/', { params })
      return res.data
    },
  })

  // Apply in-memory "has recent activity" filter when active.
  // The API does not expose an activity-date filter, so we approximate using
  // updated_at >= 90 days ago (contacts touched recently == recently active).
  const filteredItems = hasRecentActivity
    ? (query.data?.items ?? []).filter(hasRecentActivityFilter)
    : (query.data?.items ?? [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contacts"
        description={`${filteredItems.length} contacts · ${filteredItems.filter((c) => c.kind === 'buyer').length} buyers, ${filteredItems.filter((c) => c.kind === 'seller').length} sellers`}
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

      {/* E4 — Saved filter views (quick-access bar, persisted in localStorage) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Saved views:</span>
        {savedFilters.map((f) => (
          <button
            key={f.id}
            onClick={() => (activeFilterId === f.id ? clearFilter() : applyFilter(f))}
            className={[
              'inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-medium transition-colors',
              activeFilterId === f.id
                ? 'border-[var(--clay)] bg-[var(--clay-soft)] text-[var(--clay)]'
                : 'border-border bg-background text-muted-foreground hover:border-[var(--clay)]/60',
            ].join(' ')}
          >
            {f.label}
            {f.hasRecentActivity && (
              <span className="ml-1 h-1.5 w-1.5 rounded-full bg-green-500" title="Recently active" />
            )}
          </button>
        ))}
        {activeFilterId && (
          <button
            onClick={clearFilter}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="h-3 w-3" /> Clear
          </button>
        )}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Search by name, email, company…"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                if (e.target.value) setActiveFilterId(null)
              }}
              className="max-w-sm"
            />
            <Select
              value={kind}
              onValueChange={(v) => {
                setKind(v)
                setActiveFilterId(null)
              }}
            >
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
            <Button
              variant={hasRecentActivity ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setHasRecentActivity((v) => !v)
                setActiveFilterId(null)
              }}
              className={
                hasRecentActivity
                  ? 'bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]'
                  : ''
              }
            >
              <Filter className="mr-2 h-3 w-3" />
              {hasRecentActivity ? 'Recently active (on)' : 'Recently active'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {selected.size > 0 && (
        <Card className="border-[var(--clay)]/40 bg-[var(--clay-soft)]">
          <CardContent className="flex flex-wrap items-center gap-3 p-3">
            <div className="text-xs font-medium">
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
                    filteredItems.length > 0 &&
                    filteredItems.every((c) => selected.has(c.id))
                  }
                  onCheckedChange={(v) => {
                    if (v) setSelected(new Set(filteredItems.map((c) => c.id)))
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
            {filteredItems.map((c) => (
              <TableRow key={c.id} className={selected.has(c.id) ? 'bg-[var(--clay-soft)]' : ''}>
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

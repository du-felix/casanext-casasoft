import { useEffect, useState } from 'react'
import { useNavigate, useParams } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, Save } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { api } from '@/lib/api'
import type { PropertyDetail } from '@/lib/types'

interface ProjectOption {
  id: number
  name: string
  slug: string
}

export function PropertyEdit() {
  const { id } = useParams({ from: '/app/properties/$id/edit' })
  const navigate = useNavigate()
  const qc = useQueryClient()

  const q = useQuery({
    queryKey: ['properties', id],
    queryFn: async () => (await api.get<PropertyDetail>(`/properties/${id}`)).data,
  })

  const projectsQ = useQuery({
    queryKey: ['projects-options'],
    queryFn: async () => (await api.get<ProjectOption[]>('/projects/')).data,
  })

  const [form, setForm] = useState<Record<string, any>>({})
  useEffect(() => {
    if (!q.data) return
    setForm({
      title: q.data.title,
      property_type: q.data.property_type,
      offer_type: q.data.offer_type,
      status: q.data.status,
      street: q.data.street || '',
      zip_code: q.data.zip_code || '',
      city: q.data.city,
      region: q.data.region || '',
      price: q.data.price ?? '',
      rooms: q.data.rooms ?? '',
      living_surface: q.data.living_surface ?? '',
      description: q.data.description || '',
      project_id: (q.data as any).project_id ?? '',
      youtube_url: (q.data as any).youtube_url ?? '',
      tour_3d_url: (q.data as any).tour_3d_url ?? '',
      matterport_url: (q.data as any).matterport_url ?? '',
    })
  }, [q.data])

  const save = useMutation({
    mutationFn: async (payload: any) => (await api.patch<PropertyDetail>(`/properties/${id}`, payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['properties'] })
      qc.invalidateQueries({ queryKey: ['properties', id] })
      toast.success('Property saved')
      navigate({ to: '/properties/$id', params: { id: String(id) } })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Could not save property')
    },
  })

  function update<K extends string>(k: K, v: any) {
    setForm((f) => ({ ...f, [k]: v }))
  }

  if (q.isLoading) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>
  if (!q.data) return <p className="p-6 text-sm text-muted-foreground">Property not found.</p>

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Edit ${q.data.title}`}
        description={`Reference ${q.data.reference}`}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate({ to: '/properties/$id', params: { id: String(id) } })}
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to detail
          </Button>
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault()
          const payload: any = { ...form }
          if (payload.price === '') delete payload.price
          else if (payload.price != null) payload.price = Number(payload.price)
          if (payload.rooms === '') delete payload.rooms
          else if (payload.rooms != null) payload.rooms = Number(payload.rooms)
          if (payload.living_surface === '') delete payload.living_surface
          else if (payload.living_surface != null) payload.living_surface = Number(payload.living_surface)
          if (payload.project_id === '' || payload.project_id === 'none') delete payload.project_id
          else if (payload.project_id) payload.project_id = Number(payload.project_id)
          save.mutate(payload)
        }}
        className="space-y-5"
      >
        <Card>
          <CardHeader>
            <CardTitle>Listing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={form.title || ''} onChange={(e) => update('title', e.target.value)} required />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={form.property_type} onValueChange={(v) => update('property_type', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['apartment','house','villa','loft','studio','office','retail','land','parking','commercial'].map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Offer</Label>
                <Select value={form.offer_type} onValueChange={(v) => update('offer_type', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sale">For sale</SelectItem>
                    <SelectItem value="rent">For rent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => update('status', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['draft','active','reserved','sold','rented','archived'].map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Location</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Street</Label>
              <Input value={form.street || ''} onChange={(e) => update('street', e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>ZIP</Label>
                <Input value={form.zip_code || ''} onChange={(e) => update('zip_code', e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>City</Label>
                <Input value={form.city || ''} onChange={(e) => update('city', e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>Region</Label>
                <Input value={form.region || ''} onChange={(e) => update('region', e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Surface & price</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Rooms</Label>
                <Input type="number" step="0.5" value={form.rooms ?? ''} onChange={(e) => update('rooms', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Living surface (m²)</Label>
                <Input type="number" value={form.living_surface ?? ''} onChange={(e) => update('living_surface', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Price (CHF)</Label>
                <Input type="number" value={form.price ?? ''} onChange={(e) => update('price', e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Description</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              rows={6}
              value={form.description || ''}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Multi-language descriptions can be edited per locale on the detail page (coming next pass)."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Project</CardTitle>
          </CardHeader>
          <CardContent>
            <Select
              value={form.project_id ? String(form.project_id) : 'none'}
              onValueChange={(v) => update('project_id', v === 'none' ? '' : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="No project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— No project —</SelectItem>
                {(projectsQ.data ?? []).map((proj) => (
                  <SelectItem key={proj.id} value={String(proj.id)}>
                    {proj.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>External links</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>YouTube video URL</Label>
              <Input
                type="url"
                value={form.youtube_url || ''}
                onChange={(e) => update('youtube_url', e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>
            <div className="space-y-2">
              <Label>360° tour URL</Label>
              <Input
                type="url"
                value={form.tour_3d_url || ''}
                onChange={(e) => update('tour_3d_url', e.target.value)}
                placeholder="https://tour.example.ch/..."
              />
            </div>
            <div className="space-y-2">
              <Label>Matterport URL</Label>
              <Input
                type="url"
                value={form.matterport_url || ''}
                onChange={(e) => update('matterport_url', e.target.value)}
                placeholder="https://my.matterport.com/show/?m=..."
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate({ to: '/properties/$id', params: { id: String(id) } })}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending} className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]">
            <Save className="mr-2 h-4 w-4" />
            {save.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </div>
  )
}

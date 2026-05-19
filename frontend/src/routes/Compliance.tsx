import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ShieldCheck, ScanSearch, FileCheck2, AlertTriangle } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import type { ContactListItem } from '@/lib/types'
import { formatDate } from '@/lib/utils'
import {
  useLexKoller,
  useKyc,
  useConsent,
  useComplianceContact,
} from '@/lib/compliance'
import type { LexKollerRisk } from '@/lib/compliance'

const DISCLAIMER =
  'Automated pre-screening — not legal advice. The rule engine decides; the AI only explains. The cantonal authority / a licensed professional makes the binding decision.'

function riskTone(risk: LexKollerRisk): string {
  if (risk === 'none')
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
  if (risk === 'review')
    return 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400'
  if (risk === 'restricted')
    return 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400'
  return 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
}

function riskLabel(risk: LexKollerRisk): string {
  if (risk === 'none') return 'No restriction'
  if (risk === 'review') return 'Needs review'
  if (risk === 'restricted') return 'Restricted'
  return risk
}

// --------------------------------------------------------------------------- //
// Shared contact picker (real records via /contacts/)
// --------------------------------------------------------------------------- //
function ContactPicker({
  value,
  onChange,
}: {
  value: number | null
  onChange: (id: number) => void
}) {
  const [q, setQ] = useState('')
  const query = useQuery({
    queryKey: ['contacts', { q, scope: 'compliance-picker' }],
    queryFn: async () => {
      const params: Record<string, string> = { limit: '50' }
      if (q) params.q = q
      const res = await api.get<{ items: ContactListItem[]; count: number }>(
        '/contacts/',
        { params },
      )
      return res.data
    },
  })

  return (
    <div className="space-y-2">
      <Label>Contact</Label>
      <Input
        placeholder="Search contacts by name, email, company…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <Select
        value={value != null ? String(value) : ''}
        onValueChange={(v) => onChange(Number(v))}
      >
        <SelectTrigger>
          <SelectValue placeholder="Select a contact…" />
        </SelectTrigger>
        <SelectContent>
          {(query.data?.items ?? []).map((c) => (
            <SelectItem key={c.id} value={String(c.id)}>
              {c.display_name}
              {c.email ? ` · ${c.email}` : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {query.isLoading && (
        <p className="text-xs text-muted-foreground">Loading contacts…</p>
      )}
      {!query.isLoading && (query.data?.items.length ?? 0) === 0 && (
        <p className="text-xs text-muted-foreground">No contacts match.</p>
      )}
    </div>
  )
}

// --------------------------------------------------------------------------- //
// Lex Koller
// --------------------------------------------------------------------------- //
function LexKollerTab() {
  const [form, setForm] = useState({
    nationality: '',
    residency_permit: '',
    property_type: '',
    intended_use: '',
  })
  const lex = useLexKoller()
  const result = lex.data

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((s) => ({ ...s, [k]: v }))
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Lex Koller pre-screen</CardTitle>
          <CardDescription>
            Deterministic rule engine for foreign-buyer acquisition of Swiss
            real estate.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="nationality">Nationality</Label>
            <Input
              id="nationality"
              placeholder="e.g. Germany, Switzerland, USA"
              value={form.nationality}
              onChange={(e) => set('nationality', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Residency permit</Label>
            <Select
              value={form.residency_permit || 'none'}
              onValueChange={(v) =>
                set('residency_permit', v === 'none' ? '' : v)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None / unknown</SelectItem>
                <SelectItem value="C">C — settlement permit</SelectItem>
                <SelectItem value="B">B — residence permit</SelectItem>
                <SelectItem value="L">L — short-stay permit</SelectItem>
                <SelectItem value="citizen">Swiss citizen</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Property type</Label>
            <Select
              value={form.property_type || 'unset'}
              onValueChange={(v) =>
                set('property_type', v === 'unset' ? '' : v)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">Unspecified</SelectItem>
                <SelectItem value="residential">Residential</SelectItem>
                <SelectItem value="holiday">Holiday home</SelectItem>
                <SelectItem value="commercial">Commercial</SelectItem>
                <SelectItem value="land">Building land</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Intended use</Label>
            <Select
              value={form.intended_use || 'unset'}
              onValueChange={(v) =>
                set('intended_use', v === 'unset' ? '' : v)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">Unspecified</SelectItem>
                <SelectItem value="primary_residence">
                  Primary residence
                </SelectItem>
                <SelectItem value="holiday">Holiday use</SelectItem>
                <SelectItem value="investment">Investment / rental</SelectItem>
                <SelectItem value="business">Business premises</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            className="w-full bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            disabled={!form.nationality.trim() || lex.isPending}
            onClick={() => lex.mutate(form)}
          >
            {lex.isPending ? 'Screening…' : 'Run pre-screen'}
          </Button>
          <p className="text-xs text-muted-foreground">
            Rules decide; the AI layer only explains the verdict in plain
            language.
          </p>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {!result && !lex.isPending && (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Fill in the buyer profile and run the pre-screen to see the Lex
              Koller assessment.
            </CardContent>
          </Card>
        )}
        {result && (
          <>
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Assessment</CardTitle>
                  <CardDescription>
                    Deterministic rule-engine verdict
                  </CardDescription>
                </div>
                <Badge className={`${riskTone(result.risk)} border-0`}>
                  {riskLabel(result.risk)}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="text-xs font-medium text-muted-foreground">
                    Rule
                  </div>
                  <p className="mt-1 text-sm">{result.rule}</p>
                </div>
                <Separator />
                <div>
                  <div className="text-xs font-medium text-muted-foreground">
                    Required permits / steps
                  </div>
                  {result.permits.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {result.permits.map((p) => (
                        <Badge key={p} variant="outline">
                          {p}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">
                      None identified by the rule.
                    </p>
                  )}
                </div>
                <Separator />
                <div>
                  <div className="text-xs font-medium text-muted-foreground">
                    AI explanation
                  </div>
                  {result.explanation ? (
                    <p className="mt-1 whitespace-pre-wrap text-sm">
                      {result.explanation}
                    </p>
                  ) : (
                    <p className="mt-1 text-sm italic text-muted-foreground">
                      AI explanation unavailable (no AI provider configured) —
                      the rule verdict above still stands.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{result.disclaimer || DISCLAIMER}</span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

// --------------------------------------------------------------------------- //
// KYC / GwG
// --------------------------------------------------------------------------- //
function KycTab() {
  const [contactId, setContactId] = useState<number | null>(null)
  const kyc = useKyc()
  const summary = useComplianceContact(contactId)
  const latest = kyc.data?.kyc ?? summary.data?.kyc ?? null

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>KYC / GwG check</CardTitle>
          <CardDescription>
            Screens the contact against public sanctions lists.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ContactPicker value={contactId} onChange={setContactId} />
          <Button
            className="w-full bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
            disabled={contactId == null || kyc.isPending}
            onClick={() =>
              contactId != null && kyc.mutate({ contact_id: contactId })
            }
          >
            {kyc.isPending ? 'Screening…' : 'Run KYC check'}
          </Button>
          <div className="flex items-start gap-2 rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Sanctions screening is an honest stub until the public SECO / EU
              dataset is wired. It never fabricates a hit — treat results as
              preliminary.
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Result</CardTitle>
          <CardDescription>
            {summary.data?.contact_name
              ? `Latest check for ${summary.data.contact_name}`
              : 'Pick a contact and run a check'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!latest && (
            <p className="text-sm text-muted-foreground">
              No KYC check on record yet.
            </p>
          )}
          {latest && (
            <>
              <div className="flex flex-wrap gap-2">
                <Badge
                  className={
                    latest.status === 'cleared'
                      ? 'border-0 bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                      : 'border-0 bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400'
                  }
                >
                  Status: {latest.status}
                </Badge>
                <Badge variant="outline">Risk: {latest.risk_level}</Badge>
                <Badge
                  variant="outline"
                  className={
                    latest.pep_flag
                      ? 'border-amber-400 text-amber-700 dark:text-amber-400'
                      : ''
                  }
                >
                  PEP: {latest.pep_flag ? 'flagged' : 'none'}
                </Badge>
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground">
                  Notes (verbatim from screening adapter)
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {latest.notes}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                Checked{' '}
                {latest.checked_at
                  ? formatDate(latest.checked_at)
                  : formatDate(latest.created_at)}
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// --------------------------------------------------------------------------- //
// DSG Consent
// --------------------------------------------------------------------------- //
function ConsentTab() {
  const [contactId, setContactId] = useState<number | null>(null)
  const [kind, setKind] = useState('dsg')
  const [source, setSource] = useState('')
  const consent = useConsent()
  const summary = useComplianceContact(contactId)

  function submit(granted: boolean) {
    if (contactId == null) return
    consent.mutate({
      contact_id: contactId,
      kind,
      granted,
      source: source.trim(),
    })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>DSG consent ledger</CardTitle>
          <CardDescription>
            Append-only — existing records are never edited or deleted.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ContactPicker value={contactId} onChange={setContactId} />
          <div className="space-y-2">
            <Label>Consent kind</Label>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dsg">DSG — data processing</SelectItem>
                <SelectItem value="marketing">Marketing</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="source">Source (optional)</Label>
            <Input
              id="source"
              placeholder="e.g. signed mandate, web form, phone"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button
              className="flex-1 bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
              disabled={contactId == null || consent.isPending}
              onClick={() => submit(true)}
            >
              Grant
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={contactId == null || consent.isPending}
              onClick={() => submit(false)}
            >
              Revoke
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Compliance summary</CardTitle>
          <CardDescription>
            {summary.data?.contact_name
              ? summary.data.contact_name
              : 'Pick a contact to view consent + KYC history'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {contactId == null && (
            <p className="text-sm text-muted-foreground">
              No contact selected.
            </p>
          )}
          {contactId != null && (
            <>
              <div>
                <div className="mb-2 text-xs font-medium text-muted-foreground">
                  Consent records
                </div>
                {(summary.data?.consents.length ?? 0) === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No consent records yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {summary.data?.consents.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between rounded-md border p-3 text-sm"
                      >
                        <div>
                          <div className="font-medium capitalize">
                            {c.kind}
                            {c.source ? (
                              <span className="ml-2 text-xs font-normal text-muted-foreground">
                                via {c.source}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatDate(c.created_at)}
                          </div>
                        </div>
                        <Badge
                          className={
                            c.granted
                              ? 'border-0 bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                              : 'border-0 bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400'
                          }
                        >
                          {c.granted ? 'Granted' : 'Revoked'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <Separator />
              <div>
                <div className="mb-2 text-xs font-medium text-muted-foreground">
                  Latest KYC
                </div>
                {summary.data?.kyc ? (
                  <div className="flex flex-wrap gap-2">
                    <Badge
                      className={
                        summary.data.kyc.status === 'cleared'
                          ? 'border-0 bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                          : 'border-0 bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400'
                      }
                    >
                      {summary.data.kyc.status}
                    </Badge>
                    <Badge variant="outline">
                      Risk: {summary.data.kyc.risk_level}
                    </Badge>
                    <Badge variant="outline">
                      PEP: {summary.data.kyc.pep_flag ? 'flagged' : 'none'}
                    </Badge>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No KYC check on record — run one in the KYC tab.
                  </p>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// --------------------------------------------------------------------------- //
// Page
// --------------------------------------------------------------------------- //
export function Compliance() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Swiss compliance"
        description="Lex Koller pre-screening, KYC / GwG, and DSG consent. Rules decide, the AI only explains — never legal advice."
      />
      <Tabs defaultValue="lexkoller">
        <TabsList>
          <TabsTrigger value="lexkoller">
            <ShieldCheck className="h-4 w-4" /> Lex Koller
          </TabsTrigger>
          <TabsTrigger value="kyc">
            <ScanSearch className="h-4 w-4" /> KYC
          </TabsTrigger>
          <TabsTrigger value="consent">
            <FileCheck2 className="h-4 w-4" /> Consent
          </TabsTrigger>
        </TabsList>
        <TabsContent value="lexkoller">
          <LexKollerTab />
        </TabsContent>
        <TabsContent value="kyc">
          <KycTab />
        </TabsContent>
        <TabsContent value="consent">
          <ConsentTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}

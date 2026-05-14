import { Link } from '@tanstack/react-router'
import { Lock, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useIntegrationStatus } from '@/lib/integrations'

interface Props {
  provider: string
  /** "panel" replaces an entire feature block with a configure CTA.
   *  "inline" wraps an action button — it stays visible but is disabled with a tooltip-like hint. */
  mode?: 'panel' | 'inline'
  /** Label used in the gated state. Defaults to the provider slug. */
  label?: string
  children: React.ReactNode
}

/** Conditionally renders `children` when the named provider has saved credentials.
 *  Otherwise shows an honest "Not configured" state with a link to Settings → Integrations.
 *  No feature in the product fakes success: every partner-only action lives behind this gate. */
export function IntegrationGate({ provider, mode = 'panel', label, children }: Props) {
  const { loading, integration, configured } = useIntegrationStatus(provider)

  if (loading) return mode === 'inline' ? <>{children}</> : null
  if (configured) return <>{children}</>

  const displayName = integration?.name || label || provider
  const isStub = integration?.adapter_status === 'stub'

  if (mode === 'inline') {
    return (
      <div className="inline-flex items-center gap-2 rounded-md border border-dashed border-muted-foreground/30 bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground">
        <Lock className="h-3.5 w-3.5" />
        <span>{displayName} not configured</span>
        <Link
          to="/integrations"
          search={{ slug: provider } as any}
          className="font-medium text-[var(--clay)] hover:underline"
        >
          Configure
        </Link>
      </div>
    )
  }

  return (
    <Card className="border-dashed bg-muted/30">
      <CardContent className="flex flex-col items-start gap-3 py-8">
        <div className="flex items-center gap-2 text-muted-foreground">
          {isStub ? <AlertCircle className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          <span className="text-xs font-medium uppercase tracking-wide">
            {isStub ? 'Partner contract required' : 'Not configured'}
          </span>
        </div>
        <div className="text-base font-semibold tracking-tight">
          {displayName} is not connected
        </div>
        <p className="max-w-prose text-sm text-muted-foreground">
          {isStub
            ? `${displayName} requires a commercial partner agreement and an adapter. Credentials can be saved now; live calls light up automatically once the adapter is implemented.`
            : `Add an API key in Settings → Integrations to enable ${displayName}.`}
        </p>
        <Button
          asChild
          size="sm"
          className="bg-[var(--clay)] text-white hover:bg-[var(--clay-hover)]"
        >
          <Link to="/integrations" search={{ slug: provider } as any}>
            Configure
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

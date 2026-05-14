import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Eye, EyeOff, Home } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useAuth } from '@/lib/auth'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('admin@casanext.dev')
  const [password, setPassword] = useState('admin123')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(email, password)
      navigate({ to: '/dashboard' })
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Sign in failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full bg-[var(--paper)] text-[var(--ink)]">
      <div className="mx-auto grid min-h-screen max-w-[1400px] grid-cols-1 lg:grid-cols-[1fr_440px]">
        {/* Left — brand panel */}
        <section className="relative hidden flex-col justify-between border-r border-[var(--hairline)] p-12 lg:flex">
          <Wordmark />

          <div className="rise space-y-6">
            <h1 className="max-w-md text-balance text-5xl font-semibold leading-[1.05] tracking-[-0.03em]">
              The CRM real estate teams in Switzerland actually want to use.
            </h1>
            <p className="max-w-md text-base leading-relaxed text-[var(--ink)]/70">
              Listings, contacts, viewings, and portal sync — one workspace, four languages,
              built for how brokers actually work.
            </p>
          </div>

          <FeatureGrid />
        </section>

        {/* Right — form */}
        <section className="flex flex-col justify-center px-6 py-10 lg:px-12">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <LogoMark />
              <span className="text-lg font-semibold tracking-tight">Casanext</span>
            </div>

            <div className="rise space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
              <p className="text-sm text-[var(--ink)]/65">
                Sign in to continue with your portfolio.
              </p>
            </div>

            {error && (
              <Alert variant="destructive" className="mt-6">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    to="/forgot"
                    className="text-xs text-[var(--ink)]/60 transition-colors hover:text-[var(--clay)]"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ink)]/50 transition-colors hover:text-[var(--ink)]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--ink)]/75">
                <Checkbox
                  checked={remember}
                  onCheckedChange={(v) => setRemember(Boolean(v))}
                />
                Keep me signed in
              </label>

              <Button
                type="submit"
                disabled={loading}
                className="group h-11 w-full bg-[var(--ink)] text-[var(--paper)] transition-colors hover:bg-[var(--clay)] disabled:opacity-60"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                    Signing in…
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Sign in
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                )}
              </Button>
            </form>

            <div className="mt-8 space-y-3 rounded-lg border border-[var(--hairline)] bg-white/40 p-4 text-xs dark:bg-white/[0.02]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink)]/70">Demo accounts</span>
                <span className="text-[var(--ink)]/40">no production data</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <DemoButton
                  role="Admin"
                  email="admin@casanext.dev"
                  password="admin123"
                  onUse={() => {
                    setEmail('admin@casanext.dev')
                    setPassword('admin123')
                  }}
                />
                <DemoButton
                  role="Agent"
                  email="agent@casanext.dev"
                  password="agent123"
                  onUse={() => {
                    setEmail('agent@casanext.dev')
                    setPassword('agent123')
                  }}
                />
              </div>
            </div>

            <p className="mt-8 text-center text-xs text-[var(--ink)]/45">
              By signing in you accept our{' '}
              <a href="#" className="underline decoration-[var(--ink)]/30 underline-offset-2 hover:decoration-[var(--clay)]">
                terms
              </a>{' '}
              and{' '}
              <a href="#" className="underline decoration-[var(--ink)]/30 underline-offset-2 hover:decoration-[var(--clay)]">
                privacy notice
              </a>
              .
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}

function Wordmark() {
  return (
    <div className="flex items-center gap-3">
      <LogoMark />
      <div className="flex flex-col leading-none">
        <span className="text-xl font-semibold tracking-[-0.02em]">Casanext</span>
        <span className="mt-1 text-[11px] text-[var(--ink)]/55">Real estate CRM · Switzerland</span>
      </div>
    </div>
  )
}

function LogoMark() {
  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--ink)] text-[var(--paper)]">
      <Home className="h-4 w-4" strokeWidth={2} />
    </div>
  )
}

function FeatureGrid() {
  const items = [
    { label: 'Listings & portals', body: 'Manage every object, sync to 12+ Swiss portals.' },
    { label: 'Contacts & matching', body: 'Search profiles auto-match buyers to listings.' },
    { label: 'Viewings & calendar', body: 'Two-way sync with Google or Microsoft 365.' },
    { label: 'Mandate reports', body: 'Owners log in and see live activity reports.' },
  ]
  return (
    <div className="grid grid-cols-2 gap-x-8 gap-y-6">
      {items.map((i) => (
        <div key={i.label}>
          <div className="text-sm font-medium">{i.label}</div>
          <div className="mt-1 text-xs leading-relaxed text-[var(--ink)]/60">{i.body}</div>
        </div>
      ))}
    </div>
  )
}

function DemoButton({
  role,
  email,
  password,
  onUse,
}: {
  role: string
  email: string
  password: string
  onUse: () => void
}) {
  return (
    <button
      type="button"
      onClick={onUse}
      className="group flex flex-col gap-0.5 rounded-md border border-[var(--hairline)] bg-background px-3 py-2 text-left transition-colors hover:border-[var(--clay)] hover:bg-[oklch(0.55_0.13_40/0.04)]"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-[var(--ink)]/75">{role}</span>
        <span className="text-[10px] text-[var(--clay)] opacity-0 transition-opacity group-hover:opacity-100">
          Use →
        </span>
      </div>
      <span className="font-mono text-[11px] text-[var(--ink)]">{email}</span>
      <span className="font-mono text-[10px] text-[var(--ink)]/50">{password}</span>
    </button>
  )
}

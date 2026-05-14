import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
    <div className="paper paper-grain relative min-h-screen w-full">
      {/* Top rule + mast */}
      <header className="relative z-10 mx-auto flex max-w-[1400px] items-center justify-between px-8 pt-8 sm:px-12 sm:pt-10">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/60">
          Casanext — Sign in
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/60">
          Edition Nº 26 / MMXXVI
        </div>
      </header>

      <div className="mx-auto max-w-[1400px] px-8 sm:px-12">
        <div className="mt-6 h-px w-full bg-[var(--hairline)]" />
      </div>

      {/* Main spread */}
      <main className="mx-auto grid min-h-[calc(100vh-200px)] max-w-[1400px] grid-cols-1 gap-y-16 px-8 py-16 sm:px-12 lg:grid-cols-[1.15fr_1fr] lg:gap-x-20 lg:py-24">
        {/* Editorial column */}
        <section className="relative flex flex-col justify-between">
          <div className="rise" style={{ animationDelay: '0ms' }}>
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[var(--clay)]">
              The Atelier of Swiss Brokerage
            </div>
          </div>

          <div className="rise space-y-8" style={{ animationDelay: '120ms' }}>
            <h1
              className="text-[var(--ink)]"
              style={{
                fontFamily: 'var(--font-display)',
                fontStyle: 'italic',
                fontSize: 'clamp(4.5rem, 12vw, 11rem)',
                lineHeight: 0.88,
                letterSpacing: '-0.04em',
                fontWeight: 400,
              }}
            >
              Casanext.
            </h1>

            <div className="max-w-md space-y-6">
              <p
                className="text-balance text-2xl leading-snug text-[var(--ink)]"
                style={{ fontFamily: 'var(--font-display)', fontWeight: 400 }}
              >
                Property management,
                <span className="italic"> distilled</span> for the
                contemporary Swiss broker.
              </p>
              <p className="max-w-sm text-sm leading-relaxed text-[var(--ink)]/70">
                One workspace for listings, clients, portals, and paperwork — designed
                for the rhythms of a real estate practice, not the demands of a piece
                of software.
              </p>
            </div>
          </div>

          <div
            className="rise mt-10 flex flex-wrap items-end justify-between gap-6"
            style={{ animationDelay: '280ms' }}
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/55">
              <div>Established 2026</div>
              <div className="mt-1">Zürich · Genève · Lugano</div>
            </div>
            <div className="hidden font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/40 lg:block">
              № <span className="tabular-nums">012 / 240</span>
            </div>
          </div>
        </section>

        {/* Form column */}
        <section className="rise relative flex flex-col" style={{ animationDelay: '180ms' }}>
          <div className="hidden h-px w-12 bg-[var(--clay)] lg:block" />
          <div className="lg:mt-6">
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--ink)]/55">
              Chapter Nº 01 — Access
            </div>
            <h2
              className="mt-3 text-3xl text-[var(--ink)]"
              style={{ fontFamily: 'var(--font-display)', fontWeight: 400 }}
            >
              Welcome back to <span className="italic">your atelier</span>.
            </h2>
            <p className="mt-2 text-sm text-[var(--ink)]/65">
              Sign in to continue with your portfolio.
            </p>
          </div>

          {error && (
            <Alert
              variant="destructive"
              className="mt-6 border-[oklch(0.7_0.15_30)]/30 bg-[oklch(0.95_0.04_30)]"
            >
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="mt-8 space-y-7">
            <Field label="Email">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="w-full bg-transparent pb-2 pt-1 text-[15px] text-[var(--ink)] placeholder:text-[var(--ink)]/30 focus:outline-none disabled:opacity-50"
                placeholder="you@studio.ch"
              />
            </Field>

            <Field
              label="Password"
              trailing={
                <Link
                  to="/forgot"
                  className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/55 transition-colors hover:text-[var(--clay)]"
                >
                  Forgot
                </Link>
              }
            >
              <div className="flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="w-full bg-transparent pb-2 pt-1 text-[15px] tracking-wide text-[var(--ink)] placeholder:text-[var(--ink)]/30 focus:outline-none disabled:opacity-50"
                  placeholder="••••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="ml-2 shrink-0 text-[var(--ink)]/50 transition-colors hover:text-[var(--ink)]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>

            <div className="flex items-center justify-between pt-1">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--ink)]/75">
                <Checkbox
                  checked={remember}
                  onCheckedChange={(v) => setRemember(Boolean(v))}
                  className="h-4 w-4 rounded-none border-[var(--ink)]/40 data-[state=checked]:border-[var(--clay)] data-[state=checked]:bg-[var(--clay)]"
                />
                Keep me signed in
              </label>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="group h-12 w-full rounded-none bg-[var(--ink)] px-6 text-[13px] uppercase tracking-[0.18em] text-[var(--paper)] transition-colors hover:bg-[var(--clay)] disabled:opacity-60"
            >
              {loading ? (
                <span className="flex items-center gap-3">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                  Signing in
                </span>
              ) : (
                <span className="flex items-center gap-3">
                  Sign in
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              )}
            </Button>
          </form>

          {/* Demo credentials — refined */}
          <div className="mt-12 border-t border-[var(--hairline)] pt-6">
            <div className="flex items-baseline justify-between">
              <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--ink)]/55">
                Demonstration · No production data
              </div>
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/40">
                01 / 02
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <DemoCred
                role="Admin"
                email="admin@casanext.dev"
                password="admin123"
                onUse={() => {
                  setEmail('admin@casanext.dev')
                  setPassword('admin123')
                }}
              />
              <DemoCred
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

          <p className="mt-10 max-w-sm text-xs leading-relaxed text-[var(--ink)]/45">
            By signing in you accept our{' '}
            <a href="#" className="underline decoration-[var(--ink)]/30 underline-offset-2 hover:decoration-[var(--clay)]">
              terms of service
            </a>{' '}
            and{' '}
            <a href="#" className="underline decoration-[var(--ink)]/30 underline-offset-2 hover:decoration-[var(--clay)]">
              privacy notice
            </a>
            .
          </p>
        </section>
      </main>

      {/* Bottom rule + colophon */}
      <div className="mx-auto max-w-[1400px] px-8 sm:px-12">
        <div className="h-px w-full bg-[var(--hairline)]" />
      </div>
      <footer className="mx-auto flex max-w-[1400px] items-center justify-between px-8 py-6 font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/50 sm:px-12">
        <div>Casanext Atelier · CH</div>
        <div className="hidden sm:block">A revamp of CASAONE · Casasoft</div>
        <div>v0.1.0</div>
      </footer>
    </div>
  )
}

function Field({
  label,
  trailing,
  children,
}: {
  label: string
  trailing?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <label className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--ink)]/60">
          {label}
        </label>
        {trailing}
      </div>
      <div className="field-underline border-b border-[var(--ink)]/20">{children}</div>
    </div>
  )
}

function DemoCred({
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
      className="group flex flex-col gap-1 border border-[var(--hairline)] bg-transparent px-3 py-2.5 text-left transition-colors hover:border-[var(--clay)] hover:bg-[oklch(0.55_0.13_40/0.04)]"
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/55">
          {role}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--clay)] opacity-0 transition-opacity group-hover:opacity-100">
          Use →
        </span>
      </div>
      <span className="font-mono text-[11px] text-[var(--ink)]">{email}</span>
      <span className="font-mono text-[11px] text-[var(--ink)]/55">{password}</span>
    </button>
  )
}

import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)

  return (
    <div className="paper paper-grain relative min-h-screen w-full">
      <header className="relative z-10 mx-auto flex max-w-[1400px] items-center justify-between px-8 pt-8 sm:px-12 sm:pt-10">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/60 transition-colors hover:text-[var(--clay)]"
        >
          <ArrowLeft className="h-3 w-3" /> Casanext · Sign in
        </Link>
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/60">
          Recovery
        </div>
      </header>

      <div className="mx-auto max-w-[1400px] px-8 sm:px-12">
        <div className="mt-6 h-px w-full bg-[var(--hairline)]" />
      </div>

      <main className="mx-auto flex min-h-[calc(100vh-200px)] max-w-[1400px] items-center px-8 sm:px-12">
        <div className="grid w-full grid-cols-1 gap-y-12 lg:grid-cols-[1.15fr_1fr] lg:gap-x-20">
          <section className="rise relative flex flex-col justify-center">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[var(--clay)]">
              Recovery
            </div>
            <h1
              className="mt-6 text-[var(--ink)]"
              style={{
                fontFamily: 'var(--font-display)',
                fontStyle: 'italic',
                fontSize: 'clamp(3.5rem, 8vw, 7rem)',
                lineHeight: 0.92,
                letterSpacing: '-0.03em',
              }}
            >
              Lost your <br />
              way?
            </h1>
            <p
              className="mt-8 max-w-md text-xl leading-snug text-[var(--ink)]"
              style={{ fontFamily: 'var(--font-display)', fontWeight: 400 }}
            >
              Enter the email tied to your account and we will dispatch a
              <span className="italic"> single-use </span>
              link to set a new password.
            </p>
          </section>

          <section className="rise relative" style={{ animationDelay: '180ms' }}>
            <div className="h-px w-12 bg-[var(--clay)]" />
            {submitted ? (
              <div className="mt-8 space-y-8">
                <CheckCircle2 className="h-10 w-10 text-[var(--clay)]" strokeWidth={1.5} />
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--ink)]/55">
                    Dispatched
                  </div>
                  <h2
                    className="mt-3 text-3xl text-[var(--ink)]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Check <span className="italic">your inbox</span>.
                  </h2>
                  <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--ink)]/65">
                    If <span className="font-mono text-[var(--ink)]">{email}</span> matches
                    an account, you will receive a reset link within a few minutes. The link
                    expires after thirty minutes.
                  </p>
                </div>
                <Link
                  to="/login"
                  className="group inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--ink)] transition-colors hover:text-[var(--clay)]"
                >
                  <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
                  Return to sign in
                </Link>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  setSubmitted(true)
                }}
                className="mt-8 space-y-8"
              >
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--ink)]/55">
                    Chapter Nº 02 — Recovery
                  </div>
                  <h2
                    className="mt-3 text-3xl text-[var(--ink)]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Reset <span className="italic">your password</span>.
                  </h2>
                </div>

                <div className="space-y-2">
                  <label className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--ink)]/60">
                    Email
                  </label>
                  <div className="field-underline border-b border-[var(--ink)]/20">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-transparent pb-2 pt-1 text-[15px] text-[var(--ink)] placeholder:text-[var(--ink)]/30 focus:outline-none"
                      placeholder="you@studio.ch"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="group h-12 w-full rounded-none bg-[var(--ink)] px-6 text-[13px] uppercase tracking-[0.18em] text-[var(--paper)] transition-colors hover:bg-[var(--clay)]"
                >
                  <span className="flex items-center gap-3">
                    Send reset link
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Button>
              </form>
            )}
          </section>
        </div>
      </main>

      <div className="mx-auto max-w-[1400px] px-8 sm:px-12">
        <div className="h-px w-full bg-[var(--hairline)]" />
      </div>
      <footer className="mx-auto flex max-w-[1400px] items-center justify-between px-8 py-6 font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/50 sm:px-12">
        <div>Casanext Atelier · CH</div>
        <div>v0.1.0</div>
      </footer>
    </div>
  )
}

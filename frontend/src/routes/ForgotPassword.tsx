import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, CheckCircle2, Home } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)

  return (
    <div className="min-h-screen w-full bg-[var(--paper)] text-[var(--ink)]">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-6 py-12">
        <Link
          to="/login"
          className="inline-flex items-center gap-3 text-[var(--ink)] transition-colors hover:text-[var(--clay)]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--ink)] text-[var(--paper)]">
            <Home className="h-4 w-4" />
          </div>
          <span className="text-xl font-semibold tracking-[-0.02em]">Casanext</span>
        </Link>

        <div className="my-auto rise space-y-6">
          {submitted ? (
            <>
              <CheckCircle2 className="h-10 w-10 text-[var(--clay)]" strokeWidth={1.5} />
              <div className="space-y-2">
                <h1 className="text-2xl font-semibold tracking-tight">Check your inbox</h1>
                <p className="text-sm leading-relaxed text-[var(--ink)]/65">
                  If <span className="font-mono text-[var(--ink)]">{email}</span> matches an account,
                  you will receive a reset link within a few minutes. The link expires after thirty minutes.
                </p>
              </div>
              <Button asChild variant="outline" className="w-full">
                <Link to="/login">
                  <ArrowLeft className="mr-2 h-4 w-4" /> Back to sign in
                </Link>
              </Button>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <h1 className="text-2xl font-semibold tracking-tight">Reset password</h1>
                <p className="text-sm text-[var(--ink)]/65">
                  Enter the email tied to your account and we will send a single-use reset link.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  setSubmitted(true)
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@studio.ch"
                  />
                </div>
                <Button type="submit" className="group h-11 w-full bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--clay)]">
                  Send reset link
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Button>
              </form>
              <div className="text-center">
                <Link to="/login" className="inline-flex items-center text-sm text-[var(--ink)]/60 hover:text-[var(--clay)]">
                  <ArrowLeft className="mr-1 h-3 w-3" /> Back to sign in
                </Link>
              </div>
            </>
          )}
        </div>

        <div className="text-center text-xs text-[var(--ink)]/40">
          Casanext · Zürich · Genève · Lugano
        </div>
      </div>
    </div>
  )
}

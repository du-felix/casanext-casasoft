import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Building2, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useAuth } from '@/lib/auth'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('admin@casanext.dev')
  const [password, setPassword] = useState('admin123')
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
    <div className="grid min-h-screen grid-cols-1 bg-muted/40 lg:grid-cols-2">
      <div className="hidden bg-zinc-900 p-12 text-zinc-50 lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-zinc-50 text-zinc-900">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="text-lg font-semibold tracking-tight">Casanext</div>
        </div>
        <div className="space-y-4">
          <blockquote className="text-2xl font-light leading-relaxed">
            "Every property tells a story, every client deserves a partner who listens. Casanext keeps
            both organized so you can focus on what matters."
          </blockquote>
          <div className="text-sm text-zinc-400">— Casanext team</div>
        </div>
        <div className="grid grid-cols-3 gap-4 text-sm text-zinc-400">
          <div>
            <div className="text-2xl font-medium text-zinc-50">12+</div>
            <div>property portals</div>
          </div>
          <div>
            <div className="text-2xl font-medium text-zinc-50">4</div>
            <div>languages</div>
          </div>
          <div>
            <div className="text-2xl font-medium text-zinc-50">Swiss</div>
            <div>data hosting</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-6 lg:p-12">
        <Card className="w-full max-w-md border-0 shadow-lg lg:border lg:shadow-none">
          <CardContent className="space-y-6 p-8">
            <div className="space-y-2 text-center">
              <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
              <p className="text-sm text-muted-foreground">
                Sign in to your Casanext account
              </p>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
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
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link to="/forgot" className="text-xs text-primary hover:underline">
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
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="remember" defaultChecked />
                <Label htmlFor="remember" className="text-sm font-normal">
                  Remember me for 30 days
                </Label>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>

            <div className="space-y-3 rounded-md border border-dashed bg-muted/30 p-4 text-xs">
              <div className="font-medium text-foreground">Demo accounts</div>
              <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                <div>
                  <div className="font-mono">admin@casanext.dev</div>
                  <div className="font-mono opacity-70">admin123</div>
                </div>
                <div>
                  <div className="font-mono">agent@casanext.dev</div>
                  <div className="font-mono opacity-70">agent123</div>
                </div>
              </div>
            </div>

            <p className="text-center text-xs text-muted-foreground">
              By signing in you agree to our Terms and Privacy Policy.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

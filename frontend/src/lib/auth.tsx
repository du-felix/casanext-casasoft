import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, bootstrapCsrf } from './api'
import type { User } from './types'

interface AuthContextValue {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  async function refresh() {
    try {
      const res = await api.get<User>('/auth/me')
      setUser(res.data)
    } catch {
      setUser(null)
    }
  }

  useEffect(() => {
    ;(async () => {
      try {
        await bootstrapCsrf()
        await refresh()
      } catch (err) {
        // Backend unreachable / wrong CORS / 502 — don't soft-lock the UI on
        // "Loading…" forever. Surface as logged-out so the user lands on /login
        // and sees a real error there.
        console.error('Auth bootstrap failed:', err)
        setUser(null)
      } finally {
        setIsLoading(false)
      }
    })()
  }, [])

  async function login(email: string, password: string) {
    await bootstrapCsrf()
    const res = await api.post<User>('/auth/login', { email, password })
    setUser(res.data)
  }

  async function logout() {
    await api.post('/auth/logout')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

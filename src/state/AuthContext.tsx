import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import { authApi } from '../lib/tursoApi'

interface User {
  id: string
  email: string
}

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

// Demo mode: set to true when running without backend
const DEMO_MODE = true

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (DEMO_MODE) {
      // Auto-login demo user
      setUser({ id: 'demo', email: 'demo@local' })
      setLoading(false)
      return
    }
    try {
      const data = await authApi.me()
      setUser(data.user)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const login = async (email: string, password: string) => {
    if (DEMO_MODE) {
      setUser({ id: 'demo', email })
      return
    }
    const data = await authApi.login(email, password)
    setUser(data.user)
  }

  const register = async (email: string, password: string) => {
    if (DEMO_MODE) {
      setUser({ id: 'demo', email })
      return
    }
    const data = await authApi.register(email, password)
    setUser(data.user)
  }

  const logout = async () => {
    if (DEMO_MODE) {
      setUser(null)
      return
    }
    await authApi.logout()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
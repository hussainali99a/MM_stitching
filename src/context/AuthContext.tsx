import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthContext, type AdminUser } from './authState'
import { getAdminSession, signIn, signOut } from '../services/supabase/adminApi'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getAdminSession()
      .then((session) => {
        if (active) setAdmin(session)
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not verify the sign-in session.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    setError('')
    const user = await signIn(username, password)
    setAdmin(user)
  }, [])

  const logout = useCallback(async () => {
    setError('')
    await signOut()
    setAdmin(null)
  }, [])

  const value = useMemo(() => ({ admin, loading, error, login, logout }), [admin, loading, error, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSupabaseClient, getSupabaseConfigurationError } from '../lib/supabase'
import { AuthContext } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [configurationError] = useState(getSupabaseConfigurationError)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(!configurationError)
  const [error, setError] = useState<string | null>(configurationError)

  useEffect(() => {
    if (configurationError) {
      return
    }

    let active = true
    const supabase = getSupabaseClient()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setError(null)
      setLoading(false)
    })

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) {
        setError(sessionError.message)
      } else {
        setSession(data.session)
      }
      setLoading(false)
    }).catch((sessionError: unknown) => {
      if (!active) return
      setError(sessionError instanceof Error ? sessionError.message : 'Unable to restore your session.')
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [configurationError])

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null)
    const { error: signInError } = await getSupabaseClient().auth.signInWithPassword({ email, password })
    if (signInError) {
      setError(signInError.message)
      throw signInError
    }
  }, [])

  const updatePassword = useCallback(async (password: string) => {
    setError(null)
    const { error: updateError } = await getSupabaseClient().auth.updateUser({ password })
    if (updateError) {
      setError(updateError.message)
      throw updateError
    }
  }, [])

  const sendPasswordRecovery = useCallback(async (email: string) => {
    setError(null)
    const redirectTo = new URL('/reset-password', window.location.origin).toString()
    const { error: recoveryError } = await getSupabaseClient().auth.resetPasswordForEmail(email, { redirectTo })
    if (recoveryError) {
      setError(recoveryError.message)
      throw recoveryError
    }
  }, [])

  const signOut = useCallback(async () => {
    const { error: signOutError } = await getSupabaseClient().auth.signOut()
    if (signOutError) {
      setError(signOutError.message)
      throw signOutError
    }
    setSession(null)
  }, [])

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    loading,
    error,
    signIn,
    sendPasswordRecovery,
    updatePassword,
    signOut,
  }), [session, loading, error, signIn, sendPasswordRecovery, updatePassword, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

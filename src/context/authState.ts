import { createContext, useContext } from 'react'

export interface AdminUser {
  id: string
  username: string
  displayName: string | null
}

export interface AuthContextValue {
  admin: AdminUser | null
  loading: boolean
  error: string
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}

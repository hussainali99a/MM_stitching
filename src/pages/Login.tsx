import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Scissors } from 'lucide-react'
import { useAuth } from '../context/authContext'
import { getSupabaseConfigurationError } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [recoverySent, setRecoverySent] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { user, loading, error: authError, signIn, sendPasswordRecovery } = useAuth()
  const navigate = useNavigate()
  const configurationError = getSupabaseConfigurationError()

  useEffect(() => {
    if (!loading && user) navigate('/dashboard', { replace: true })
  }, [loading, user, navigate])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Enter your email address and password.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await signIn(email.trim(), password)
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Sign in failed.')
    } finally {
      setSubmitting(false)
    }
  }

  async function sendRecovery(event: FormEvent) {
    event.preventDefault()
    if (!email.trim()) {
      setError('Enter your account email address.')
      return
    }
    setSubmitting(true)
    setError('')
    setRecoverySent(false)
    try {
      await sendPasswordRecovery(email.trim())
      setRecoverySent(true)
    } catch (recoveryError) {
      setError(recoveryError instanceof Error ? recoveryError.message : 'Password recovery could not be sent.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={recoveryMode ? sendRecovery : submit}>
        <div className="login-brand"><div className="brand-mark"><Scissors size={24} /></div><div><strong>M.M Stitching</strong><span>Shop Management</span></div></div>
        <h2>{recoveryMode ? 'Reset your password' : 'Shop Login'}</h2>
        <p>{recoveryMode ? 'We will email a secure password reset link to your account.' : 'Sign in with an invited email and password'}</p>
        {configurationError && <div className="alert error" role="alert">{configurationError}</div>}
        {(error || authError) && <div className="alert error" role="alert">{error || authError}</div>}
        {recoverySent && <div className="alert success" role="status">If this email has an account, a password reset link has been sent.</div>}
        <label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter email address" autoComplete="email" required /></label>
        {!recoveryMode && <label>Password<div className="password-input"><input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" autoComplete="current-password" required /><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>}
        <button className="primary full" type="submit" disabled={submitting || loading || Boolean(configurationError)}>{submitting ? 'Please wait…' : recoveryMode ? 'Send reset link' : 'Login'}</button>
        <button className="text-button" type="button" onClick={() => { setRecoveryMode(!recoveryMode); setError(''); setRecoverySent(false) }}>{recoveryMode ? 'Back to login' : 'Forgot password?'}</button>
        {!recoveryMode && <p className="auth-note">Access is invitation-only. Ask an owner to invite your email address.</p>}
      </form>
    </div>
  )
}

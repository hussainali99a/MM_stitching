import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Scissors } from 'lucide-react'
import { useAuth } from '../context/authState'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()
  const { admin, loading, error: sessionError, login } = useAuth()

  useEffect(() => {
    if (admin) navigate('/dashboard', { replace: true })
  }, [admin, navigate])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!username.trim() || !password) {
      setError('Enter a username and password.')
      return
    }
    setSubmitting(true)
    try {
      await login(username.trim(), password)
      navigate('/dashboard', { replace: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign-in failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand"><div className="brand-mark"><Scissors size={24} /></div><div><strong>M.M Stitching</strong><span>Shop Management</span></div></div>
        <h2>Staff Login</h2><p>Sign in to manage shop operations</p>
        {(error || sessionError) && <div className="alert error" role="alert">{error || sessionError}</div>}
        <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Enter username" autoComplete="username" /></label>
        <label>Password<div className="password-input"><input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" autoComplete="current-password" /><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
        <label className="remember"><input type="checkbox" /> Remember me</label>
        <button className="primary full" type="submit" disabled={submitting || loading}>{submitting ? 'Signing in…' : 'Login'}</button>
        <small className="mock-note">Sign in with the shop admin account.</small>
      </form>
    </div>
  )
}

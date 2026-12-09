import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { acceptAdminInvitation } from '../services/businessData'
import { useAuth } from '../context/authContext'

export default function CompleteAdminInvite() {
  const { user, loading, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (password.length < 8) {
      setError('Use at least 8 characters for the password.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await updatePassword(password)
      const shopId = await acceptAdminInvitation()
      if (!shopId) throw new Error('This invitation is invalid, expired, or already used.')
      navigate('/dashboard', { replace: true })
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : 'Unable to complete this invitation.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="loading-screen" role="status">Verifying invitation…</div>

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand"><div className="brand-mark">M</div><div><strong>M.M Stitching</strong><span>Shop member invitation</span></div></div>
        <h2>Complete your invitation</h2>
        {user ? (
          <>
            <p>Set your password to activate shop access for {user.email}.</p>
            {error && <div className="alert error" role="alert">{error}</div>}
            <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} required /></label>
            <label>Confirm password<input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} required /></label>
            <button className="primary full" type="submit" disabled={submitting}>{submitting ? 'Activating account…' : 'Set password and continue'}</button>
          </>
        ) : (
          <>
            <p>This invitation link is no longer active. Ask an administrator to send a new invitation.</p>
            <Link className="secondary" to="/login">Go to Admin Login</Link>
          </>
        )}
      </form>
    </div>
  )
}

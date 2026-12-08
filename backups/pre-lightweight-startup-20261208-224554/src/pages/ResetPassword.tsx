import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/authContext'

export default function ResetPassword() {
  const { user, loading, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (password.length < 8) {
      setError('Use at least 8 characters for the new password.')
      return
    }
    if (password !== confirmation) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await updatePassword(password)
      navigate('/dashboard', { replace: true })
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Password could not be updated.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="loading-screen" role="status">Checking your reset link…</div>

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand"><div className="brand-mark">M</div><div><strong>M.M Stitching</strong><span>Password recovery</span></div></div>
        <h2>Choose a new password</h2>
        {user ? (
          <>
            <p>Set a new password for {user.email}.</p>
            {error && <div className="alert error" role="alert">{error}</div>}
            <label>New password<input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
            <label>Confirm new password<input type="password" autoComplete="new-password" minLength={8} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></label>
            <button className="primary full" type="submit" disabled={submitting}>{submitting ? 'Updating…' : 'Update password'}</button>
          </>
        ) : (
          <>
            <p>This reset link is invalid or expired. Request a new one from the login page.</p>
            <Link className="secondary" to="/login">Back to login</Link>
          </>
        )}
      </form>
    </div>
  )
}

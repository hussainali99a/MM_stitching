import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Scissors } from 'lucide-react'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!username.trim() || !password) {
      setError('Enter a username and password.')
      return
    }
    navigate('/dashboard')
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand"><div className="brand-mark"><Scissors size={24} /></div><div><strong>M.M Stitching</strong><span>Shop Management</span></div></div>
        <h2>Staff Login</h2><p>Sign in to manage shop operations</p>
        {error && <div className="alert error" role="alert">{error}</div>}
        <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Enter username" autoComplete="username" /></label>
        <label>Password<div className="password-input"><input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" autoComplete="current-password" /><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
        <label className="remember"><input type="checkbox" /> Remember me</label>
        <button className="primary full" type="submit">Login</button>
        <small className="mock-note">Mock login — any username and password can be used.</small>
      </form>
    </div>
  )
}

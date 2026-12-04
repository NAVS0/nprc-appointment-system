import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { Alert, AuthShell, Field, PasswordInput } from '../../components/ui.jsx'

export default function Login() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const next = location.state?.from || '/'

  if (!loading && user) return <Navigate to={next} replace />

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (err) {
      if (err.message === 'Invalid login credentials') setError('Wrong email or password.')
      else if (err.message === 'Email not confirmed') setError('Confirm your email first. Open the link we sent to your inbox.')
      else setError(err.message)
      return
    }
    navigate(next, { replace: true })
  }

  return (
    <AuthShell title="Sign in" subtitle="Book and track your laboratory appointments.">
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="Email address">
          <input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" />
        </Field>
        <Field label="Password" extra={<Link to="/forgot-password">Forgot password?</Link>}>
          <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
        </Field>
        <Alert>{error}</Alert>
        <button className="btn primary block" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="auth-alt">
        New to the NPRC laboratory? <Link to="/signup">Create an account</Link>
      </p>
    </AuthShell>
  )
}

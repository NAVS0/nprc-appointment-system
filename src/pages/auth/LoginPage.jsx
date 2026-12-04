import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { Alert } from '../../components/ui.jsx'
import AuthLayout, { IconField, PasswordField } from '../../components/AuthLayout.jsx'
import Icon from '../../components/icons.jsx'

export default function LoginPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const next = location.state?.from || '/'

  if (!loading && user) return <Navigate to={next} replace />

  async function submit(e) {
    e.preventDefault()
    setError('')
    const errs = {}
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) errs.email = 'Enter the email you registered with.'
    if (!password) errs.password = 'Enter your password.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (err) {
      if (err.message === 'Invalid login credentials') setError('Wrong email or password. Check both and try again.')
      else if (err.message === 'Email not confirmed') setError('Confirm your email first. Open the link we sent to your inbox.')
      else setError(err.message)
      return
    }
    navigate(next, { replace: true })
  }

  return (
    <AuthLayout tab="signin" title="Welcome back" subtitle="Sign in to book and track your laboratory appointments.">
      <form className="auth2-form" onSubmit={submit} noValidate>
        <IconField
          id="login-email"
          label="Email address"
          icon="mail"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={e => { setEmail(e.target.value); setErrors(x => ({ ...x, email: '' })) }}
          error={errors.email}
        />
        <PasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={v => { setPassword(v); setErrors(x => ({ ...x, password: '' })) }}
          autoComplete="current-password"
          error={errors.password}
          extra={<Link to="/forgot-password" className="f2-link">Forgot password?</Link>}
        />
        <Alert>{error}</Alert>
        <button className="auth2-submit" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : <>Sign in <Icon name="arrow" size={18} /></>}
        </button>
      </form>
      <p className="auth2-switch">New to the NPRC laboratory? <Link to="/signup">Create an account</Link></p>
    </AuthLayout>
  )
}

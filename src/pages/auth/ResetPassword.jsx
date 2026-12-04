import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { Alert, Spinner } from '../../components/ui.jsx'
import AuthLayout, { PasswordField, StrengthMeter, passwordStrength } from '../../components/AuthLayout.jsx'
import Icon from '../../components/icons.jsx'

export default function ResetPassword() {
  const { user, loading, setRecovery } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (password.length < 8 || passwordStrength(password).score < 2) {
      setError('Use at least 8 characters with letters and a number.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    const { error: err } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (err) {
      setError(err.message)
      return
    }
    setRecovery(false)
    navigate('/', { replace: true })
  }

  if (loading) {
    return (
      <AuthLayout title="Set a new password">
        <Spinner />
      </AuthLayout>
    )
  }

  if (!user) {
    return (
      <AuthLayout title="Link expired" subtitle="This reset link is invalid or has expired.">
        <Link className="auth2-submit" to="/forgot-password">Send a new link <Icon name="arrow" size={18} /></Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Set a new password" subtitle={`For ${user.email}`}>
      <form className="auth2-form" onSubmit={submit} noValidate>
        <div>
          <PasswordField id="rp-pw" label="New password" value={password} onChange={setPassword} autoComplete="new-password" />
          <StrengthMeter password={password} />
        </div>
        <PasswordField id="rp-pw2" label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        <Alert>{error}</Alert>
        <button className="auth2-submit" type="submit" disabled={busy}>
          {busy ? 'Saving…' : <>Save password <Icon name="arrow" size={18} /></>}
        </button>
      </form>
    </AuthLayout>
  )
}

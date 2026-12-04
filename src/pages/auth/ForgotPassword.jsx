import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase.js'
import { Alert } from '../../components/ui.jsx'
import AuthLayout, { IconField } from '../../components/AuthLayout.jsx'
import Icon from '../../components/icons.jsx'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setFieldError('Enter the email address you registered with.')
      return
    }
    setBusy(true)
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`
    })
    setBusy(false)
    if (err) setError(err.message)
    else setSent(true)
  }

  if (sent) {
    return (
      <AuthLayout title="Check your email" subtitle={`If an account exists for ${email.trim()}, a reset link is on its way.`}>
        <div className="auth2-done">
          <span className="auth2-done-icon"><Icon name="mail" size={28} /></span>
          <p>Open the link on this device to set a new password. It can take a few minutes, so check your spam folder too.</p>
          <Link className="auth2-submit ghost" to="/login"><Icon name="arrowLeft" size={18} /> Back to sign in</Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your email and we'll send you a link to set a new one.">
      <form className="auth2-form" onSubmit={submit} noValidate>
        <IconField
          id="fp-email"
          label="Email address"
          icon="mail"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={e => { setEmail(e.target.value); setFieldError('') }}
          error={fieldError}
        />
        <Alert>{error}</Alert>
        <button className="auth2-submit" type="submit" disabled={busy}>
          {busy ? 'Sending…' : <>Send reset link <Icon name="arrow" size={18} /></>}
        </button>
      </form>
      <p className="auth2-switch"><Link to="/login">Back to sign in</Link></p>
    </AuthLayout>
  )
}

import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { CLIENT_CATEGORIES } from '../../lib/constants.js'
import { Alert, AuthShell, Field, PasswordInput } from '../../components/ui.jsx'

const EMPTY = {
  account_type: 'client',
  first_name: '',
  middle_name: '',
  last_name: '',
  email: '',
  phone: '',
  institution: '',
  client_category: '',
  password: '',
  confirm: ''
}

export default function Signup() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState('')

  if (!loading && user && !sentTo) return <Navigate to="/" replace />

  const set = key => e => {
    setF(prev => ({ ...prev, [key]: e.target.value }))
    setErrors(prev => ({ ...prev, [key]: '' }))
  }

  function validate() {
    const e = {}
    if (!f.first_name.trim()) e.first_name = 'Enter your first name.'
    if (!f.last_name.trim()) e.last_name = 'Enter your last name.'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = 'Enter a valid email address.'
    if (!/^(09\d{9}|\+639\d{9})$/.test(f.phone.replace(/[\s-]/g, ''))) e.phone = 'Use an 11-digit mobile number, e.g. 09171234567.'
    if (!f.institution.trim()) e.institution = 'Enter your school, agency or company.'
    if (!f.client_category) e.client_category = 'Choose a category.'
    if (f.password.length < 8) e.password = 'Use at least 8 characters.'
    else if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = 'Use letters and at least one number.'
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!validate()) return
    if (!agree) {
      setError('Agree to the data privacy notice to continue.')
      return
    }
    setBusy(true)
    const { data, error: err } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          account_type: f.account_type,
          first_name: f.first_name.trim(),
          middle_name: f.middle_name.trim(),
          last_name: f.last_name.trim(),
          phone: f.phone.replace(/[\s-]/g, ''),
          institution: f.institution.trim(),
          client_category: f.client_category
        }
      }
    })
    setBusy(false)
    if (err) {
      setError(/already registered/i.test(err.message) ? 'That email already has an account. Sign in instead.' : err.message)
      return
    }
    if (data.session) navigate('/', { replace: true })
    else setSentTo(f.email.trim())
  }

  if (sentTo) {
    return (
      <AuthShell title="Check your email" subtitle={`We sent a confirmation link to ${sentTo}.`}>
        <p>Open the link to activate your account, then sign in. The email can take a few minutes; check your spam folder too.</p>
        <Link className="btn primary block" to="/login">Go to sign in</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Create an account" subtitle="Register once to book and track laboratory appointments.">
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <span className="field-label"><span>I am registering as <em>*</em></span></span>
          <div className="seg">
            {[
              ['client', 'Client', 'Student or outside client requesting tests'],
              ['researcher', 'Researcher', 'Faculty or project researcher using the lab']
            ].map(([v, t, d]) => (
              <button key={v} type="button" aria-pressed={f.account_type === v} onClick={() => setF(p => ({ ...p, account_type: v }))}>
                <b>{t}</b>
                <span>{d}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid3">
          <Field label="First name" required error={errors.first_name}>
            <input value={f.first_name} onChange={set('first_name')} autoComplete="given-name" aria-invalid={!!errors.first_name} />
          </Field>
          <Field label="Middle name">
            <input value={f.middle_name} onChange={set('middle_name')} autoComplete="additional-name" />
          </Field>
          <Field label="Last name" required error={errors.last_name}>
            <input value={f.last_name} onChange={set('last_name')} autoComplete="family-name" aria-invalid={!!errors.last_name} />
          </Field>
        </div>

        <div className="grid2">
          <Field label="Email address" required error={errors.email}>
            <input type="email" value={f.email} onChange={set('email')} autoComplete="email" placeholder="name@example.com" aria-invalid={!!errors.email} />
          </Field>
          <Field label="Mobile number" required error={errors.phone}>
            <input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="09XXXXXXXXX" aria-invalid={!!errors.phone} />
          </Field>
        </div>

        <div className="grid2">
          <Field label="School / agency / company" required error={errors.institution}>
            <input value={f.institution} onChange={set('institution')} autoComplete="organization" aria-invalid={!!errors.institution} />
          </Field>
          <Field label="Category" required error={errors.client_category}>
            <select value={f.client_category} onChange={set('client_category')} aria-invalid={!!errors.client_category}>
              <option value="">Select</option>
              {CLIENT_CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>

        <div className="grid2">
          <Field label="Password" required error={errors.password}>
            <PasswordInput value={f.password} onChange={v => { setF(p => ({ ...p, password: v })); setErrors(p => ({ ...p, password: '' })) }} autoComplete="new-password" invalid={!!errors.password} />
          </Field>
          <Field label="Confirm password" required error={errors.confirm}>
            <PasswordInput value={f.confirm} onChange={v => { setF(p => ({ ...p, confirm: v })); setErrors(p => ({ ...p, confirm: '' })) }} autoComplete="new-password" invalid={!!errors.confirm} />
          </Field>
        </div>
        <p className="hint">At least 8 characters with letters and a number.</p>

        <label className="check">
          <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />
          <span>I agree that the NPRC may collect and use my personal information to process laboratory requests, in line with the Data Privacy Act of 2012 (RA 10173).</span>
        </label>

        <Alert>{error}</Alert>
        <button className="btn primary block" type="submit" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="auth-alt">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthShell>
  )
}

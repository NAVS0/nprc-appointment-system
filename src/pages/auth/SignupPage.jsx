import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { CLIENT_CATEGORIES } from '../../lib/constants.js'
import { Alert } from '../../components/ui.jsx'
import AuthLayout, { IconField, PasswordField, StrengthMeter, passwordStrength } from '../../components/AuthLayout.jsx'
import Icon from '../../components/icons.jsx'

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

const TYPES = [
  { id: 'client', icon: 'user', title: 'Client', text: 'Student or outside client requesting tests' },
  { id: 'researcher', icon: 'beaker', title: 'Researcher', text: 'Faculty or project researcher using the lab' }
]

export default function SignupPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [f, setF] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState('')

  if (!loading && user && !sentTo) return <Navigate to="/" replace />

  const set = key => e => {
    setF(p => ({ ...p, [key]: e.target.value }))
    setErrors(p => ({ ...p, [key]: '' }))
  }

  function validateStep1() {
    const e = {}
    if (!f.first_name.trim()) e.first_name = 'Enter your first name.'
    if (!f.last_name.trim()) e.last_name = 'Enter your last name.'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = 'Enter a valid email address.'
    if (!/^(09\d{9}|\+639\d{9})$/.test(f.phone.replace(/[\s-]/g, ''))) e.phone = 'Use an 11-digit mobile number, e.g. 09171234567.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function validateStep2() {
    const e = {}
    if (!f.institution.trim()) e.institution = 'Enter your school, agency or company.'
    if (!f.client_category) e.client_category = 'Choose a category.'
    if (f.password.length < 8) e.password = 'Use at least 8 characters.'
    else if (passwordStrength(f.password).score < 2) e.password = 'Use letters and at least one number.'
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function next(e) {
    e.preventDefault()
    if (validateStep1()) {
      setError('')
      setStep(2)
    }
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!validateStep2()) return
    if (!agree) {
      setError('Tick the data privacy box to continue.')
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
      if (/already registered/i.test(err.message)) {
        setStep(1)
        setErrors({ email: 'This email already has an account. Sign in instead.' })
      } else setError(err.message)
      return
    }
    if (data.session) navigate('/', { replace: true })
    else setSentTo(f.email.trim())
  }

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" subtitle={`We sent a confirmation link to ${sentTo}.`}>
        <div className="auth2-done">
          <span className="auth2-done-icon"><Icon name="mail" size={28} /></span>
          <p>Open the link in that email to activate your account, then sign in. It can take a few minutes, so check your spam folder too.</p>
          <Link className="auth2-submit" to="/login">Go to sign in <Icon name="arrow" size={18} /></Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout tab="signup" wide title="Create your account" subtitle="Register once to book and track laboratory appointments.">
      <div className="auth2-steps" aria-label={`Step ${step} of 2`}>
        <div className="auth2-steps-bar"><i style={{ width: step === 1 ? '50%' : '100%' }} /></div>
        <div className="auth2-steps-labels">
          <span className={step === 1 ? 'on' : 'done'}>{step > 1 ? <Icon name="check" size={14} /> : '1'} About you</span>
          <span className={step === 2 ? 'on' : ''}>2 Institution & password</span>
        </div>
      </div>

      {step === 1 ? (
        <form className="auth2-form" onSubmit={next} noValidate>
          <div className="f2">
            <div className="f2-label"><span>I am registering as <em>*</em></span></div>
            <div className="auth2-types" role="radiogroup" aria-label="Account type">
              {TYPES.map(t => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={f.account_type === t.id}
                  className={f.account_type === t.id ? 'on' : ''}
                  onClick={() => setF(p => ({ ...p, account_type: t.id }))}
                >
                  <span className="auth2-type-icon"><Icon name={t.icon} size={20} /></span>
                  <span>
                    <b>{t.title}</b>
                    <small>{t.text}</small>
                  </span>
                  <span className="auth2-type-check"><Icon name="check" size={14} /></span>
                </button>
              ))}
            </div>
          </div>

          <div className="auth2-grid3">
            <IconField id="su-first" label="First name" required autoComplete="given-name" value={f.first_name} onChange={set('first_name')} error={errors.first_name} />
            <IconField id="su-middle" label="Middle name" autoComplete="additional-name" value={f.middle_name} onChange={set('middle_name')} />
            <IconField id="su-last" label="Last name" required autoComplete="family-name" value={f.last_name} onChange={set('last_name')} error={errors.last_name} />
          </div>
          <div className="auth2-grid2">
            <IconField id="su-email" label="Email address" required icon="mail" type="email" autoComplete="email" placeholder="name@example.com" value={f.email} onChange={set('email')} error={errors.email} />
            <IconField id="su-phone" label="Mobile number" required icon="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="09XXXXXXXXX" value={f.phone} onChange={set('phone')} error={errors.phone} />
          </div>

          <button className="auth2-submit" type="submit">Continue <Icon name="arrow" size={18} /></button>
        </form>
      ) : (
        <form className="auth2-form" onSubmit={submit} noValidate>
          <div className="auth2-grid2">
            <IconField id="su-inst" label="School / agency / company" required icon="building" autoComplete="organization" placeholder="e.g. Partido State University" value={f.institution} onChange={set('institution')} error={errors.institution} />
            <div className="f2">
              <div className="f2-label"><label htmlFor="su-cat">Category <em>*</em></label></div>
              <span className={`f2-box${errors.client_category ? ' bad' : ''}`}>
                <Icon name="users" size={18} />
                <select id="su-cat" value={f.client_category} onChange={set('client_category')} aria-invalid={errors.client_category ? 'true' : 'false'}>
                  <option value="">Select</option>
                  {CLIENT_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </span>
              {errors.client_category && <span className="f2-err">{errors.client_category}</span>}
            </div>
          </div>
          <div className="auth2-grid2">
            <div>
              <PasswordField id="su-pw" label="Password" required value={f.password} onChange={v => { setF(p => ({ ...p, password: v })); setErrors(p => ({ ...p, password: '' })) }} autoComplete="new-password" error={errors.password} />
              <StrengthMeter password={f.password} />
            </div>
            <PasswordField id="su-pw2" label="Confirm password" required value={f.confirm} onChange={v => { setF(p => ({ ...p, confirm: v })); setErrors(p => ({ ...p, confirm: '' })) }} autoComplete="new-password" error={errors.confirm} hint="Type the same password again." />
          </div>

          <label className="auth2-check">
            <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />
            <span>I agree that the NPRC may collect and use my personal information to process laboratory requests, in line with the Data Privacy Act of 2012 (RA 10173).</span>
          </label>

          <Alert>{error}</Alert>
          <div className="auth2-actions">
            <button type="button" className="auth2-back" onClick={() => { setStep(1); setError('') }}>
              <Icon name="arrowLeft" size={18} /> Back
            </button>
            <button className="auth2-submit" type="submit" disabled={busy}>
              {busy ? 'Creating account…' : <>Create account <Icon name="arrow" size={18} /></>}
            </button>
          </div>
        </form>
      )}

      <p className="auth2-switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </AuthLayout>
  )
}

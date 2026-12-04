import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LAB } from '../lib/constants.js'
import Icon from './icons.jsx'
import Logos from './Logos.jsx'

// Two-panel layout for sign in, sign up and password pages.
// `tab` shows the Sign in / Create account switch ('signin' or 'signup').
export default function AuthLayout({ tab, title, subtitle, wide = false, children, footer }) {
  return (
    <div className="auth2">
      <aside className="auth2-brand">
        <div className="auth2-brand-top">
          <Logos size={52} className="on-navy" />
          <span className="auth2-org">
            <strong>{LAB.name}</strong>
            <span>Partido State University · Laboratory Appointment System</span>
          </span>
        </div>

        <div className="auth2-pitch">
          <h2>Book the lab.<br />Track every request.</h2>
          <p>{LAB.unit}: bioassay tests, consultations and equipment in one place.</p>
          <ul>
            <li><span><Icon name="calendar" size={18} /></span>See open slots before you request</li>
            <li><span><Icon name="cpu" size={18} /></span>Reserve equipment by the hour or by the day</li>
            <li><span><Icon name="bell" size={18} /></span>Get notified the moment staff approve</li>
          </ul>
        </div>

        <div className="auth2-preview" aria-hidden="true">
          <div className="auth2-preview-head">
            <span className="auth2-preview-icon"><Icon name="check" size={16} /></span>
            <span>
              <strong>Request approved</strong>
              <small>NPRC-261207-4F3A2</small>
            </span>
            <em>Approved</em>
          </div>
          <div className="auth2-preview-body">
            <span className="auth2-preview-date"><small>Dec</small><b>7</b></span>
            <span>
              <strong>Brine Shrimp Lethality Assay</strong>
              <small>Monday · 9:00 AM – 10:00 AM</small>
            </span>
          </div>
        </div>

        <div className="auth2-hours"><Icon name="clock" size={15} /> {LAB.hours}</div>
      </aside>

      <main className="auth2-main">
        <div className="auth2-mobile-brand">
          <Logos size={40} />
          <span className="auth2-org dark">
            <strong>{LAB.name}</strong>
            <span>Partido State University</span>
          </span>
        </div>

        <div className={`auth2-card${wide ? ' wide' : ''}`}>
          {tab && (
            <nav className="auth2-tabs" aria-label="Account">
              <Link to="/login" className={tab === 'signin' ? 'on' : ''} aria-current={tab === 'signin' ? 'page' : undefined}>Sign in</Link>
              <Link to="/signup" className={tab === 'signup' ? 'on' : ''} aria-current={tab === 'signup' ? 'page' : undefined}>Create account</Link>
            </nav>
          )}
          <header className="auth2-head">
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </header>
          {children}
        </div>

        <p className="auth2-foot">
          <Icon name="shield" size={15} />
          {footer || 'Your information is handled under the Data Privacy Act of 2012 (RA 10173).'}
        </p>
      </main>
    </div>
  )
}

// Text field with a leading icon
export function IconField({ label, required, error, hint, extra, icon, id, ...input }) {
  return (
    <div className="f2">
      <div className="f2-label">
        <label htmlFor={id}>{label}{required && <em> *</em>}</label>
        {extra}
      </div>
      <span className={`f2-box${error ? ' bad' : ''}`}>
        {icon && <Icon name={icon} size={18} />}
        <input id={id} aria-invalid={error ? 'true' : 'false'} aria-describedby={error ? `${id}-err` : undefined} {...input} />
      </span>
      {error ? <span className="f2-err" id={`${id}-err`}>{error}</span> : hint && <span className="f2-hint">{hint}</span>}
    </div>
  )
}

// Password field with a lock icon and a show / hide button
export function PasswordField({ label, required, error, hint, extra, id, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <div className="f2">
      <div className="f2-label">
        <label htmlFor={id}>{label}{required && <em> *</em>}</label>
        {extra}
      </div>
      <span className={`f2-box${error ? ' bad' : ''}`}>
        <Icon name="lock" size={18} />
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-invalid={error ? 'true' : 'false'}
        />
        <button type="button" className="f2-eye" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
          <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
        </button>
      </span>
      {error ? <span className="f2-err">{error}</span> : hint && <span className="f2-hint">{hint}</span>}
    </div>
  )
}

// 0–4 score and label for the password strength meter
export function passwordStrength(pw) {
  if (!pw) return { score: 0, label: '' }
  let score = 0
  if (pw.length >= 8) score++
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score++
  return { score, label: ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][score] }
}

export function StrengthMeter({ password }) {
  const { score, label } = passwordStrength(password)
  if (!password) return null
  return (
    <div className={`meter s${score}`} aria-live="polite">
      <span className="meter-bars">{[1, 2, 3, 4].map(i => <i key={i} className={i <= score ? 'on' : ''} />)}</span>
      <span className="meter-label">Strength: {label}</span>
    </div>
  )
}

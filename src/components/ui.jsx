import { useState } from 'react'
import { STATUS, LAB } from '../lib/constants.js'

export function Field({ label, required, error, extra, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">
        <span>
          {label}
          {required && <em> *</em>}
        </span>
        {extra}
      </span>
      {children}
      {error && <span className="field-error">{error}</span>}
    </label>
  )
}

export function PasswordInput({ value, onChange, autoComplete, invalid, id }) {
  const [show, setShow] = useState(false)
  return (
    <span className="pw">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={e => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-invalid={invalid ? 'true' : 'false'}
      />
      <button type="button" className="pw-toggle" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? 'Hide' : 'Show'}
      </button>
    </span>
  )
}

export function StatusPill({ status }) {
  return <span className={`pill st-${status}`}>{STATUS[status] || status}</span>
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="spinner-wrap" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <span>{children}</span>}
      {action}
    </div>
  )
}

export function Alert({ kind = 'error', children }) {
  if (!children) return null
  return (
    <div className={`alert ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth">
      <aside className="auth-brand">
        <div>
          <div className="eyebrow">{LAB.name}</div>
          <h2>Laboratory Appointment System</h2>
          <p>{LAB.unit}</p>
        </div>
        <ul>
          <li>Book bioassay tests, consultations and research sessions</li>
          <li>See open slots before you request</li>
          <li>Track approval and get notified of every change</li>
        </ul>
        <div className="auth-hours">{LAB.hours}</div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
        </div>
      </main>
    </div>
  )
}

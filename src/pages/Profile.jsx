import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'
import { CLIENT_CATEGORIES, ROLES } from '../lib/constants.js'
import { Alert, Field, PageHeader, PasswordInput } from '../components/ui.jsx'

export default function Profile() {
  const { profile, refreshProfile } = useAuth()
  const [f, setF] = useState({
    first_name: profile.first_name,
    middle_name: profile.middle_name,
    last_name: profile.last_name,
    phone: profile.phone,
    institution: profile.institution,
    client_category: profile.client_category
  })
  const [msg, setMsg] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)
  const [pw, setPw] = useState({ a: '', b: '' })
  const [pwMsg, setPwMsg] = useState({ kind: '', text: '' })

  const set = k => e => setF(p => ({ ...p, [k]: e.target.value }))

  async function save(e) {
    e.preventDefault()
    if (!f.first_name.trim() || !f.last_name.trim()) {
      setMsg({ kind: 'error', text: 'First and last name are required.' })
      return
    }
    if (!/^(09\d{9}|\+639\d{9})$/.test(f.phone.replace(/[\s-]/g, ''))) {
      setMsg({ kind: 'error', text: 'Use an 11-digit mobile number, e.g. 09171234567.' })
      return
    }
    setBusy(true)
    const { error } = await supabase
      .from('profiles')
      .update({
        first_name: f.first_name.trim(),
        middle_name: f.middle_name.trim(),
        last_name: f.last_name.trim(),
        phone: f.phone.replace(/[\s-]/g, ''),
        institution: f.institution.trim(),
        client_category: f.client_category
      })
      .eq('id', profile.id)
    setBusy(false)
    if (error) setMsg({ kind: 'error', text: error.message })
    else {
      setMsg({ kind: 'success', text: 'Profile saved.' })
      refreshProfile()
    }
  }

  async function changePassword(e) {
    e.preventDefault()
    if (pw.a.length < 8 || !/[A-Za-z]/.test(pw.a) || !/\d/.test(pw.a)) {
      setPwMsg({ kind: 'error', text: 'Use at least 8 characters with letters and a number.' })
      return
    }
    if (pw.a !== pw.b) {
      setPwMsg({ kind: 'error', text: 'Passwords do not match.' })
      return
    }
    const { error } = await supabase.auth.updateUser({ password: pw.a })
    if (error) setPwMsg({ kind: 'error', text: error.message })
    else {
      setPwMsg({ kind: 'success', text: 'Password changed.' })
      setPw({ a: '', b: '' })
    }
  }

  return (
    <>
      <PageHeader title="My profile" subtitle={`${profile.email} · ${ROLES[profile.role]}`} />
      <div className="two-col">
        <form className="card pad stack" onSubmit={save} noValidate>
          <h2 className="h2">Personal information</h2>
          <div className="grid3">
            <Field label="First name" required><input value={f.first_name} onChange={set('first_name')} /></Field>
            <Field label="Middle name"><input value={f.middle_name} onChange={set('middle_name')} /></Field>
            <Field label="Last name" required><input value={f.last_name} onChange={set('last_name')} /></Field>
          </div>
          <div className="grid2">
            <Field label="Mobile number" required><input type="tel" value={f.phone} onChange={set('phone')} /></Field>
            <Field label="Category">
              <select value={f.client_category} onChange={set('client_category')}>
                <option value="">Select</option>
                {CLIENT_CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>
          <Field label="School / agency / company"><input value={f.institution} onChange={set('institution')} /></Field>
          <Alert kind={msg.kind}>{msg.text}</Alert>
          <div className="actions"><button className="btn primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div>
        </form>

        <form className="card pad stack" onSubmit={changePassword} noValidate>
          <h2 className="h2">Change password</h2>
          <Field label="New password"><PasswordInput value={pw.a} onChange={v => setPw(p => ({ ...p, a: v }))} autoComplete="new-password" /></Field>
          <Field label="Confirm new password"><PasswordInput value={pw.b} onChange={v => setPw(p => ({ ...p, b: v }))} autoComplete="new-password" /></Field>
          <Alert kind={pwMsg.kind}>{pwMsg.text}</Alert>
          <div className="actions"><button className="btn primary" type="submit">Change password</button></div>
        </form>
      </div>
    </>
  )
}

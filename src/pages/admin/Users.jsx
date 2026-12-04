import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { ROLES, fullName } from '../../lib/constants.js'
import { Alert, PageHeader, Spinner } from '../../components/ui.jsx'

export default function Users() {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [msg, setMsg] = useState({ kind: '', text: '' })

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('*').order('last_name').order('first_name')
    if (error) setMsg({ kind: 'error', text: error.message })
    setRows(data || [])
  }, [])
  useEffect(() => { load() }, [load])

  async function update(p, patch, text) {
    setMsg({ kind: '', text: '' })
    const { error } = await supabase.from('profiles').update(patch).eq('id', p.id)
    if (error) setMsg({ kind: 'error', text: error.message })
    else {
      setMsg({ kind: 'success', text })
      load()
    }
  }

  if (!rows) return <Spinner />
  const term = q.trim().toLowerCase()
  const shown = rows.filter(p =>
    (!roleFilter || p.role === roleFilter) &&
    (!term || [fullName(p), p.email, p.institution].join(' ').toLowerCase().includes(term))
  )
  const counts = Object.keys(ROLES).map(r => [r, rows.filter(p => p.role === r).length])

  return (
    <>
      <PageHeader title="Users" subtitle="Assign roles and deactivate accounts. New sign-ups start as Client or Researcher." />
      <div className="toolbar">
        <div className="filters" role="group" aria-label="Role">
          <button type="button" aria-pressed={!roleFilter} onClick={() => setRoleFilter('')}>All ({rows.length})</button>
          {counts.map(([r, n]) => (
            <button key={r} type="button" aria-pressed={roleFilter === r} onClick={() => setRoleFilter(r)}>{ROLES[r]} ({n})</button>
          ))}
        </div>
        <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, email, institution" aria-label="Search users" />
      </div>
      <Alert kind={msg.kind}>{msg.text}</Alert>
      <div className="scroll">
        <table className="table">
          <thead>
            <tr><th>Name</th><th>Email</th><th>Mobile</th><th>Institution</th><th>Category</th><th>Role</th><th>Status</th></tr>
          </thead>
          <tbody>
            {shown.map(p => {
              const self = p.id === user.id
              return (
                <tr key={p.id} className={p.is_active ? '' : 'inactive'}>
                  <td><strong>{fullName(p) || '—'}</strong>{self && <span className="tag">You</span>}</td>
                  <td>{p.email}</td>
                  <td>{p.phone || '—'}</td>
                  <td>{p.institution || '—'}</td>
                  <td>{p.client_category || '—'}</td>
                  <td>
                    <select
                      value={p.role}
                      disabled={self}
                      aria-label={`Role of ${fullName(p)}`}
                      onChange={e => update(p, { role: e.target.value }, `${fullName(p)} is now ${ROLES[e.target.value]}.`)}
                    >
                      {Object.entries(ROLES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`btn sm ${p.is_active ? 'ghost' : 'approve'}`}
                      disabled={self}
                      onClick={() => update(p, { is_active: !p.is_active }, `${fullName(p)} ${p.is_active ? 'deactivated' : 'reactivated'}.`)}
                    >
                      {p.is_active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

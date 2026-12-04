import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { CATEGORIES } from '../../lib/constants.js'
import { Alert, Field, PageHeader, Spinner } from '../../components/ui.jsx'

const NEW = { category: 'lab', code: '', name: '', description: '', capacity: '1' }

export default function Services() {
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)
  const [draft, setDraft] = useState(NEW)
  const [msg, setMsg] = useState({ kind: '', text: '' })

  const load = useCallback(async () => {
    const { data } = await supabase.from('services').select('*').order('category').order('sort_order')
    setRows(data || [])
  }, [])
  useEffect(() => { load() }, [load])

  async function save(s) {
    const capacity = Number(s.capacity)
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) {
      setMsg({ kind: 'error', text: 'Units must be a whole number from 1 to 50.' })
      return
    }
    const { error } = await supabase.from('services')
      .update({ name: s.name.trim(), code: s.code.trim().toUpperCase(), description: s.description.trim(), sort_order: Number(s.sort_order) || 0, capacity })
      .eq('id', s.id)
    if (error) setMsg({ kind: 'error', text: error.message })
    else {
      setMsg({ kind: 'success', text: `${s.name} saved.` })
      setEdit(null)
      load()
    }
  }

  async function toggle(s) {
    const { error } = await supabase.from('services').update({ is_active: !s.is_active }).eq('id', s.id)
    if (error) setMsg({ kind: 'error', text: error.message })
    else load()
  }

  async function add(e) {
    e.preventDefault()
    const code = draft.code.trim().toUpperCase()
    if (!code || !draft.name.trim()) return setMsg({ kind: 'error', text: 'Enter a code and a name.' })
    const capacity = Number(draft.capacity)
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) return setMsg({ kind: 'error', text: 'Units must be a whole number from 1 to 50.' })
    const id = code.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const order = Math.max(0, ...rows.filter(r => r.category === draft.category).map(r => r.sort_order)) + 1
    const { error } = await supabase.from('services').insert({ id, category: draft.category, code, name: draft.name.trim(), description: draft.description.trim(), sort_order: order, capacity })
    if (error) return setMsg({ kind: 'error', text: error.code === '23505' ? 'A service with that code already exists.' : error.message })
    setMsg({ kind: 'success', text: `${draft.name.trim()} added.` })
    setDraft(NEW)
    load()
  }

  if (!rows) return <Spinner />

  return (
    <>
      <PageHeader
        title="Services"
        subtitle="What clients can book. Units is how many people or pieces of equipment can be booked in the same hour (for example 4 dehydrators). Turning a service off hides it from booking but keeps past records."
      />
      <Alert kind={msg.kind}>{msg.text}</Alert>
      {CATEGORIES.map(c => (
        <section key={c.id} className="svc-group">
          <h2 className="h2">{c.name}</h2>
          <div className="scroll">
            <table className="table">
              <thead><tr><th>Code</th><th>Name</th><th>Description</th><th title="How many people or equipment units can book the same hour">Units</th><th>Order</th><th>Bookable</th><th /></tr></thead>
              <tbody>
                {rows.filter(s => s.category === c.id).map(s =>
                  edit?.id === s.id ? (
                    <tr key={s.id}>
                      <td><input value={edit.code} onChange={e => setEdit({ ...edit, code: e.target.value })} aria-label="Code" size="6" /></td>
                      <td><input value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} aria-label="Name" /></td>
                      <td><textarea value={edit.description} onChange={e => setEdit({ ...edit, description: e.target.value })} aria-label="Description" /></td>
                      <td><input type="number" min="1" max="50" value={edit.capacity} onChange={e => setEdit({ ...edit, capacity: e.target.value })} aria-label="Units" style={{ width: 64 }} /></td>
                      <td><input type="number" value={edit.sort_order} onChange={e => setEdit({ ...edit, sort_order: e.target.value })} aria-label="Order" style={{ width: 64 }} /></td>
                      <td>{s.is_active ? 'Yes' : 'No'}</td>
                      <td className="nowrap">
                        <button type="button" className="btn sm primary" onClick={() => save(edit)}>Save</button>{' '}
                        <button type="button" className="btn sm ghost" onClick={() => setEdit(null)}>Cancel</button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={s.id} className={s.is_active ? '' : 'inactive'}>
                      <td className="mono">{s.code}</td>
                      <td><strong>{s.name}</strong></td>
                      <td className="muted">{s.description}</td>
                      <td><strong>{s.capacity}</strong></td>
                      <td>{s.sort_order}</td>
                      <td>
                        <label className="switch">
                          <input type="checkbox" checked={s.is_active} onChange={() => toggle(s)} aria-label={`${s.name} bookable`} />
                          <span>{s.is_active ? 'On' : 'Off'}</span>
                        </label>
                      </td>
                      <td><button type="button" className="btn sm ghost" onClick={() => setEdit({ ...s })}>Edit</button></td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <form className="card pad stack add-service" onSubmit={add} noValidate>
        <h2 className="h2">Add a service</h2>
        <div className="grid4">
          <Field label="Type" required>
            <select value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })}>
              {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Code" required><input value={draft.code} onChange={e => setDraft({ ...draft, code: e.target.value })} placeholder="e.g. ALPHA" /></Field>
          <Field label="Name" required><input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Alpha-amylase Inhibition Assay" /></Field>
          <Field label="Units" required><input type="number" min="1" max="50" value={draft.capacity} onChange={e => setDraft({ ...draft, capacity: e.target.value })} /></Field>
        </div>
        <Field label="Description"><textarea value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} placeholder="What the service covers and how long results take" /></Field>
        <div className="actions"><button className="btn primary" type="submit">Add service</button></div>
      </form>
    </>
  )
}

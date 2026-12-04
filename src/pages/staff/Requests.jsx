import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { APPT_SELECT, friendlyError } from '../../lib/queries.js'
import { CATEGORIES, fullName } from '../../lib/constants.js'
import { addDays, coversDay, endOf, todayStr } from '../../lib/dates.js'
import AppointmentCard from '../../components/AppointmentCard.jsx'
import { Alert, Empty, PageHeader, Spinner } from '../../components/ui.jsx'

const FILTERS = [
  ['pending', 'Waiting for review'],
  ['approved', 'Approved upcoming'],
  ['today', 'Today'],
  ['done', 'Completed / no-show'],
  ['closed', 'Declined / cancelled'],
  ['all', 'All']
]

export default function Requests() {
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('pending')
  const [category, setCategory] = useState('')
  const [q, setQ] = useState('')
  const [notes, setNotes] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .gte('end_date', addDays(todayStr(), -120))
      .order('appt_date')
      .order('start_hour')
    if (err) setError(friendlyError(err))
    setRows(data || [])
  }, [])

  useEffect(() => {
    load()
    const channel = supabase
      .channel('staff-requests')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, load)
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [load])

  async function setStatus(a, status) {
    setBusyId(a.id)
    setError('')
    const note = (notes[a.id] ?? '').trim()
    const patch = { status }
    if (note || status === 'declined') patch.staff_note = note
    if (status === 'declined' && !note) {
      setError('Add a short note explaining why the request is declined.')
      setBusyId(null)
      return
    }
    const { error: err } = await supabase.from('appointments').update(patch).eq('id', a.id)
    setBusyId(null)
    if (err) setError(friendlyError(err))
    else {
      setNotes(n => ({ ...n, [a.id]: '' }))
      load()
    }
  }

  if (!rows) return <Spinner />
  const today = todayStr()
  const term = q.trim().toLowerCase()
  const shown = rows.filter(a => {
    if (category && a.category !== category) return false
    if (term) {
      const hay = [a.ref_no, fullName(a.client), a.client?.institution, a.client?.email, a.project_title, a.service?.name].join(' ').toLowerCase()
      if (!hay.includes(term)) return false
    }
    switch (filter) {
      case 'pending': return a.status === 'pending' && endOf(a) >= today
      case 'approved': return a.status === 'approved' && endOf(a) >= today
      case 'today': return coversDay(a, today)
      case 'done': return ['completed', 'no_show'].includes(a.status)
      case 'closed': return ['declined', 'cancelled'].includes(a.status)
      default: return true
    }
  })
  if (['done', 'closed', 'all'].includes(filter)) shown.reverse()
  const pendingCount = rows.filter(a => a.status === 'pending' && endOf(a) >= today).length

  return (
    <>
      <PageHeader title="Requests" subtitle={`${pendingCount} waiting for review. The list updates by itself when new requests come in.`} />
      <div className="toolbar">
        <div className="filters" role="group" aria-label="Status">
          {FILTERS.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
        <div className="toolbar-right">
          <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Appointment type">
            <option value="">All types</option>
            {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, reference, project" aria-label="Search" />
        </div>
      </div>
      <Alert>{error}</Alert>
      {shown.length === 0 ? (
        <Empty title={filter === 'pending' ? 'All caught up' : 'No appointments here'}>
          {filter === 'pending' ? 'New requests appear here as soon as someone books.' : 'Try another filter or search term.'}
        </Empty>
      ) : (
        <div className="list">
          {shown.map(a => {
            const busy = busyId === a.id
            const past = endOf(a) < today
            return (
              <AppointmentCard
                key={a.id}
                a={a}
                showClient
                actions={
                  a.status === 'approved' ? (
                    <>
                      <button type="button" className="btn sm ghost" disabled={busy} onClick={() => setStatus(a, 'completed')}>Mark completed</button>
                      <button type="button" className="btn sm ghost" disabled={busy} onClick={() => setStatus(a, 'no_show')}>No-show</button>
                      {!past && <button type="button" className="btn sm danger-ghost" disabled={busy} onClick={() => setStatus(a, 'cancelled')}>Cancel</button>}
                    </>
                  ) : null
                }
              >
                {a.status === 'pending' && (
                  <div className="decide">
                    <input
                      value={notes[a.id] ?? ''}
                      onChange={e => setNotes(n => ({ ...n, [a.id]: e.target.value }))}
                      placeholder="Note to client (required when declining)"
                      aria-label={`Note for ${a.ref_no}`}
                    />
                    <button type="button" className="btn sm approve" disabled={busy} onClick={() => setStatus(a, 'approved')}>Approve</button>
                    <button type="button" className="btn sm danger-ghost" disabled={busy} onClick={() => setStatus(a, 'declined')}>Decline</button>
                  </div>
                )}
              </AppointmentCard>
            )
          })}
        </div>
      )}
    </>
  )
}

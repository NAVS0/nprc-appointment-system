import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { friendlyError } from '../../lib/queries.js'
import { fmtLongDate, isWeekend, todayStr } from '../../lib/dates.js'
import { Alert, Empty, Field, PageHeader, Spinner } from '../../components/ui.jsx'

export default function ClosedDates() {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)
  const [day, setDay] = useState('')
  const [reason, setReason] = useState('')
  const [msg, setMsg] = useState({ kind: '', text: '' })
  const [conflicts, setConflicts] = useState(0)

  const load = useCallback(async () => {
    const { data } = await supabase.from('closed_dates').select('*').gte('day', todayStr()).order('day')
    setRows(data || [])
  }, [])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    setConflicts(0)
    if (!day) return
    supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('appt_date', day).in('status', ['pending', 'approved'])
      .then(({ count }) => setConflicts(count || 0))
  }, [day])

  async function add(e) {
    e.preventDefault()
    if (!day) return setMsg({ kind: 'error', text: 'Pick a date.' })
    if (day < todayStr()) return setMsg({ kind: 'error', text: 'Pick today or a later date.' })
    if (isWeekend(day)) return setMsg({ kind: 'error', text: 'Weekends are already closed.' })
    const { error } = await supabase.from('closed_dates').insert({ day, reason: reason.trim() || 'Closed', created_by: user.id })
    if (error) return setMsg({ kind: 'error', text: error.code === '23505' ? 'That date is already closed.' : friendlyError(error) })
    setMsg({ kind: 'success', text: `${fmtLongDate(day)} is now closed for booking.` })
    setDay('')
    setReason('')
    load()
  }

  async function remove(d) {
    const { error } = await supabase.from('closed_dates').delete().eq('day', d)
    if (error) setMsg({ kind: 'error', text: friendlyError(error) })
    else load()
  }

  return (
    <>
      <PageHeader title="Closed dates" subtitle="Holidays, maintenance or events. Clients cannot book on these days." />
      <div className="two-col">
        <form className="card pad stack" onSubmit={add} noValidate>
          <h2 className="h2">Close a date</h2>
          <Field label="Date" required><input type="date" min={todayStr()} value={day} onChange={e => setDay(e.target.value)} /></Field>
          <Field label="Reason"><input value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Rizal Day, equipment calibration" /></Field>
          {conflicts > 0 && (
            <Alert kind="warn">
              {conflicts} active appointment{conflicts > 1 ? 's are' : ' is'} already booked that day. Closing the date does not cancel them; cancel them from Requests and add a note.
            </Alert>
          )}
          <Alert kind={msg.kind}>{msg.text}</Alert>
          <div className="actions"><button className="btn primary" type="submit">Close date</button></div>
        </form>
        <section>
          <h2 className="h2">Upcoming closed dates</h2>
          {!rows ? <Spinner /> : rows.length === 0 ? (
            <Empty title="No closed dates">The lab is open every weekday in the booking window.</Empty>
          ) : (
            <ul className="agenda">
              {rows.map(r => (
                <li key={r.day}>
                  <span className="agenda-main">
                    <strong>{fmtLongDate(r.day)}</strong>
                    <span>{r.reason}</span>
                  </span>
                  <button type="button" className="btn sm ghost" onClick={() => remove(r.day)}>Reopen</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

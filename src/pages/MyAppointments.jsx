import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'
import { APPT_SELECT, friendlyError } from '../lib/queries.js'
import { endOf, isPastHour, todayStr } from '../lib/dates.js'
import AppointmentCard from '../components/AppointmentCard.jsx'
import { Alert, Empty, PageHeader, Spinner } from '../components/ui.jsx'

const FILTERS = [
  ['upcoming', 'Upcoming'],
  ['pending', 'On hold'],
  ['past', 'Past'],
  ['closed', 'Declined / cancelled'],
  ['all', 'All']
]

export default function MyAppointments() {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('upcoming')
  const [error, setError] = useState('')
  const [armed, setArmed] = useState(null)

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .eq('user_id', user.id)
      .order('appt_date', { ascending: false })
      .order('start_hour', { ascending: false })
    if (err) setError(friendlyError(err))
    setRows(data || [])
  }, [user.id])

  useEffect(() => {
    load()
    const channel = supabase
      .channel(`my-appointments-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments', filter: `user_id=eq.${user.id}` }, load)
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [load, user.id])

  async function cancel(a) {
    if (armed !== a.id) {
      setArmed(a.id)
      setTimeout(() => setArmed(x => (x === a.id ? null : x)), 4000)
      return
    }
    setArmed(null)
    setError('')
    const { error: err } = await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', a.id)
    if (err) setError(friendlyError(err))
    load()
  }

  if (!rows) return <Spinner />
  const today = todayStr()
  const shown = rows.filter(a => {
    const active = ['pending', 'approved'].includes(a.status)
    switch (filter) {
      case 'upcoming': return active && endOf(a) >= today
      case 'pending': return a.status === 'pending'
      case 'past': return endOf(a) < today || ['completed', 'no_show'].includes(a.status)
      case 'closed': return ['declined', 'cancelled'].includes(a.status)
      default: return true
    }
  })
  if (filter === 'upcoming' || filter === 'pending') shown.reverse()

  return (
    <>
      <PageHeader
        title="My appointments"
        subtitle="Track your requests. You can cancel a request until its start time."
        actions={<Link className="btn primary" to="/book">Book an appointment</Link>}
      />
      <div className="filters" role="group" aria-label="Filter">
        {FILTERS.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>
      <Alert>{error}</Alert>
      {shown.length === 0 ? (
        <Empty title="Nothing here" action={<Link className="btn primary sm" to="/book">Book an appointment</Link>}>
          {rows.length ? 'No appointments match this filter.' : 'You have not sent any requests yet.'}
        </Empty>
      ) : (
        <div className="list">
          {shown.map(a => (
            <AppointmentCard
              key={a.id}
              a={a}
              actions={
                ['pending', 'approved'].includes(a.status) && !isPastHour(a.appt_date, a.start_hour) ? (
                  <button type="button" className={`btn sm ${armed === a.id ? 'danger' : 'ghost'}`} onClick={() => cancel(a)}>
                    {armed === a.id ? 'Tap again to cancel' : 'Cancel request'}
                  </button>
                ) : null
              }
            />
          ))}
        </div>
      )}
    </>
  )
}

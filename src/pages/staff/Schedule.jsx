import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { APPT_SELECT } from '../../lib/queries.js'
import { HOURS, STATUS, fullName } from '../../lib/constants.js'
import { addDays, apptTime, coversDay, endOf, fmtDate, fmtHour, mondayOf, parseDate, todayStr, weekdaysBetween } from '../../lib/dates.js'
import { PageHeader, Spinner } from '../../components/ui.jsx'

export default function Schedule() {
  const [week, setWeek] = useState(0)
  const [rows, setRows] = useState(null)
  const [closed, setClosed] = useState({})
  const monday = mondayOf(week)
  const friday = addDays(monday, 4)
  const days = [0, 1, 2, 3, 4].map(i => addDays(monday, i))

  const load = useCallback(async () => {
    const [{ data }, { data: c }] = await Promise.all([
      // everything in use this week, including several-day bookings that started earlier
      supabase.from('appointments').select(APPT_SELECT).lte('appt_date', friday).gte('end_date', monday)
        .in('status', ['pending', 'approved', 'completed', 'no_show']),
      supabase.from('closed_dates').select('*').gte('day', monday).lte('day', friday)
    ])
    setRows(data || [])
    setClosed(Object.fromEntries((c || []).map(r => [r.day, r.reason])))
  }, [monday, friday])

  useEffect(() => {
    setRows(null)
    load()
    const channel = supabase
      .channel(`schedule-${monday}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, load)
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [load, monday])

  const label = `${fmtDate(monday, { month: 'short', day: 'numeric' })} – ${fmtDate(friday, { month: 'short', day: 'numeric', year: 'numeric' })}`
  const wholeDay = rows?.filter(a => a.all_day) || []
  const hourly = rows?.filter(a => !a.all_day) || []

  return (
    <>
      <PageHeader
        title="Lab schedule"
        subtitle={week === 0 ? `This week · ${label}` : label}
        actions={
          <div className="row">
            <button type="button" className="btn ghost sm" onClick={() => setWeek(w => w - 1)}>← Previous</button>
            <button type="button" className="btn ghost sm" onClick={() => setWeek(0)}>This week</button>
            <button type="button" className="btn ghost sm" onClick={() => setWeek(w => w + 1)}>Next →</button>
          </div>
        }
      />
      <div className="legend">
        {['pending', 'approved', 'completed', 'no_show'].map(s => <span key={s} className={`pill st-${s}`}>{STATUS[s]}</span>)}
      </div>
      {!rows ? (
        <Spinner />
      ) : (
        <div className="scroll">
          <table className="grid">
            <thead>
              <tr>
                <th>Time</th>
                {days.map(d => (
                  <th key={d} className={d === todayStr() ? 'today' : ''}>
                    {parseDate(d).toLocaleDateString('en-PH', { weekday: 'short', day: 'numeric' })}
                    {closed[d] && <small className="closed-tag">Closed · {closed[d]}</small>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="allday-row">
                <td className="tcol">Whole day</td>
                {days.map(d => (
                  <td key={d} className={closed[d] ? 'closed' : ''}>
                    {wholeDay.filter(a => coversDay(a, d)).map(a => {
                      const span = weekdaysBetween(a.appt_date, endOf(a))
                      const n = span.indexOf(d) + 1
                      return (
                        <div key={a.id} className={`ev st-${a.status}`} title={`${a.service?.name} · ${apptTime(a)} · ${a.ref_no}`}>
                          <b>{a.service?.code}{a.units > 1 ? ` ×${a.units}` : ''} · {STATUS[a.status]}</b>
                          <span>{fullName(a.client)}{span.length > 1 ? ` · day ${n} of ${span.length}` : ''}</span>
                        </div>
                      )
                    })}
                  </td>
                ))}
              </tr>
              {HOURS.map(h => (
                <Row key={h} h={h} days={days} rows={hourly} closed={closed} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function Row({ h, days, rows, closed }) {
  return (
    <>
      {h === 13 && (
        <tr className="lunch">
          <td colSpan={6}>Lunch break · 12:00 – 1:00 PM</td>
        </tr>
      )}
      <tr>
        <td className="tcol">{fmtHour(h)}</td>
        {days.map(d => (
          <td key={d} className={closed[d] ? 'closed' : ''}>
            {rows
              .filter(a => a.appt_date === d && h >= a.start_hour && h < a.start_hour + a.duration)
              .map(a => {
                const cont = a.start_hour !== h
                return (
                  <div key={a.id} className={`ev st-${a.status}`} title={`${a.service?.name} · ${apptTime(a)} · ${a.ref_no}`}>
                    <b>{cont ? '↳ ' : ''}{a.service?.code}{a.units > 1 ? ` ×${a.units}` : ''} · {STATUS[a.status]}</b>
                    <span>{cont ? 'continued' : fullName(a.client)}</span>
                  </div>
                )
              })}
          </td>
        ))}
      </tr>
    </>
  )
}

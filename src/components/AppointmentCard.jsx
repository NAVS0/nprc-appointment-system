import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { categoryName, fullName, STATUS } from '../lib/constants.js'
import { apptTime, fmtDateTime, parseDate } from '../lib/dates.js'
import { StatusPill } from './ui.jsx'

export default function AppointmentCard({ a, showClient = false, actions, children }) {
  const [history, setHistory] = useState(null)
  const [open, setOpen] = useState(false)
  const d = parseDate(a.appt_date)

  async function toggleHistory() {
    const next = !open
    setOpen(next)
    if (next && !history) {
      const { data } = await supabase
        .from('appointment_logs')
        .select('*')
        .eq('appointment_id', a.id)
        .order('changed_at')
      setHistory(data || [])
    }
  }

  const contact = showClient && a.client ? [a.client.phone, a.client.email].filter(Boolean).join(' · ') : ''

  return (
    <article className="appt">
      <div className="datebox">
        <span className="m">{d.toLocaleDateString('en-PH', { month: 'short' })}</span>
        <span className="d">{d.getDate()}</span>
        <span className="w">{d.toLocaleDateString('en-PH', { weekday: 'short' })}</span>
      </div>
      <div className="appt-main">
        <div className="refno">{a.ref_no}</div>
        <h3>
          {a.service?.name || a.service_id}
          <span className="tag">{categoryName(a.category)}</span>
        </h3>
        <div className="meta">
          {apptTime(a)}
          {a.category === 'research' && ` · ${a.units || 1} ${(a.units || 1) === 1 ? 'unit' : 'units'}`} · {a.purpose}
          {a.samples > 0 && ` · ${a.samples} × ${(a.sample_type || 'sample').toLowerCase()}`}
        </div>
        {a.project_title && <div className="meta">Project: {a.project_title}</div>}
        {showClient && a.client && (
          <div className="meta">
            <strong className="client">{fullName(a.client)}</strong>
            {[a.client.client_category, a.client.institution].filter(Boolean).map(x => ` · ${x}`)}
            {contact && <div>{contact}</div>}
          </div>
        )}
        {a.adviser && <div className="meta">Adviser / leader: {a.adviser}</div>}
        {a.remarks && <div className="note">{a.remarks}</div>}
        {a.staff_note && <div className="note lab">Lab note: {a.staff_note}</div>}
        {children}
        <button type="button" className="linkbtn small" onClick={toggleHistory} aria-expanded={open}>
          {open ? 'Hide history' : 'Show history'}
        </button>
        {open && (
          <ol className="history">
            {history === null && <li>Loading…</li>}
            {history?.map(h => (
              <li key={h.id}>
                <span>{fmtDateTime(h.changed_at)}</span> {h.old_status ? `${STATUS[h.old_status]} → ` : ''}
                <b>{STATUS[h.new_status]}</b>
                {h.note && ` · ${h.note}`}
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="appt-side">
        <StatusPill status={a.status} />
        {actions}
      </div>
    </article>
  )
}

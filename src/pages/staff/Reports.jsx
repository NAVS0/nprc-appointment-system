import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { APPT_SELECT, downloadCsv } from '../../lib/queries.js'
import { STATUS, categoryName, fullName } from '../../lib/constants.js'
import { addDays, fmtHour, todayStr } from '../../lib/dates.js'
import { Empty, Field, PageHeader, Spinner } from '../../components/ui.jsx'

function countBy(rows, key) {
  const m = new Map()
  rows.forEach(r => {
    const k = key(r) || '—'
    m.set(k, (m.get(k) || 0) + 1)
  })
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}

function Bars({ title, data }) {
  const max = Math.max(1, ...data.map(d => d[1]))
  return (
    <section className="card pad">
      <h2 className="h2">{title}</h2>
      {data.length === 0 ? <p className="muted">No data.</p> : (
        <ul className="bars">
          {data.map(([label, n]) => (
            <li key={label}>
              <span className="bar-label">{label}</span>
              <span className="bar-track"><span className="bar-fill" style={{ width: `${(n / max) * 100}%` }} /></span>
              <span className="bar-n">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function Reports() {
  const [from, setFrom] = useState(addDays(todayStr(), -30))
  const [to, setTo] = useState(todayStr())
  const [rows, setRows] = useState(null)

  useEffect(() => {
    if (!from || !to || from > to) return
    setRows(null)
    supabase.from('appointments').select(APPT_SELECT).gte('appt_date', from).lte('appt_date', to).order('appt_date').order('start_hour')
      .then(({ data }) => setRows(data || []))
  }, [from, to])

  function exportCsv() {
    const head = ['Reference', 'Date', 'End date', 'Time', 'Hours', 'Units', 'Type', 'Service', 'Status', 'Client', 'Category', 'Institution', 'Email', 'Mobile', 'Purpose', 'Project', 'Samples', 'Sample type', 'Staff note']
    const body = rows.map(a => [
      a.ref_no, a.appt_date, a.end_date || a.appt_date, a.all_day ? 'Whole day' : fmtHour(a.start_hour), a.all_day ? 'Whole day' : a.duration, a.units, categoryName(a.category), a.service?.name, STATUS[a.status],
      fullName(a.client), a.client?.client_category, a.client?.institution, a.client?.email, a.client?.phone,
      a.purpose, a.project_title, a.samples, a.sample_type, a.staff_note
    ])
    downloadCsv(`nprc-appointments_${from}_to_${to}.csv`, [head, ...body])
  }

  const served = rows?.filter(a => a.status === 'completed') || []
  const decided = rows?.filter(a => ['approved', 'declined', 'completed', 'no_show'].includes(a.status)) || []
  const approvalRate = decided.length ? Math.round((decided.filter(a => a.status !== 'declined').length / decided.length) * 100) : 0
  const attended = rows?.filter(a => ['completed', 'no_show'].includes(a.status)) || []
  const noShowRate = attended.length ? Math.round((attended.filter(a => a.status === 'no_show').length / attended.length) * 100) : 0

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="Laboratory activity for the selected period."
        actions={<button type="button" className="btn ghost" disabled={!rows?.length} onClick={exportCsv}>Export CSV</button>}
      />
      <div className="row filters-row">
        <Field label="From"><input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></Field>
      </div>
      {!rows ? <Spinner /> : rows.length === 0 ? (
        <Empty title="No appointments in this period">Pick a wider date range.</Empty>
      ) : (
        <>
          <div className="stats four">
            <div className="stat"><b>{rows.length}</b><span>Total requests</span></div>
            <div className="stat"><b>{served.length}</b><span>Completed</span></div>
            <div className="stat"><b>{approvalRate}%</b><span>Approval rate</span></div>
            <div className="stat"><b>{noShowRate}%</b><span>No-show rate</span></div>
          </div>
          <div className="report-grid">
            <Bars title="By status" data={countBy(rows, a => STATUS[a.status])} />
            <Bars title="By appointment type" data={countBy(rows, a => categoryName(a.category))} />
            <Bars title="By service" data={countBy(rows, a => a.service?.name)} />
            <Bars title="By client category" data={countBy(rows, a => a.client?.client_category)} />
            <Bars title="By institution" data={countBy(rows, a => a.client?.institution).slice(0, 8)} />
            <Bars title="Samples received (completed)" data={countBy(served.flatMap(a => Array(a.samples || 0).fill(a)), a => a.sample_type)} />
          </div>
        </>
      )}
    </>
  )
}

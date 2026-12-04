import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'
import { APPT_SELECT } from '../lib/queries.js'
import { addDays, apptTime, coversDay, endOf, fmtDate, fmtLongDate, mondayOf, parseDate, todayStr } from '../lib/dates.js'
import { LAB, ROLES, categoryName, fullName } from '../lib/constants.js'
import { Spinner, StatusPill } from '../components/ui.jsx'
import Icon from '../components/icons.jsx'

export default function Dashboard() {
  const { profile, isStaff, isAdmin } = useAuth()
  return isStaff ? <StaffDashboard profile={profile} isAdmin={isAdmin} /> : <ClientDashboard profile={profile} />
}

/* ---------- shared pieces ---------- */

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function Hero({ eyebrow, title, text, meta, action }) {
  return (
    <section className="hero">
      <div className="hero-main">
        <div className="hero-eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{text}</p>
        {meta?.length > 0 && (
          <div className="hero-meta">
            {meta.filter(Boolean).map((m, i) => <span key={i}>{m}</span>)}
          </div>
        )}
      </div>
      {action && <div className="hero-action">{action}</div>}
    </section>
  )
}

function StatCard({ label, value, caption, tone }) {
  return (
    <div className={`stat-card${tone ? ` ${tone}` : ''}`}>
      <span className="stat-label">{label}</span>
      <b>{value}</b>
      <span className="stat-caption">{caption}</span>
    </div>
  )
}

function QuickCard({ to, icon, title, text }) {
  return (
    <Link to={to} className="quick-card">
      <span className="quick-icon"><Icon name={icon} size={20} /></span>
      <span className="quick-text">
        <strong>{title}</strong>
        <span>{text}</span>
      </span>
      <span className="quick-arrow"><Icon name="arrow" size={18} /></span>
    </Link>
  )
}

function Panel({ title, subtitle, link, children }) {
  return (
    <section className="panel">
      <header className="panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {link}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  )
}

function MiniAppt({ a, showClient }) {
  const d = parseDate(a.appt_date)
  return (
    <li className="mini-appt">
      <span className="mini-date">
        <span>{d.toLocaleDateString('en-PH', { month: 'short' })}</span>
        <b>{d.getDate()}</b>
      </span>
      <span className="mini-main">
        <strong>{a.service?.name}</strong>
        <span>
          {apptTime(a)}
          {showClient ? ` · ${fullName(a.client)}` : ` · ${categoryName(a.category)}`}
        </span>
      </span>
      <StatusPill status={a.status} />
    </li>
  )
}

function PanelEmpty({ icon, title, text, action }) {
  return (
    <div className="panel-empty">
      <span className="panel-empty-icon"><Icon name={icon} size={22} /></span>
      <strong>{title}</strong>
      <span>{text}</span>
      {action}
    </div>
  )
}

/* ---------- clients and researchers ---------- */

function ClientDashboard({ profile }) {
  const [rows, setRows] = useState(null)
  const [closed, setClosed] = useState([])

  useEffect(() => {
    supabase.from('appointments').select(APPT_SELECT).eq('user_id', profile.id)
      .order('appt_date', { ascending: true }).order('start_hour', { ascending: true })
      .then(({ data }) => setRows(data || []))
    supabase.from('closed_dates').select('*').gte('day', todayStr()).order('day').limit(4)
      .then(({ data }) => setClosed(data || []))
  }, [profile.id])

  if (!rows) return <Spinner />
  const today = todayStr()
  const upcoming = rows.filter(a => endOf(a) >= today && ['pending', 'approved'].includes(a.status))
  const next = upcoming.find(a => a.status === 'approved')

  return (
    <div className="dash">
      <Hero
        eyebrow="Laboratory self-service"
        title={`${greeting()}, ${profile.first_name || 'there'}`}
        text="Book bioassay tests, consultations and equipment, and follow every request in one place."
        meta={[ROLES[profile.role], profile.institution, profile.client_category]}
        action={<Link className="btn light" to="/book"><Icon name="calendarPlus" size={18} /> Book an appointment</Link>}
      />

      <div className="stat-row">
        <StatCard label="Next approved visit" value={next ? fmtDate(next.appt_date, { month: 'short', day: 'numeric' }) : '—'} caption={next ? `${next.service?.name} · ${apptTime(next)}` : 'Nothing approved yet'} />
        <StatCard label="Waiting for approval" value={upcoming.filter(a => a.status === 'pending').length} caption="Requests on hold" tone={upcoming.some(a => a.status === 'pending') ? 'warn' : ''} />
        <StatCard label="Upcoming approved" value={upcoming.filter(a => a.status === 'approved').length} caption="Confirmed by the lab" />
        <StatCard label="Completed" value={rows.filter(a => a.status === 'completed').length} caption="Finished appointments" />
      </div>

      <div className="section-title">
        <h2>Quick access</h2>
        <p>Start with the task you need.</p>
      </div>
      <div className="quick-grid">
        <QuickCard to="/book" icon="beaker" title="Book a lab test" text="Bioassays and screening services." />
        <QuickCard to="/book" icon="chat" title="Book a consultation" text="Protocol, results or thesis advice." />
        <QuickCard to="/book" icon="cpu" title="Reserve equipment" text="By the hour, whole day or several days." />
        <QuickCard to="/appointments" icon="list" title="Track my requests" text="Status, lab notes and history." />
        <QuickCard to="/profile" icon="user" title="Update my profile" text="Name, contact and institution." />
        <QuickCard to="/appointments" icon="bell" title="Notifications" text="Approvals and changes appear on the bell." />
      </div>

      <div className="panel-row">
        <Panel
          title="Upcoming appointments"
          subtitle="Your next requests and their status."
          link={<Link to="/appointments" className="panel-link">View all</Link>}
        >
          {upcoming.length === 0 ? (
            <PanelEmpty icon="calendar" title="No upcoming appointments" text="Requests you send appear here." action={<Link className="btn primary sm" to="/book">Book now</Link>} />
          ) : (
            <ul className="mini-list">{upcoming.slice(0, 5).map(a => <MiniAppt key={a.id} a={a} />)}</ul>
          )}
        </Panel>
        <Panel title="Laboratory information" subtitle={LAB.unit}>
          <ul className="info-list">
            <li><Icon name="clock" size={18} /><span><b>Hours</b>{LAB.hours}</span></li>
            <li><Icon name="ban" size={18} /><span><b>Closed dates</b>{closed.length ? closed.map(c => `${fmtDate(c.day, { month: 'short', day: 'numeric' })} (${c.reason})`).join(', ') : 'None announced'}</span></li>
            <li><Icon name="check" size={18} /><span><b>Before your visit</b>Wait for approval, label every sample with your reference number, and bring your letter of request.</span></li>
          </ul>
        </Panel>
      </div>
    </div>
  )
}

/* ---------- laboratory staff and administrators ---------- */

function StaffDashboard({ profile, isAdmin }) {
  const [rows, setRows] = useState(null)
  const today = todayStr()

  useEffect(() => {
    let alive = true
    async function load() {
      const { data } = await supabase.from('appointments').select(APPT_SELECT)
        .gte('end_date', addDays(today, -31)).lte('appt_date', addDays(today, 60))
        .order('appt_date').order('start_hour')
      if (alive) setRows(data || [])
    }
    load()
    const channel = supabase.channel('dashboard-appointments')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, load)
      .subscribe()
    return () => {
      alive = false
      supabase.removeChannel(channel)
    }
  }, [today])

  if (!rows) return <Spinner />
  const friday = addDays(mondayOf(0), 4)
  const monthStart = today.slice(0, 8) + '01'
  const todays = rows.filter(a => coversDay(a, today) && ['approved', 'pending', 'completed', 'no_show'].includes(a.status))
  const pending = rows.filter(a => a.status === 'pending' && endOf(a) >= today)
  const week = rows.filter(a => a.appt_date <= friday && endOf(a) >= mondayOf(0) && ['approved', 'completed'].includes(a.status))
  const doneMonth = rows.filter(a => a.status === 'completed' && a.appt_date >= monthStart)

  return (
    <div className="dash">
      <Hero
        eyebrow={isAdmin ? 'Administrator console' : 'Laboratory staff console'}
        title={`${greeting()}, ${profile.first_name || 'there'}`}
        text={`${fmtLongDate(today)} · ${pending.length ? `${pending.length} request${pending.length > 1 ? 's' : ''} waiting for your review.` : 'No requests are waiting for review.'}`}
        meta={[ROLES[profile.role], LAB.name]}
        action={<Link className="btn light" to="/staff/requests"><Icon name="inbox" size={18} /> Review requests</Link>}
      />

      <div className="stat-row">
        <StatCard label="Today" value={todays.length} caption="Appointments in the lab" />
        <StatCard label="Waiting for review" value={pending.length} caption="Requests on hold" tone={pending.length ? 'warn' : ''} />
        <StatCard label="This week" value={week.length} caption="Approved and completed" />
        <StatCard label="Completed this month" value={doneMonth.length} caption={new Date().toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })} />
      </div>

      <div className="section-title">
        <h2>Quick access</h2>
        <p>Go straight to the lab tools you use most.</p>
      </div>
      <div className="quick-grid">
        <QuickCard to="/staff/requests" icon="inbox" title="Review requests" text="Approve, decline or complete." />
        <QuickCard to="/staff/schedule" icon="calendar" title="Lab schedule" text="The week by hour and by whole day." />
        <QuickCard to="/staff/closed-dates" icon="ban" title="Closed dates" text="Holidays and maintenance days." />
        <QuickCard to="/staff/reports" icon="chart" title="Reports" text="Activity by service, status and client." />
        {isAdmin && <QuickCard to="/admin/users" icon="users" title="Users" text="Roles and account access." />}
        {isAdmin && <QuickCard to="/admin/services" icon="flask" title="Services & equipment" text="Services, units and availability." />}
      </div>

      <div className="panel-row">
        <Panel title="Today's schedule" subtitle={fmtLongDate(today)} link={<Link to="/staff/schedule" className="panel-link">Open schedule</Link>}>
          {todays.length === 0 ? (
            <PanelEmpty icon="calendar" title="Nothing booked today" text="Approved appointments for today show up here." />
          ) : (
            <ul className="mini-list">{todays.map(a => <MiniAppt key={a.id} a={a} showClient />)}</ul>
          )}
        </Panel>
        <Panel title="Waiting for review" subtitle="Oldest requests first." link={<Link to="/staff/requests" className="panel-link">View all</Link>}>
          {pending.length === 0 ? (
            <PanelEmpty icon="check" title="All caught up" text="No requests are waiting for review." />
          ) : (
            <ul className="mini-list">
              {[...pending].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(0, 5).map(a => <MiniAppt key={a.id} a={a} showClient />)}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}

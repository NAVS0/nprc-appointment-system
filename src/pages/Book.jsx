import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'
import { CATEGORIES, HOURS, PURPOSES, SAMPLE_TYPES, categoryName, fullName } from '../lib/constants.js'
import {
  addDays, blockFrom, fmtDate, fmtHour, fmtLongDate, fmtRange, isPastHour, isWeekend,
  lastBookableDay, pad, parseDate, todayStr, weekdaysBetween, ymd
} from '../lib/dates.js'
import { friendlyError } from '../lib/queries.js'
import { Alert, Field, Spinner } from '../components/ui.jsx'

// Lengths offered for equipment / research activities
const LENGTHS = [
  { id: '1', label: '1 hr' },
  { id: '2', label: '2 hrs' },
  { id: '3', label: '3 hrs' },
  { id: '4', label: '4 hrs (half day)' },
  { id: 'day', label: 'Whole day' },
  { id: 'days', label: 'Several days' }
]
const MAX_LAB_DAYS = 10

const DETAILS = { project_title: '', adviser: '', samples: '1', sample_type: 'Crude extract', sample_source: '' }

export default function Book() {
  const { profile } = useAuth()
  const [step, setStep] = useState(1)
  const [services, setServices] = useState(null)
  const [closed, setClosed] = useState({})
  const [booked, setBooked] = useState([])
  const [cat, setCat] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [length, setLength] = useState('1')
  const [days, setDays] = useState(2)
  const [units, setUnits] = useState(1)
  const [purpose, setPurpose] = useState('')
  const [remarks, setRemarks] = useState('')
  const [date, setDate] = useState('')
  const [start, setStart] = useState(null)
  const [month, setMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [details, setDetails] = useState(DETAILS)
  const [errors, setErrors] = useState({})
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [result, setResult] = useState(null)

  // services and closed dates
  useEffect(() => {
    supabase.from('services').select('*').eq('is_active', true).order('sort_order')
      .then(({ data }) => setServices(data || []))
    supabase.from('closed_dates').select('day, reason').gte('day', todayStr())
      .then(({ data }) => setClosed(Object.fromEntries((data || []).map(r => [r.day, r.reason]))))
  }, [])

  // taken time blocks for the visible month (plus the weeks after it,
  // so several-day bookings near the end of the month are checked too)
  const loadBooked = useCallback(async () => {
    const from = ymd(month)
    const to = addDays(ymd(new Date(month.getFullYear(), month.getMonth() + 1, 0)), 31)
    const { data } = await supabase.rpc('booked_slots', { from_date: from, to_date: to })
    setBooked(data || [])
  }, [month])

  useEffect(() => {
    loadBooked()
    const channel = supabase
      .channel('booking-availability')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, loadBooked)
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [loadBooked])

  const service = services?.find(s => s.id === serviceId)
  const ready = Boolean(cat && serviceId && purpose)
  const research = cat === 'research'
  // lab tests and equipment can run whole days; consultations are hourly only
  const lengths = cat === 'consult' ? LENGTHS.filter(l => !['day', 'days'].includes(l.id)) : LENGTHS
  const allDay = cat !== 'consult' && (length === 'day' || length === 'days')
  const dayCount = allDay && length === 'days' ? days : 1
  const hours = allDay ? 1 : Number(length)
  // how many people / equipment units this service can take in the same hour
  const capacity = service?.capacity || 1
  const need = research ? units : 1

  // units of the chosen service already booked at that hour of that day
  const usedAt = useCallback(
    (d, h) =>
      booked
        .filter(b => b.service_id === serviceId && b.appt_date <= d && (b.end_date || b.appt_date) >= d &&
                     h >= b.start_hour && h < b.start_hour + b.duration)
        .reduce((sum, b) => sum + (b.units || 1), 0),
    [booked, serviceId]
  )

  const isLabDay = useCallback(d => !isWeekend(d) && !closed[d], [closed])

  // Whole-day booking starting on d: last day and the fewest free units on any lab hour in between
  const allDayFree = useCallback(
    d => {
      if (d < todayStr() || d > lastBookableDay() || !isLabDay(d) || isPastHour(d, 8)) return null
      let end = d
      let counted = 1
      for (let guard = 0; counted < dayCount && guard < 40; guard++) {
        end = addDays(end, 1)
        if (isLabDay(end)) counted++
      }
      if (counted < dayCount) return null
      let minFree = capacity
      for (const x of weekdaysBetween(d, end)) for (const h of HOURS) minFree = Math.min(minFree, capacity - usedAt(x, h))
      return { end, minFree: Math.max(minFree, 0) }
    },
    [capacity, dayCount, isLabDay, usedAt]
  )
  const blockFree = useCallback(
    (d, block) => Boolean(block) && block.every(h => !isPastHour(d, h) && usedAt(d, h) + need <= capacity),
    [usedAt, need, capacity]
  )
  const openStarts = useCallback(
    d => {
      if (d < todayStr() || d > lastBookableDay() || isWeekend(d) || closed[d]) return []
      return HOURS.filter(h => blockFree(d, blockFrom(h, hours)))
    },
    [blockFree, closed, hours]
  )

  // what the calendar shows under each day
  const dayInfo = useCallback(
    d => {
      if (closed[d]) return { open: false, note: 'Closed' }
      if (allDay) {
        const r = allDayFree(d)
        if (!r) return { open: false, note: '' }
        const ok = r.minFree >= need
        return { open: ok, note: r.minFree === 0 ? 'Full' : `${r.minFree} free`, few: !ok || r.minFree <= 1 }
      }
      const n = openStarts(d).length
      return { open: n > 0, note: n ? `${n} open` : 'Full', few: n > 0 && n <= 2 }
    },
    [allDay, allDayFree, closed, need, openStarts]
  )

  const allDaySel = allDay && date ? allDayFree(date) : null
  const endDate = allDay ? allDaySel?.end || date : date

  // drop a picked time that no longer fits
  useEffect(() => {
    if (!date || start === null) return
    if (allDay ? !allDaySel || allDaySel.minFree < need : !blockFree(date, blockFrom(start, hours))) setStart(null)
  }, [date, start, hours, blockFree, allDay, allDaySel, need])

  function pickCategory(id) {
    if (id === cat) return
    setCat(id)
    setServiceId('')
    setLength('1')
    setUnits(1)
    setStart(null)
  }

  function pickLength(id) {
    setLength(id)
    setStart(null)
  }

  function pickService(id) {
    setServiceId(id)
    setUnits(1)
    setStart(null)
  }

  function chooseAllDay() {
    setStart(8)
    setStep(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function chooseTime(h) {
    setStart(h)
    setStep(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function validateDetails() {
    const e = {}
    if (cat === 'research' && !details.project_title.trim()) e.project_title = 'Enter the research project title.'
    if (cat !== 'consult') {
      const n = Number(details.samples)
      if (!Number.isInteger(n) || n < 1 || n > 50) e.samples = 'Enter 1 to 50 samples.'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function send() {
    setSendError('')
    const stillFree = allDay ? allDaySel && allDaySel.minFree >= need : blockFree(date, blockFrom(start, hours))
    if (!stillFree) {
      setSendError('That time is no longer available. Go back and pick another slot.')
      return
    }
    setSending(true)
    const consult = cat === 'consult'
    const { data, error } = await supabase
      .from('appointments')
      .insert({
        category: cat,
        service_id: serviceId,
        purpose,
        remarks: remarks.trim(),
        project_title: cat === 'research' ? details.project_title.trim() : '',
        adviser: details.adviser.trim(),
        samples: consult ? 0 : Number(details.samples),
        sample_type: consult ? '' : details.sample_type,
        sample_source: consult ? '' : details.sample_source.trim(),
        appt_date: date,
        end_date: endDate,
        all_day: allDay,
        start_hour: allDay ? 8 : start,
        duration: allDay ? 9 : hours,
        units: need
      })
      .select('id, ref_no')
      .single()
    setSending(false)
    if (error) {
      setSendError(friendlyError(error))
      loadBooked()
      return
    }
    setResult(data)
    setStep(4)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function reset() {
    setStep(1)
    setCat('')
    setServiceId('')
    setLength('1')
    setDays(2)
    setUnits(1)
    setPurpose('')
    setRemarks('')
    setDate('')
    setStart(null)
    setDetails(DETAILS)
    setConsent(false)
    setResult(null)
    loadBooked()
  }

  if (!services) return <Spinner />

  const short = { weekday: 'short', month: 'short', day: 'numeric' }
  const whenDate = allDay && dayCount > 1 && endDate ? `${fmtDate(date, short)} – ${fmtDate(endDate, short)}` : date ? fmtDate(date) : ''
  const whenTime = allDay
    ? dayCount > 1 ? `${dayCount} lab days · 8:00 AM – 5:00 PM each day` : 'Whole day · 8:00 AM – 5:00 PM'
    : start !== null ? fmtRange(start, hours) : ''
  const whenLong = allDay
    ? dayCount > 1 ? `${fmtLongDate(date)} to ${fmtLongDate(endDate)} (${dayCount} lab days, whole days)` : `${fmtLongDate(date)}, whole day (8:00 AM – 5:00 PM)`
    : `${fmtLongDate(date)}, ${fmtRange(start, hours)}`

  const summary = (
    <div className="sum">
      <span className="k">{categoryName(cat)}</span>
      <span className="svc">{service?.name}</span>
      {cat === 'research' && <span className="line">{need} {need === 1 ? 'unit' : 'units'}</span>}
      {date && start !== null && (
        <>
          <span className="when">{whenDate}</span>
          <span className="line">{whenTime}</span>
        </>
      )}
      <span className="line">{purpose}</span>
      <span className="hold">This time is not reserved until you send the request.</span>
    </div>
  )

  return (
    <div className="book">
      {step < 4 && (
        <ol className="steps" aria-label="Booking steps">
          {['Visit and time', 'Details', 'Review and send'].map((t, i) => (
            <li key={t} className={step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''} aria-current={step === i + 1 ? 'step' : undefined}>
              <i>{i + 1}</i>
              {t}
            </li>
          ))}
        </ol>
      )}

      {step === 1 && (
        <div className="card split">
          <section>
            <div className="q">
              <div className="q-label">Appointment type <em>*</em></div>
              <div className="types">
                {CATEGORIES.map(c => (
                  <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => pickCategory(c.id)}>
                    <b>{c.name}</b>
                    <span>{c.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="q">
              <div className="q-label">{cat ? CATEGORIES.find(c => c.id === cat).label : 'Service'} <em>*</em></div>
              {!cat ? (
                <span className="hint">Choose an appointment type first.</span>
              ) : (
                <div className="chips">
                  {services.filter(s => s.category === cat).map(s => (
                    <button key={s.id} type="button" className="chip" aria-pressed={serviceId === s.id} onClick={() => pickService(s.id)}>
                      {s.name}
                      {s.category === 'research' && <span className="cap"> · {s.capacity} {s.capacity === 1 ? 'unit' : 'units'}</span>}
                    </button>
                  ))}
                </div>
              )}
              {service && <div className="svcinfo">{service.description}</div>}
            </div>

            {cat && (
              <div className="q">
                <div className="q-label">
                  {research ? 'How long do you need the equipment?' : 'How long will you use the laboratory?'}
                </div>
                <div className="chips">
                  {lengths.map(l => (
                    <button key={l.id} type="button" className="chip" aria-pressed={length === l.id} onClick={() => pickLength(l.id)}>
                      {l.label}
                    </button>
                  ))}
                </div>
                {length === 'days' && (
                  <>
                    <div className="q-label sub">How many lab days?</div>
                    <div className="chips">
                      {Array.from({ length: MAX_LAB_DAYS - 1 }, (_, i) => i + 2).map(n => (
                        <button key={n} type="button" className="chip" aria-pressed={days === n} onClick={() => { setDays(n); setStart(null) }}>
                          {n} days
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {allDay && (
                  <span className="hint">
                    Whole days run 8:00 AM – 5:00 PM. Weekends and closed dates are skipped when counting days,
                    but your booking stays reserved in between.
                  </span>
                )}
              </div>
            )}

            {cat === 'research' && service && (
              <div className="q">
                <div className="q-label">How many units do you need?</div>
                <div className="chips">
                  {Array.from({ length: capacity }, (_, i) => i + 1).map(n => (
                    <button key={n} type="button" className="chip" aria-pressed={units === n} onClick={() => setUnits(n)}>
                      {n} {n === 1 ? 'unit' : 'units'}
                    </button>
                  ))}
                </div>
                <span className="hint">
                  {capacity === 1
                    ? `${service.name}: 1 unit in the lab, so it can be booked by one person per hour.`
                    : `${service.name}: ${capacity} units in the lab. Times show how many are still free.`}
                </span>
              </div>
            )}

            <Field label="Purpose" required>
              <select value={purpose} onChange={e => setPurpose(e.target.value)}>
                <option value="">Please select</option>
                {PURPOSES.map(p => <option key={p}>{p}</option>)}
              </select>
            </Field>

            <Field label="Remarks">
              <textarea value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Plant source, special handling, preferred staff" />
            </Field>
          </section>

          <section aria-label="Date and time">
            {!ready && <div className="lock">Answer the questions marked * first, then pick a date.</div>}
            <Calendar month={month} setMonth={setMonth} ready={ready} date={date} onPick={d => { setDate(d); setStart(null) }} dayInfo={dayInfo} closed={closed} />
            {ready && date && allDay && (
              <div className="slots">
                <h3>
                  <b>{parseDate(date).toLocaleDateString('en-PH', { weekday: 'long' })}</b>{' '}
                  {parseDate(date).toLocaleDateString('en-PH', { month: 'long', day: 'numeric' })}
                </h3>
                {allDaySel ? (
                  <div className="allday">
                    <div className="allday-when">
                      <strong>{whenDate}</strong>
                      <span>{whenTime}</span>
                    </div>
                    <div className={`allday-free${allDaySel.minFree < need ? ' none' : ''}`}>
                      {allDaySel.minFree} of {capacity} {capacity === 1 ? 'unit' : 'units'} free for the whole period
                    </div>
                    {allDaySel.minFree < need ? (
                      <p className="hint">Not enough units free on every day. Pick another start date, fewer units or fewer days.</p>
                    ) : (
                      <button type="button" className="btn primary" onClick={chooseAllDay}>Reserve {need} {need === 1 ? 'unit' : 'units'} for {dayCount === 1 ? 'this day' : `${dayCount} days`}</button>
                    )}
                  </div>
                ) : (
                  <p className="hint">This date can't start a whole-day booking. Pick another date.</p>
                )}
              </div>
            )}
            {ready && date && !allDay && (
              <div className="slots">
                <h3>
                  <b>{parseDate(date).toLocaleDateString('en-PH', { weekday: 'long' })}</b>{' '}
                  {parseDate(date).toLocaleDateString('en-PH', { month: 'long', day: 'numeric' })}
                </h3>
                {[['AM', HOURS.filter(h => h < 12)], ['PM', HOURS.filter(h => h >= 13)]].map(([label, list]) => (
                  <div key={label}>
                    <div className="period">{label}</div>
                    <div className="times">
                      {list.map(h => {
                        const past = isPastHour(date, h)
                        const left = capacity - usedAt(date, h)
                        const fits = blockFree(date, blockFrom(h, hours))
                        const full = left <= 0
                        let note = ''
                        if (past) note = 'Passed'
                        else if (full) note = 'Full'
                        else if (left < need) note = `Only ${left} left`
                        else if (!fits) note = 'Too short'
                        else if (cat === 'research') note = `${left} of ${capacity} free`
                        return (
                          <button
                            key={h}
                            type="button"
                            className={`time${full && !past ? ' held' : ''}`}
                            disabled={!fits}
                            aria-pressed={start === h}
                            aria-label={`${fmtHour(h)}${note ? `, ${note}` : ''}`}
                            onClick={() => chooseTime(h)}
                          >
                            {fmtHour(h)}
                            {note && <small>{note}</small>}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
                {hours > 1 && <p className="hint">Start times shown fit a {hours}-hour block without running into lunch or closing.</p>}
              </div>
            )}
          </section>
        </div>
      )}

      {step === 2 && (
        <div className="card split narrow-left">
          <aside>
            <button type="button" className="back" onClick={() => setStep(1)}>‹ Back</button>
            {summary}
          </aside>
          <section>
            <h2 className="section-h"><b>Your</b> information</h2>
            <dl className="kv">
              <dt>Name</dt><dd>{fullName(profile)}</dd>
              <dt>Category</dt><dd>{profile.client_category || '—'}</dd>
              <dt>Institution</dt><dd>{profile.institution || '—'}</dd>
              <dt>Mobile</dt><dd>{profile.phone || '—'}</dd>
              <dt>Email</dt><dd>{profile.email}</dd>
            </dl>
            <p className="hint">Wrong details? <Link to="/profile">Update your profile</Link> before sending.</p>

            <h2 className="section-h"><b>Research</b> details</h2>
            <div className="grid2">
              {cat === 'research' && (
                <Field label="Research project title" required error={errors.project_title} className="span2">
                  <input value={details.project_title} onChange={e => setDetails(d => ({ ...d, project_title: e.target.value }))} aria-invalid={!!errors.project_title} />
                </Field>
              )}
              <Field label="Adviser / project leader" className="span2">
                <input value={details.adviser} onChange={e => setDetails(d => ({ ...d, adviser: e.target.value }))} />
              </Field>
            </div>

            {cat !== 'consult' && (
              <>
                <h2 className="section-h"><b>Sample</b> information</h2>
                <div className="grid2">
                  <Field label="No. of samples" required error={errors.samples}>
                    <input type="number" min="1" max="50" inputMode="numeric" value={details.samples} onChange={e => setDetails(d => ({ ...d, samples: e.target.value }))} aria-invalid={!!errors.samples} />
                  </Field>
                  <Field label="Sample type">
                    <select value={details.sample_type} onChange={e => setDetails(d => ({ ...d, sample_type: e.target.value }))}>
                      {SAMPLE_TYPES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </Field>
                  <Field label="Plant source / sample description" className="span2">
                    <input value={details.sample_source} onChange={e => setDetails(d => ({ ...d, sample_source: e.target.value }))} placeholder="e.g. Ethanolic leaf extract, Moringa oleifera" />
                  </Field>
                </div>
              </>
            )}

            <div className="actions">
              <button type="button" className="btn primary" onClick={() => { if (validateDetails()) { setStep(3); setConsent(false); setSendError('') } }}>
                Continue
              </button>
            </div>
          </section>
        </div>
      )}

      {step === 3 && (
        <div className="card split narrow-left">
          <aside>
            <button type="button" className="back" onClick={() => setStep(2)}>‹ Back</button>
            {summary}
          </aside>
          <section>
            <h2 className="section-h"><b>Review</b> your request</h2>
            <dl className="kv">
              <dt>Name</dt><dd>{fullName(profile)}</dd>
              <dt>Appointment</dt><dd>{categoryName(cat)} · {service?.name}{cat === 'research' ? ` · ${need} ${need === 1 ? 'unit' : 'units'}` : ''}</dd>
              <dt>When</dt><dd>{whenLong}</dd>
              <dt>Purpose</dt><dd>{purpose}</dd>
              {cat === 'research' && <><dt>Project</dt><dd>{details.project_title}</dd></>}
              {details.adviser && <><dt>Adviser</dt><dd>{details.adviser}</dd></>}
              {cat !== 'consult' && (
                <>
                  <dt>Samples</dt>
                  <dd>{details.samples} × {details.sample_type.toLowerCase()}{details.sample_source && ` (${details.sample_source})`}</dd>
                </>
              )}
              {remarks && <><dt>Remarks</dt><dd>{remarks}</dd></>}
            </dl>
            <label className="check">
              <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
              <span>I confirm these details are correct. I understand the request stays on hold until lab staff approve it.</span>
            </label>
            <Alert>{sendError}</Alert>
            <div className="actions">
              <button type="button" className="btn primary" disabled={!consent || sending} onClick={send}>
                {sending ? 'Sending…' : 'Send request'}
              </button>
            </div>
          </section>
        </div>
      )}

      {step === 4 && result && (
        <div className="card success">
          <div className="tick" aria-hidden="true">✓</div>
          <h2>Request sent</h2>
          <p>{service?.name}: {whenLong}. You'll be notified when lab staff approve or decline it.</p>
          <RefBox value={result.ref_no} />
          <ol className="checklist">
            <li>Wait for approval. Track it under My appointments.</li>
            <li>Label every sample container with your reference number.</li>
            <li>Bring your letter of request and chain-of-custody form on the day.</li>
          </ol>
          <div className="row-center">
            <Link className="btn ghost" to="/appointments">View my appointments</Link>
            <button className="btn primary" type="button" onClick={reset}>Book another</button>
          </div>
        </div>
      )}
    </div>
  )
}

function Calendar({ month, setMonth, ready, date, onPick, dayInfo, closed }) {
  const y = month.getFullYear()
  const m = month.getMonth()
  const now = new Date()
  const atStart = y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth())
  const atEnd = new Date(y, m + 1, 1) > parseDate(lastBookableDay())
  const firstDow = new Date(y, m, 1).getDay()
  const days = new Date(y, m + 1, 0).getDate()
  const today = todayStr()

  const cells = useMemo(() => {
    const out = []
    for (let d = 1; d <= days; d++) {
      const ds = `${y}-${pad(m + 1)}-${pad(d)}`
      const outside = ds < today || ds > lastBookableDay() || isWeekend(ds)
      const info = outside ? { open: false, note: '' } : dayInfo(ds)
      out.push({ d, ds, outside, ...info, closedReason: closed[ds] })
    }
    return out
  }, [y, m, days, today, dayInfo, closed])

  return (
    <div className="cal">
      <div className="cal-head">
        <strong>
          {month.toLocaleDateString('en-PH', { month: 'long' })} <span>{y}</span>
        </strong>
        <div className="cal-nav">
          <button type="button" className="icon" disabled={atStart} onClick={() => setMonth(new Date(y, m - 1, 1))} aria-label="Previous month">‹</button>
          <button type="button" className="today-btn" onClick={() => setMonth(new Date(now.getFullYear(), now.getMonth(), 1))}>TODAY</button>
          <button type="button" className="icon" disabled={atEnd} onClick={() => setMonth(new Date(y, m + 1, 1))} aria-label="Next month">›</button>
        </div>
      </div>
      <div className="dow">
        {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(d => <span key={d}>{d}</span>)}
      </div>
      <div className="days">
        {Array.from({ length: firstDow }, (_, i) => <span key={`b${i}`} className="day blank" aria-hidden="true" />)}
        {cells.map(c => {
          const note = c.note
          return (
            <button
              key={c.ds}
              type="button"
              className={`day${c.ds === today ? ' today' : ''}`}
              disabled={!ready || c.outside || !c.open}
              aria-pressed={date === c.ds}
              aria-label={`${fmtLongDate(c.ds)}${note ? `, ${note}` : ''}`}
              title={c.closedReason || undefined}
              onClick={() => onPick(c.ds)}
            >
              <span>{pad(c.d)}</span>
              {ready && note && <small className={c.few ? 'few' : ''}>{note}</small>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function RefBox({ value }) {
  const [label, setLabel] = useState('Copy')
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setLabel('Copied')
    } catch {
      setLabel('Copy failed')
    }
    setTimeout(() => setLabel('Copy'), 2000)
  }
  return (
    <div className="refbox">
      <span>{value}</span>
      <button type="button" onClick={copy}>{label}</button>
    </div>
  )
}


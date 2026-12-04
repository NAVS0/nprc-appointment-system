import { HOURS, MAX_DAYS_AHEAD } from './constants.js'

export const pad = n => String(n).padStart(2, '0')
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseDate = s => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const todayStr = () => ymd(new Date())
export const addDays = (s, n) => {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return ymd(d)
}
export const lastBookableDay = () => addDays(todayStr(), MAX_DAYS_AHEAD)

export const fmtHour = h => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`
export const fmtRange = (start, dur = 1) => `${fmtHour(start)} – ${fmtHour(start + dur)}`
export const fmtDate = (s, opts) =>
  parseDate(s).toLocaleDateString('en-PH', opts || { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
export const fmtLongDate = s =>
  fmtDate(s, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
export const fmtDateTime = iso =>
  new Date(iso).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export const isWeekend = s => [0, 6].includes(parseDate(s).getDay())
export const isPastHour = (date, h) => {
  const d = parseDate(date)
  d.setHours(h, 0, 0, 0)
  return d < new Date()
}

// The hours a booking starting at `start` and lasting `dur` hours would use,
// or null when the block runs into lunch or closing time.
export function blockFrom(start, dur) {
  const i = HOURS.indexOf(start)
  if (i < 0) return null
  const block = HOURS.slice(i, i + dur)
  if (block.length < dur) return null
  for (let k = 1; k < block.length; k++) if (block[k] - block[k - 1] !== 1) return null
  return block
}

// Monday of the week, `offset` weeks from this one
export function mondayOf(offset = 0) {
  const d = new Date()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7)
  return ymd(d)
}

// Last day of a booking (whole-day equipment bookings can run several days)
export const endOf = a => a.end_date || a.appt_date

// True when the booking is in use on day `d`
export const coversDay = (a, d) => a.appt_date <= d && endOf(a) >= d

// Weekdays from `a` to `b`, both included
export function weekdaysBetween(a, b) {
  const out = []
  for (let x = a; x <= b; x = addDays(x, 1)) if (!isWeekend(x)) out.push(x)
  return out
}

// Time text for an appointment: "9:00 AM – 11:00 AM", "Whole day", or a date range
export function apptTime(a) {
  if (!a.all_day) return fmtRange(a.start_hour, a.duration)
  if (endOf(a) > a.appt_date) {
    const short = { month: 'short', day: 'numeric' }
    return `Whole days, ${fmtDate(a.appt_date, short)} – ${fmtDate(endOf(a), short)}`
  }
  return 'Whole day, 8:00 AM – 5:00 PM'
}

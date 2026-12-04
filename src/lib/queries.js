// Columns used whenever an appointment is shown with its service and client
export const APPT_SELECT =
  '*, service:services(name, code), client:profiles!appointments_user_id_fkey(first_name, middle_name, last_name, email, phone, institution, client_category)'

// Turns a Supabase/PostgreSQL error into a sentence for the user
export function friendlyError(error) {
  if (!error) return ''
  if (error.code === '23P01') {
    // capacity messages from the database already say what is left
    return /fully booked|left at|unit\(s\)/.test(error.message || '')
      ? error.message
      : 'Someone just booked part of that time. Go back and pick another slot.'
  }
  if (error.code === '23514') return 'That time does not fit lab hours. Pick another slot.'
  if (error.code === '42501') return 'You do not have permission to do that.'
  return error.message || 'Something went wrong. Try again.'
}

// Saves rows as a CSV file the user can open in Excel
export function downloadCsv(filename, rows) {
  const esc = v => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = rows.map(r => r.map(esc).join(',')).join('\r\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

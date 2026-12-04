import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../context/AuthContext.jsx'
import { fmtDateTime } from '../lib/dates.js'

export default function NotificationBell() {
  const { user, isStaff } = useAuth()
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!user) return
    let alive = true
    async function load() {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20)
      if (alive) setItems(data || [])
    }
    load()
    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, load)
      .subscribe()
    return () => {
      alive = false
      supabase.removeChannel(channel)
    }
  }, [user])

  useEffect(() => {
    if (!open) return
    const close = e => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false)
    }
    const esc = e => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const unread = items.filter(n => !n.is_read).length

  async function markAllRead() {
    const ids = items.filter(n => !n.is_read).map(n => n.id)
    if (!ids.length) return
    setItems(list => list.map(n => ({ ...n, is_read: true })))
    await supabase.from('notifications').update({ is_read: true }).in('id', ids)
  }

  async function openItem(n) {
    setOpen(false)
    if (!n.is_read) {
      setItems(list => list.map(x => (x.id === n.id ? { ...x, is_read: true } : x)))
      await supabase.from('notifications').update({ is_read: true }).eq('id', n.id)
    }
    navigate(isStaff && n.title.startsWith('New request') ? '/staff/requests' : '/appointments')
  }

  return (
    <div className="bell" ref={boxRef}>
      <button
        type="button"
        className="bell-btn"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z M10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
        {unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <strong>Notifications</strong>
            <button type="button" className="linkbtn" onClick={markAllRead} disabled={!unread}>Mark all read</button>
          </div>
          {items.length === 0 ? (
            <p className="bell-empty">No notifications yet. You'll see updates on your requests here.</p>
          ) : (
            <ul>
              {items.map(n => (
                <li key={n.id}>
                  <button type="button" className={n.is_read ? '' : 'unread'} onClick={() => openItem(n)}>
                    <strong>{n.title}</strong>
                    <span>{n.body}</span>
                    <small>{fmtDateTime(n.created_at)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

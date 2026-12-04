import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { LAB, ROLES, fullName } from '../lib/constants.js'
import NotificationBell from './NotificationBell.jsx'
import Icon from './icons.jsx'
import Logos, { NprcLogo } from './Logos.jsx'

export default function Layout() {
  const { profile, isStaff, isAdmin, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  // close the phone menu after moving to another page
  useEffect(() => setMenuOpen(false), [location.pathname])

  const groups = [
    {
      title: 'General',
      links: [
        { to: '/', label: 'Home', icon: 'home', end: true },
        { to: '/book', label: 'Book appointment', icon: 'calendarPlus' },
        { to: '/appointments', label: 'My appointments', icon: 'list' },
        { to: '/profile', label: 'My profile', icon: 'user' }
      ]
    }
  ]
  if (isStaff) {
    groups.push({
      title: 'Laboratory',
      links: [
        { to: '/staff/requests', label: 'Requests', icon: 'inbox' },
        { to: '/staff/schedule', label: 'Lab schedule', icon: 'calendar' },
        { to: '/staff/closed-dates', label: 'Closed dates', icon: 'ban' },
        { to: '/staff/reports', label: 'Reports', icon: 'chart' }
      ]
    })
  }
  if (isAdmin) {
    groups.push({
      title: 'Administration',
      links: [
        { to: '/admin/users', label: 'Users', icon: 'users' },
        { to: '/admin/services', label: 'Services & equipment', icon: 'flask' }
      ]
    })
  }

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  const initials =
    [(profile.first_name || '')[0], (profile.last_name || '')[0]].filter(Boolean).join('').toUpperCase() || '?'

  return (
    <div className="app">
      <header className="appbar">
        <div className="appbar-row">
          <button
            type="button"
            className="menu-btn"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(o => !o)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
          </button>
          <NavLink to="/" className="brand">
            <Logos size={44} className="appbar-logos" />
            <span className="brand-text">
              <strong>{LAB.name}</strong>
              <small>Partido State University · Laboratory Appointment System</small>
            </span>
          </NavLink>
          <div className="appbar-actions">
            <NotificationBell />
            <button className="btn ghost signout" type="button" onClick={handleSignOut}>
              <Icon name="logout" size={18} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="app-body">
        {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
        <aside className={`sidebar${menuOpen ? ' open' : ''}`} aria-label="Main menu">
          <div className="side-head">
            <div>
              <div className="eyebrow-blue">Laboratory portal</div>
              <strong>Workspace</strong>
              <span>{LAB.unit}</span>
            </div>
            <span className="side-head-logo"><NprcLogo size={40} /></span>
          </div>

          <NavLink to="/profile" className="side-user">
            <span className="avatar lg" aria-hidden="true">{initials}</span>
            <span className="side-user-text">
              <strong>{fullName(profile) || profile.email}</strong>
              <span>{profile.email}</span>
              <em>{ROLES[profile.role]}</em>
            </span>
          </NavLink>

          <nav className="side-nav">
            {groups.map(g => (
              <div className="side-group" key={g.title}>
                <div className="side-group-title">{g.title}</div>
                {g.links.map(l => (
                  <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}>
                    <span className="side-icon"><Icon name={l.icon} size={19} /></span>
                    <span>{l.label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          <div className="side-foot">
            <Icon name="clock" size={16} />
            <span>{LAB.hours}</span>
          </div>
        </aside>

        <main className="main-panel">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

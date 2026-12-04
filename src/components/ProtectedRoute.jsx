import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { Spinner } from './ui.jsx'

export default function ProtectedRoute({ roles, children }) {
  const { user, profile, loading, signOut } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="center-page">
        <Spinner />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!profile) {
    return (
      <div className="center-page">
        <div className="card setup">
          <Spinner label="Loading your account…" />
          <p className="muted">If this takes long, your profile may be missing. Sign out and sign in again, or ask the lab administrator.</p>
          <button className="btn ghost" type="button" onClick={signOut}>Sign out</button>
        </div>
      </div>
    )
  }
  if (!profile.is_active) {
    return (
      <div className="center-page">
        <div className="card setup">
          <h1>Account disabled</h1>
          <p>Your account has been deactivated by the laboratory. Contact the NPRC administrator to restore access.</p>
          <button className="btn ghost" type="button" onClick={signOut}>Sign out</button>
        </div>
      </div>
    )
  }
  if (roles && !roles.includes(profile.role)) return <Navigate to="/" replace />
  return children
}

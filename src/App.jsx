import { Navigate, Route, Routes } from 'react-router-dom'
import { configured } from './lib/supabase.js'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Layout from './components/Layout.jsx'
import Login from './pages/auth/LoginPage.jsx'
import Signup from './pages/auth/SignupPage.jsx'
import ForgotPassword from './pages/auth/ForgotPassword.jsx'
import ResetPassword from './pages/auth/ResetPassword.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Book from './pages/Book.jsx'
import MyAppointments from './pages/MyAppointments.jsx'
import Profile from './pages/Profile.jsx'
import Requests from './pages/staff/Requests.jsx'
import Schedule from './pages/staff/Schedule.jsx'
import ClosedDates from './pages/staff/ClosedDates.jsx'
import Reports from './pages/staff/Reports.jsx'
import Users from './pages/admin/Users.jsx'
import Services from './pages/admin/Services.jsx'

const STAFF = ['staff', 'admin']
const ADMIN = ['admin']

export default function App() {
  if (!configured) return <SetupNeeded />
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="book" element={<Book />} />
        <Route path="appointments" element={<MyAppointments />} />
        <Route path="profile" element={<Profile />} />

        <Route path="staff/requests" element={<ProtectedRoute roles={STAFF}><Requests /></ProtectedRoute>} />
        <Route path="staff/schedule" element={<ProtectedRoute roles={STAFF}><Schedule /></ProtectedRoute>} />
        <Route path="staff/closed-dates" element={<ProtectedRoute roles={STAFF}><ClosedDates /></ProtectedRoute>} />
        <Route path="staff/reports" element={<ProtectedRoute roles={STAFF}><Reports /></ProtectedRoute>} />

        <Route path="admin/users" element={<ProtectedRoute roles={ADMIN}><Users /></ProtectedRoute>} />
        <Route path="admin/services" element={<ProtectedRoute roles={ADMIN}><Services /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function SetupNeeded() {
  return (
    <div className="center-page">
      <div className="card setup">
        <h1>Connect Supabase</h1>
        <p>The app needs your Supabase project keys before it can run.</p>
        <ol>
          <li>Copy <code>.env.example</code> to <code>.env</code> in the project folder.</li>
          <li>Paste your Project URL and anon key from Supabase › Project Settings › API.</li>
          <li>Stop the dev server and run <code>npm run dev</code> again.</li>
        </ol>
      </div>
    </div>
  )
}

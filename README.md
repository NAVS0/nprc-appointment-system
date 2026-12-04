# NPRC Laboratory Appointment System

Web-based appointment system for the **Natural Products Research Center (NPRC) –
Bioassay and Potential Drug Screening Research Laboratory**.

Built with **React (Vite)** and **Supabase** (PostgreSQL, Auth, Row Level Security, Realtime).

---

## Features

### Accounts
- Sign up with email and password (Client or Researcher account)
- Email confirmation, sign in, forgot password and reset password
- Profile page: edit personal details and change password
- Four roles: **Administrator**, **Laboratory staff**, **Researcher**, **Client**

### Clients and researchers
- Dashboard with upcoming appointments and status counts
- 3-step booking: (1) appointment type, service, purpose, date and time,
  (2) research and sample details, (3) review and send
- Calendar shows open slots per day; full days, weekends, past days and closed dates are disabled
- Research activities can be booked for 1–4 hours (never across lunch or closing)
- Equipment can also be booked for a **whole day** or **several lab days** (2–10). Weekends and
  closed dates are skipped when counting days, but the equipment stays reserved in between
- Equipment with several units (like the 4 dehydrators) asks how many units you need,
  and each time slot shows how many are still free ("2 of 4 free", "Full")
- Reference number on success (e.g. `NPRC-261210-4F3A2`)
- My appointments: filter by status, view status history, cancel before the start time
- Notification bell with live updates (request received, approved, declined, completed…)

### Laboratory staff
- Dashboard: today's schedule, requests waiting for review, approved this week
- Requests queue: approve or decline (decline needs a note), mark completed or no-show, cancel;
  search and filter; updates live when new requests arrive
- Weekly lab schedule grid, with a Whole day row for full-day and several-day equipment bookings
- Closed dates (holidays, maintenance) that block booking
- Reports with date range, charts by status, type, service, client category and institution, and CSV export

### Administrator
- Everything staff can do, plus:
- Users: assign roles, deactivate or reactivate accounts
- Services: add, edit, reorder and turn services on or off, and set how many units each has

### Rules enforced by the database (not just the screen)
- No overbooking: each service has a number of **units** (for example 4 food dehydrators).
  At every hour, the units booked for that service can't go above that number.
  Services with 1 unit work like a single booking per hour.
- Bookings must be within lab hours (8–12, 1–5), on weekdays, not on closed dates, up to 60 days ahead
- Clients can only see and cancel their own appointments; they cannot approve or edit them
- Only administrators can change roles or deactivate accounts
- Every status change is logged in `appointment_logs` and creates a notification

---

## Setup

### 1. Create the Supabase project
1. Go to <https://supabase.com>, create a project and wait for it to finish.
2. Open **SQL Editor › New query**, paste the whole of `supabase/schema.sql`, and run it.
3. Open a new query, paste `supabase/seed.sql`, and run it (adds the starting list of services).

### 2. Configure authentication
In **Authentication › URL Configuration**:
- **Site URL:** `http://localhost:5173`
- **Redirect URLs:** add `http://localhost:5173/login` and `http://localhost:5173/reset-password`

Email confirmation is on by default. For quick testing you can turn it off under
**Authentication › Providers › Email › Confirm email**.

### 3. Connect the app
1. Copy `.env.example` to `.env`.
2. From **Project Settings › API**, paste the **Project URL** and the **anon / publishable key**.

### 4. Run it
```bash
npm install
npm run dev
```
Open <http://localhost:5173>.

### 5. Make the first administrator
Sign up in the app, then run this in the SQL Editor (use your email):
```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```
Sign out and in again. You can now assign **Laboratory staff** to other accounts on the **Users** page.

### Build for deployment
```bash
npm run build
```
Upload the `dist` folder to Netlify, Vercel or any static host. Add the host's address to
Supabase's Site URL and Redirect URLs, and set the two `VITE_` variables in the host's settings.
Configure the host to send all routes to `index.html` (single-page app).

---

## Database tables

| Table | Purpose |
|---|---|
| `profiles` | One row per user: name, contact, institution, category, role, active flag |
| `services` | Lab services by type (lab test, consultation, research activity) and their number of units |
| `appointments` | Bookings: service, units, purpose, date (and end date for several-day bookings), start hour, duration or whole day, samples, status, staff note |
| `appointment_logs` | Status history of every appointment |
| `notifications` | In-app notifications per user |
| `closed_dates` | Days the lab does not accept bookings |

Statuses: `pending` (shown as *On hold*), `approved`, `declined`, `cancelled`, `completed`, `no_show`.

Function `booked_slots(from_date, to_date)` returns only taken time blocks (no personal data),
so clients can see availability without seeing other people's bookings.

---

## Project structure

```
supabase/
  schema.sql            tables, triggers, security rules, realtime
  seed.sql              starting services
src/
  main.jsx, App.jsx     entry point and routes
  styles.css            all styles (light and dark theme)
  lib/                  Supabase client, constants, date helpers, shared queries
  context/AuthContext   signed-in user and profile
  components/           layout, notification bell, appointment card, form pieces
  pages/auth/           login, sign up, forgot and reset password
  pages/                dashboard, booking, my appointments, profile
  pages/staff/          requests, schedule, closed dates, reports
  pages/admin/          users, services
```

## Updating an existing database
When `schema.sql` or `seed.sql` changes, run both again in the SQL Editor (schema first).
They are safe to re-run: existing tables, users and appointments are kept, and only new
columns, rules and services are added.

## Changing lab hours or booking window
- Screen: `HOURS` and `MAX_DAYS_AHEAD` in `src/lib/constants.js`
- Database: the `valid_hours` check and the 60-day rule in `appointments_before_insert()` in `schema.sql`
# nprc-appointment-system

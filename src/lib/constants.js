// Lab hours: 8:00-12:00 and 13:00-17:00, Monday to Friday. Each slot is one hour.
export const HOURS = [8, 9, 10, 11, 13, 14, 15, 16]
export const MAX_DAYS_AHEAD = 60

export const LAB = {
  name: 'Natural Products Research Center',
  unit: 'Bioassay and Potential Drug Screening Research Laboratory',
  hours: 'Mon–Fri · 8:00 AM – 5:00 PM · closed 12:00–1:00 PM'
}

export const CATEGORIES = [
  { id: 'lab', name: 'Lab test', desc: 'Bioassay or screening service', label: 'Service' },
  { id: 'consult', name: 'Consultation', desc: 'Talk to lab staff', label: 'Topic' },
  { id: 'research', name: 'Research activity', desc: 'Bench, equipment, project session', label: 'Activity' }
]

export const STATUS = {
  pending: 'On hold',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Completed',
  no_show: 'No-show'
}

export const ROLES = {
  admin: 'Administrator',
  staff: 'Laboratory staff',
  researcher: 'Researcher',
  client: 'Client'
}

export const CLIENT_CATEGORIES = [
  'Faculty / researcher',
  'Student (External from other institution)',
  'Industry / private',
  'ParSU Student (Internal)',
  'Natprod Lab Associate'
]

export const PURPOSES = [
  'Undergraduate thesis',
  'Graduate thesis / dissertation',
  'Faculty research project',
  'Funded / agency project',
  'Industry / commercial testing',
  'Other'
]

export const SAMPLE_TYPES = ['Crude extract', 'Fraction', 'Pure compound', 'Essential oil', 'Other']

export const categoryName = id => (CATEGORIES.find(c => c.id === id) || { name: id }).name
export const fullName = p => (p ? [p.first_name, p.middle_name, p.last_name].filter(Boolean).join(' ') : '')

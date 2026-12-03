const FEMALE_NAMES = [
  'priya', 'soni', 'kalyani', 'meera', 'ananya', 'sneha', 'pooja', 'tanvi',
  'kavita', 'neha', 'sunita', 'shruti', 'lakshmi', 'aditi', 'nandini', 'simran',
  'riya', 'diya', 'anjali', 'divya', 'shreya', 'aarti', 'rekha', 'swati',
]

function isLikelyFemale(name = '', gender = '') {
  const g = String(gender || '').toUpperCase()
  if (g === 'FEMALE') return true
  if (g === 'MALE') return false
  const lower = String(name || '').toLowerCase()
  return FEMALE_NAMES.some((n) => lower.includes(n))
}

export function getDoctorAvatar(doctor) {
  if (!doctor) return '/avatars/doc-bhanu.jpg'
  if (doctor.avatarUrl || doctor.photoUrl) return doctor.avatarUrl || doctor.photoUrl
  const name = String(doctor.name || '').toLowerCase()
  if (name.includes('bhanu')) return '/avatars/doc-bhanu.jpg'
  if (isLikelyFemale(doctor.name, doctor.gender)) return '/avatars/doc-female-1.jpg'
  return '/avatars/doc-male-2.jpg'
}

export function getPatientAvatar(patient) {
  if (!patient) return '/avatars/patient-male.jpg'
  if (patient.avatarUrl || patient.photoUrl) return patient.avatarUrl || patient.photoUrl
  if (isLikelyFemale(patient.name, patient.gender)) return '/avatars/patient-female.jpg'
  return '/avatars/patient-male.jpg'
}

export function formatSpecialty(specialty) {
  const s = String(specialty || '').trim().toUpperCase()
  if (s === 'BOTH' || s === 'AUDIOLOGIST_AND_SPEECH_THERAPIST') return 'Audiologist & Speech Therapist'
  if (s === 'AUDIOLOGIST') return 'Audiologist'
  if (s === 'SPEECH_THERAPIST' || s === 'SPEECH THERAPIST') return 'Speech Therapist'
  return specialty || 'Audiologist & Speech Therapist'
}

export function formatLocation(locality, city) {
  return [locality, city].map((v) => (v || '').trim()).filter(Boolean).join(', ')
}

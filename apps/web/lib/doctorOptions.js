// The choices a doctor picks from when editing their profile (the same lists as registration).
export const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say']
export const LANGUAGES = ['English', 'Hindi', 'Bengali', 'Assamese', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Urdu']
export const SPECIALTIES = ['Audiologist', 'Speech Therapist', 'Both']
/** What a specialty is called on screen. The stored value stays "Speech Therapist" (older records use it), only the label changes. */
export const specialtyName = (value = '') => (value === 'Speech Therapist' ? 'Speech-Language Pathologist' : value)
export const SPECIALTY_OPTIONS = SPECIALTIES.map((value) => ({ value, label: specialtyName(value) }))
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** The server stores some older doctors' specialty in capitals ("SPEECH_THERAPIST"); show and compare it in the usual words. */
export function normalizeSpecialty(value = '') {
  const s = String(value).trim().toLowerCase().replace(/[\s_-]+/g, ' ')
  if (s === 'both') return 'Both'
  if (s.includes('audio')) return 'Audiologist'
  if (s.includes('speech')) return 'Speech Therapist'
  return ''
}

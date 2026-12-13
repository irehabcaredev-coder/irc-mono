// Who a clinician sees and how, in the words patients and clinicians see. The keys are the ones the API uses
// (apps/api/src/doctor-service/practice.ts): change both together.

export const AGE_OPTIONS = [
  { value: 'INFANT', label: 'Infant' },
  { value: 'CHILD', label: 'Child' },
  { value: 'ADOLESCENT', label: 'Adolescent' },
  { value: 'ADULT', label: 'Adult' },
  { value: 'OLDER_ADULT', label: 'Older Adult' },
]

export const MODE_OPTIONS = [
  { value: 'ONLINE', label: 'Online' },
  { value: 'IN_PERSON', label: 'In-person' },
]

// The countries a clinician can be registered to practise in (the same two as the sign-up)
export const COUNTRY_OPTIONS = [
  { value: 'IND', label: 'India' },
  { value: 'USA', label: 'United States' },
]

const labelsIn = (options, keys = []) => {
  const wanted = new Set(keys)
  return options.filter((o) => wanted.has(o.value)).map((o) => o.label)
}

/** "Child, Adult" for the ages ticked, in age order. Nothing for none (the clinician has not said yet). */
export const agesText = (keys) => labelsIn(AGE_OPTIONS, keys).join(', ')

/** "Online, In-person" for the choices ticked */
export const modesText = (keys) => labelsIn(MODE_OPTIONS, keys).join(', ')

/** The name of a country from its code, or the code itself if it is one we do not list */
export const countryName = (code) => COUNTRY_OPTIONS.find((o) => o.value === code)?.label || code || ''

/**
 * One line for a card: how this clinician sees patients. Every appointment on the site is a video call, so a clinician
 * who has not chosen anything (an older profile) is online.
 */
export function visitLine(modes) {
  const online = !Array.isArray(modes) || modes.length === 0 || modes.includes('ONLINE')
  const inPerson = Array.isArray(modes) && modes.includes('IN_PERSON')
  if (online && inPerson) return 'Online (video call) or in person'
  if (inPerson) return 'In-person appointment'
  return 'Video call appointment'
}

/** The longer sentence for the profile: how the appointment happens */
export function visitSentence(modes) {
  const online = !Array.isArray(modes) || modes.length === 0 || modes.includes('ONLINE')
  const inPerson = Array.isArray(modes) && modes.includes('IN_PERSON')
  const video = 'By video call, on your phone or computer. Nothing to install: you join from a link.'
  if (online && inPerson) return `${video} Or in person at the practice address.`
  if (inPerson) return 'In person, at the practice address.'
  return video
}

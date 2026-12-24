// Who a clinician sees, in the words patients and clinicians see. The keys are the ones the API uses
// (apps/api/src/doctor-service/practice.ts): change both together.

export const AGE_OPTIONS = [
  { value: 'INFANT', label: 'Infant' },
  { value: 'CHILD', label: 'Child' },
  { value: 'ADOLESCENT', label: 'Adolescent' },
  { value: 'ADULT', label: 'Adult' },
  { value: 'OLDER_ADULT', label: 'Older Adult' },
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

/** The name of a country from its code, or the code itself if it is one we do not list */
export const countryName = (code) => COUNTRY_OPTIONS.find((o) => o.value === code)?.label || code || ''

/** The country as it reads inside a sentence: "specialists in the United States" */
export const countryInSentence = (code) => (code === 'USA' ? 'the United States' : countryName(code))

/** How every appointment on the site happens: one line for a card, and the longer sentence for the profile */
export const VISIT_LINE = 'Video call appointment'
export const VISIT_SENTENCE = 'By video call, on your phone or computer. Nothing to install: you join from a link.'

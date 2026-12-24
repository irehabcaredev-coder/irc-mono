// The concerns a patient chooses from ("How can we help you?"). Plain language, in the exact words of the product brief.
// Each one maps to the clinical expertise that clinicians tick (see lib/concerns.js and apps/api/src/doctor-service/concerns.ts,
// which holds the rules): the patient never needs to know the professional term. Keep the keys in step with the API.
// The first option is "All concerns": no concern chosen, every specialist is shown.

export const CONCERN_OPTIONS = [
  { value: '', label: 'All concerns' },
  { value: 'HEARING_LOSS', label: 'Hearing loss or hearing difficulties' },
  { value: 'HEARING_TEST', label: 'Hearing assessment and hearing tests' },
  { value: 'HEARING_AIDS', label: 'Hearing aids and cochlear implants' },
  { value: 'TINNITUS', label: 'Ringing in the ears (tinnitus)' },
  { value: 'BALANCE', label: 'Dizziness and balance problems' },
  { value: 'LANGUAGE_DELAY', label: 'Delayed speech and language development' },
  { value: 'SPEECH_CLARITY', label: 'Speech clarity and pronunciation difficulties' },
  { value: 'STUTTERING', label: 'Stuttering or stammering' },
  { value: 'VOICE_DIFFICULTIES', label: 'Voice difficulties' },
  { value: 'AUTISM_COMMUNICATION', label: 'Autism-related communication difficulties' },
  { value: 'NEURO_COMMUNICATION', label: 'Speech and language difficulties after stroke or brain injury' },
  { value: 'SWALLOWING_FEEDING', label: 'Swallowing and feeding difficulties' },
  { value: 'AUDITORY_PROCESSING', label: 'Auditory processing difficulties' },
  { value: 'OTHER_COMMUNICATION', label: 'Other communication concerns' },
]

const VALUES = new Set(CONCERN_OPTIONS.map((o) => o.value).filter(Boolean))

/** True for a concern the list offers. Anything else (an old saved choice, a typo in a link) counts as "All concerns". */
export const isConcernValue = (value) => VALUES.has(value)

/** The value to use in a search: a known concern, or '' for all concerns. */
export const normalizeConcern = (value) => (isConcernValue(value) ? value : '')

/** What a patient picked as "What issues are you facing?" at sign-up, as the closest concern to start the search on. */
export const CONCERN_FROM_SIGNUP = {
  hearing: 'HEARING_LOSS',
  'speech & communication': 'OTHER_COMMUNICATION',
  'child-related': 'LANGUAGE_DELAY',
  'adult / age-related': 'OTHER_COMMUNICATION',
}

/**
 * The concern to search for from what an AI tool suggested. The tools answer with a kind of specialist (or one of the
 * concerns above); a kind of specialist becomes the broadest concern that kind treats. Anything else means all concerns.
 */
const CONCERN_FROM_AI = {
  AUDIOLOGIST: 'HEARING_LOSS',
  SPEECH_THERAPIST: 'OTHER_COMMUNICATION',
  CHILD_SPEECH: 'LANGUAGE_DELAY',
  ADULT_SPEECH: 'OTHER_COMMUNICATION',
}
export const concernFromAi = (value) => normalizeConcern(CONCERN_FROM_AI[value] || value)

/** The words for a concern, as the patient sees it in the list */
export const concernLabel = (value) => (value && CONCERN_OPTIONS.find((o) => o.value === value)?.label) || ''

// Areas of clinical expertise: what a clinician treats, in the professional terms used in the field. Clinicians tick these
// when they register, and they are shown on the clinician's public profile. Patients choose a concern in plain words (lib/patientConcerns.mjs) and the
// server maps it to the expertise here (apps/api/src/doctor-service/concerns.ts, which also checks them): keep both in step.

export const CONCERN_GROUPS = [
  {
    id: 'hearing',
    title: 'Audiology',
    items: [
      { key: 'HEARING_TEST', label: 'Audiological Assessment (Hearing Evaluation)' },
      { key: 'ADULT_HEARING_LOSS', label: 'Adult Hearing Loss' },
      { key: 'CHILD_HEARING', label: 'Pediatric Audiology and Newborn Hearing Screening' },
      { key: 'HEARING_AIDS', label: 'Hearing Aid Evaluation and Fitting' },
      { key: 'COCHLEAR_IMPLANTS', label: 'Cochlear Implants and Hearing Rehabilitation' },
      { key: 'TINNITUS', label: 'Tinnitus Assessment and Management' },
      { key: 'BALANCE', label: 'Vestibular and Balance Assessment' },
      { key: 'AUDITORY_PROCESSING', label: 'Auditory Processing Disorders' },
    ],
  },
  {
    id: 'speech',
    title: 'Speech-language pathology',
    items: [
      { key: 'CHILD_SPEECH_DELAY', label: 'Pediatric Speech and Language Disorders' },
      { key: 'ARTICULATION', label: 'Speech Sound Disorders' },
      { key: 'STAMMERING', label: 'Fluency Disorders' },
      { key: 'VOICE', label: 'Voice Disorders' },
      { key: 'NEURO_SPEECH', label: 'Neurogenic Communication Disorders (stroke and brain injury)' },
      { key: 'SWALLOWING', label: 'Swallowing and Feeding Disorders (Dysphagia)' },
      { key: 'DEV_COMMUNICATION', label: 'Autism and Developmental Communication Disorders' },
    ],
  },
]

/** The groups a doctor of this specialty can choose from: audiologists hearing, speech-language pathologists speech, both: everything. */
export function groupsForSpecialty(specialty = '') {
  const s = String(specialty).trim().toLowerCase()
  if (s === 'both') return CONCERN_GROUPS
  if (s.includes('audio')) return CONCERN_GROUPS.filter((g) => g.id === 'hearing')
  if (s.includes('speech')) return CONCERN_GROUPS.filter((g) => g.id === 'speech')
  return []
}

/** Drops anything that does not fit the specialty (used when the specialty is changed). */
export function keepValidConcerns(specialty, concerns = []) {
  const allowed = new Set(groupsForSpecialty(specialty).flatMap((g) => g.items.map((i) => i.key)))
  return concerns.filter((c) => allowed.has(c))
}

/** The words for the expertise keys, in the order of the list above. Unknown keys (an old saved one) are left out. */
export function expertiseLabels(keys = []) {
  const wanted = new Set(keys)
  return CONCERN_GROUPS.flatMap((g) => g.items).filter((i) => wanted.has(i.key)).map((i) => i.label)
}

// Areas of clinical expertise: what a clinician treats, in the professional terms used in the field. Clinicians tick these
// when they register, and they are shown on the clinician's public profile. Patients choose a concern in plain words (lib/patientConcerns.mjs) and the
// Each has the same thing in plain words for patients (`plain`), because someone who searched for "stuttering" does not know that
// "Fluency Disorders" is it. The server maps it to the expertise here (apps/api/src/doctor-service/concerns.ts, which also checks them): keep both in step.

export const CONCERN_GROUPS = [
  {
    id: 'hearing',
    title: 'Audiology',
    items: [
      { key: 'HEARING_TEST', label: 'Audiological Assessment (Hearing Evaluation)', plain: 'Hearing tests' },
      { key: 'ADULT_HEARING_LOSS', label: 'Adult Hearing Loss', plain: 'Hearing loss in adults' },
      { key: 'CHILD_HEARING', label: 'Pediatric Audiology and Newborn Hearing Screening', plain: 'Hearing in babies and children' },
      { key: 'HEARING_AIDS', label: 'Hearing Aid Evaluation and Fitting', plain: 'Hearing aids' },
      { key: 'COCHLEAR_IMPLANTS', label: 'Cochlear Implants and Hearing Rehabilitation', plain: 'Cochlear implants' },
      { key: 'TINNITUS', label: 'Tinnitus Assessment and Management', plain: 'Ringing in the ears' },
      { key: 'BALANCE', label: 'Vestibular and Balance Assessment', plain: 'Dizziness and balance problems' },
      { key: 'AUDITORY_PROCESSING', label: 'Auditory Processing Disorders', plain: 'Trouble making sense of sounds' },
    ],
  },
  {
    id: 'speech',
    title: 'Speech-language pathology',
    items: [
      { key: 'CHILD_SPEECH_DELAY', label: 'Pediatric Speech and Language Disorders', plain: 'Late talking in children' },
      { key: 'ARTICULATION', label: 'Speech Sound Disorders', plain: 'Unclear speech' },
      { key: 'STAMMERING', label: 'Fluency Disorders', plain: 'Stuttering or stammering' },
      { key: 'VOICE', label: 'Voice Disorders', plain: 'Voice problems' },
      { key: 'NEURO_SPEECH', label: 'Neurogenic Communication Disorders (stroke and brain injury)', plain: 'Speech after a stroke or brain injury' },
      { key: 'SWALLOWING', label: 'Swallowing and Feeding Disorders (Dysphagia)', plain: 'Swallowing and feeding problems' },
      { key: 'DEV_COMMUNICATION', label: 'Autism and Developmental Communication Disorders', plain: 'Autism and communication' },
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

/**
 * What a patient reads for the expertise keys, in the order of the list above: the plain words and the professional term.
 * Unknown keys (an old saved one) are left out.
 */
export function expertiseFor(keys = []) {
  const wanted = new Set(keys)
  return CONCERN_GROUPS.flatMap((g) => g.items).filter((i) => wanted.has(i.key)).map(({ key, label, plain }) => ({ key, plain, term: label }))
}

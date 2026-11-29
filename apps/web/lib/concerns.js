// What a doctor treats, in finer detail than their specialty. Doctors tick these when they register; patients never see
// them. They only decide which doctors a patient is shown for the concern they pick. Keep in step with
// apps/api/src/doctor-service/concerns.ts (the server is the one that checks them).

export const CONCERN_GROUPS = [
  {
    id: 'hearing',
    title: 'Hearing',
    items: [
      { key: 'HEARING_TEST', label: 'Hearing tests and screening' },
      { key: 'ADULT_HEARING_LOSS', label: 'Hearing loss in adults' },
      { key: 'CHILD_HEARING', label: "Children's hearing and newborn screening" },
      { key: 'HEARING_AIDS', label: 'Hearing aids and cochlear implants' },
      { key: 'TINNITUS_BALANCE', label: 'Tinnitus, dizziness and balance' },
    ],
  },
  {
    id: 'speech',
    title: 'Speech and language',
    items: [
      { key: 'CHILD_SPEECH_DELAY', label: 'Late talking and speech delay in children' },
      { key: 'ARTICULATION', label: 'Unclear speech and pronunciation' },
      { key: 'STAMMERING', label: 'Stammering' },
      { key: 'VOICE', label: 'Voice problems' },
      { key: 'NEURO_SPEECH', label: 'Speech and language after a stroke or brain injury' },
      { key: 'SWALLOWING', label: 'Swallowing difficulty' },
      { key: 'DEV_COMMUNICATION', label: 'Communication in autism and developmental conditions' },
    ],
  },
]

/** The groups a doctor of this specialty can choose from: audiologists hearing, speech therapists speech, both: everything. */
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

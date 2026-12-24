import test from 'node:test'
import assert from 'node:assert/strict'
import { CONCERN_OPTIONS, isConcernValue, normalizeConcern, CONCERN_FROM_SIGNUP, concernFromAi, concernLabel } from './patientConcerns.mjs'

// The labels, word for word, from the product brief (section 2)
const BRIEF = [
  'All concerns',
  'Hearing loss or hearing difficulties',
  'Hearing assessment and hearing tests',
  'Hearing aids and cochlear implants',
  'Ringing in the ears (tinnitus)',
  'Dizziness and balance problems',
  'Delayed speech and language development',
  'Speech clarity and pronunciation difficulties',
  'Stuttering or stammering',
  'Voice difficulties',
  'Autism-related communication difficulties',
  'Speech and language difficulties after stroke or brain injury',
  'Swallowing and feeding difficulties',
  'Auditory processing difficulties',
  'Other communication concerns',
]

// The same 14 keys, in the same order, are in apps/api/src/doctor-service/concerns.test.ts
const KEYS = [
  'HEARING_LOSS', 'HEARING_TEST', 'HEARING_AIDS', 'TINNITUS', 'BALANCE', 'LANGUAGE_DELAY', 'SPEECH_CLARITY',
  'STUTTERING', 'VOICE_DIFFICULTIES', 'AUTISM_COMMUNICATION', 'NEURO_COMMUNICATION', 'SWALLOWING_FEEDING',
  'AUDITORY_PROCESSING', 'OTHER_COMMUNICATION',
]

test('the concern list is exactly the one in the brief, in order', () => {
  assert.deepEqual(CONCERN_OPTIONS.map((o) => o.label), BRIEF)
})

test('"All concerns" is first and means no filter', () => {
  assert.equal(CONCERN_OPTIONS[0].value, '')
})

test('the 14 keys match the keys the API has rules for', () => {
  assert.deepEqual(CONCERN_OPTIONS.slice(1).map((o) => o.value), KEYS)
})

test('an old saved choice or a typo counts as all concerns', () => {
  for (const old of ['AUDIOLOGIST', 'CHILD_SPEECH', 'ADULT_SPEECH', 'nonsense', undefined, null]) assert.equal(normalizeConcern(old), '')
  assert.equal(normalizeConcern('STUTTERING'), 'STUTTERING')
  assert.equal(isConcernValue(''), false)
})

test('every sign-up answer starts the search on a real concern', () => {
  for (const value of Object.values(CONCERN_FROM_SIGNUP)) assert.equal(isConcernValue(value), true, value)
})

test('what an AI tool suggests becomes a concern the search knows', () => {
  for (const kind of ['AUDIOLOGIST', 'SPEECH_THERAPIST', 'CHILD_SPEECH', 'ADULT_SPEECH']) assert.ok(isConcernValue(concernFromAi(kind)), kind)
  assert.equal(concernFromAi('CHILD_SPEECH'), 'LANGUAGE_DELAY')
  assert.equal(concernFromAi('TINNITUS'), 'TINNITUS')
  for (const other of ['BOTH', '', undefined, 'made up']) assert.equal(concernFromAi(other), '')
  assert.equal(concernLabel('LANGUAGE_DELAY'), 'Delayed speech and language development')
  assert.equal(concernLabel(''), '')
})

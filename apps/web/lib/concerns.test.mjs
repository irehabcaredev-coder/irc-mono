import test from 'node:test'
import assert from 'node:assert/strict'
import { CONCERN_GROUPS, expertiseLabels, groupsForSpecialty, keepValidConcerns } from './concerns.js'

// The expertise keys, in the same order as apps/api/src/doctor-service/concerns.ts
const HEARING = ['HEARING_TEST', 'ADULT_HEARING_LOSS', 'CHILD_HEARING', 'HEARING_AIDS', 'COCHLEAR_IMPLANTS', 'TINNITUS', 'BALANCE', 'AUDITORY_PROCESSING']
const SPEECH = ['CHILD_SPEECH_DELAY', 'ARTICULATION', 'STAMMERING', 'VOICE', 'NEURO_SPEECH', 'SWALLOWING', 'DEV_COMMUNICATION']

test('the lists have exactly the keys the API knows', () => {
  assert.deepEqual(CONCERN_GROUPS.find((g) => g.id === 'hearing').items.map((i) => i.key), HEARING)
  assert.deepEqual(CONCERN_GROUPS.find((g) => g.id === 'speech').items.map((i) => i.key), SPEECH)
})

test('clinicians see the professional terms from the brief', () => {
  const labels = CONCERN_GROUPS.flatMap((g) => g.items).map((i) => i.label)
  for (const term of ['Fluency Disorders', 'Speech Sound Disorders', 'Voice Disorders', 'Tinnitus Assessment and Management']) assert.ok(labels.includes(term), term)
  assert.ok(labels.some((l) => /^Pediatric Speech and Language Disorders/.test(l)))
})

test('the public profile lists the labels in list order and leaves out unknown keys', () => {
  assert.deepEqual(expertiseLabels(['VOICE', 'STAMMERING', 'GONE_OLD_KEY']), ['Fluency Disorders', 'Voice Disorders'])
  assert.deepEqual(expertiseLabels(undefined), [])
  assert.deepEqual(expertiseLabels([]), [])
})

test('each specialty can only tick its own side', () => {
  assert.deepEqual(groupsForSpecialty('Audiologist').map((g) => g.id), ['hearing'])
  assert.deepEqual(groupsForSpecialty('Speech Therapist').map((g) => g.id), ['speech'])
  assert.equal(groupsForSpecialty('Both').length, 2)
  assert.deepEqual(keepValidConcerns('Audiologist', ['BALANCE', 'SWALLOWING']), ['BALANCE'])
})

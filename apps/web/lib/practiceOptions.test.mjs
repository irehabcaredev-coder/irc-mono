import test from 'node:test'
import assert from 'node:assert/strict'
import { AGE_OPTIONS, MODE_OPTIONS, COUNTRY_OPTIONS, agesText, modesText, countryName, visitLine, visitSentence } from './practiceOptions.mjs'

// The same keys, in the same order, are in apps/api/src/doctor-service/practice.test.ts
test('the choices are the ones in the brief, with the API keys', () => {
  assert.deepEqual(AGE_OPTIONS.map((o) => o.value), ['INFANT', 'CHILD', 'ADOLESCENT', 'ADULT', 'OLDER_ADULT'])
  assert.deepEqual(AGE_OPTIONS.map((o) => o.label), ['Infant', 'Child', 'Adolescent', 'Adult', 'Older Adult'])
  assert.deepEqual(MODE_OPTIONS.map((o) => o.value), ['ONLINE', 'IN_PERSON'])
  assert.deepEqual(MODE_OPTIONS.map((o) => o.label), ['Online', 'In-person'])
  assert.deepEqual(COUNTRY_OPTIONS.map((o) => o.value), ['IND', 'USA'])
})

test('ages are written in age order, whatever order they were ticked in', () => {
  assert.equal(agesText(['ADULT', 'CHILD']), 'Child, Adult')
  assert.equal(agesText(['OLDER_ADULT']), 'Older Adult')
  assert.equal(agesText([]), '')
  assert.equal(agesText(undefined), '')
  assert.equal(agesText(['TEEN']), '')
})

test('the visit choices are written in order', () => {
  assert.equal(modesText(['IN_PERSON', 'ONLINE']), 'Online, In-person')
  assert.equal(modesText(['ONLINE']), 'Online')
  assert.equal(modesText([]), '')
})

test('a country shows by name', () => {
  assert.equal(countryName('IND'), 'India')
  assert.equal(countryName('USA'), 'United States')
  assert.equal(countryName('XYZ'), 'XYZ')
  assert.equal(countryName(undefined), '')
})

test('how a clinician sees patients, in one line', () => {
  assert.equal(visitLine(['ONLINE']), 'Video call appointment')
  assert.equal(visitLine(['IN_PERSON']), 'In-person appointment')
  assert.equal(visitLine(['ONLINE', 'IN_PERSON']), 'Online (video call) or in person')
  // an older profile that never chose is online: every appointment on the site is a video call
  assert.equal(visitLine([]), 'Video call appointment')
  assert.equal(visitLine(undefined), 'Video call appointment')
})

test('the profile sentence matches the choice', () => {
  assert.match(visitSentence(['ONLINE']), /video call/)
  assert.doesNotMatch(visitSentence(['ONLINE']), /in person/)
  assert.match(visitSentence(['ONLINE', 'IN_PERSON']), /video call.*in person/)
  assert.equal(visitSentence(['IN_PERSON']), 'In person, at the practice address.')
})

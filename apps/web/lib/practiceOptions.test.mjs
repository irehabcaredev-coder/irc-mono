import test from 'node:test'
import assert from 'node:assert/strict'
import { AGE_OPTIONS, COUNTRY_OPTIONS, VISIT_LINE, VISIT_SENTENCE, agesText, countryInSentence, countryName } from './practiceOptions.mjs'

// The same keys, in the same order, are in apps/api/src/doctor-service/practice.test.ts
test('the choices are the ones in the brief, with the API keys', () => {
  assert.deepEqual(AGE_OPTIONS.map((o) => o.value), ['INFANT', 'CHILD', 'ADOLESCENT', 'ADULT', 'OLDER_ADULT'])
  assert.deepEqual(AGE_OPTIONS.map((o) => o.label), ['Infant', 'Child', 'Adolescent', 'Adult', 'Older Adult'])
  assert.deepEqual(COUNTRY_OPTIONS.map((o) => o.value), ['IND', 'USA'])
})

test('ages are written in age order, whatever order they were ticked in', () => {
  assert.equal(agesText(['ADULT', 'CHILD']), 'Child, Adult')
  assert.equal(agesText(['OLDER_ADULT']), 'Older Adult')
  assert.equal(agesText([]), '')
  assert.equal(agesText(undefined), '')
  assert.equal(agesText(['TEEN']), '')
})

test('a country shows by name', () => {
  assert.equal(countryName('IND'), 'India')
  assert.equal(countryName('USA'), 'United States')
  assert.equal(countryName('XYZ'), 'XYZ')
  assert.equal(countryName(undefined), '')
  assert.equal(countryInSentence('USA'), 'the United States')
  assert.equal(countryInSentence('IND'), 'India')
})

test('every appointment is a video call', () => {
  assert.equal(VISIT_LINE, 'Video call appointment')
  assert.match(VISIT_SENTENCE, /video call/)
})

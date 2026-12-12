import test from 'node:test'
import assert from 'node:assert/strict'
import { maxExperience, experienceError } from './experience.mjs'

// The same cases are in apps/api/src/doctor-service/experience.test.ts. Keep the two lists identical.
const NOW = 2026
const cases = [
  ['exactly the years since graduating', 12, 'Speech Therapist (2014)', true],
  ['one year too many', 13, 'Speech Therapist (2014)', false],
  ['graduated this year, no experience', 0, 'Audiologist (2026)', true],
  ['graduated this year, one year claimed', 1, 'Audiologist (2026)', false],
  ['a graduation year in the future still allows nothing', 1, 'Audiologist (2030)', false],
  ['free text without a bracketed year is not checked', 40, 'BASLP 2012, certificate 2019', true],
  ['a year in the middle of the text is not used', 30, 'Audiologist (2012) and fellow', true],
  ['no qualification is not checked', 40, undefined, true],
  ['empty qualification is not checked', 40, '', true],
  ['no years given is not checked', undefined, 'Audiologist (2014)', true],
  ['year outside 1900-2099 is ignored', 50, 'Audiologist (1850)', true],
  ['trailing spaces are fine', 13, 'Audiologist (2014)  ', false],
]
for (const [name, years, qualification, fits] of cases) {
  test(name, () => assert.equal(experienceError(years, qualification, NOW) === null, fits))
}

test('a plain graduation year (the onboarding form) is used as given', () => {
  assert.equal(maxExperience(2014, NOW), 12)
  assert.equal(experienceError(13, 2014, NOW), 'You graduated in 2014, so you can have at most 12 years of experience. Please check both.')
  assert.equal(experienceError(2, 2025, NOW), 'You graduated in 2025, so you can have at most 1 year of experience. Please check both.')
})

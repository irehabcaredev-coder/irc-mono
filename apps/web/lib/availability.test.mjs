import test from 'node:test'
import assert from 'node:assert/strict'
import { describeAvailability, formatDays, formatHours } from './availability.mjs'

const winter = new Date('2026-12-16T12:00:00Z') // Wednesday
const base = { days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], timing: '09:00-17:00', now: winter }

test('days and hours are written plainly', () => {
  assert.equal(formatDays(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'SATURDAY']), 'Mon–Wed, Sat')
  assert.equal(formatDays(['MONDAY', 'TUESDAY']), 'Mon, Tue')
  assert.equal(formatDays(['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']), 'Every day')
  assert.equal(formatDays([]), '')
  assert.equal(formatDays(['FUNDAY']), '')
  assert.equal(formatHours('09:00-17:30'), '9:00 am – 5:30 pm')
  assert.equal(formatHours('00:00-12:00'), '12:00 am – 12:00 pm')
  assert.equal(formatHours(''), '')
  assert.equal(formatHours('nonsense'), '')
})

test('no days, no availability', () => {
  assert.equal(describeAvailability({ ...base, days: [] }), null)
  assert.equal(describeAvailability({ ...base, days: undefined }), null)
  assert.equal(describeAvailability({}), null)
})

test('a patient in India sees a US clinic on Indian time, with the clinic\'s own time kept', () => {
  const a = describeAvailability({ ...base, timeZone: 'America/Chicago', country: 'USA', viewerZone: 'Asia/Kolkata' })
  assert.equal(a.converted, true)
  assert.equal(a.hours, '8:30 pm – 4:30 am')
  assert.equal(a.zone, 'IST')
  assert.equal(a.endNote, 'next day')
  assert.equal(a.clinic.hours, '9:00 am – 5:00 pm')
  assert.equal(a.clinic.zone, 'CST')
})

test('a patient in the US sees an Indian clinic on US time; the days move back a day', () => {
  const a = describeAvailability({ ...base, timeZone: 'Asia/Kolkata', country: 'IND', viewerZone: 'America/Chicago' })
  assert.equal(a.converted, true)
  assert.equal(a.hours, '9:30 pm – 5:30 am')
  assert.equal(a.days, 'Mon–Thu, Sun')
  assert.equal(a.zone, 'CST')
  assert.equal(a.clinic.days, 'Mon–Fri')
})

test('in the same zone nothing is converted and "today" is judged on the clinic\'s clock', () => {
  const a = describeAvailability({ ...base, timeZone: 'Asia/Kolkata', country: 'IND', viewerZone: 'Asia/Kolkata' })
  assert.equal(a.converted, false)
  assert.equal(a.hours, '9:00 am – 5:00 pm')
  assert.equal(a.today, true) // Wednesday
  assert.equal(a.endNote, '')
})

test('older Indian records with no zone are still on India\'s clock', () => {
  const a = describeAvailability({ ...base, timeZone: '', country: 'IND', viewerZone: 'Europe/London' })
  assert.equal(a.converted, true)
  assert.equal(a.clinic.zone, 'IST')
})

test('older records with no zone outside India are shown as written, with no claim about today', () => {
  const a = describeAvailability({ ...base, timeZone: null, country: 'USA', viewerZone: 'Asia/Kolkata' })
  assert.equal(a.converted, false)
  assert.equal(a.today, null)
  assert.equal(a.zone, '')
  assert.equal(a.hours, '9:00 am – 5:00 pm')
})

test('a made-up zone on a record is ignored rather than crashing', () => {
  const a = describeAvailability({ ...base, timeZone: 'Mars/Base', country: 'IND', viewerZone: 'America/Chicago' })
  assert.equal(a.converted, true)
  assert.equal(a.clinic.zone, 'IST')
})

test('a missing or bad viewer zone shows the clinic\'s own time', () => {
  for (const viewerZone of [undefined, null, '', 'nope', 'IST']) {
    const a = describeAvailability({ ...base, timeZone: 'America/Chicago', country: 'USA', viewerZone })
    assert.equal(a.converted, false, String(viewerZone))
    assert.equal(a.hours, '9:00 am – 5:00 pm')
  }
})

test('missing or bad hours do not break the days', () => {
  const a = describeAvailability({ ...base, timing: '', timeZone: 'America/Chicago', country: 'USA', viewerZone: 'Asia/Kolkata' })
  assert.equal(a.days, 'Mon–Fri')
  assert.equal(a.hours, '')
})

test('"available today" follows the reader\'s own day', () => {
  // Monday-only clinic in Los Angeles 20:00-22:00 is Tuesday morning in India
  const tueMorningIndia = new Date('2026-12-22T04:30:00Z')
  const a = describeAvailability({ days: ['MONDAY'], timing: '20:00-22:00', timeZone: 'America/Los_Angeles', country: 'USA', viewerZone: 'Asia/Kolkata', now: tueMorningIndia })
  assert.equal(a.today, true)
  assert.equal(a.days, 'Tue')
})

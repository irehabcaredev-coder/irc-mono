import test from 'node:test'
import assert from 'node:assert/strict'
import { convertAvailability, isValidZone, zoneShortName, offsetMs, instantAt } from './timeConvert.mjs'

const WEEK = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY']
const winter = new Date('2026-12-16T12:00:00Z') // a Wednesday, US on standard time
const summer = new Date('2026-07-15T12:00:00Z') // a Wednesday, US on daylight time
const conv = (o) => convertAvailability({ days: WEEK, timing: '09:00-17:00', now: winter, ...o })

test('zone names: real ones pass, rubbish does not', () => {
  for (const z of ['Asia/Kolkata', 'America/Chicago', 'Asia/Kathmandu', 'Pacific/Chatham', 'Europe/London']) assert.equal(isValidZone(z), true, z)
  for (const z of ['', 'IST', 'Not/AZone', null, undefined, 5, {}, 'x'.repeat(100)]) assert.equal(isValidZone(z), false, String(z))
})

test('a US clinic seen from India: a Chicago morning is an Indian evening, next day for the late hours', () => {
  const r = conv({ zone: 'America/Chicago', viewerZone: 'Asia/Kolkata' })
  assert.equal(r.same, false)
  assert.equal(r.from, '8:30 pm') // 09:00 CST = 20:30 IST
  assert.equal(r.to, '4:30 am') // 17:00 CST = 04:30 IST the next day
  assert.equal(r.endNextDay, true)
  assert.equal(r.dayShift, 0)
  assert.deepEqual(r.days, WEEK)
})

test('a clinic in India seen from the US: the Indian morning is the evening before', () => {
  const r = conv({ zone: 'Asia/Kolkata', viewerZone: 'America/Chicago' })
  assert.equal(r.from, '9:30 pm') // 09:00 IST = 22:30 previous day... minus 5:30 = 21:30 CST the day before
  assert.equal(r.to, '5:30 am')
  assert.equal(r.dayShift, -1)
  assert.equal(r.endNextDay, true)
  assert.deepEqual(r.days, ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY'])
})

test('the same zone, or two zones with the same clock, needs no conversion', () => {
  assert.equal(conv({ zone: 'Asia/Kolkata', viewerZone: 'Asia/Kolkata' }).same, true)
  assert.equal(conv({ zone: 'Asia/Kolkata', viewerZone: 'Asia/Calcutta' }).same, true)
  assert.equal(conv({ zone: 'America/New_York', viewerZone: 'America/Toronto' }).same, true)
  assert.deepEqual(conv({ zone: 'Asia/Kolkata', viewerZone: 'Asia/Kolkata' }).days, WEEK)
})

test('half-hour and quarter-hour zones come out right', () => {
  assert.equal(conv({ zone: 'Asia/Kolkata', viewerZone: 'Asia/Kathmandu' }).from, '9:15 am') // Nepal is 15 minutes ahead of India
  assert.equal(conv({ zone: 'Asia/Kolkata', viewerZone: 'Asia/Dubai' }).from, '7:30 am')
  assert.equal(conv({ zone: 'Asia/Kolkata', viewerZone: 'Australia/Adelaide' }).from, '2:00 pm') // Adelaide is UTC+10:30 in December: 09:00 IST is 03:30 UTC
})

test('daylight saving moves the answer with the season', () => {
  assert.equal(conv({ zone: 'America/Chicago', viewerZone: 'Asia/Kolkata', now: winter }).from, '8:30 pm')
  assert.equal(conv({ zone: 'America/Chicago', viewerZone: 'Asia/Kolkata', now: summer }).from, '7:30 pm')
  // India has none, so London is 5.5 hours behind in winter and 4.5 in summer
  assert.equal(conv({ zone: 'Asia/Kolkata', viewerZone: 'Europe/London', now: winter }).from, '3:30 am')
  assert.equal(conv({ zone: 'Asia/Kolkata', viewerZone: 'Europe/London', now: summer }).from, '4:30 am')
})

test('the days follow the reader\'s clock when hours cross midnight', () => {
  const r = convertAvailability({ days: ['MONDAY', 'SATURDAY'], timing: '20:00-22:00', zone: 'America/Los_Angeles', viewerZone: 'Asia/Kolkata', now: winter })
  assert.equal(r.dayShift, 1) // 20:00 PST is 09:30 the next day in India
  assert.deepEqual([...r.days].sort(), ['SUNDAY', 'TUESDAY'])
  assert.equal(r.from, '9:30 am')
  assert.equal(r.to, '11:30 am')
  assert.equal(r.endNextDay, false)
})

test('Sunday wraps to Monday and back', () => {
  const fwd = convertAvailability({ days: ['SUNDAY'], timing: '20:00-22:00', zone: 'America/Los_Angeles', viewerZone: 'Asia/Kolkata', now: winter })
  assert.deepEqual(fwd.days, ['MONDAY'])
  const back = convertAvailability({ days: ['MONDAY'], timing: '08:00-10:00', zone: 'Asia/Kolkata', viewerZone: 'America/Los_Angeles', now: winter })
  assert.deepEqual(back.days, ['SUNDAY'])
})

test('"available today" is judged on the reader\'s own day', () => {
  // Monday 20:00 in Los Angeles is Tuesday 09:30 in India. On Tuesday 10:00 India time the clinic is a Tuesday-here clinic.
  const tueIndia = new Date('2026-12-22T04:30:00Z') // Tuesday in India
  const r = convertAvailability({ days: ['MONDAY'], timing: '20:00-22:00', zone: 'America/Los_Angeles', viewerZone: 'Asia/Kolkata', now: tueIndia })
  assert.equal(r.todayHere, true)
  assert.equal(r.days[0], 'TUESDAY')
})

test('the clock-change day itself is handled (US spring forward, 2026-03-08)', () => {
  const day = new Date('2026-03-08T20:00:00Z')
  const r = convertAvailability({ days: ['SUNDAY'], timing: '01:00-03:30', zone: 'America/Chicago', viewerZone: 'UTC', now: day })
  assert.equal(r.from, '7:00 am') // 01:00 CST
  assert.equal(r.to, '8:30 am') // 03:30 is already CDT (UTC-5)
})

test('bad input gives nothing instead of a wrong answer', () => {
  const ok = { days: WEEK, timing: '09:00-17:00', zone: 'Asia/Kolkata', viewerZone: 'America/Chicago', now: winter }
  assert.notEqual(convertAvailability(ok), null)
  for (const bad of [{ days: [] }, { days: null }, { timing: '' }, { timing: '9-5' }, { timing: '25:00-26:00' }, { zone: 'Mars/Base' }, { zone: null }, { viewerZone: 'nope' }, { viewerZone: undefined }]) {
    assert.equal(convertAvailability({ ...ok, ...bad }), null, JSON.stringify(bad))
  }
  assert.deepEqual(convertAvailability({ ...ok, days: ['FUNDAY', 'MONDAY'] }).days.length, 1)
})

test('short names', () => {
  assert.equal(zoneShortName('Asia/Kolkata'), 'IST')
  assert.equal(zoneShortName('Asia/Calcutta'), 'IST')
  assert.equal(zoneShortName('America/Chicago', winter), 'CST')
  assert.equal(zoneShortName('America/Chicago', summer), 'CDT')
  assert.equal(zoneShortName('nope'), '')
  assert.equal(zoneShortName(null), '')
})

test('offsets and instants agree with each other', () => {
  assert.equal(offsetMs('Asia/Kolkata', winter), 5.5 * 3600000)
  assert.equal(instantAt('Asia/Kolkata', 2026, 11, 16, '09:00').toISOString(), '2026-12-16T03:30:00.000Z')
})

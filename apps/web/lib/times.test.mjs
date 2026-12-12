import test from 'node:test'
import assert from 'node:assert/strict'
import { SLOTS, timeLabel, hoursSummary } from './times.mjs'

test('times run every half hour from 5:00 am to 11:30 pm', () => {
  assert.equal(SLOTS[0], '05:00')
  assert.equal(SLOTS[SLOTS.length - 1], '23:30')
  assert.equal(SLOTS.length, 38)
})

test('labels are plain 12-hour times, with midnight and noon spelled out', () => {
  assert.equal(timeLabel('09:30'), '9:30 am')
  assert.equal(timeLabel('13:00'), '1:00 pm')
  assert.equal(timeLabel('00:00'), '12:00 am (midnight)')
  assert.equal(timeLabel('12:00'), '12:00 pm (noon)')
  assert.equal(timeLabel(''), '')
  assert.equal(timeLabel('abc'), 'abc')
})

test('the hours summary says how long, and is empty for a missing or backwards range', () => {
  assert.equal(hoursSummary('09:00', '18:00'), 'You see patients from 9:00 am to 6:00 pm (9 hours).')
  assert.equal(hoursSummary('09:00', '09:30'), 'You see patients from 9:00 am to 9:30 am (0.5 hours).')
  assert.equal(hoursSummary('09:00', '10:00'), 'You see patients from 9:00 am to 10:00 am (1 hour).')
  assert.equal(hoursSummary('18:00', '09:00'), null)
  assert.equal(hoursSummary('', '09:00'), null)
})

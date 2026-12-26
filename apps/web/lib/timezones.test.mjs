import test from 'node:test'
import assert from 'node:assert/strict'
import { allZones, canonicalZone, filterZones, offsetText, zoneOption } from './timezones.mjs'

const NOW = new Date('2026-12-16T12:00:00Z')
const options = allZones().map((z) => zoneOption(z, NOW))

test('the list has every region we care about, once each, with the current spelling', () => {
  const zones = options.map((o) => o.value)
  for (const z of ['Asia/Kolkata', 'America/Chicago', 'America/Phoenix', 'Europe/London', 'Asia/Dubai', 'Australia/Sydney', 'Pacific/Auckland', 'Asia/Kathmandu']) assert.ok(zones.includes(z), z)
  assert.equal(zones.includes('Asia/Calcutta'), false)
  assert.equal(new Set(zones).size, zones.length)
  assert.ok(zones.length > 50)
})

test('every zone offered is one the server will accept', () => {
  // The same shape check as apps/api/src/country-service/timezones.ts
  const SHAPE = /^[A-Z][A-Za-z0-9_+-]*(\/[A-Z][A-Za-z0-9_+-]*){1,2}$/
  for (const o of options) assert.match(o.value, SHAPE, o.value)
})

test('offsets are written as people say them', () => {
  assert.equal(offsetText('Asia/Kolkata', NOW), '+5:30')
  assert.equal(offsetText('Asia/Kathmandu', NOW), '+5:45')
  assert.equal(offsetText('America/Chicago', NOW), '-6:00')
  assert.equal(offsetText('America/Chicago', new Date('2026-07-15T12:00:00Z')), '-5:00')
  assert.equal(offsetText('UTC', NOW), '+0:00')
  assert.equal(offsetText('nope', NOW), '')
})

test('each option reads clearly', () => {
  const o = zoneOption('Asia/Kolkata', NOW)
  assert.equal(o.label, 'Kolkata (GMT+5:30)')
  assert.match(o.hint, /India Standard Time/)
  assert.equal(zoneOption('America/Argentina/Buenos_Aires', NOW).label.startsWith('Argentina / Buenos Aires'), true)
})

test('old spellings are mapped to the current name, and others are left alone', () => {
  assert.equal(canonicalZone('Asia/Calcutta'), 'Asia/Kolkata')
  assert.equal(canonicalZone('America/Chicago'), 'America/Chicago')
})

test('an old spelling from the browser is shown with the current city name', () => {
  assert.equal(zoneOption('Asia/Calcutta', NOW).label, 'Kolkata (GMT+5:30)')
  assert.equal(zoneOption('Asia/Katmandu', NOW).label, 'Kathmandu (GMT+5:45)')
})

test('searching finds a zone by city, country name, abbreviation or offset', () => {
  const find = (q) => filterZones(options, q).map((o) => o.value)
  assert.equal(find('kolkata')[0], 'Asia/Kolkata')
  assert.ok(find('india').includes('Asia/Kolkata'))
  assert.ok(find('ist').includes('Asia/Kolkata'))
  assert.ok(find('central').includes('America/Chicago'))
  assert.ok(find('+5:30').includes('Asia/Kolkata'))
  assert.ok(find('new york')[0] === 'America/New_York')
  assert.ok(find('CHICAGO').includes('America/Chicago'))
  assert.ok(find('  chicago  ').includes('America/Chicago'))
})

test('a search with nothing in it shows everything; a search that matches nothing shows nothing', () => {
  assert.equal(filterZones(options, '').length, options.length)
  assert.equal(filterZones(options, '   ').length, options.length)
  assert.equal(filterZones(options, null).length, options.length)
  assert.equal(filterZones(options, 'zzzzqqq').length, 0)
  assert.equal(filterZones(options, '<script>').length, 0)
  assert.equal(filterZones(options, '(((').length, 0)
})

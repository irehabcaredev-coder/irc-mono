import test from 'node:test'
import assert from 'node:assert/strict'
import { currencyForCountry, currencyForZone, convertMajor, currencyOfDoctor, describeFee, feeMinor, formatMajor, formatMinor } from './money.mjs'

const RATE = 90

test('amounts are written the way each country writes them', () => {
  assert.equal(formatMajor(1500, 'INR'), '₹1,500')
  assert.equal(formatMajor(150000, 'INR'), '₹1,50,000') // Indian grouping
  assert.equal(formatMajor(499.5, 'INR'), '₹499.50')
  assert.equal(formatMajor(75, 'USD'), '$75')
  assert.equal(formatMajor(1500, 'USD'), '$1,500')
  assert.equal(formatMajor(49.99, 'USD'), '$49.99')
  assert.equal(formatMajor(NaN, 'USD'), '')
  assert.equal(formatMajor(5, 'EUR'), '')
})

test('a fee in paise or cents becomes rupees or dollars', () => {
  assert.equal(formatMinor(50000, 'INR'), '₹500')
  assert.equal(formatMinor(4999, 'USD'), '$49.99')
  for (const v of [0, -1, null, undefined, NaN, '500', Infinity]) assert.equal(formatMinor(v, 'INR'), '', String(v))
  assert.equal(feeMinor(50000.4), 50000)
})

test('the clinician\'s currency comes from the server, else the country', () => {
  assert.equal(currencyOfDoctor({ feeCurrency: 'USD', country: 'IND' }), 'USD')
  assert.equal(currencyOfDoctor({ country: 'USA' }), 'USD')
  assert.equal(currencyOfDoctor({ country: 'IND' }), 'INR')
  assert.equal(currencyOfDoctor({}), 'INR')
  assert.equal(currencyOfDoctor(null), 'INR')
  assert.equal(currencyOfDoctor({ feeCurrency: 'EUR', country: 'USA' }), 'USD')
})

test('conversion goes both ways and rounds like a price', () => {
  assert.equal(convertMajor(50, 'USD', 'INR', RATE), 4500)
  assert.equal(convertMajor(4500, 'INR', 'USD', RATE), 50)
  assert.equal(convertMajor(500, 'INR', 'USD', RATE), 5.56) // under $100: cents
  assert.equal(convertMajor(20000, 'INR', 'USD', RATE), 222) // from $100: whole dollars
  assert.equal(convertMajor(1.5, 'USD', 'INR', 92.89), 139) // whole rupees
  assert.equal(convertMajor(80, 'INR', 'INR', RATE), 80)
})

test('conversion refuses a bad rate or amount', () => {
  for (const rate of [0, -1, NaN, Infinity, null, undefined, '90']) assert.equal(convertMajor(50, 'USD', 'INR', rate), null, String(rate))
  assert.equal(convertMajor(NaN, 'USD', 'INR', RATE), null)
  assert.equal(convertMajor(50, 'USD', 'EUR', RATE), null)
})

test('no fee, no price', () => {
  for (const consultationFee of [null, undefined, 0, -100, NaN]) assert.equal(describeFee({ consultationFee, currency: 'INR', usdInr: RATE }), null)
  assert.equal(describeFee({ consultationFee: 50000, currency: 'GBP', usdInr: RATE }), null)
})

test('the doctor\'s own currency is shown by default and is never marked approximate', () => {
  assert.deepEqual(describeFee({ consultationFee: 5000, currency: 'USD', usdInr: RATE }), { text: '$50', approx: false, original: null, currency: 'USD', canConvert: true })
  assert.equal(describeFee({ consultationFee: 50000, currency: 'INR', preference: 'NATIVE', usdInr: RATE }).text, '₹500')
})

test('asking for the other currency converts, marks it approximate and keeps the real price visible', () => {
  const d = describeFee({ consultationFee: 5000, currency: 'USD', preference: 'INR', usdInr: RATE })
  assert.equal(d.text, '≈ ₹4,500')
  assert.equal(d.approx, true)
  assert.equal(d.original, '$50')
  const e = describeFee({ consultationFee: 50000, currency: 'INR', preference: 'USD', usdInr: RATE })
  assert.equal(e.text, '≈ $5.56')
  assert.equal(e.original, '₹500')
})

test('asking for the doctor\'s own currency changes nothing', () => {
  const d = describeFee({ consultationFee: 5000, currency: 'USD', preference: 'USD', usdInr: RATE })
  assert.equal(d.approx, false)
  assert.equal(d.text, '$50')
})

test('without a rate the real price is still shown, and conversion is not offered', () => {
  for (const usdInr of [undefined, null, 0, NaN]) {
    const d = describeFee({ consultationFee: 5000, currency: 'USD', preference: 'INR', usdInr })
    assert.equal(d.text, '$50')
    assert.equal(d.approx, false)
    assert.equal(d.canConvert, false)
  }
})

test('an unknown preference falls back to the doctor\'s own currency', () => {
  assert.equal(describeFee({ consultationFee: 5000, currency: 'USD', preference: 'EUR', usdInr: RATE }).text, '$50')
})


test('the viewer\'s country picks the currency', () => {
  assert.equal(currencyForCountry('IND'), 'INR')
  assert.equal(currencyForCountry('in'), 'INR')
  assert.equal(currencyForCountry('USA'), 'USD')
  assert.equal(currencyForCountry(' us '), 'USD')
  for (const c of ['', null, undefined, 'GBR', 'XX', 42]) assert.equal(currencyForCountry(c), null)
})

test('the viewer\'s time zone picks the currency only for India and the US', () => {
  assert.equal(currencyForZone('Asia/Kolkata'), 'INR')
  assert.equal(currencyForZone('Asia/Calcutta'), 'INR')
  for (const z of ['America/Chicago', 'America/New_York', 'America/Los_Angeles', 'America/Indiana/Indianapolis', 'America/Kentucky/Louisville', 'America/North_Dakota/Center', 'Pacific/Honolulu', 'America/Anchorage', 'America/Phoenix']) assert.equal(currencyForZone(z), 'USD', z)
  for (const z of ['America/Toronto', 'America/Sao_Paulo', 'America/Mexico_City', 'Europe/London', 'Asia/Tokyo', 'Asia/Dubai', '', null, undefined]) assert.equal(currencyForZone(z), null, String(z))
})

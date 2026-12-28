import test from 'node:test'
import assert from 'node:assert/strict'
import { checkFeeInput } from './feeInput.mjs'

test('plain numbers within the limits are accepted', () => {
  for (const [t, c, v] of [['500', 'INR', 500], ['1', 'INR', 1], ['100000', 'INR', 100000], ['75', 'USD', 75], ['49.99', 'USD', 49.99], ['5000', 'USD', 5000], [' 250 ', 'INR', 250], ['99.5', 'INR', 99.5]]) {
    assert.deepEqual(checkFeeInput(t, c), { value: v, error: null }, `${t} ${c}`)
  }
})

test('blank, zero and negative are refused', () => {
  assert.match(checkFeeInput('', 'INR').error, /Enter your consultation fee/)
  assert.match(checkFeeInput('   ', 'USD').error, /Enter your/)
  assert.match(checkFeeInput(null, 'USD').error, /Enter your/)
  assert.match(checkFeeInput(undefined, 'USD').error, /Enter your/)
  assert.match(checkFeeInput('0', 'INR').error, /at least ₹1/)
  assert.match(checkFeeInput('0.5', 'USD').error, /at least \$1/)
  assert.match(checkFeeInput('-50', 'INR').error, /number/)
})

test('too high is refused, and the limit is the currency\'s own', () => {
  assert.match(checkFeeInput('100001', 'INR').error, /more than ₹100,000/)
  assert.match(checkFeeInput('5001', 'USD').error, /more than \$5,000/)
  assert.equal(checkFeeInput('50000', 'INR').error, null)
  assert.notEqual(checkFeeInput('50000', 'USD').error, null) // rupees typed as dollars
  assert.match(checkFeeInput('99999999999999999999', 'INR').error, /more than/)
})

test('anything that is not a plain number is refused', () => {
  for (const t of ['abc', '1e3', '1,000', '₹500', '$50', '12.', '.5', '5 0', '0x10', 'Infinity', 'NaN', '--5', '+5', '5%', '１２３', '<b>5</b>', "5'; DROP TABLE"]) {
    assert.notEqual(checkFeeInput(t, 'INR').error, null, t)
    assert.equal(checkFeeInput(t, 'INR').value, null, t)
  }
})

test('more than two decimals gets its own message', () => {
  assert.match(checkFeeInput('10.999', 'USD').error, /two decimal/)
  assert.match(checkFeeInput('10.123', 'INR').error, /two decimal/)
})

test('an unknown currency is treated as rupees', () => {
  assert.match(checkFeeInput('0', 'EUR').error, /₹1/)
})

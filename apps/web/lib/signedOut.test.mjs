import test from 'node:test'
import assert from 'node:assert/strict'
import { loginAddress, rememberSignedOut, signedOutText, takeSignedOut } from './signedOut.mjs'

test('the message says what happened in plain words', () => {
  assert.match(signedOutText('Your session has expired. Please sign in again.'), /You were signed out/)
  assert.equal(signedOutText('This account no longer exists.'), 'This account no longer exists.')
  assert.match(signedOutText(undefined), /Please log in again/)
})

test('they come back to the page they were on', () => {
  assert.equal(loginAddress(true, '/patients?view=appointments'), '/login?next=%2Fpatients%3Fview%3Dappointments')
  assert.equal(loginAddress(false, '/dashboard'), '/auth?next=%2Fdashboard')
  assert.equal(loginAddress(true, '/'), '/login')
  assert.equal(loginAddress(true, '/login?next=x'), '/login') // never a loop
})

test('the message is shown once', () => {
  const store = new Map()
  globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }
  assert.equal(takeSignedOut(), '')
  rememberSignedOut('Your session has expired.')
  assert.match(takeSignedOut(), /signed out/)
  assert.equal(takeSignedOut(), '')
  delete globalThis.sessionStorage
  assert.equal(takeSignedOut(), '')
})

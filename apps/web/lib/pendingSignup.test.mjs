import test from 'node:test'
import assert from 'node:assert/strict'

// A tiny stand-in for the browser's storage
const store = new Map()
globalThis.window = {}
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }
const { savePendingSignup, readPendingSignup, clearPendingSignup } = await import('./pendingSignup.mjs')

test('a sign-up waiting for its code is remembered for the right role only', () => {
  savePendingSignup('patient', 'a@b.test', 'code')
  assert.equal(readPendingSignup('patient').email, 'a@b.test')
  assert.equal(readPendingSignup('patient').step, 'code')
  assert.equal(readPendingSignup('doctor'), null)
})

test('only the email and step are kept, never a password', () => {
  savePendingSignup('patient', 'a@b.test', 'code')
  const raw = JSON.parse(store.get('pending_signup'))
  assert.deepEqual(Object.keys(raw).sort(), ['email', 'role', 'step', 'until'])
})

test('it runs out: the code step after 10 minutes, the details step after 24 hours', () => {
  const realNow = Date.now
  try {
    savePendingSignup('patient', 'a@b.test', 'code')
    Date.now = () => realNow() + 11 * 60 * 1000
    assert.equal(readPendingSignup('patient'), null)
    Date.now = realNow
    savePendingSignup('patient', 'a@b.test', 'details')
    Date.now = () => realNow() + 23 * 3600 * 1000
    assert.equal(readPendingSignup('patient').step, 'details')
    Date.now = () => realNow() + 25 * 3600 * 1000
    assert.equal(readPendingSignup('patient'), null)
  } finally {
    Date.now = realNow
  }
})

test('nothing saved, a cleared sign-up and a broken value all read as none', () => {
  clearPendingSignup()
  assert.equal(readPendingSignup('patient'), null)
  store.set('pending_signup', '{not json')
  assert.equal(readPendingSignup('patient'), null)
  savePendingSignup('patient', '', 'code')
  assert.equal(store.get('pending_signup'), '{not json')
})

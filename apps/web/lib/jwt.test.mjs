import test from 'node:test'
import assert from 'node:assert/strict'
import { parseJwt, accountKind } from './jwt.mjs'

const make = (payload) => {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `${b64({ alg: 'HS256' })}.${b64(payload)}.signature`
}

test('reads a normal token', () => {
  const t = parseJwt(make({ id: 'p1', email: 'a@b.test', type: 'patient' }))
  assert.equal(t.email, 'a@b.test')
  assert.equal(accountKind(t), 'patient')
})

test('reads names with accents and symbols', () => {
  assert.equal(parseJwt(make({ name: 'Zoë Ñandú ✓' })).name, 'Zoë Ñandú ✓')
})

test('returns null for anything that is not a token, instead of throwing', () => {
  for (const bad of [undefined, null, '', 'abc', 'a.b', 'a.!!!.c', 12345]) assert.equal(parseJwt(bad), null)
})

test('a doctor token is recognised as a doctor, so it is never treated as a patient', () => {
  assert.equal(accountKind(parseJwt(make({ id: 'd1', doctorId: 'd1', type: 'doctor' }))), 'doctor')
  assert.equal(accountKind({ doctorId: 'd1' }), 'doctor')
  assert.equal(accountKind({ patientId: 'p1' }), 'patient')
  assert.equal(accountKind(null), null)
  assert.equal(accountKind({}), null)
})

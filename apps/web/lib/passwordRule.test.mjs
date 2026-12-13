import test from 'node:test'
import assert from 'node:assert/strict'
import { passwordProblem } from './passwordRule.mjs'

// The same cases are in apps/api/src/google-auth-service/auth.schema.test.ts
test('allowed passwords', () => {
  for (const ok of ['Abcdefg1', 'TestPass123', 'Zz9zzzzzzzz']) assert.equal(passwordProblem(ok), null, ok)
})

test('refused passwords say why', () => {
  for (const bad of ['abcdefgh', 'ABCDEFG1', 'Abcdefgh', '12345678']) assert.match(passwordProblem(bad), /uppercase letter, a lowercase letter and a number/, bad)
  for (const short of ['Ab1', '', undefined, null]) assert.match(passwordProblem(short), /at least 8 characters/, String(short))
})

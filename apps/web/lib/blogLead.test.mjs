import test from 'node:test'
import assert from 'node:assert/strict'
import { leadParams } from './blogLead.mjs'

test('a lead link carries the concern, city and where it came from', () => {
  const p = new URLSearchParams(leadParams({ concern: 'TINNITUS', city: 'Pune', source: 'what-is-tinnitus', placement: 'end' }))
  assert.equal(p.get('tab'), 'TINNITUS')
  assert.equal(p.get('search'), 'Pune')
  assert.equal(p.get('utm_source'), 'blog')
  assert.equal(p.get('utm_campaign'), 'what-is-tinnitus')
  assert.equal(p.get('utm_content'), 'end')
})

test('with no concern or city the link still says where it came from', () => {
  const p = new URLSearchParams(leadParams({ source: 'x' }))
  assert.equal(p.has('tab'), false)
  assert.equal(p.has('search'), false)
  assert.equal(p.get('utm_medium'), 'article')
})

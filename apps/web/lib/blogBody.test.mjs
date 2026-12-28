import test from 'node:test'
import assert from 'node:assert/strict'
import { headingId, tocFrom, splitForPrompt } from './blogBody.mjs'

test('heading ids are readable and stable', () => {
  assert.equal(headingId('What is tinnitus?'), 'what-is-tinnitus')
  assert.equal(headingId('  Costs & fees: 2026 '), 'costs-fees-2026')
})

test('the table of contents lists the ## headings and skips code', () => {
  const md = '# Title\n\n## First part\n\ntext\n\n```\n## not a heading\n```\n\n### Sub\n\n## Second **part**\n'
  assert.deepEqual(tocFrom(md), [{ id: 'first-part', text: 'First part' }, { id: 'second-part', text: 'Second part' }])
})

test('long posts split at the middle heading, short posts stay whole', () => {
  const sections = (n) => Array.from({ length: n }, (_, i) => `## Part ${i + 1}\n\nBody ${i + 1}.`).join('\n\n')
  const [a, b] = splitForPrompt(sections(6))
  assert.ok(a.includes('Part 3') && !a.includes('Part 4'))
  assert.ok(b.startsWith('## Part 4'))
  assert.deepEqual(splitForPrompt(sections(3)), [sections(3), ''])
})

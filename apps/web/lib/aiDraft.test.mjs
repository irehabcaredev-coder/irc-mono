import test from 'node:test'
import assert from 'node:assert/strict'
import { draftButton, ownNotes } from './aiDraft.mjs'

const mine = { summary: '24 words. S better.', prescription: 'Mirror work' }
const ai = { summary: 'Subjective: ...', prescription: 'Mirror work' }

test('the AI starts from the doctor\'s notes, not from its own draft', () => {
  assert.equal(ownNotes(mine, null), mine)
  assert.equal(ownNotes({ ...ai }, { own: mine, ai }), mine)
})

test('a draft the doctor edited counts as their own text', () => {
  const edited = { ...ai, summary: 'Subjective: my words' }
  assert.equal(ownNotes(edited, { own: mine, ai }), edited)
  assert.equal(ownNotes({ ...ai, prescription: 'changed' }, { own: mine, ai }).prescription, 'changed')
})

test('the button goes back to the notes, and to the draft again', () => {
  assert.equal(draftButton(mine, null), '')
  assert.equal(draftButton(ai, { own: mine, ai }), 'back')
  assert.equal(draftButton({ ...ai, summary: 'edited' }, { own: mine, ai }), 'back')
  assert.equal(draftButton(mine, { own: mine, ai }), 'again')
  assert.equal(draftButton(mine, { own: mine, ai: mine }), '') // the AI changed nothing
})

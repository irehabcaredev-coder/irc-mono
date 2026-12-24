import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOG_CONCERNS, concernFor, isBlogConcern } from './blog.concern';
import { PATIENT_CONCERN_RULES } from '../doctor-service/concerns';

test('every blog concern is one the specialist search understands', () => {
    for (const c of BLOG_CONCERNS) assert.ok(PATIENT_CONCERN_RULES[c], c);
    assert.equal(BLOG_CONCERNS.length, 14);
});

test('a concern is guessed from the topic words, most specific first', () => {
    assert.equal(concernFor('How much does a hearing aid cost in India?'), 'HEARING_AIDS');
    assert.equal(concernFor('Ringing in the ears: what is tinnitus'), 'TINNITUS');
    assert.equal(concernFor('Stammering in children'), 'STUTTERING');
    assert.equal(concernFor('Dizziness and vertigo causes'), 'BALANCE');
    assert.equal(concernFor('Speech after a stroke'), 'NEURO_COMMUNICATION');
    assert.equal(concernFor('When to get a hearing test'), 'HEARING_TEST');
    assert.equal(concernFor('Signs of hearing loss in older adults'), 'HEARING_LOSS');
    assert.equal(concernFor('Late talking toddler: speech delay signs'), 'LANGUAGE_DELAY');
    assert.equal(concernFor('Choosing a clinic'), null);
});

test('isBlogConcern only accepts the known keys', () => {
    assert.equal(isBlogConcern('STUTTERING'), true);
    assert.equal(isBlogConcern('stuttering'), false);
    assert.equal(isBlogConcern(''), false);
});

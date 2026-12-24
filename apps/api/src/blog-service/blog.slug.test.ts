import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify, uniqueSlug, isValidSlug, readingMinutes } from './blog.slug';

test('slugify makes a clean web address', () => {
    assert.equal(slugify('What Is Tinnitus? Causes & Treatment'), 'what-is-tinnitus-causes-and-treatment');
    assert.equal(slugify('  Café: Hearing — Aids!  '), 'cafe-hearing-aids');
    assert.equal(slugify('???'), 'post');
    assert.equal(slugify("A buyer's guide"), 'a-buyers-guide');
    assert.equal(slugify('Child\u2019s speech'), 'childs-speech');
});

test('slugify cuts long titles on a word boundary', () => {
    const slug = slugify('How to choose the right hearing aid for age related hearing loss in older adults living in India');
    assert.ok(slug.length <= 80);
    assert.ok(!slug.endsWith('-'));
});

test('uniqueSlug adds a number when the address is taken', async () => {
    const taken = new Set(['stuttering-in-children', 'stuttering-in-children-2']);
    assert.equal(await uniqueSlug('Stuttering in children', async (s) => taken.has(s)), 'stuttering-in-children-3');
    assert.equal(await uniqueSlug('Voice care', async (s) => taken.has(s)), 'voice-care');
});

test('isValidSlug rejects anything that is not lower case words and hyphens', () => {
    for (const bad of ['', 'Has-Caps', 'has space', 'trailing-', '-leading', 'double--hyphen', '../etc', 'a'.repeat(91), 'author', 'feed']) assert.equal(isValidSlug(bad), false, bad);
    assert.equal(isValidSlug('ok-slug-2'), true);
});

test('readingMinutes is never below one', () => {
    assert.equal(readingMinutes(''), 1);
    assert.equal(readingMinutes('word '.repeat(450)), 3);
});

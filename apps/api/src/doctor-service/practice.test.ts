import test from 'node:test';
import assert from 'node:assert/strict';
import { AGE_GROUPS, CONSULTATION_MODES, COUNTRY_CODES, pickOne } from './practice';

// The same keys, in the same order, are in apps/web/lib/practiceOptions.test.mjs
test('the age groups are exactly the five in the brief', () => {
    assert.deepEqual([...AGE_GROUPS], ['INFANT', 'CHILD', 'ADOLESCENT', 'ADULT', 'OLDER_ADULT']);
});

test('the consultation types are online and in-person', () => {
    assert.deepEqual([...CONSULTATION_MODES], ['ONLINE', 'IN_PERSON']);
    assert.deepEqual([...COUNTRY_CODES], ['IND', 'USA']);
});

test('a filter value from a link is accepted in any case, or ignored', () => {
    assert.equal(pickOne('child', AGE_GROUPS), 'CHILD');
    assert.equal(pickOne(' older adult ', AGE_GROUPS), 'OLDER_ADULT');
    assert.equal(pickOne('in-person', CONSULTATION_MODES), 'IN_PERSON');
    assert.equal(pickOne('usa', COUNTRY_CODES), 'USA');
    for (const bad of ['', 'teen', 'ADULT; DROP TABLE', undefined, null, 42, ['ADULT']]) assert.equal(pickOne(bad, AGE_GROUPS), undefined, String(bad));
});

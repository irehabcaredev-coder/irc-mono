import test from 'node:test';
import assert from 'node:assert/strict';
import { issuedBeforePasswordChange } from './tokenAge';

const at = (iso: string) => new Date(iso);
const sec = (iso: string) => Math.floor(at(iso).getTime() / 1000);

test('a password that was never reset never blocks a login', () => {
    assert.equal(issuedBeforePasswordChange(sec('2026-12-01T10:00:00Z'), null), false);
    assert.equal(issuedBeforePasswordChange(sec('2026-12-01T10:00:00Z'), undefined), false);
});

test('a login from before the reset stops working', () => {
    assert.equal(issuedBeforePasswordChange(sec('2026-12-01T09:59:59Z'), at('2026-12-01T10:00:00.400Z')), true);
});

test('a login from after the reset keeps working', () => {
    assert.equal(issuedBeforePasswordChange(sec('2026-12-01T10:00:05Z'), at('2026-12-01T10:00:00Z')), false);
});

test('logging in in the same second as the reset is accepted', () => {
    // the reset happened 400 ms into the second; the new token carries only whole seconds
    assert.equal(issuedBeforePasswordChange(sec('2026-12-01T10:00:00Z'), at('2026-12-01T10:00:00.400Z')), false);
});

test('a token with no issue time cannot be shown to be newer than a reset', () => {
    assert.equal(issuedBeforePasswordChange(undefined, at('2026-12-01T10:00:00Z')), true);
    assert.equal(issuedBeforePasswordChange('x', at('2026-12-01T10:00:00Z')), true);
});

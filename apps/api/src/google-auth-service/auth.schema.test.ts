import test from 'node:test';
import assert from 'node:assert/strict';
import { passwordField, resetPasswordSchema, signupSchema, emailField } from './auth.schema';

test('the password rule: 8+ characters with a capital, a small letter and a number', () => {
    for (const ok of ['Abcdefg1', 'TestPass123', 'Zz9zzzzzzzz']) assert.equal(passwordField.safeParse(ok).success, true, ok);
    for (const bad of ['abcdefgh', 'ABCDEFG1', 'Abcdefgh', 'Ab1', '', '12345678']) assert.equal(passwordField.safeParse(bad).success, false, bad);
});

test('a reset needs the same strong password as sign-up does', () => {
    const body = { email: 'a@b.test', otp: '123456' };
    assert.equal(resetPasswordSchema.safeParse({ body: { ...body, newPassword: 'abcdefgh' } }).success, false);
    assert.equal(resetPasswordSchema.safeParse({ body: { ...body, newPassword: 'Abcdefg1' } }).success, true);
    assert.equal(signupSchema.safeParse({ body: { email: 'a@b.test', password: 'abcdefgh' } }).success, false);
});

test('emails are trimmed and lower-cased before anything looks them up', () => {
    assert.equal(emailField.parse('  Name@Example.COM '), 'name@example.com');
    const parsed = resetPasswordSchema.parse({ body: { email: ' Name@Example.COM ', otp: '123456', newPassword: 'Abcdefg1' } });
    assert.equal(parsed.body.email, 'name@example.com');
});

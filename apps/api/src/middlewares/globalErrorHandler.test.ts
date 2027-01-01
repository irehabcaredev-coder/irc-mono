import { test } from 'node:test';
import assert from 'node:assert/strict';
import globalErrorHandler from './globalErrorHandler';
import { AppError } from '../utils/AppError';

const reply = (err: any) => {
    const out: any = { logged: '' };
    const res: any = { status: (s: number) => ((out.status = s), res), json: (b: any) => ((out.body = b), res) };
    const log = console.error;
    console.error = (...a: any[]) => { out.logged += a.join(' '); };
    try {
        globalErrorHandler(err, {} as any, res, () => undefined);
    } finally {
        console.error = log;
    }
    return out;
};

test('a server fault never shows the database error, and the log keeps the cause', () => {
    const r = reply(new AppError('Error saving doctor: \nInvalid `prisma.patient.update()` invocation:\n\n{ name: "Asha" }\n\nUnique constraint failed', 500));
    assert.equal(r.status, 500);
    assert.equal(r.body.message, 'Something went wrong on our side. Please try again.');
    assert.match(r.logged, /Error saving doctor: Unique constraint failed/);
    assert.doesNotMatch(r.logged, /Asha/);
});

test('messages written for people are still shown', () => {
    const r = reply(new AppError('Ask AI is switched off for now', 503, 'AI_OFF'));
    assert.deepEqual([r.status, r.body.message, r.body.code, r.logged], [503, 'Ask AI is switched off for now', 'AI_OFF', '']);
    assert.equal(reply(new AppError('Choose your country first', 400)).body.message, 'Choose your country first');
});

test('an error nobody expected is a plain 500', () => {
    const r = reply(new TypeError('x is not a function'));
    assert.deepEqual([r.status, r.body.message], [500, 'Something went wrong on our side. Please try again.']);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { errorForLog, withoutEmails } from './logSafe';

test('email addresses are taken out of log text', () => {
    assert.equal(withoutEmails('550 5.1.1 <asha.k+1@example.co.in>: no such user'), '550 5.1.1 <<email>>: no such user');
    assert.equal(withoutEmails('nothing to hide'), 'nothing to hide');
});

test('a database error is logged without the values that were being saved', () => {
    const err: any = new Error('\nInvalid `prisma.patient.update()` invocation:\n\n{\n  data: {\n    name: "Asha Kulkarni",\n    issues: ["Tinnitus"]\n  }\n}\n\nArgument `age`: Invalid value provided. Expected Int, provided Float.');
    err.name = 'PrismaClientValidationError';
    const line = errorForLog(err);
    assert.doesNotMatch(line, /Asha|Tinnitus/);
    assert.match(line, /PrismaClientValidationError Argument `age`: Invalid value/);
    assert.match(line, /\n\s+at /);
});

test('the row a database error quotes is hidden', () => {
    const line = errorForLog(new Error('ConnectorError { code: "23502", detail: Some("Failing row contains (1, Asha \\"K\\", 98000)."), column: None }'));
    assert.doesNotMatch(line, /Asha|98000/);
    assert.match(line, /23502.*detail: <hidden>.*column/);
});

test('anything thrown can be logged', () => {
    assert.equal(errorForLog('mail asha@example.com failed'), 'mail <email> failed');
    assert.equal(errorForLog(undefined), 'undefined');
});

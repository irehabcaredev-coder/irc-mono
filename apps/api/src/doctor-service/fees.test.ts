import test from 'node:test';
import assert from 'node:assert/strict';
import { currencyOf, feeProblem, hasAtMostTwoDecimals, toMinorUnits } from './fees';
import { onboardingAvailabilitySchema, profileUpdateSchema } from './doctor.schema';

test('the currency follows the clinician\'s country', () => {
    assert.equal(currencyOf('IND'), 'INR');
    assert.equal(currencyOf('USA'), 'USD');
    assert.equal(currencyOf(undefined), 'INR');
    assert.equal(currencyOf('XYZ'), 'INR');
});

test('good fees are accepted in each currency', () => {
    assert.equal(feeProblem('IND', 500), null);
    assert.equal(feeProblem('IND', 1), null);
    assert.equal(feeProblem('IND', 100_000), null);
    assert.equal(feeProblem('USA', 75), null);
    assert.equal(feeProblem('USA', 49.99), null);
    assert.equal(feeProblem('USA', 5000), null);
});

test('fees outside the limits, or not numbers, are refused with a reason', () => {
    assert.match(feeProblem('IND', 0)!, /at least ₹1/);
    assert.match(feeProblem('IND', -5)!, /at least/);
    assert.match(feeProblem('IND', 100_001)!, /more than ₹100,000/);
    assert.match(feeProblem('USA', 0.5)!, /at least \$1/);
    assert.match(feeProblem('USA', 5001)!, /more than \$5,000/);
    assert.match(feeProblem('USA', 100_000)!, /more than/); // a rupee amount typed as dollars
    for (const v of [NaN, Infinity, -Infinity, '500', null, undefined, {}, []]) assert.match(feeProblem('IND', v)!, /number/, String(v));
});

test('more than two decimals is refused', () => {
    assert.match(feeProblem('USA', 10.999)!, /two decimal/);
    assert.equal(hasAtMostTwoDecimals(0.1 + 0.2), true); // floating point noise is not a third decimal
    assert.equal(hasAtMostTwoDecimals(19.99), true);
    assert.equal(hasAtMostTwoDecimals(19.995), false);
});

test('fees are stored in paise or cents without float drift', () => {
    assert.equal(toMinorUnits(500), 50000);
    assert.equal(toMinorUnits(49.99), 4999);
    assert.equal(toMinorUnits(19.9), 1990);
    assert.equal(toMinorUnits(1.005 + 0.005), 101);
});

const availability = {
    doctorId: '11111111-1111-4111-8111-111111111111',
    address: '12 Main Street',
    city: 'Chicago',
    availableDays: ['MONDAY'],
    availableTiming: '09:00-17:00',
    consultationFee: 50,
};
const parse = (over: Record<string, unknown>) => onboardingAvailabilitySchema.safeParse({ body: { ...availability, ...over } });

test('the sign-up schema checks the fee and the time zone', () => {
    assert.equal(parse({}).success, true);
    assert.equal(parse({ timezone: 'Asia/Kolkata' }).success, true);
    assert.equal(parse({ timezone: 'Europe/London' }).success, true);
    assert.equal(parse({ timezone: 'Mars/Olympus' }).success, false);
    assert.equal(parse({ timezone: 'IST' }).success, false);
    assert.equal(parse({ timezone: '' }).success, false);
    assert.equal(parse({ consultationFee: '50' }).success, false);
    assert.equal(parse({ consultationFee: null }).success, false);
    assert.equal(parse({ consultationFee: 12.345 }).success, false);
    assert.equal(parse({ consultationFee: undefined }).success, false);
});

test('the profile schema checks the fee and the time zone too', () => {
    const p = (body: Record<string, unknown>) => profileUpdateSchema.safeParse({ body });
    assert.equal(p({ timezone: 'America/Denver', consultationFee: 80 }).success, true);
    assert.equal(p({ timezone: 'nope' }).success, false);
    assert.equal(p({ consultationFee: 1.234 }).success, false);
    assert.equal(p({ consultationFee: 'free' }).success, false);
    assert.equal(p({ verified: true }).success, false); // still strict
});

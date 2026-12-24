import test from 'node:test';
import assert from 'node:assert/strict';
import { whenFor, zoneOf } from './when';

const start = new Date('2026-12-24T07:17:00Z');
const end = new Date('2026-12-24T07:47:00Z');

test('the same moment is written in each reader\'s own clock', () => {
    assert.equal(whenFor({ country: 'IND' }, start, end), 'Thursday, 24 December 2026, 12:47 pm to 1:17 pm (India Standard Time)');
    assert.equal(whenFor({ country: 'USA', state: 'Illinois' }, start, end), 'Thursday, 24 December 2026, 1:17 am to 1:47 am (Central Standard Time)');
});

test('the day changes with the clock, and summer time is right', () => {
    assert.match(whenFor({ country: 'USA', state: 'California' }, start), /^Wednesday, 23 December 2026, 11:17 pm \(Pacific Standard Time\)$/);
    assert.match(whenFor({ country: 'USA', state: 'Illinois' }, new Date('2026-07-01T15:00:00Z')), /10:00 am \(Central Daylight Time\)$/);
});

test('a clinician\'s chosen clock wins over their state', () => {
    assert.equal(zoneOf({ country: 'USA', state: 'Illinois', timezone: 'America/Denver' }), 'America/Denver');
});

test('missing or bad details still give a time with its clock', () => {
    assert.equal(zoneOf({ country: 'USA', state: 'somewhere' }), 'America/New_York');
    assert.equal(zoneOf({}), 'Asia/Kolkata');
    assert.match(whenFor({ timezone: 'Not/AZone' }, start), /India Standard Time/);
});

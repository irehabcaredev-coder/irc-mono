import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidTimeZone, suggestTimezone, timezoneAllowed } from './timezones';

test('real zones from anywhere in the world are accepted', () => {
    for (const z of ['Asia/Kolkata', 'America/Chicago', 'Europe/London', 'Australia/Sydney', 'Asia/Kathmandu', 'Pacific/Auckland', 'America/Argentina/Buenos_Aires', 'America/Indiana/Indianapolis', 'Africa/Nairobi']) {
        assert.equal(isValidTimeZone(z), true, z);
    }
});

test('anything that is not a zone name is refused', () => {
    const bad = ['', ' ', 'IST', 'UTC+5', '+05:30', 'India', 'Not/AZone', 'asia/kolkata', 'Asia/', '/Asia', 'Asia//Kolkata', 'Asia/Kolkata; DROP TABLE', '<script>', 'A'.repeat(200), 'Asia/Kolkata\n', 'America/New York'];
    for (const z of bad) assert.equal(isValidTimeZone(z), false, JSON.stringify(z));
    for (const z of [null, undefined, 5, {}, [], true]) assert.equal(isValidTimeZone(z as any), false, String(z));
});

test('the clinic may keep hours on a clock other than their country\'s', () => {
    assert.equal(timezoneAllowed('IND', 'Asia/Dubai'), true);
    assert.equal(timezoneAllowed('USA', 'Asia/Kolkata'), true);
    assert.equal(timezoneAllowed('IND', 'Nowhere/Land'), false);
});

test('India is always Kolkata, whatever the city', () => {
    assert.equal(suggestTimezone('IND', 'Kerala', 'Kochi'), 'Asia/Kolkata');
    assert.equal(suggestTimezone('IND'), 'Asia/Kolkata');
});

test('a US city gets its state\'s clock, with the split states handled by city', () => {
    assert.equal(suggestTimezone('USA', 'Illinois', 'Chicago'), 'America/Chicago');
    assert.equal(suggestTimezone('USA', 'California', 'San Diego'), 'America/Los_Angeles');
    assert.equal(suggestTimezone('USA', 'Arizona', 'Phoenix'), 'America/Phoenix');
    assert.equal(suggestTimezone('USA', 'Hawaii', 'Honolulu'), 'Pacific/Honolulu');
    assert.equal(suggestTimezone('USA', 'Texas', 'Austin'), 'America/Chicago');
    assert.equal(suggestTimezone('USA', 'Texas', 'El Paso'), 'America/Denver');
    assert.equal(suggestTimezone('USA', 'Florida', 'Miami'), 'America/New_York');
    assert.equal(suggestTimezone('USA', 'Florida', 'Pensacola'), 'America/Chicago');
    assert.equal(suggestTimezone('USA', 'Tennessee', 'Nashville'), 'America/Chicago');
    assert.equal(suggestTimezone('USA', 'Tennessee', 'Knoxville'), 'America/New_York');
});

test('unknown or missing places still give a real zone', () => {
    assert.equal(suggestTimezone('USA', 'Atlantis', 'Nowhere'), 'America/New_York');
    assert.equal(suggestTimezone('USA'), 'America/New_York');
    assert.equal(suggestTimezone('XYZ', 'x', 'y'), 'Asia/Kolkata');
    assert.equal(suggestTimezone(null, null, null), 'Asia/Kolkata');
    assert.equal(suggestTimezone('USA', '  Texas ', ' Austin '), 'America/Chicago');
});

test('every suggestion in the table is a real zone', () => {
    for (const s of ['Alabama', 'Texas', 'Alaska', 'Hawaii', 'Arizona']) assert.equal(isValidTimeZone(suggestTimezone('USA', s)), true);
    for (const [k, v] of Object.entries(require('./timezones').US_CITY_TIMEZONE)) assert.equal(isValidTimeZone(v as string), true, k);
});

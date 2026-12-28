import test from 'node:test';
import assert from 'node:assert/strict';
import { agree, parseFawaz, parseFrankfurter, parseOpenEr, plausible } from './rates.parse';
import { pickRate } from './rates.service';

test('each source\'s answer is read', () => {
    const a = parseOpenEr({ result: 'success', time_last_update_unix: 1798243351, rates: { INR: 92.5 } });
    assert.equal(a?.rate, 92.5);
    assert.equal(a?.asOf.toISOString(), '2026-12-26T00:02:31.000Z');
    assert.equal(parseFrankfurter({ date: '2026-12-24', rates: { INR: 92.89 } })?.rate, 92.89);
    assert.equal(parseFawaz({ date: '2026-12-25', usd: { inr: 92.7 } })?.rate, 92.7);
});

test('broken, partial or absurd answers are ignored', () => {
    const bad: any[] = [null, undefined, {}, [], 'x', { result: 'error' }, { result: 'success', rates: {} }, { result: 'success', time_last_update_unix: 'x', rates: { INR: 90 } }, { result: 'success', time_last_update_unix: 1798243351, rates: { INR: 0 } }, { result: 'success', time_last_update_unix: 1798243351, rates: { INR: -90 } }, { result: 'success', time_last_update_unix: 1798243351, rates: { INR: '90' } }, { result: 'success', time_last_update_unix: 1798243351, rates: { INR: 9_000_000 } }];
    for (const j of bad) assert.equal(parseOpenEr(j), null, JSON.stringify(j));
    assert.equal(parseFrankfurter({ date: 'garbage', rates: { INR: 90 } }), null);
    assert.equal(parseFrankfurter({ date: '2026-12-24', rates: { INR: 0.9 } }), null);
    assert.equal(parseFawaz({ date: '2026-12-25', usd: {} }), null);
    assert.equal(plausible(NaN), false);
    assert.equal(plausible(Infinity), false);
});

const ans = (rate: number, day: string, source: string) => ({ rate, asOf: new Date(`${day}T00:00:00Z`), source });

test('the newest answer wins when another source agrees', () => {
    const r = pickRate([ans(92.89, '2026-12-24', 'a'), ans(92.5, '2026-12-26', 'b'), ans(92.7, '2026-12-25', 'c')]);
    assert.equal(r?.source, 'b');
});

test('a lone wild answer is not trusted over the others', () => {
    const r = pickRate([ans(120, '2026-12-26', 'wild'), ans(92.8, '2026-12-25', 'b'), ans(92.9, '2026-12-24', 'c')]);
    assert.equal(r?.source, 'b');
});

test('one answer alone is used; none gives nothing; sources that all disagree give nothing', () => {
    assert.equal(pickRate([ans(92, '2026-12-26', 'only')])?.source, 'only');
    assert.equal(pickRate([]), null);
    assert.equal(pickRate([ans(60, '2026-12-26', 'a'), ans(92, '2026-12-25', 'b'), ans(130, '2026-12-24', 'c')]), null);
});

test('agreement is within three percent', () => {
    assert.equal(agree(92, 93), true);
    assert.equal(agree(92, 100), false);
});

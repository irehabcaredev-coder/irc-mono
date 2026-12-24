import test from 'node:test';
import assert from 'node:assert/strict';
import { findPrices } from './blog.claims';

const amounts = (s: string) => findPrices(s).map((h) => h.amount);

test('finds rupee prices in the ways people write them', () => {
    assert.deepEqual(amounts('A hearing test costs ₹500 at most clinics.'), ['₹500']);
    assert.deepEqual(amounts('Hearing aids start at Rs. 15,000 and go up.'), ['Rs. 15,000']);
    assert.deepEqual(amounts('Expect INR 40000 for a basic pair.'), ['INR 40000']);
    assert.deepEqual(amounts('Digital aids cost 20,000 rupees each.'), ['20,000 rupees']);
    assert.deepEqual(amounts('A cochlear implant can cost ₹6 lakh to ₹10 lakh.'), ['₹6 lakh to ₹10 lakh']);
    assert.deepEqual(amounts('Surgery runs 5 lakhs.').length, 0); // a bare scale with no currency is not claimed as a price
});

test('finds dollar prices and ranges', () => {
    assert.deepEqual(amounts('Sessions are $120 on average.'), ['$120']);
    assert.deepEqual(amounts('Hearing aids range from $1,500-$3,000 per pair.'), ['$1,500-$3,000']);
    assert.deepEqual(amounts('That is 300 USD a month.'), ['300 USD']);
});

test('records the currency and the sentence so a reviewer sees the context', () => {
    const [hit] = findPrices('Intro line.\n\nA full assessment costs ₹2,500 in most cities. Next sentence.');
    assert.equal(hit.currency, 'INR');
    assert.equal(hit.text, 'A full assessment costs ₹2,500 in most cities.');
    assert.equal(findPrices('Costs $50 here.')[0].currency, 'USD');
});

test('does not mistake years, ages, percentages or counts for prices', () => {
    assert.deepEqual(amounts('In 2024, about 5% of children aged 3 to 8 had 2 sessions in 30 days.'), []);
    assert.deepEqual(amounts('The RCI registration number has 6 digits and 20 years of data.'), []);
});

test('the same price written twice in different sentences is two claims, the same sentence twice is one', () => {
    assert.equal(findPrices('It costs ₹500. Later: it costs ₹500 again.').length, 2);
    assert.equal(findPrices('It costs ₹500.').length, 1);
});

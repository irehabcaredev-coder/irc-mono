import { test } from 'node:test';
import assert from 'node:assert/strict';
import { identityRemover } from './anonymize';

const asha = identityRemover({ name: 'asha kulkarni', email: 'asha.k@example.com', phone: '+919811122233' });

test('the name goes in any spelling of capitals, whole or in part', () => {
    assert.equal(asha('Asha Kulkarni, first visit'), '[name removed], first visit');
    assert.equal(asha('Mrs. KULKARNI says asha hears less'), 'Mrs. [name removed] says [name removed] hears less');
    assert.equal(asha("Asha's review"), "[name removed]'s review");
});

test('words that only contain the name are left alone', () => {
    assert.equal(asha('Ashaben came with her'), 'Ashaben came with her');
});

test('phone numbers go however they were typed, other numbers stay', () => {
    for (const typed of ['+919811122233', '98111 22233', '+91 98111-22233', '09811122233', '(981) 112-2233']) {
        assert.equal(asha(`Call ${typed} today`), 'Call [phone removed] today');
    }
    assert.equal(asha('40 dB at 4000 Hz, 16 mg, ref 12345678901234'), '40 dB at 4000 Hz, 16 mg, ref 12345678901234');
});

test('the email goes', () => {
    assert.equal(asha('Write to ASHA.K@example.com.'), 'Write to [email removed].');
});

test('a name that is an everyday word does not damage the medical text', () => {
    const may = identityRemover({ name: 'May Thomas', email: null, phone: null });
    assert.equal(may('May Thomas may need a hearing aid. Thomas returns in May.'), '[name removed] may need a hearing aid. [name removed] returns in May.');
});

test('names in other scripts and with accents', () => {
    assert.equal(identityRemover({ name: 'आशा कुलकर्णी' })('आशा को सुनने में तकलीफ'), '[name removed] को सुनने में तकलीफ');
    assert.equal(identityRemover({ name: 'José Ñíguez' })('JOSÉ ÑÍGUEZ, then Ñíguez'), '[name removed], then [name removed]');
});

test('nothing to remove', () => {
    const nobody = identityRemover({ name: null, email: '', phone: '12' });
    assert.equal(nobody('Tinnitus, 12 days'), 'Tinnitus, 12 days');
    assert.equal(nobody(null), null);
});

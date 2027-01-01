import test from 'node:test';
import assert from 'node:assert/strict';
import { presentLead } from './leadPrivacy';

const lead = (share: boolean | null, requestedAt: Date | null = null) => ({
    id: 'l1',
    requestedAt,
    aiScore: 9,
    aiSummary: 'Patient reports Tinnitus in Nagpur',
    aiQualifiedAt: new Date(),
    patient: { id: 'p1', name: 'Asha', phone: '+919800000001', city: 'Nagpur', state: 'Maharashtra', age: 52, gender: 'FEMALE', issues: ['Tinnitus'], shareContactWithDoctors: share },
});

test('nothing about a patient who did not agree to share reaches the specialist', () => {
    for (const share of [false, null]) {
        const sent = presentLead(lead(share));
        assert.equal(sent.patient.contactShared, false);
        assert.doesNotMatch(JSON.stringify(sent), /Asha|\+91|Nagpur|Maharashtra|52|FEMALE|Tinnitus/);
    }
});

test('a patient who agreed, or who asked for an appointment, is shown', () => {
    for (const l of [lead(true), lead(false, new Date())]) {
        const sent = presentLead(l);
        assert.equal(sent.patient.name, 'Asha');
        assert.deepEqual(sent.patient.issues, ['Tinnitus']);
    }
});

test('the old AI notes are never sent, even for a patient who shares', () => {
    const sent = presentLead(lead(true));
    for (const field of ['aiScore', 'aiSummary', 'aiQualifiedAt']) assert.equal(field in sent, false, field);
});

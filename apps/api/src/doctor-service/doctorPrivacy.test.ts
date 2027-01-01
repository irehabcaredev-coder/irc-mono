import test from 'node:test';
import assert from 'node:assert/strict';
import { presentDoctor } from './doctorPrivacy';

const doctor = {
    id: 'd1',
    name: 'Dr Test',
    email: 'doctor@example.com',
    contactNumber: '+911234567890',
    whatsappNumber: '+911234567890',
    password: 'hash',
    contactConsentAt: new Date(),
    privacyConsentAt: new Date(),
    privacyConsentVersion: 'v1',
    certificationNumber: '12345',
    consultationFee: 50000,
    country: 'USA',
};

test('a guest or another clinician never gets phone numbers or the email', () => {
    const out = presentDoctor(doctor);
    for (const f of ['contactNumber', 'whatsappNumber', 'email', 'contactConsentAt', 'privacyConsentAt', 'privacyConsentVersion', 'password', 'certificationNumber']) {
        assert.equal(f in out, false, `${f} must not be sent`);
    }
    assert.equal(out.name, 'Dr Test');
    assert.equal(out.feeCurrency, 'USD');
});

test('a signed-in patient gets the phone numbers but still not the email', () => {
    const out = presentDoctor(doctor, null, { contact: true });
    assert.equal(out.contactNumber, '+911234567890');
    assert.equal(out.whatsappNumber, '+911234567890');
    assert.equal('email' in out, false);
    assert.equal('privacyConsentAt' in out, false);
});

test('the owner sees their own details', () => {
    const out = presentDoctor(doctor, 'd1');
    assert.equal(out.email, 'doctor@example.com');
    assert.equal(out.contactNumber, '+911234567890');
    assert.equal('password' in out, false);
});

test('a different clinician is treated like a guest', () => {
    const out = presentDoctor(doctor, 'someone-else');
    assert.equal('contactNumber' in out, false);
    assert.equal('email' in out, false);
});

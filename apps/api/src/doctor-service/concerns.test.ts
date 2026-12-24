import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CONCERNS, HEARING_CONCERNS, SPEECH_CONCERNS, PATIENT_CONCERN_RULES, concernRuleFor, concernsForSpecialty, normalizeConcerns } from './concerns';

// The 14 concerns patients choose from. The same keys, in the same order, are in apps/web/lib/patientConcerns.test.mjs.
const PATIENT_KEYS = [
    'HEARING_LOSS', 'HEARING_TEST', 'HEARING_AIDS', 'TINNITUS', 'BALANCE', 'LANGUAGE_DELAY', 'SPEECH_CLARITY',
    'STUTTERING', 'VOICE_DIFFICULTIES', 'AUTISM_COMMUNICATION', 'NEURO_COMMUNICATION', 'SWALLOWING_FEEDING',
    'AUDITORY_PROCESSING', 'OTHER_COMMUNICATION',
];

test('each of the 14 patient concerns has a rule, and every expertise it names exists', () => {
    assert.equal(PATIENT_KEYS.length, 14);
    for (const key of PATIENT_KEYS) {
        const rule = concernRuleFor(key);
        assert.ok(rule, key);
        assert.ok(rule!.expertise.length > 0, key);
        for (const e of rule!.expertise) assert.ok(ALL_CONCERNS.includes(e), `${key} -> ${e}`);
    }
});

test('the patient-facing words map to the clinical expertise in the brief', () => {
    assert.deepEqual(concernRuleFor('STUTTERING')!.expertise, ['STAMMERING']); // Fluency Disorders
    assert.deepEqual(concernRuleFor('TINNITUS')!.expertise, ['TINNITUS']); // Tinnitus Assessment and Management
    assert.deepEqual(concernRuleFor('VOICE_DIFFICULTIES')!.expertise, ['VOICE']); // Voice Disorders
    assert.ok(concernRuleFor('SPEECH_CLARITY')!.expertise.includes('ARTICULATION')); // Speech Sound Disorders
    assert.ok(concernRuleFor('LANGUAGE_DELAY')!.expertise.includes('CHILD_SPEECH_DELAY')); // Pediatric Speech and Language Disorders
});

test('swallowing and feeding, balance and cochlear implants are only for qualified clinicians who ticked them', () => {
    for (const key of ['SWALLOWING_FEEDING', 'BALANCE', 'HEARING_AIDS']) assert.equal(concernRuleFor(key)!.strict, true, key);
    assert.deepEqual(concernRuleFor('SWALLOWING_FEEDING')!.specialties, ['SPEECH_THERAPIST', 'BOTH']);
    assert.deepEqual(concernRuleFor('BALANCE')!.specialties, ['AUDIOLOGIST', 'BOTH']);
    assert.ok(concernRuleFor('HEARING_AIDS')!.expertise.includes('COCHLEAR_IMPLANTS'));
    assert.deepEqual(concernRuleFor('HEARING_AIDS')!.specialties, ['AUDIOLOGIST', 'BOTH']);
});

test('hearing concerns go to audiologists and speech concerns to speech-language pathologists', () => {
    for (const k of PATIENT_KEYS) {
        const rule = concernRuleFor(k)!;
        const hearing = rule.expertise.every((e) => (HEARING_CONCERNS as readonly string[]).includes(e));
        const speech = rule.expertise.every((e) => (SPEECH_CONCERNS as readonly string[]).includes(e));
        assert.ok(hearing || speech, `${k} mixes both sides`);
        assert.ok(rule.specialties.includes('BOTH'), k);
        assert.equal(rule.specialties.includes('AUDIOLOGIST'), hearing, k);
        assert.equal(rule.specialties.includes('SPEECH_THERAPIST'), speech, k);
    }
});

test('older links still work, and unknown or empty choices have no rule', () => {
    for (const old of ['AUDIOLOGIST', 'SPEECH_THERAPIST', 'CHILD_SPEECH', 'ADULT_SPEECH']) assert.ok(concernRuleFor(old), old);
    assert.equal(concernRuleFor('speech therapist')!.specialties.includes('SPEECH_THERAPIST'), true);
    assert.equal(concernRuleFor('nonsense'), null);
    assert.equal(concernRuleFor(''), null);
    assert.equal(concernRuleFor(undefined), null);
});

test('a clinician can only tick expertise that fits their specialty', () => {
    assert.ok(concernsForSpecialty('Audiologist').includes('BALANCE'));
    assert.ok(!concernsForSpecialty('Audiologist').includes('SWALLOWING'));
    assert.ok(concernsForSpecialty('Speech Therapist').includes('SWALLOWING'));
    assert.ok(!concernsForSpecialty('Speech Therapist').includes('COCHLEAR_IMPLANTS'));
    assert.equal(concernsForSpecialty('Both').length, ALL_CONCERNS.length);
    assert.deepEqual(normalizeConcerns('Audiologist', ['BALANCE', 'SWALLOWING', 'BALANCE', 'nope']), ['BALANCE']);
});

test('the old combined keys are gone from the list (a migration converts saved ones)', () => {
    assert.ok(!ALL_CONCERNS.includes('TINNITUS_BALANCE'));
    assert.ok(ALL_CONCERNS.includes('TINNITUS') && ALL_CONCERNS.includes('BALANCE') && ALL_CONCERNS.includes('COCHLEAR_IMPLANTS'));
    assert.equal(new Set(ALL_CONCERNS).size, ALL_CONCERNS.length);
});

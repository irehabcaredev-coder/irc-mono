/**
 * Areas of clinical expertise: what a clinician treats, in finer detail than their specialty. Clinicians tick these when
 * they register, and they are shown on the clinician's public profile. They are also the professional side of search: a patient picks a concern in plain
 * words (for example "Stuttering or stammering") and PATIENT_CONCERN_RULES below says which expertise that means (here
 * "Fluency Disorders"), so matching never depends on exact text. The website keeps the same list in
 * apps/web/lib/concerns.js and the patient wording in apps/web/lib/patientConcerns.js: change them together.
 */
export const HEARING_CONCERNS = ['HEARING_TEST', 'ADULT_HEARING_LOSS', 'CHILD_HEARING', 'HEARING_AIDS', 'COCHLEAR_IMPLANTS', 'TINNITUS', 'BALANCE', 'AUDITORY_PROCESSING'] as const;
export const SPEECH_CONCERNS = ['CHILD_SPEECH_DELAY', 'ARTICULATION', 'STAMMERING', 'VOICE', 'NEURO_SPEECH', 'SWALLOWING', 'DEV_COMMUNICATION'] as const;
export const ALL_CONCERNS = [...HEARING_CONCERNS, ...SPEECH_CONCERNS] as [string, ...string[]];

/** Which expertise a clinician of this specialty can tick: audiologists the hearing ones, speech-language pathologists the speech ones, both: all. */
export const concernsForSpecialty = (specialty: string | null | undefined): string[] => {
    const s = (specialty || '').trim().toLowerCase();
    if (s === 'both') return [...ALL_CONCERNS];
    if (s.includes('audio')) return [...HEARING_CONCERNS];
    if (s.includes('speech')) return [...SPEECH_CONCERNS];
    return [];
};

/** Keeps only what is valid for the specialty, without repeats. */
export const normalizeConcerns = (specialty: string | null | undefined, concerns: string[]): string[] => {
    const allowed = new Set(concernsForSpecialty(specialty));
    return [...new Set(concerns)].filter((c) => allowed.has(c));
};

type SpecialtyKey = 'AUDIOLOGIST' | 'SPEECH_THERAPIST' | 'BOTH';

/**
 * What one choice in the patient's concern list means.
 *  expertise   the expertise a clinician must have ticked to match
 *  specialties the kinds of clinician who can offer it (a clinician who is both fits either side)
 *  strict      true for services only appropriately qualified clinicians may be shown for (swallowing and feeding, balance,
 *              cochlear implants): the clinician must have ticked it. Otherwise a clinician who has ticked nothing yet is
 *              still shown when their specialty fits.
 */
export type ConcernRule = { expertise: string[]; specialties: SpecialtyKey[]; strict: boolean };

const AUD: SpecialtyKey[] = ['AUDIOLOGIST', 'BOTH'];
const SLP: SpecialtyKey[] = ['SPEECH_THERAPIST', 'BOTH'];

export const PATIENT_CONCERN_RULES: Record<string, ConcernRule> = {
    // The 14 concerns patients choose from (labels are in apps/web/lib/patientConcerns.js)
    HEARING_LOSS: { expertise: ['ADULT_HEARING_LOSS', 'CHILD_HEARING', 'HEARING_AIDS', 'COCHLEAR_IMPLANTS'], specialties: AUD, strict: false },
    HEARING_TEST: { expertise: ['HEARING_TEST', 'CHILD_HEARING'], specialties: AUD, strict: false },
    HEARING_AIDS: { expertise: ['HEARING_AIDS', 'COCHLEAR_IMPLANTS'], specialties: AUD, strict: true },
    TINNITUS: { expertise: ['TINNITUS'], specialties: AUD, strict: false },
    BALANCE: { expertise: ['BALANCE'], specialties: AUD, strict: true },
    LANGUAGE_DELAY: { expertise: ['CHILD_SPEECH_DELAY', 'DEV_COMMUNICATION'], specialties: SLP, strict: false },
    SPEECH_CLARITY: { expertise: ['ARTICULATION', 'CHILD_SPEECH_DELAY'], specialties: SLP, strict: false },
    STUTTERING: { expertise: ['STAMMERING'], specialties: SLP, strict: false },
    VOICE_DIFFICULTIES: { expertise: ['VOICE'], specialties: SLP, strict: false },
    AUTISM_COMMUNICATION: { expertise: ['DEV_COMMUNICATION'], specialties: SLP, strict: false },
    NEURO_COMMUNICATION: { expertise: ['NEURO_SPEECH'], specialties: SLP, strict: false },
    SWALLOWING_FEEDING: { expertise: ['SWALLOWING'], specialties: SLP, strict: true },
    AUDITORY_PROCESSING: { expertise: ['AUDITORY_PROCESSING'], specialties: AUD, strict: false },
    OTHER_COMMUNICATION: { expertise: [...SPEECH_CONCERNS], specialties: SLP, strict: false },

    // Older choices, kept so a saved link or bookmark still works
    AUDIOLOGIST: { expertise: [...HEARING_CONCERNS], specialties: AUD, strict: false },
    SPEECH_THERAPIST: { expertise: [...SPEECH_CONCERNS], specialties: SLP, strict: false },
    CHILD_SPEECH: { expertise: ['CHILD_SPEECH_DELAY', 'ARTICULATION', 'STAMMERING', 'DEV_COMMUNICATION'], specialties: SLP, strict: false },
    ADULT_SPEECH: { expertise: ['NEURO_SPEECH', 'VOICE', 'SWALLOWING', 'ARTICULATION', 'STAMMERING'], specialties: SLP, strict: false },
};

const keyOf = (raw: string) => raw.trim().toUpperCase().replace(/[\s-]+/g, '_');

/** The rule for a concern choice (or an older one), or null if it is not one we know. */
export const concernRuleFor = (raw: string | undefined | null): ConcernRule | null => (raw ? PATIENT_CONCERN_RULES[keyOf(raw)] ?? null : null);

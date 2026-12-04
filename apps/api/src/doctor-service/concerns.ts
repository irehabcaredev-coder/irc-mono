/**
 * What a doctor treats, in finer detail than their specialty. Doctors tick these when they register; patients never see
 * them. They exist only so that a patient who picks a concern (for example "Child's speech development") is shown the
 * doctors who actually treat it. The website keeps the same list in apps/web/lib/concerns.js: change both together.
 */
export const HEARING_CONCERNS = ['HEARING_TEST', 'ADULT_HEARING_LOSS', 'CHILD_HEARING', 'HEARING_AIDS', 'TINNITUS_BALANCE'] as const;
export const SPEECH_CONCERNS = ['CHILD_SPEECH_DELAY', 'ARTICULATION', 'STAMMERING', 'VOICE', 'NEURO_SPEECH', 'SWALLOWING', 'DEV_COMMUNICATION'] as const;
export const ALL_CONCERNS = [...HEARING_CONCERNS, ...SPEECH_CONCERNS] as [string, ...string[]];

/** Which concerns a doctor of this specialty can tick: audiologists the hearing ones, speech therapists the speech ones, both: all. */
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

/** What each choice in the patient's Concern filter means in terms of what doctors tick. */
export const CONCERNS_FOR_FILTER: Record<string, string[]> = {
    AUDIOLOGIST: [...HEARING_CONCERNS],
    HEARING_TEST: [...HEARING_CONCERNS],
    SPEECH_THERAPIST: [...SPEECH_CONCERNS],
    CHILD_SPEECH: ['CHILD_SPEECH_DELAY', 'ARTICULATION', 'STAMMERING', 'DEV_COMMUNICATION'],
    ADULT_SPEECH: ['NEURO_SPEECH', 'VOICE', 'SWALLOWING', 'ARTICULATION', 'STAMMERING'],
};

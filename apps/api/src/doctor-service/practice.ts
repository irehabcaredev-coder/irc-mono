/**
 * Which ages a clinician sees. Patients filter by these ("Patient age"), and clinicians say them in their profile. The
 * website keeps the same list, with the words patients see, in apps/web/lib/practiceOptions.mjs: change both together.
 */
export const AGE_GROUPS = ['INFANT', 'CHILD', 'ADOLESCENT', 'ADULT', 'OLDER_ADULT'] as const;
export const COUNTRY_CODES = ['IND', 'USA'] as const;

export type AgeGroup = (typeof AGE_GROUPS)[number];

const asKey = (raw: unknown) => (typeof raw === 'string' ? raw.trim().toUpperCase().replace(/[\s-]+/g, '_') : '');

/** The value if it is one of the allowed ones, otherwise undefined (so a bad value in a link is simply ignored) */
export const pickOne = <T extends string>(raw: unknown, allowed: readonly T[]): T | undefined => {
    const key = asKey(raw) as T;
    return allowed.includes(key) ? key : undefined;
};

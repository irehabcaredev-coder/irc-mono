/**
 * Years of experience cannot be more than the years since graduating.
 *
 * The qualification is written by the app as "<specialty> (<graduation year>)", for example "Audiologist (2014)", so the
 * graduation year is only trusted when it is that last bracketed year. Free text that does not end that way is not
 * checked: guessing a year out of it would turn people away because of some other year in the text.
 *
 * The same rule is in apps/web/lib/experience.mjs. Both have tests with the same cases, so change them together.
 */
export const graduationYear = (qualification: string | undefined): number | null => {
    const match = (qualification || '').match(/\(((?:19|20)\d{2})\)\s*$/);
    return match ? Number(match[1]) : null;
};

export const experienceFitsGraduation = (
    years: number | undefined,
    qualification: string | undefined,
    currentYear: number = new Date().getFullYear(),
): boolean => {
    if (years === undefined) return true;
    const graduated = graduationYear(qualification);
    if (graduated === null) return true;
    return years <= Math.max(0, currentYear - graduated);
};

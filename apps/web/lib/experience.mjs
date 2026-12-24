// Years of experience cannot be more than the years since graduating (the server checks the same).
//
// The qualification is written by the site as "<specialty> (<graduation year>)", for example "Audiologist (2014)", so the
// graduation year is only trusted when it is that last bracketed year. Free text that does not end that way is not checked:
// guessing a year out of it would turn people away because of some other year in the text.
// The same rule is in apps/api/src/doctor-service/experience.ts. Both have tests with the same cases, so change them together.

/** `graduated` is a year (number), or a qualification text. Returns the most years allowed, or null when it cannot be told. */
export function maxExperience(graduated, currentYear = new Date().getFullYear()) {
  let year = null
  if (typeof graduated === 'number') year = graduated
  else {
    const match = String(graduated || '').match(/\(((?:19|20)\d{2})\)\s*$/)
    if (match) year = Number(match[1])
  }
  if (!year) return null
  return Math.max(0, currentYear - year)
}

/** The error to show, or null when the experience fits the graduation year */
export function experienceError(years, graduated, currentYear = new Date().getFullYear()) {
  const max = maxExperience(graduated, currentYear)
  if (max === null || years === null || years === undefined || Number.isNaN(years) || years <= max) return null
  const year = currentYear - max
  return `You graduated in ${year}, so you can have at most ${max} ${max === 1 ? 'year' : 'years'} of experience. Please check both.`
}

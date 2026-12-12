// Years of experience cannot be more than the years since graduating (the server checks the same).
// `graduated` is a year, or a qualification text whose last 4-digit year is the graduation year ("BASLP (2014)").
export function maxExperience(graduated) {
  const year = typeof graduated === 'number' ? graduated : Number(String(graduated || '').match(/\b(19|20)\d{2}\b/g)?.pop())
  if (!year) return null
  return Math.max(0, new Date().getFullYear() - year)
}

/** The error to show, or null when the experience fits the graduation year */
export function experienceError(years, graduated) {
  const max = maxExperience(graduated)
  if (max === null || years === null || years === undefined || Number.isNaN(years) || years <= max) return null
  const year = new Date().getFullYear() - max
  return `You graduated in ${year}, so you can have at most ${max} ${max === 1 ? 'year' : 'years'} of experience. Please check both.`
}

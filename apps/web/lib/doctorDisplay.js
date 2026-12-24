// How a doctor is written on a card or profile. Everything here uses only what the doctor entered, and never
// invents or fills in missing information.

const SPECIALTY_LABELS = {
  both: 'Audiologist and Speech-Language Pathologist',
  audiologist: 'Audiologist',
  'speech therapist': 'Speech-Language Pathologist',
  speech_therapist: 'Speech-Language Pathologist',
}

/**
 * Names and places as people typed them can be all small ("meera nair") or all capitals ("VADODARA"). Words like that
 * get a capital first letter. Mixed-case words ("McKenzie", "iRehabCare") and short capitals ("IB", "ENT") are kept.
 */
export const tidyCase = (text = '') =>
  String(text || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^\s-]+/g, (word) => {
      const letters = word.replace(/[^A-Za-z]/g, '')
      if (!letters) return word
      const allLower = letters === letters.toLowerCase()
      const allUpper = letters === letters.toUpperCase() && letters.length > 3
      if (!allLower && !allUpper) return word
      const lower = word.toLowerCase()
      const at = lower.search(/[a-z]/)
      return lower.slice(0, at) + lower[at].toUpperCase() + lower.slice(at + 1)
    })

/** "meera nair" -> "Dr. Meera Nair". A name that already starts with Dr. or Prof. keeps it. */
export const withTitle = (name = '') => {
  const tidy = tidyCase(name)
  return /^(dr|prof)\.?\s/i.test(tidy) ? tidy : `Dr. ${tidy}`
}

export const specialtyLabel = (specialty = '') => SPECIALTY_LABELS[String(specialty).trim().toLowerCase()] || specialty

// "Dr. Meera Nair" -> "MN". Titles are skipped so an avatar is always made of the person's own initials.
export const initials = (name = '') =>
  name
    .replace(/^(dr|prof)\.?\s+/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')

export const experienceText = (years) => (years ? `${years === 1 ? '1 year’s' : `${years} years’`} experience` : '')

/**
 * The qualification box is free text, and the sign-up form fills it as "Audiologist (2017)": the specialty and the
 * graduation year. Show the year as what it is. Anything else the doctor typed is shown as written.
 */
export const qualificationText = (qualification = '') => {
  const text = String(qualification).trim()
  if (!text) return ''
  const year = text.match(/\((\d{4})\)\s*$/)
  const rest = text
    .replace(/\(\d{4}\)\s*$/, '')
    .replace(/\b(both|audiologist|speech therapist)\b/gi, '')
    .replace(/[,&/]+/g, ' ')
    .trim()
  if (rest) return year ? `${rest} (${year[1]})` : rest
  return year ? `Graduated ${year[1]}` : ''
}

/** "Plot no. 101", "Hyderabad" -> "Plot no. 101, Hyderabad". Empty parts and repeats are left out. */
export const locationLine = (doctor) => {
  const firstLine = String(doctor.address || '').split(',')[0].trim()
  const parts = [firstLine, doctor.locality, doctor.city].map((p) => tidyCase(p)).filter(Boolean)
  const unique = parts.filter((p, i) => parts.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i)
  return unique.join(', ')
}

/** ["English","Hindi","Telugu","Tamil"] -> { shown: ["English","Hindi","Telugu"], extra: 1 } */
export const languagesPreview = (languages = [], max = 3) => ({
  shown: languages.slice(0, max),
  extra: Math.max(0, languages.length - max),
})

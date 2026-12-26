// Turns the days and hours a doctor entered into plain text, and says whether they work today.
// Only what doctors already provide is used: available days ("MONDAY"...), hours ("09:00-17:00") and the time zone those hours are on.

import { convertAvailability, isValidZone, weekdayIn, zoneShortName } from './timeConvert.mjs'

const ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']
const SHORT = { MONDAY: 'Mon', TUESDAY: 'Tue', WEDNESDAY: 'Wed', THURSDAY: 'Thu', FRIDAY: 'Fri', SATURDAY: 'Sat', SUNDAY: 'Sun' }

// Older records without a time zone: only India has one clock, so only India can be assumed. Every other clinic
// without a zone shows its days and hours as written and never claims "today" or a converted time.
const TIME_ZONES = { IND: 'Asia/Kolkata' }

/** ["MONDAY","TUESDAY","WEDNESDAY","SATURDAY"] -> "Mon–Wed, Sat" */
export function formatDays(days = []) {
  const indexes = [...new Set(days.map((d) => ORDER.indexOf(d)).filter((i) => i >= 0))].sort((a, b) => a - b)
  if (indexes.length === 0) return ''
  if (indexes.length === 7) return 'Every day'

  const runs = []
  let start = indexes[0]
  let prev = indexes[0]
  for (const i of indexes.slice(1)) {
    if (i === prev + 1) {
      prev = i
    } else {
      runs.push([start, prev])
      start = prev = i
    }
  }
  runs.push([start, prev])

  return runs
    .map(([a, b]) => (a === b ? SHORT[ORDER[a]] : b === a + 1 ? `${SHORT[ORDER[a]]}, ${SHORT[ORDER[b]]}` : `${SHORT[ORDER[a]]}–${SHORT[ORDER[b]]}`))
    .join(', ')
}

const formatClock = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return ''
  const suffix = h >= 12 ? 'pm' : 'am'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`
}

/** "09:00-17:00" -> "9:00 am – 5:00 pm" */
export function formatHours(timing = '') {
  const [from, to] = String(timing).split('-')
  if (!from || !to) return ''
  const a = formatClock(from)
  const b = formatClock(to)
  return a && b ? `${a} – ${b}` : ''
}

/**
 * What to print for a clinic's availability, on the reader's own clock.
 *   { today, days, hours, zone, clinic, converted }
 * `days`, `hours`, `zone` are what to show first: the reader's clock when it differs from the clinic's, else the clinic's.
 * `clinic` is always the clinic's own days, hours and zone; `converted` says whether the first line was moved to the reader's clock.
 * `endNote` is "next day" / "previous day" when the closing time falls on another day on the reader's clock.
 * `today` is whether the clinic is open on the reader's today (null when the clinic's zone is unknown).
 * Returns null when the clinic gave no days.
 */
export function describeAvailability({ days, timing, country, timeZone, viewerZone, now = new Date() } = {}) {
  if (!Array.isArray(days) || days.length === 0) return null

  const zone = isValidZone(timeZone) ? timeZone : TIME_ZONES[country] || null
  const clinicHours = formatHours(timing)
  const clinic = { days: formatDays(days), hours: clinicHours, zone: zone ? zoneShortName(zone, now) : '' }
  const same = { today: null, days: clinic.days, hours: clinic.hours, zone: clinic.zone, clinic, converted: false, endNote: '' }
  if (!zone) return same

  const mine = isValidZone(viewerZone) ? convertAvailability({ days, timing, zone, viewerZone, now }) : null
  if (!mine || mine.same) {
    const weekday = weekdayIn(isValidZone(viewerZone) ? viewerZone : zone, now)
    return { ...same, today: days.includes(weekday) }
  }
  return {
    today: mine.todayHere,
    days: formatDays(mine.days),
    hours: `${mine.from} – ${mine.to}`,
    zone: zoneShortName(viewerZone, now),
    clinic,
    converted: true,
    endNote: mine.endNextDay ? 'next day' : mine.endPrevDay ? 'previous day' : '',
  }
}

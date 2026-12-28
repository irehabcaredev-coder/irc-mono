// Moving a clinic's weekly hours from the clinic's clock to the reader's clock. Pure functions (no React, no browser state),
// so the edge cases (different day, half-hour zones, daylight saving) can be tested. Every function takes `now` for the same reason.

const ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']

/** True for a real time-zone name the browser knows. */
export function isValidZone(zone) {
  if (typeof zone !== 'string' || zone.length < 3 || zone.length > 60) return false
  // Real names have a region and a city ("Asia/Kolkata"); the browser also accepts old abbreviations like "IST", which are ambiguous
  if (zone !== 'UTC' && !zone.includes('/')) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

const parts = (zone, at) => {
  const o = {}
  new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    .formatToParts(at)
    .forEach((p) => (o[p.type] = p.value))
  return o
}

/** How far the zone's clock is ahead of UTC at that moment, in milliseconds (India: +5.5 hours). */
export function offsetMs(zone, at) {
  const o = parts(zone, at)
  return Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute, +o.second) - Math.floor(at.getTime() / 1000) * 1000
}

/** The real moment a wall-clock time ("09:00") happens in a zone on a calendar day (month 0-11). */
export function instantAt(zone, y, m, d, hhmm) {
  const [h, min] = hhmm.split(':').map(Number)
  const guess = Date.UTC(y, m, d, h, min)
  let t = guess - offsetMs(zone, new Date(guess))
  // Around a clock change the first guess can be an hour off; one more pass settles it
  t = guess - offsetMs(zone, new Date(t))
  return new Date(t)
}

/** The calendar day in a zone as a whole number of days since 1970 (so two days can be subtracted). */
export function dayNumber(zone, at) {
  const o = parts(zone, at)
  return Math.round(Date.UTC(+o.year, +o.month - 1, +o.day) / 86400000)
}

export const weekdayIn = (zone, at) => new Date(at).toLocaleDateString('en-US', { weekday: 'long', timeZone: zone }).toUpperCase()

/** "9:30 pm" in the zone. Plain spaces, lower case, so it reads like the clinic's own hours. */
export function clockIn(zone, at) {
  return at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone, hourCycle: 'h12' }).replace(/\s/g, ' ').toLowerCase()
}

/** A short name for the zone: IST for India (the browser would say GMT+5:30), otherwise what the browser calls it (CST, GMT+1). */
export function zoneShortName(zone, at = new Date()) {
  if (!zone || !isValidZone(zone)) return ''
  if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return 'IST'
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value || ''
  } catch {
    return ''
  }
}

const validTiming = (timing) => /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(String(timing || ''))

/**
 * The clinic's days and hours as they fall on the reader's clock.
 *   days:     ["MONDAY",...] in the clinic's zone       timing: "09:00-17:00" in the clinic's zone
 * Returns null when it cannot be worked out (bad zone or hours). Otherwise:
 *   same      true when both clocks show the same time right now (nothing to convert)
 *   days      the days on the reader's clock (a clinic day can land on the day before or after)
 *   from, to  "9:30 pm", "5:30 am"
 *   endNextDay / endPrevDay   the closing time is on the day after / before the opening time, on the reader's clock
 *   todayHere the reader's today is one of the days
 */
export function convertAvailability({ days, timing, zone, viewerZone, now = new Date() }) {
  if (!Array.isArray(days) || days.length === 0 || !validTiming(timing) || !isValidZone(zone) || !isValidZone(viewerZone)) return null
  const [from, to] = timing.split('-')
  // Work on the clinic's "today": its calendar date in its own zone
  const o = parts(zone, now)
  const start = instantAt(zone, +o.year, +o.month - 1, +o.day, from)
  const end = instantAt(zone, +o.year, +o.month - 1, +o.day, to)

  const same = offsetMs(viewerZone, start) === offsetMs(zone, start) && offsetMs(viewerZone, end) === offsetMs(zone, end)
  const dayShift = dayNumber(viewerZone, start) - dayNumber(zone, start)
  const endShift = dayNumber(viewerZone, end) - dayNumber(viewerZone, start)

  const shifted = days
    .map((d) => ORDER.indexOf(d))
    .filter((i) => i >= 0)
    .map((i) => ORDER[(((i + dayShift) % 7) + 7) % 7])
  const shiftedDays = same ? days.filter((d) => ORDER.includes(d)) : [...new Set(shifted)]

  return {
    same,
    days: shiftedDays,
    from: clockIn(viewerZone, start),
    to: clockIn(viewerZone, end),
    endNextDay: endShift > 0,
    endPrevDay: endShift < 0,
    dayShift,
    todayHere: shiftedDays.includes(weekdayIn(viewerZone, now)),
  }
}

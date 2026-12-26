// Turns the days and hours a doctor entered into plain text, and says whether they work today.
// Only what doctors already provide is used: available days ("MONDAY"...), and hours ("09:00-17:00").

const ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']
const SHORT = { MONDAY: 'Mon', TUESDAY: 'Tue', WEDNESDAY: 'Wed', THURSDAY: 'Thu', FRIDAY: 'Fri', SATURDAY: 'Sat', SUNDAY: 'Sun' }

// "Today" depends on where the doctor is, not where the visitor is. We only know the time zone for India;
// for any other country we show the days and hours but do not claim "today".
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

// The moment a wall-clock time ("09:00") happens in a given time zone on a given calendar day, as a real instant.
function offsetMs(zone, at) {
  const o = {}
  new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    .formatToParts(at)
    .forEach((p) => (o[p.type] = p.value))
  return Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute, +o.second) - at.getTime()
}

function instantAt(zone, y, m, d, hhmm) {
  const [h, min] = hhmm.split(':').map(Number)
  const guess = Date.UTC(y, m, d, h, min)
  return new Date(guess - offsetMs(zone, new Date(guess)))
}

const zoneName = (zone, at = new Date()) => {
  if (zone === 'Asia/Kolkata') return 'IST' // the browser would say "GMT+5:30"
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value || ''
  } catch {
    return ''
  }
}

/** The hours as the viewer's own clock shows them, or '' when the viewer is in the same zone. */
function hoursInViewerZone(timing, zone) {
  const [from, to] = String(timing).split('-')
  if (!from || !to || !zone) return ''
  const viewer = Intl.DateTimeFormat().resolvedOptions().timeZone
  if (!viewer || viewer === zone) return ''
  const now = new Date()
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now).map((p) => [p.type, p.value]))
  const start = instantAt(zone, +parts.year, +parts.month - 1, +parts.day, from)
  const end = instantAt(zone, +parts.year, +parts.month - 1, +parts.day, to)
  // The same offset means the same clock: nothing to add
  if (offsetMs(viewer, start) === offsetMs(zone, start)) return ''
  const fmt = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: viewer }).toLowerCase()
  return `${fmt(start)} – ${fmt(end)}`
}

/**
 * { today, days: "Mon–Sat", hours: "9:00 am – 5:00 pm", zone: "CT", local: "10:00 am – 6:00 pm" }, or null when the doctor gave no days.
 *  - zone is the short name of the doctor's time zone, shown next to the hours.
 *  - local is the same hours on the viewer's clock, only when it differs from the doctor's.
 *  - today is null when we do not know the doctor's time zone.
 * `timeZone` is the doctor's own zone (chosen at registration); older records fall back to India's.
 */
export function describeAvailability({ days, timing, country, timeZone } = {}) {
  if (!Array.isArray(days) || days.length === 0) return null

  const zone = timeZone || TIME_ZONES[country] || null
  let today = null
  if (zone) {
    const weekday = new Date().toLocaleDateString('en-US', { weekday: 'long', timeZone: zone }).toUpperCase()
    today = days.includes(weekday)
  }

  return { today, days: formatDays(days), hours: formatHours(timing), zone: zone ? zoneName(zone) : '', local: zone ? hoursInViewerZone(timing, zone) : '' }
}

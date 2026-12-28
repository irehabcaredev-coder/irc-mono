// The list of time zones a person can pick from, how each is written, and how a typed search finds them.
// Pure (no React), tested in timezones.test.mjs.
import { isValidZone, zoneShortName } from './timeConvert.mjs'

// The browser lists the old spelling for a few cities; people look for the current one
const RENAMED = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Rangoon': 'Asia/Yangon', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'Europe/Kiev': 'Europe/Kyiv' }

// Used when the browser cannot list zones: the zones of the two countries we serve plus the busiest others
const FALLBACK = [
  'Asia/Kolkata', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Dhaka', 'Asia/Kathmandu', 'Asia/Colombo', 'Asia/Karachi', 'Australia/Sydney', 'Pacific/Auckland', 'Africa/Johannesburg', 'America/Toronto',
]

/** The current name of a zone the browser may spell the old way ("Asia/Calcutta" -> "Asia/Kolkata"). */
export const canonicalZone = (zone) => RENAMED[zone] || zone

export function allZones() {
  let list = []
  try {
    list = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
  } catch {}
  if (list.length === 0) list = FALLBACK
  const set = new Set(list.map((z) => RENAMED[z] || z))
  for (const z of FALLBACK) set.add(z)
  // Only named zones ("Region/City"): "UTC" and old abbreviations are not accepted by the server
  return [...set].filter((z) => z.includes('/') && isValidZone(z)).sort()
}

const titleCity = (zone) => (RENAMED[zone] || zone).split('/').slice(1).join(' / ').replace(/_/g, ' ') || zone

/** "+5:30" / "-6:00" for the zone right now. */
export function offsetText(zone, at = new Date()) {
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value || ''
    const m = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/)
    if (!m) return name === 'GMT' ? '+0:00' : ''
    return `${m[1]}${Number(m[2])}:${m[3] || '00'}`
  } catch {
    return ''
  }
}

const longName = (zone, at) => {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'long' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value || ''
  } catch {
    return ''
  }
}

/** { value, label, hint, search } for the picker. label: "Kolkata (GMT+5:30)", hint: "India Standard Time · Asia". */
export function zoneOption(zone, at = new Date()) {
  const off = offsetText(zone, at)
  const name = longName(zone, at)
  const region = zone.split('/')[0]
  return {
    value: zone,
    label: `${titleCity(zone)} (GMT${off})`,
    hint: [name, region].filter(Boolean).join(' · '),
    search: `${zone} ${titleCity(zone)} ${name} ${zoneShortName(zone, at)} gmt${off} utc${off}`.toLowerCase().replace(/_/g, ' '),
  }
}

/** The options that match what was typed (every typed word must appear), best matches first. An empty search gives all of them. */
export function filterZones(options, query) {
  const words = String(query || '').toLowerCase().replace(/_/g, ' ').split(/\s+/).filter(Boolean)
  if (words.length === 0) return options
  const hits = options.filter((o) => words.every((w) => o.search.includes(w)))
  const first = words[0]
  const rank = (o) => (o.label.toLowerCase().startsWith(first) ? 0 : o.search.split(' ').some((t) => t.startsWith(first)) ? 1 : 2)
  return hits.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label))
}

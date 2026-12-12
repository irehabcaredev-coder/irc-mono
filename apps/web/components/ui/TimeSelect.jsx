/**
 * Opening and closing times as a plain list ("9:00 am", "9:30 am" ...) instead of the phone's clock, where it was easy
 * to pick 12:00 AM by mistake and publish "midnight to noon". Times run every half hour from 5:00 am to 11:30 pm.
 * The value stays "HH:MM" (24-hour), as the server stores it. A saved time outside the list is still shown.
 */
const SLOTS = []
for (let minutes = 5 * 60; minutes <= 23 * 60 + 30; minutes += 30) {
  SLOTS.push(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`)
}

/** "09:30" -> "9:30 am", "13:00" -> "1:00 pm", "00:00" -> "12:00 am (midnight)" */
export function timeLabel(value) {
  const [h, m] = (value || '').split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return value || ''
  const suffix = h < 12 ? 'am' : 'pm'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  const label = `${hour12}:${String(m).padStart(2, '0')} ${suffix}`
  if (h === 0 && m === 0) return `${label} (midnight)`
  if (h === 12 && m === 0) return `${label} (noon)`
  return label
}

/** "You see patients from 9:00 am to 6:00 pm (9 hours)." or null when either time is missing */
export function hoursSummary(from, to) {
  if (!from || !to) return null
  const toMinutes = (v) => v.split(':').map(Number).reduce((h, m) => h * 60 + m)
  const span = toMinutes(to) - toMinutes(from)
  if (span <= 0) return null
  const hours = span / 60
  const length = Number.isInteger(hours) ? `${hours} hour${hours === 1 ? '' : 's'}` : `${hours.toFixed(1)} hours`
  return `You see patients from ${timeLabel(from)} to ${timeLabel(to)} (${length}).`
}

export default function TimeSelect({ id, value, onChange, className = '', placeholder = 'Choose a time', ...props }) {
  const options = value && !SLOTS.includes(value) ? [value, ...SLOTS] : SLOTS
  return (
    <select id={id} value={value || ''} onChange={(e) => onChange(e.target.value)} className={className} {...props}>
      <option value="" disabled>
        {placeholder}
      </option>
      {options.map((slot) => (
        <option key={slot} value={slot}>
          {timeLabel(slot)}
        </option>
      ))}
    </select>
  )
}

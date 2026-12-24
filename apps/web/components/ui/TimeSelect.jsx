import SelectMenu from '@/components/ui/SelectMenu'
import { SLOTS, timeLabel, hoursSummary } from '@/lib/times.mjs'

export { timeLabel, hoursSummary }

/**
 * Opening and closing times as a list of half-hour times, in the site's own dropdown (the same one used everywhere else).
 * A time always stays on one line, so opening and closing sit level on a phone. A saved time outside the list is still shown. The value stays "HH:MM" (24-hour), as the server stores it.
 */
export default function TimeSelect({ id, value, onChange, className = '', placeholder = 'Select' }) {
  const slots = value && !SLOTS.includes(value) ? [value, ...SLOTS] : SLOTS
  const options = slots.map((slot) => ({ value: slot, label: timeLabel(slot) }))
  return <SelectMenu id={id} value={value || ''} onChange={onChange} options={options} className={`whitespace-nowrap ${className}`} placeholder={placeholder} />
}

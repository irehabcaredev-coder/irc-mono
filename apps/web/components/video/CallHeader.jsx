'use client'

import BrandWordmark from '@/components/BrandWordmark'
import { Wifi, WifiOff } from 'lucide-react'

const pad = (n) => String(n).padStart(2, '0')
const elapsedText = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

const QUALITY = {
  good: { text: 'Good connection', cls: 'text-white/80', icon: Wifi },
  weak: { text: 'Weak connection', cls: 'text-warning', icon: Wifi },
  reconnecting: { text: 'Reconnecting...', cls: 'text-warning', icon: WifiOff },
  connecting: { text: 'Connecting...', cls: 'text-white/60', icon: WifiOff },
}

/**
 * The bar across the top of a call: who it is with, how long it has been going, when the appointment is due to end,
 * and how the connection is. The call is never cut off at the end time; it only warns.
 */
export default function CallHeader({ title, live, startedAt, now, scheduledEnd, quality }) {
  const q = QUALITY[quality] || QUALITY.connecting
  const Icon = q.icon
  const endMs = scheduledEnd ? new Date(scheduledEnd).getTime() : null
  const minutesLeft = endMs ? Math.ceil((endMs - now) / 60000) : null
  const endClock = endMs ? new Date(endMs).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : null

  const timing =
    minutesLeft === null
      ? null
      : minutesLeft <= 0
        ? { text: 'Past the scheduled end', warn: true }
        : minutesLeft <= 5
          ? { text: `${minutesLeft} min left`, warn: true }
          : { text: `Ends ${endClock}`, warn: false }

  return (
    <header className="flex min-h-[56px] items-center justify-between gap-3 bg-ink px-4 text-white sm:px-6">
      <div className="flex min-w-0 items-center gap-4">
        <span className="hidden shrink-0 rounded-control bg-white px-2 py-1 sm:block">
          <BrandWordmark size="sm" variant="dark" />
        </span>
        <h1 className="truncate text-[15px] font-semibold sm:text-[17px]">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-3 text-[13px] sm:gap-5 sm:text-[14px]">
        <span className="flex items-center gap-2 tabular" aria-label="Time in the call">
          <span className={`h-2.5 w-2.5 rounded-full ${live ? 'bg-success' : 'bg-warning'}`} aria-hidden="true" />
          {startedAt ? elapsedText(now - startedAt) : '00:00'}
        </span>
        {timing && <span className={`hidden tabular sm:block ${timing.warn ? 'font-semibold text-warning' : 'text-white/70'}`}>{timing.text}</span>}
        <span className="hidden h-6 w-px bg-white/20 sm:block" aria-hidden="true" />
        <span className={`flex items-center gap-1.5 ${q.cls}`} role="status">
          <Icon className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{q.text}</span>
        </span>
      </div>
    </header>
  )
}

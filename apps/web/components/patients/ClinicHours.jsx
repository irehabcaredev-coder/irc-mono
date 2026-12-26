'use client'

import { useState } from 'react'
import { describeAvailability } from '@/lib/availability.mjs'
import { useViewerZone } from '@/lib/viewerPrefs'
import { zoneOption } from '@/lib/timezones.mjs'
import TimezonePicker from '@/components/ui/TimezonePicker'

/**
 * A clinic's days and hours on the reader's own clock, with the clinic's own time underneath when they differ.
 * The reader's clock is their browser's by default; "Change" lets them pick any other (it is remembered, and applies
 * to every clinic they look at). `children` is not used; the caller wraps this in its own row.
 */
export default function ClinicHours({ doctor, compact = false }) {
  const [viewerZone, setViewerZone, chosen] = useViewerZone()
  const [picking, setPicking] = useState(false)
  const a = describeAvailability({ days: doctor.availableDays, timing: doctor.availableTiming, country: doctor.country, timeZone: doctor.timezone, viewerZone })
  if (!a) return null

  return (
    <span>
      {a.today === true && <span className="font-semibold text-success-text">Available today · </span>}
      {a.days}
      {a.hours && (
        <span className="tabular">
          , {a.hours}
          {a.zone ? ` ${a.zone}` : ''}
          {a.endNote ? ` (ends ${a.endNote})` : ''}
        </span>
      )}
      {a.converted && a.clinic.hours && (
        <span className="block text-muted tabular">
          Clinic time: {a.clinic.days}, {a.clinic.hours} {a.clinic.zone}
        </span>
      )}
      {a.converted && (
        <span className="block text-[13px] text-muted">
          {chosen ? 'Shown in ' : 'Shown in your time, '}
          {viewerZone ? zoneOption(viewerZone).label : ''}.{' '}
          <button type="button" onClick={() => setPicking((v) => !v)} aria-expanded={picking} className="font-semibold text-primary underline-offset-2 hover:underline">
            {picking ? 'Close' : 'Change time zone'}
          </button>
        </span>
      )}
      {!a.converted && viewerZone && !compact && (
        <span className="block text-[13px] text-muted">
          <button type="button" onClick={() => setPicking((v) => !v)} aria-expanded={picking} className="font-semibold text-primary underline-offset-2 hover:underline">
            {picking ? 'Close' : 'See in another time zone'}
          </button>
        </span>
      )}
      {picking && (
        <span className="mt-2 block max-w-sm">
          {chosen && (
            <button type="button" onClick={() => { setViewerZone(null); setPicking(false) }} className="mb-1 block text-[13px] font-semibold text-primary underline-offset-2 hover:underline">
              Use my device’s time zone
            </button>
          )}
          <TimezonePicker
            autoOpen
            value={viewerZone || ''}
            suggested={viewerZone ? [viewerZone] : []}
            onChange={(z) => {
              setViewerZone(z)
              setPicking(false)
            }}
          />
        </span>
      )}
    </span>
  )
}

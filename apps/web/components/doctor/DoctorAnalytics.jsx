'use client'

import { useState } from 'react'
import { useDoctorDashboard } from '@/hooks/useDoctorDashboard'
import ProgressPanel from '@/components/doctor/ProgressPanel'
import { timeAgo } from '@/components/doctor/AttentionList'

const card = 'rounded-card border border-line bg-surface p-4 sm:p-5'

/** The past in numbers: progress for a period, consultations week by week, and who looked at the profile. */
export default function DoctorAnalytics() {
  const [range, setRange] = useState('month')
  const { dash, dashLoading } = useDoctorDashboard(range)
  const weekly = dash?.weekly || []
  const max = Math.max(1, ...weekly.map((w) => w.consultations))

  return (
    <div className="mx-auto max-w-[920px] px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
      <h1 className="text-[28px] font-bold leading-[1.2] text-ink sm:text-[32px]">Analytics</h1>
      <p className="mt-1 text-[15px] text-body">How your practice on iRehabCare is going.</p>

      <div className="mt-6 space-y-6">
        <ProgressPanel range={range} onRangeChange={setRange} dash={dash} loading={dashLoading} titleId="analytics-progress" heading="Progress" />

        <section aria-labelledby="weekly-title" className={card}>
          <h2 id="weekly-title" className="text-[18px] font-semibold text-ink">
            Consultations by week
          </h2>
          <p className="mt-1 text-[13px] text-muted">The last 8 weeks, weeks start on Monday.</p>
          {weekly.length === 0 ? (
            <div className="mt-4 h-40 animate-pulse rounded-control bg-subtle" aria-busy="true" aria-label="Loading" />
          ) : (
            <ol className="mt-4 space-y-2">
              {weekly.map((w) => (
                <li key={w.weekStart} className="flex items-center gap-3 text-[14px]">
                  <span className="w-20 shrink-0 text-muted tabular">{new Date(w.weekStart).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                  <span className="h-6 flex-1 rounded-sm bg-subtle" aria-hidden="true">
                    <span className="block h-full rounded-sm bg-primary" style={{ width: `${(w.consultations / max) * 100}%`, minWidth: w.consultations ? 6 : 0 }} />
                  </span>
                  <span className="w-24 shrink-0 text-right text-ink tabular">
                    <span className="font-semibold">{w.consultations}</span>
                    <span className="text-muted"> · {w.patients} {w.patients === 1 ? 'patient' : 'patients'}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="views-an-title" className={card}>
          <h2 id="views-an-title" className="text-[18px] font-semibold text-ink">
            Who looked at your profile
          </h2>
          <p className="mt-1 text-[14px] text-body tabular">
            <span className="font-semibold text-ink">{dash?.views.last7Days ?? '–'}</span> {dash?.views.last7Days === 1 ? 'patient' : 'patients'} in the last 7 days
          </p>
          {dash?.views.recent.length > 0 && (
            <ul className="mt-2 divide-y divide-line">
              {dash.views.recent.map((v, i) => (
                <li key={i} className="flex items-center justify-between gap-2 py-2 text-[14px]">
                  <span className="text-ink">{v.patientName || 'A patient'}</span>
                  <span className="text-muted tabular">{timeAgo(v.viewedAt)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[13px] leading-[1.5] text-muted">A name shows only if the patient chose to share it.</p>
        </section>
      </div>
    </div>
  )
}

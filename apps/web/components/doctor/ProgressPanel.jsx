'use client'

export const RANGES = [
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'quarter', label: 'Last 3 months' },
  { id: 'all', label: 'All time' },
]

/** The period switch and the progress tiles. Used on the desktop dashboard and on the analytics screen. */
export default function ProgressPanel({ range, onRangeChange, dash, loading, titleId = 'progress-title', heading = 'Your progress' }) {
  const p = dash?.progress
  const tile = (label, value, hint) => (
    <div className="rounded-control bg-subtle p-3">
      <p className="text-[24px] font-bold leading-[1.1] text-ink tabular">{loading && !dash ? '–' : value}</p>
      <p className="mt-1 text-[13px] font-semibold text-ink">{label}</p>
      <p className="text-[13px] leading-[1.4] text-muted">{hint}</p>
    </div>
  )

  return (
    <section aria-labelledby={titleId} className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="text-[18px] font-semibold text-ink">
          {heading}
        </h2>
        <div role="group" aria-label="Period" className="flex flex-wrap rounded-control border border-line-strong p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onRangeChange(r.id)}
              aria-pressed={range === r.id}
              className={`min-h-[36px] rounded-[6px] px-3 text-[13px] font-semibold ${range === r.id ? 'bg-primary text-white' : 'text-body hover:bg-subtle'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tile('Consultations', p?.consultations, 'Calls held')}
        {tile('Patients seen', p?.patientsSeen, 'Different people')}
        {tile('New patients', p?.newPatients, 'First visit in this period')}
        {tile('Requests', p?.requests, 'Asked you for an appointment')}
        {tile('Profile views', p?.profileViews, 'Patients who looked')}
      </div>
      <p className="mt-3 text-[13px] leading-[1.5] text-muted">A consultation counts once its time has passed and it was not cancelled.</p>
    </section>
  )
}

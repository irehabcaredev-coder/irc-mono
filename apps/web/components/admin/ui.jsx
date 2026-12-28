import { STATUS } from '@/lib/blogStatus.mjs'

export const card = 'rounded-card border border-line bg-surface p-5 shadow-elev-1'
export const input = 'min-h-[44px] w-full rounded-control border border-line-input bg-surface px-3 text-[15px] text-ink placeholder:text-muted'
export const label = 'mb-1.5 block text-[14px] font-semibold text-ink'
export const hint = 'mt-1 text-[13px] text-muted'
export const primaryBtn = 'inline-flex min-h-[44px] items-center justify-center rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text'
export const secondaryBtn = 'inline-flex min-h-[44px] items-center justify-center rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:text-disabled-text'

const TONES = {
  neutral: 'bg-subtle text-body border-line',
  warning: 'bg-warning-light text-warning-text border-warning/30',
  info: 'bg-primary-light text-primary border-primary/30',
  success: 'bg-success-light text-success-text border-success/30',
}

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, tone: 'neutral' }
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${TONES[s.tone]}`}>{s.label}</span>
}

export function PageShell({ title, subtitle, actions, children }) {
  return (
    <main className="min-h-screen bg-page">
      <div className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 lg:py-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-[26px] font-bold leading-[1.25] text-ink sm:text-[30px]">{title}</h1>
            {subtitle && <p className="mt-1 max-w-[62ch] text-[15px] text-body">{subtitle}</p>}
          </div>
          {actions}
        </div>
        {children}
      </div>
    </main>
  )
}

export const formatDate = (value) => (value ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')

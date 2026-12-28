'use client'

import { currencyOfDoctor, describeFee } from '@/lib/money.mjs'
import { useCurrencyPreference, useUsdInr } from '@/lib/viewerPrefs'

const OPTIONS = [
  { value: 'INR', label: '₹ INR' },
  { value: 'USD', label: '$ USD' },
]

/**
 * The consultation fee, in the doctor's own currency or converted to rupees or dollars (the reader's choice, remembered
 * for every doctor they look at). A converted price says "≈" and always keeps the doctor's real price next to it.
 * Shows nothing when the doctor has no fee. The switch only appears when an exchange rate is available.
 */
export default function FeeLine({ doctor }) {
  const [preference, setPreference] = useCurrencyPreference()
  const rate = useUsdInr()
  const currency = currencyOfDoctor(doctor)
  const fee = describeFee({ consultationFee: doctor.consultationFee, currency, preference, usdInr: rate?.rate })
  if (!fee) return null
  const shownCurrency = fee.currency

  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>
        <span className="font-semibold text-ink tabular">{fee.text}</span> <span className="text-muted">per consultation</span>
        {fee.approx && <span className="block text-[13px] text-muted">Specialist charges {fee.original}</span>}
      </span>
      {fee.canConvert && (
        <span role="group" aria-label="Show fee in" className="inline-flex overflow-hidden rounded-control border border-line-strong text-[12px] font-semibold">
          {OPTIONS.map((o) => {
            const on = shownCurrency === o.value
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={on}
                onClick={(e) => {
                  e.stopPropagation()
                  // Choosing the doctor's own currency again goes back to "as the doctor charges"
                  setPreference(o.value === currency ? 'NATIVE' : o.value)
                }}
                className={`min-h-[32px] px-2.5 transition-colors ${on ? 'bg-primary-light text-primary' : 'bg-surface text-body hover:bg-subtle'}`}
              >
                {o.label}
              </button>
            )
          })}
        </span>
      )}
      {fee.approx && rate && (
        <span className="basis-full text-[12px] text-muted">
          Rate 1 USD = ₹{rate.rate.toFixed(2)}{rate.stale ? ' (may be out of date)' : ''}. Approximate; you pay the specialist's own price.
        </span>
      )}
    </span>
  )
}

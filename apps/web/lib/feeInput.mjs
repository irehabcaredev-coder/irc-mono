// Checking the consultation fee a clinician types, before it is sent. The server checks the same limits again
// (apps/api/src/doctor-service/fees.ts); keep the two in step.

export const FEE_LIMITS = { INR: { min: 1, max: 100000 }, USD: { min: 1, max: 5000 } }

/**
 * { value, error }: value is the number when the text is acceptable, else null with a message to show.
 * Only plain numbers are accepted ("500", "49.99"): no signs, commas, exponents or more than two decimals.
 */
export function checkFeeInput(text, currency) {
  const limits = FEE_LIMITS[currency] || FEE_LIMITS.INR
  const symbol = currency === 'USD' ? '$' : '₹'
  const t = String(text ?? '').trim()
  if (t === '') return { value: null, error: 'Enter your consultation fee' }
  if (!/^\d+(\.\d{1,2})?$/.test(t)) {
    return { value: null, error: /^\d+\.\d{3,}$/.test(t) ? 'Use at most two decimal places' : 'Enter the fee as a number, like 500 (no commas or symbols)' }
  }
  const n = Number(t)
  if (n < limits.min) return { value: null, error: `The fee must be at least ${symbol}${limits.min}` }
  if (n > limits.max) return { value: null, error: `The fee cannot be more than ${symbol}${limits.max.toLocaleString('en-US')}` }
  return { value: n, error: null }
}

// Showing a consultation fee, and the same fee in the other currency. Fees arrive in the smaller unit (paise, cents) of the
// clinician's own currency. Pure functions, tested in money.test.mjs.

export const CURRENCIES = {
  INR: { symbol: '₹', locale: 'en-IN', name: 'Indian rupee' },
  USD: { symbol: '$', locale: 'en-US', name: 'US dollar' },
}

export const isCurrency = (c) => c === 'INR' || c === 'USD'

/** The currency a clinician charges in, from what the server sent, else from their country. */
export const currencyOfDoctor = (doctor) => (isCurrency(doctor?.feeCurrency) ? doctor.feeCurrency : doctor?.country === 'USA' ? 'USD' : 'INR')

/** The currency of a viewer's country ('IND' / 'IN' → INR, 'USA' / 'US' → USD), or null for any other country. */
export function currencyForCountry(country) {
  const c = String(country || '').trim().toUpperCase()
  if (c === 'IND' || c === 'IN') return 'INR'
  if (c === 'USA' || c === 'US') return 'USD'
  return null
}

const US_ZONES = new Set(['Pacific/Honolulu', 'Pacific/Johnston'])
/** The currency of a time zone (India → INR, a US zone → USD), or null when it says nothing about which one to use. */
export function currencyForZone(zone) {
  const z = String(zone || '')
  if (z === 'Asia/Kolkata' || z === 'Asia/Calcutta') return 'INR'
  if (US_ZONES.has(z) || z.startsWith('US/')) return 'USD'
  if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Boise|Detroit|Juneau|Sitka|Nome|Yakutat|Adak|Menominee|Metlakatla|Indiana\/[A-Za-z_]+|Kentucky\/[A-Za-z_]+|North_Dakota\/[A-Za-z_]+)$/.test(z)) return 'USD'
  return null
}

/** A usable fee in the smaller unit, or null (not set, zero, negative, not a number). */
export const feeMinor = (value) => (Number.isFinite(value) && value > 0 ? Math.round(value) : null)

/** ₹1,500 / ₹499.50 / $75 / $49.99 from a major amount (rupees, dollars). */
export function formatMajor(amount, currency) {
  const c = CURRENCIES[currency]
  if (!c || !Number.isFinite(amount)) return ''
  const whole = Math.abs(amount - Math.round(amount)) < 0.005
  return `${c.symbol}${amount.toLocaleString(c.locale, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 })}`
}

export const formatMinor = (minor, currency) => (feeMinor(minor) ? formatMajor(minor / 100, currency) : '')

/**
 * Converts a major amount between rupees and dollars with the dollar-to-rupee rate (1 USD = rate INR), rounded the way a
 * price is read: whole rupees; dollars to the cent below $100 and to the dollar from there.
 * Returns null when the rate is not usable.
 */
export function convertMajor(amount, from, to, usdInr) {
  if (!Number.isFinite(amount) || !(usdInr > 0) || !Number.isFinite(usdInr)) return null
  if (from === to) return amount
  if (from === 'USD' && to === 'INR') return Math.round(amount * usdInr)
  if (from === 'INR' && to === 'USD') {
    const usd = amount / usdInr
    return usd >= 100 ? Math.round(usd) : Math.round(usd * 100) / 100
  }
  return null
}

/**
 * What to print for a fee.
 *   preference: 'NATIVE' (the clinician's own currency) | 'INR' | 'USD'
 * Returns null when the clinician has no fee. Otherwise:
 *   text      what to show ("₹1,500", "≈ ₹4,500")
 *   approx    true when the number was converted
 *   original  the clinician's own price when it was converted ("$50"), so nothing is hidden
 *   currency  the currency of `text`
 *   canConvert  true when a rate is available (so the other currency can be offered)
 */
export function describeFee({ consultationFee, currency, preference = 'NATIVE', usdInr }) {
  const minor = feeMinor(consultationFee)
  if (!minor || !isCurrency(currency)) return null
  const own = formatMinor(minor, currency)
  const canConvert = usdInr > 0
  const want = isCurrency(preference) ? preference : currency
  if (want === currency || !canConvert) return { text: own, approx: false, original: null, currency, canConvert }
  const converted = convertMajor(minor / 100, currency, want, usdInr)
  if (converted === null || converted <= 0) return { text: own, approx: false, original: null, currency, canConvert }
  return { text: `≈ ${formatMajor(converted, want)}`, approx: true, original: own, currency: want, canConvert }
}

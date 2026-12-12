// Remembers a sign-up that is waiting for its email code, so leaving the site to read the email (or a phone reloading
// the tab when the person comes back) does not send them back to the start. Only the email and the step are kept,
// never the password, and only for as long as the code is valid.

const KEY = 'pending_signup'
const CODE_MINUTES = 10 // the server's email codes last 10 minutes
const DETAILS_HOURS = 24 // after the code: time allowed to finish the details form

export function savePendingSignup(role, email, step) {
  if (typeof window === 'undefined' || !email) return
  const ms = step === 'details' ? DETAILS_HOURS * 3600e3 : CODE_MINUTES * 60e3
  localStorage.setItem(KEY, JSON.stringify({ role, email, step, until: Date.now() + ms }))
}

/** The pending sign-up for this role ('doctor' or 'patient'), or null if there is none or it has run out */
export function readPendingSignup(role) {
  if (typeof window === 'undefined') return null
  try {
    const pending = JSON.parse(localStorage.getItem(KEY))
    if (pending && pending.role === role && pending.until > Date.now()) return pending
  } catch {
    // ignore a broken value
  }
  return null
}

export function clearPendingSignup() {
  if (typeof window !== 'undefined') localStorage.removeItem(KEY)
}

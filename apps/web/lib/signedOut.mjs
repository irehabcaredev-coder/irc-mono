// Why someone was signed out, kept just long enough for the log-in page to say it. Without this they land on the log-in page
// (or the home page) with no idea what happened.

const KEY = 'signed-out-message'

/** What to tell the person, from what the server said. */
export const signedOutText = (serverMessage = '') =>
  /no longer exists/i.test(serverMessage)
    ? 'This account no longer exists.'
    : 'You were signed out. This happens after a password change, or after some time away. Please log in again.'

export function rememberSignedOut(serverMessage) {
  try {
    sessionStorage.setItem(KEY, signedOutText(serverMessage))
  } catch {
    // Storage unavailable: they still reach the log-in page
  }
}

/** The message, once. Empty when they came to the log-in page by themselves. */
export function takeSignedOut() {
  try {
    const message = sessionStorage.getItem(KEY) || ''
    sessionStorage.removeItem(KEY)
    return message
  } catch {
    return ''
  }
}

/** Where to log in again, and come back to the page they were on. */
export function loginAddress(isPatient, path = '/') {
  const page = isPatient ? '/login' : '/auth'
  return path === '/' || path.startsWith(page) ? page : `${page}?next=${encodeURIComponent(path)}`
}

// Helpers for the sign-in token that Google sign-in hands back. A plain .mjs file so the checks in jwt.test.mjs can run
// with Node alone (no build step).

/** Reads the details out of a sign-in token. Returns null if it is not a readable token. */
export function parseJwt(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    )
    return JSON.parse(json)
  } catch (e) {
    return null
  }
}

/**
 * Which kind of account a sign-in token is for. The patients page uses this so that a doctor's token is never
 * treated as a patient's (that mix-up is what crashed the page).
 */
export function accountKind(decoded) {
  if (!decoded || typeof decoded !== 'object') return null
  if (decoded.type === 'doctor') return 'doctor'
  if (decoded.type === 'patient') return 'patient'
  return decoded.doctorId ? 'doctor' : decoded.patientId ? 'patient' : null
}

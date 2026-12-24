// The password rule for a new account and for a reset: at least 8 characters, with a capital letter, a small letter and a
// number. The same rule is in apps/api/src/google-auth-service/auth.schema.ts (`passwordField`), and both have tests with
// the same cases, so change them together.

export const PASSWORD_HINT = 'At least 8 characters, with an uppercase letter, a lowercase letter and a number.'

/** The reason a password is not allowed, or null when it is fine */
export function passwordProblem(password) {
  const p = password || ''
  if (p.length < 8) return 'Password must be at least 8 characters'
  if (!/[A-Z]/.test(p) || !/[a-z]/.test(p) || !/[0-9]/.test(p)) return 'Password must have an uppercase letter, a lowercase letter and a number'
  return null
}
